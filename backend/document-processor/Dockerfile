FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends texlive-xetex fonts-lmodern \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN npm install --omit=dev --no-audit --no-fund pdfjs-dist@6.5.438 @napi-rs/canvas@1.1.1 katex@0.19.0
COPY backend/document-processor/*.mjs ./
ENV HOME=/tmp TEXMFVAR=/tmp/texmf-var
ENTRYPOINT ["node", "/app/cli.mjs"]

FROM base AS runtime
USER 65534:65534
