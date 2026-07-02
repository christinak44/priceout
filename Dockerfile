FROM python:3.12-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app/backend

# Install dependencies + the priceprism package (layers under backend/).
COPY pyproject.toml ./
COPY backend ./backend
RUN pip install --no-cache-dir .

# Runtime assets served by the app (landing, dashboard, privacy, brand).
COPY visualization ./visualization
COPY docs/brand ./docs/brand

EXPOSE 8080
# Hosts inject $PORT; default 8080 for local `docker run`.
CMD ["sh", "-c", "cd /app/backend && uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080}"]
