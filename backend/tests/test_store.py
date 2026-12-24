import asyncio

from src.core.config import settings
from src.core.store import Store


def test_every_redis_key_starts_with_the_project_name():
    """Projects share one Redis, so a key without a prefix would mix their data."""
    store, keys = Store("redis://localhost:1/0", settings.redis_prefix), []

    class Pipe:
        async def __aenter__(self): return self
        async def __aexit__(self, *_): pass
        def set(self, key, *_, **__): keys.append(key)
        def incrby(self, key, _): keys.append(key)
        async def execute(self): return [True, 1]

    class Client:
        async def get(self, key): keys.append(key)
        async def set(self, key, *_, **__): keys.append(key); return True
        def pipeline(self, **_): return Pipe()

    async def run():
        store.redis.client = Client()
        await store.get_json("a")
        await store.reset("a", 1)
        await store.add("a", 1)
        await store.incr("a", 1)

    asyncio.run(run())
    assert store.backend == "redis" and settings.redis_prefix
    assert keys == [f"{settings.redis_prefix}:a"] * 5
