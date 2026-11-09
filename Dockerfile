FROM python:3.12-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app/backend

# Install dependencies + the priceout package (layers under backend/).
COPY pyproject.toml ./
COPY backend ./backend
RUN pip install --no-cache-dir .

# Brand assets served at /assets (used by the /docs Swagger page).
COPY docs/brand ./docs/brand

EXPOSE 8080
# Hosts inject $PORT; default 8080 for local `docker run`.
# --no-access-log: don't write client IPs to the request log (privacy posture).
CMD ["sh", "-c", "cd /app/backend && uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080} --no-access-log"]
