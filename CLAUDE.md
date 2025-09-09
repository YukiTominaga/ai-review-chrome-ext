# AI Review Extension Project

## プロジェクト概要
Google DocsやGoogle Slidesの内容を生成AIでレビューし、レビュー結果を該当箇所にコメントとして自動挿入するChrome拡張機能

## 確定した要件

### ユースケース
- **利用シーン**: チームでのレビュープロセス
- **対象**: 社内利用（プライバシー制約は限定的）
- **レビュー基準**: 社内のレビュー基準に基づいた提案

### 技術スタック
- **コンテンツ取得**: Google Workspace API（OAuth認証）
- **AI**: Gemini-2.5-pro
- **コメント形式**: 単純なテキストコメント（初期版）
- **操作**: ワンクリックでレビュー実行

## アーキテクチャ設計

### Chrome拡張機能の構成
1. **Manifest V3** - 最新の拡張機能仕様
2. **Background Service Worker** - API通信とトークン管理
3. **Content Script** - Google Docs/Slides UI統合
4. **Popup UI** - 設定とレビュー実行

### API統合フロー
```
1. OAuth認証 → Google Workspace APIアクセストークン取得
2. Document/Presentation ID取得
3. コンテンツ取得（Docs/Slides API）
4. Gemini APIでレビュー実行
5. Comments APIでコメント挿入
```

### 必要なGoogle APIs
- Google Docs API v1
- Google Slides API v1
- Google Drive API v3（ファイルメタデータ）
- Gemini API（Vertex AI経由）

## 実装ステップ

### Phase 1: 基本構造（POC）
- [ ] Chrome拡張機能の基本構造作成
- [ ] OAuth 2.0認証フロー実装
- [ ] Google Docs APIでコンテンツ取得
- [ ] Gemini APIでレビュー実行
- [ ] コメント挿入の実装

### Phase 2: 機能拡張
- [ ] Google Slides対応
- [ ] レビュー基準のカスタマイズ
- [ ] バッチ処理対応
- [ ] レビュー履歴管理

### Phase 3: UI/UX改善
- [ ] リアルタイムプレビュー
- [ ] 部分選択レビュー
- [ ] レビュー結果のフィルタリング

## 開発ステータス
- 現在: 実装アプローチ確定
- 次のステップ: POC開発（Phase 1）
