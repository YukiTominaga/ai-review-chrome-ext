FROM node:24-slim

WORKDIR /app

# パッケージファイルをコピー
COPY package*.json ./
COPY tsconfig.json ./

# 依存関係をインストール
RUN npm ci

# ソースコードをコピー
COPY src ./src

# TypeScriptをビルド
RUN npm run build

# ポート設定
EXPOSE 8080

# アプリケーション起動
CMD ["node", "dist/index.js"]
