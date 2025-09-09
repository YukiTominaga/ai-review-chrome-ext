# AI Document Reviewer Chrome Extension

Google DocsとGoogle Slidesの内容をAI（Gemini）でレビューし、コメントとして自動挿入するChrome拡張機能です。

## 機能

- 🔍 **ワンクリックレビュー**: Google Docs/Slidesページ上のフローティングボタンからレビュー実行
- 💬 **自動コメント挿入**: AIのレビュー結果を該当箇所にコメントとして追加
- 🎯 **社内基準対応**: カスタマイズ可能なレビュー基準の設定
- 🔐 **セキュアな認証**: Google OAuth 2.0による安全な認証

## セットアップ手順

### 1. Google Cloud Projectの設定

1. [Google Cloud Console](https://console.cloud.google.com/)にアクセス
2. 新しいプロジェクトを作成または既存のプロジェクトを選択
3. 以下のAPIを有効化:
   - Google Docs API
   - Google Slides API
   - Google Drive API

### 2. OAuth 2.0認証の設定

1. Cloud Consoleで「APIとサービス」→「認証情報」に移動
2. 「認証情報を作成」→「OAuth クライアント ID」を選択
3. アプリケーションの種類で「Chrome拡張機能」を選択
4. 拡張機能IDを入力（後述の手順で取得）
5. クライアントIDを取得

### 3. Gemini API Keyの取得

1. [Google AI Studio](https://makersuite.google.com/app/apikey)にアクセス
2. 「Get API Key」をクリック
3. APIキーを生成して保存

### 4. 拡張機能のインストール

1. このリポジトリをクローンまたはダウンロード
```bash
git clone https://github.com/your-repo/ai-review-ext.git
cd ai-review-ext
```

2. `manifest.json`を編集し、OAuth Client IDを設定
```json
"oauth2": {
  "client_id": "YOUR_CLIENT_ID.apps.googleusercontent.com",
  ...
}
```

3. Chromeで`chrome://extensions/`を開く
4. 「デベロッパーモード」を有効化
5. 「パッケージ化されていない拡張機能を読み込む」をクリック
6. プロジェクトフォルダを選択
7. 表示された拡張機能IDをメモ

### 5. Google Cloud ConsoleでExtension IDを登録

1. Cloud Consoleの認証情報ページに戻る
2. 作成したOAuth 2.0クライアントIDを編集
3. 「承認済みのJavaScriptオリジン」に追加:
   - `chrome-extension://[拡張機能ID]`

### 6. 拡張機能の設定

1. Chrome拡張機能アイコンをクリック
2. 「Googleアカウントでログイン」をクリックして認証
3. 設定セクションで:
   - Gemini API Keyを入力
   - レビュー基準を設定（オプション）
4. 「設定を保存」をクリック

## 使い方

1. Google DocsまたはGoogle Slidesのドキュメントを開く
2. ページ右下のフローティングボタン（紫色）が表示される
3. ボタンをクリックしてレビューを実行
4. レビュー結果がコメントとして自動的に追加される

## プロジェクト構造

```
ai-review-ext/
├── manifest.json                # 拡張機能マニフェスト
├── src/
│   ├── background/
│   │   └── background.js       # Service Worker（API通信）
│   ├── content/
│   │   ├── content.js         # Content Script（DOM操作）
│   │   └── styles.css         # ページ内スタイル
│   └── popup/
│       ├── popup.html         # ポップアップUI
│       ├── popup.js           # ポップアップロジック
│       └── popup.css          # ポップアップスタイル
├── icons/                      # アイコンファイル
├── CLAUDE.md                   # プロジェクト仕様
└── README.md                   # このファイル
```

## 技術スタック

- **Chrome Extension**: Manifest V3
- **認証**: Google OAuth 2.0
- **API**:
  - Google Workspace APIs (Docs, Slides, Drive)
  - Gemini API
- **フロントエンド**: Vanilla JavaScript, CSS

## トラブルシューティング

### 認証エラーが発生する場合
- OAuth Client IDが正しく設定されているか確認
- 拡張機能IDが正しくGoogle Cloud Consoleに登録されているか確認
- 必要なAPIが有効化されているか確認

### レビューが実行されない場合
- Gemini API Keyが正しく設定されているか確認
- ドキュメントへのアクセス権限があるか確認
- ブラウザのコンソールでエラーメッセージを確認

### コメントが追加されない場合
- ドキュメントの編集権限があるか確認
- Google Drive APIが有効化されているか確認

## 開発

### ローカル開発
```bash
# 拡張機能を再読み込み
# chrome://extensions/ で「更新」ボタンをクリック

# コンソールログの確認
# - Background: 拡張機能ページで「Service Worker」をクリック
# - Content Script: ドキュメントページでF12を押してコンソールを開く
# - Popup: ポップアップを右クリック→「検証」
```

### 今後の拡張予定
- [ ] 部分選択レビュー機能
- [ ] リアルタイムレビュー
- [ ] レビュー履歴の保存
- [ ] 複数のAIモデル対応
- [ ] レビュー結果のエクスポート

## ライセンス

社内利用専用

## サポート

問題が発生した場合は、社内のサポートチャンネルにお問い合わせください。