FROM python:3.12-slim
WORKDIR /app
COPY --from=ghcr.io/astral-sh/uv:0.12.0 /uv /bin/uv
COPY pyproject.toml uv.lock ./
COPY src ./src
COPY alembic.ini ./
COPY migrations ./migrations
COPY entrypoint.sh ./
RUN uv sync --locked --no-dev --no-editable
RUN useradd --create-home --uid 10001 ads
USER ads
EXPOSE 8000
CMD ["sh", "entrypoint.sh"]
