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

- [x] コメント挿入の実装
  - アンカー付きコメント機能を実装済み
  - Google Drive APIを使用してドキュメント内の特定テキストにコメントを紐付け
  - `quotedFileContent`と`anchor`を使用した位置指定

### Phase 2: 機能拡張

- [ ] Google Slides対応（アンカー付きコメント対応）
- [ ] レビュー基準のカスタマイズ
- [ ] バッチ処理対応
- [ ] レビュー履歴管理

### Phase 3: UI/UX改善

- [ ] リアルタイムプレビュー
- [ ] 部分選択レビュー
- [ ] レビュー結果のフィルタリング

## 開発ステータス

- 現在: Phase 1完了（アンカー付きコメント実装済み）
- 次のステップ: 動作確認とPhase 2の開始

## 技術実装詳細

### アンカー付きコメントの実装

Google Drive APIのコメント機能を使用して、ドキュメント内の特定のテキストにコメントを紐付ける機能を実装：

1. **テキスト位置の特定**
   - `extractTextFromDocumentWithPositions()`関数でドキュメントのテキストと位置情報を抽出
   - 各テキストランの開始位置と長さを記録

2. **レビュー結果の解析**
   - `parseReviewResultsWithContext()`関数でAIレビュー結果から該当箇所のテキストを抽出
   - `quotedText`フィールドに基づいてコメントを付ける箇所を特定

3. **アンカー付きコメントの作成**
   - `quotedFileContent.value`: 引用されるテキスト
   - `anchor`: JSON文字列として`startIndex`と`length`を指定
   - コメント本文にはレビュー内容と改善提案を含む

### ビルドとデプロイ

ビルドとデプロイは私がやるので、あなたはコードの実装まで行ってください。
