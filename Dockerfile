# 仕様: docs/spec/docker.md#構成
# syntax=docker/dockerfile:1

# 1. WASM のビルド
FROM rust:1-slim-trixie AS wasm
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && rustup target add wasm32-unknown-unknown \
 && curl -sSf https://rustwasm.github.io/wasm-pack/installer/init.sh | sh
WORKDIR /src/wasm/decomposer
COPY wasm/decomposer/Cargo.toml ./
COPY wasm/decomposer/src ./src
RUN wasm-pack build

# 2. アプリのビルド
FROM node:24-slim AS build
WORKDIR /src
ENV HUSKY=0
COPY package.json package-lock.json ./
COPY --from=wasm /src/wasm/decomposer/pkg ./wasm/decomposer/pkg
RUN npm ci
COPY . .
# 仕様: docs/spec/docker.md#バージョン情報
ARG COMMIT_HASH=
ENV COMMIT_HASH=${COMMIT_HASH}
RUN npm run build \
 && npm prune --omit=dev

# 3. 実行用イメージ（ビルドの道具を含めない）
FROM node:24-slim
ENV NODE_ENV=production \
    PORT=8787 \
    DATA_DIR=/app/data \
    DIST_DIR=/app/dist
WORKDIR /app
COPY --from=build /src/package.json /src/tsconfig*.json ./
COPY --from=build /src/node_modules ./node_modules
COPY --from=build /src/wasm/decomposer/pkg ./wasm/decomposer/pkg
COPY --from=build /src/dist ./dist
COPY --from=build /src/src ./src
COPY --from=build /src/server ./server
RUN mkdir -p /app/data && chown node:node /app/data
USER node
VOLUME /app/data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["npx", "tsx", "server/index.ts"]
