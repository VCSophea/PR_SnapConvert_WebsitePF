FROM debian:trixie-slim AS sandbox
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev
COPY sandbox/nonet.c /
RUN gcc -shared -fPIC -O2 -o /nonet.so /nonet.c -ldl

FROM python:3.13-slim-trixie AS office
# LibreOffice, and fonts for every language the site speaks: without them those letters become boxes.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      libreoffice-writer-nogui libreoffice-calc-nogui libreoffice-impress-nogui libreoffice-draw-nogui \
      fonts-liberation fonts-crosextra-carlito fonts-crosextra-caladea fonts-dejavu-core \
      fonts-noto-core fonts-noto-cjk \
 && rm -rf /var/lib/apt/lists/*
COPY --from=sandbox /nonet.so /usr/local/lib/nonet.so
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

FROM office AS fonts
RUN pip install --no-cache-dir fonttools==4.60.1
COPY fonts/add_khmer.py /
RUN python /add_khmer.py /usr/share/fonts/truetype /merged

FROM office AS base
COPY --from=fonts /merged /usr/share/fonts/truetype
COPY fonts/local.conf /etc/fonts/local.conf
RUN fc-cache -f

FROM base AS test
COPY requirements-dev.txt .
RUN pip install --no-cache-dir -r requirements-dev.txt
COPY . .
RUN useradd --system --uid 10001 app
USER app
CMD ["pytest", "-q", "-p", "no:cacheprovider"]

FROM base AS production
COPY src ./src
RUN useradd --system --uid 10001 app
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4)"]
# Worker count comes from WEB_CONCURRENCY. Use more than 1 only with Redis.
CMD ["python", "-m", "src.serve"]
