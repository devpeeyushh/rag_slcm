FROM python:3.12-slim
WORKDIR /workspace/slcm-backend
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 UV_COMPILE_BYTECODE=1 UV_PROJECT_ENVIRONMENT=/workspace/slcm-backend/.venv
RUN pip install --no-cache-dir uv==0.13.13
COPY slcm-backend/ /workspace/slcm-backend/
COPY slcm-data/ /workspace/slcm-data/
COPY slcm-rag/ /workspace/slcm-rag/
RUN uv sync --frozen --no-dev && \
    useradd --uid 10001 --create-home slcm && \
    mkdir -p /workspace/slcm-backend/data/uploads && \
    chown -R slcm:slcm /workspace/slcm-backend/data
ENV PATH="/workspace/slcm-backend/.venv/bin:$PATH"
USER slcm
EXPOSE 8000
CMD ["uvicorn", "app.main:create_app", "--factory", "--host", "0.0.0.0", "--no-proxy-headers"]

