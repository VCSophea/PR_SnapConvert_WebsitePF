"""Small key/value store: Redis when available, in-memory otherwise.

If Redis goes down at runtime the API keeps working from memory and `on_state`
is called so the operator can be alerted.
"""

import json
import logging
import time
from collections.abc import Callable
from typing import Any

import redis.asyncio as redis
from redis.exceptions import RedisError

log = logging.getLogger("store")
MAX_CONNECTIONS = 10  # per worker, so that several projects fit in one small Redis
RETRY_AFTER = 5  # seconds to stay on memory after a Redis failure


class MemoryStore:
    def __init__(self, max_items: int = 20_000) -> None:
        self._data: dict[str, tuple[float, Any]] = {}
        self._max = max_items

    def _live(self, key: str) -> Any | None:
        item = self._data.get(key)
        if item is None:
            return None
        if item[0] <= time.monotonic():
            del self._data[key]
            return None
        return item[1]

    def _put(self, key: str, value: Any, ttl: int) -> None:
        if key not in self._data and len(self._data) >= self._max:
            now = time.monotonic()
            self._data = {k: v for k, v in self._data.items() if v[0] > now}
            while len(self._data) >= self._max:
                del self._data[next(iter(self._data))]
        self._data[key] = (time.monotonic() + ttl, value)

    async def get(self, key: str) -> str | None:
        return self._live(key)

    async def set(self, key: str, value: str, ttl: int) -> None:
        self._put(key, value, ttl)

    async def incr(self, key: str, ttl: int, by: int = 1) -> int:
        current = self._live(key)
        if current is None:
            self._put(key, by, ttl)
            return by
        value = int(current) + by
        self._data[key] = (self._data[key][0], value)
        return value

    async def add(self, key: str, ttl: int) -> bool:
        if self._live(key) is not None:
            return False
        self._put(key, "1", ttl)
        return True


class RedisStore:
    def __init__(self, url: str, prefix: str) -> None:
        # Every key starts with the project's name, because other projects may use the same Redis.
        self.prefix = f"{prefix}:"
        self.client = redis.Redis.from_pool(redis.BlockingConnectionPool.from_url(
            url, max_connections=MAX_CONNECTIONS, timeout=2,
            decode_responses=True, socket_timeout=2, socket_connect_timeout=2,
        ))

    async def get(self, key: str) -> str | None:
        return await self.client.get(self.prefix + key)

    async def set(self, key: str, value: str, ttl: int) -> None:
        await self.client.set(self.prefix + key, value, ex=ttl)

    async def incr(self, key: str, ttl: int, by: int = 1) -> int:
        # SET NX + INCR in one transaction, so a key can never be left without a TTL.
        async with self.client.pipeline(transaction=True) as pipe:
            pipe.set(self.prefix + key, 0, ex=ttl, nx=True)
            pipe.incrby(self.prefix + key, by)
            return (await pipe.execute())[1]

    async def add(self, key: str, ttl: int) -> bool:
        return bool(await self.client.set(self.prefix + key, "1", ex=ttl, nx=True))


class Store:
    def __init__(self, redis_url: str = "", prefix: str = "", on_state: Callable[[bool], None] | None = None) -> None:
        self.memory = MemoryStore()
        self.redis = RedisStore(redis_url, prefix) if redis_url else None
        self.on_state = on_state
        self.healthy = True
        self._retry_at = 0.0

    @property
    def backend(self) -> str:
        return "redis" if self.redis and self.healthy else "memory"

    def _set_state(self, healthy: bool) -> None:
        if healthy != self.healthy:
            self.healthy = healthy
            if self.on_state:
                self.on_state(healthy)

    async def _call(self, op: str, *args: Any) -> Any:
        if self.redis and time.monotonic() >= self._retry_at:
            try:
                result = await getattr(self.redis, op)(*args)
                self._set_state(True)
                return result
            except (RedisError, OSError) as exc:
                log.error("Redis unavailable, using memory: %s", type(exc).__name__)
                self._retry_at = time.monotonic() + RETRY_AFTER
                self._set_state(False)
        return await getattr(self.memory, op)(*args)

    async def get_json(self, key: str) -> Any | None:
        raw = await self._call("get", key)
        return json.loads(str(raw)) if raw else None

    async def incr(self, key: str, ttl: int, by: int = 1) -> int:
        """Increment a counter whose TTL starts at the first increment."""
        return await self._call("incr", key, ttl, by)

    async def reset(self, key: str, ttl: int) -> None:
        """Put a counter back to zero."""
        await self._call("set", key, "0", ttl)

    async def add(self, key: str, ttl: int) -> bool:
        """Set a flag; False if it was already set."""
        return await self._call("add", key, ttl)

    async def close(self) -> None:
        if self.redis:
            await self.redis.client.aclose()
