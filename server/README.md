# AI Review Server (Cloud Run + Hono)

Chrome拡張機能のバックエンドサーバー。Vertex AI (Gemini) を使用してドキュメントをレビューします。

## アーキテクチャ

- **Framework**: Hono (軽量・高速なWebフレームワーク)
- **Runtime**: Cloud Run (サーバーレス)
- **AI**: Vertex AI (Gemini 1.5 Flash)
- **認証**: サービスアカウント

## セットアップ

### 1. Google Cloud プロジェクトの準備

```bash
# プロジェクトIDを設定
export PROJECT_ID="your-project-id"
gcloud config set project $PROJECT_ID

# 必要なAPIを有効化
gcloud services enable run.googleapis.com
gcloud services enable aiplatform.googleapis.com
gcloud services enable cloudbuild.googleapis.com

# サービスアカウントを作成
gcloud iam service-accounts create ai-review-server \
  --display-name="AI Review Server"

# Vertex AIの権限を付与
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:ai-review-server@$PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/aiplatform.user"
```

### 2. ローカル開発

```bash
# 依存関係インストール
cd server
npm install

# 環境変数設定
export GOOGLE_CLOUD_PROJECT="your-project-id"

# 開発サーバー起動
npm run dev
```

### 3. Cloud Run へのデプロイ

```bash
# ビルドとデプロイ
gcloud run deploy ai-review-server \
  --source . \
  --region=asia-northeast1 \
  --platform=managed \
  --allow-unauthenticated \
  --service-account=ai-review-server@$PROJECT_ID.iam.gserviceaccount.com \
  --set-env-vars="GOOGLE_CLOUD_PROJECT=$PROJECT_ID"

# または npm scriptを使用
npm run deploy
```

## API エンドポイント

### POST /api/review
ドキュメントをレビュー

**リクエスト:**
```json
{
  "content": "レビュー対象のテキスト",
  "type": "docs" | "slides",
  "instructions": "追加の指示（オプション）"
}
```

**レスポンス:**
```json
{
  "success": true,
  "results": [
    {
      "type": "error" | "warning" | "suggestion",
      "line": 1,
      "message": "指摘内容",
      "suggestion": "改善案"
    }
  ]
}
```

### GET /health
ヘルスチェック

### GET /api/auth/check
認証状態の確認

## セキュリティ

- Cloud Run のサービスアカウントでVertex AIにアクセス
- CORS設定でChrome拡張機能からのアクセスのみ許可
- APIキーは使用せず、IAMで認証管理

## トラブルシューティング

### Vertex AI へのアクセスエラー
```bash
# サービスアカウントの権限確認
gcloud projects get-iam-policy $PROJECT_ID \
  --flatten="bindings[].members" \
  --filter="bindings.members:ai-review-server@$PROJECT_ID.iam.gserviceaccount.com"
```

### Cloud Run デプロイエラー
```bash
# ログ確認
gcloud run services logs read ai-review-server --region=asia-northeast1
```

## 費用

- **Cloud Run**: リクエスト数とCPU/メモリ使用量に基づく
- **Vertex AI (Gemini)**: トークン使用量に基づく
  - Gemini 1.5 Flash: $0.00001875 per 1K characters

## 開発のヒント

1. ローカルでのVertex AI使用には`gcloud auth application-default login`が必要
2. Cloud Runのコールドスタート対策として、定期的なヘルスチェックを設定
3. レスポンスサイズが大きい場合はストリーミングレスポンスを検討