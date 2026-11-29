# Remi · one container: the website (built with Vite) served by the Python relay.
FROM node:24-slim AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npx vite build

FROM python:3.11-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
COPY server/requirements.txt .
RUN pip install -r requirements.txt
COPY server/ ./
COPY --from=web /web/dist ./static
ENV PORT=8080
CMD exec uvicorn main:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips="*"
