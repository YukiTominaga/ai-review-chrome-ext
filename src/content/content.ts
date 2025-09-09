// Content Script - Google Docs/Slides ページに注入されるスクリプト

import { DocumentInfo, MessageRequest, MessageResponse } from '../types';

console.log('AI Document Reviewer: Content script loaded');

// フローティングボタンのスタイル定義
interface ButtonState {
  isLoading: boolean;
  isVisible: boolean;
}

class ReviewButton {
  private button: HTMLDivElement | null = null;
  private state: ButtonState = {
    isLoading: false,
    isVisible: false,
  };

  constructor() {
    this.init();
  }

  private init(): void {
    // ページの読み込み完了を待つ
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setup());
    } else {
      this.setup();
    }
  }

  private setup(): void {
    this.observePageChanges();
    setTimeout(() => this.addReviewButton(), 1000);
  }

  private observePageChanges(): void {
    const observer = new MutationObserver(() => {
      // ドキュメントエディタが読み込まれたかチェック
      const editorElement =
        document.querySelector('.kix-appview-editor') || // Google Docs
        document.querySelector('.punch-viewer-container'); // Google Slides

      if (editorElement && !this.button) {
        this.addReviewButton();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  private addReviewButton(): void {
    // 既にボタンが存在する場合は追加しない
    if (document.getElementById('ai-review-floating-button')) {
      return;
    }

    // フローティングボタンを作成
    this.button = document.createElement('div');
    this.button.id = 'ai-review-floating-button';
    this.button.innerHTML = `
      <svg viewBox="0 0 24 24" width="24" height="24">
        <path fill="white" d="M9 11H7v2h2v-2zm4 0h-2v2h2v-2zm4 0h-2v2h2v-2zm2-7h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11z"/>
      </svg>
      <span class="tooltip">AIレビュー</span>
    `;

    // ボタンをページに追加
    document.body.appendChild(this.button);
    this.state.isVisible = true;

    // クリックイベントを追加
    this.button.addEventListener('click', () => this.handleClick());
  }

  private async handleClick(): Promise<void> {
    if (this.state.isLoading || !this.button) return;

    this.setLoading(true);

    try {
      const documentId = this.extractDocumentId(window.location.href);

      if (!documentId) {
        NotificationManager.show('ドキュメントIDを取得できませんでした', 'error');
        return;
      }

      // ドキュメントタイプを判定
      const isDoc = window.location.href.includes('docs.google.com/document');
      const documentType = isDoc ? 'document' : 'presentation';

      // バックグラウンドスクリプトにレビュー実行を依頼
      const response = await this.sendMessage({
        action: 'reviewDocument',
        payload: { documentId, documentType },
      });

      if (response.success) {
        NotificationManager.show(response.data?.message || 'レビューが完了しました', 'success');
      } else {
        NotificationManager.show(`エラー: ${response.error}`, 'error');
      }
    } catch (error: any) {
      NotificationManager.show(`エラー: ${error.message || '不明なエラーが発生しました'}`, 'error');
    } finally {
      this.setLoading(false);
    }
  }

  private setLoading(isLoading: boolean): void {
    this.state.isLoading = isLoading;
    if (this.button) {
      if (isLoading) {
        this.button.classList.add('loading');
      } else {
        this.button.classList.remove('loading');
      }
    }
  }

  private extractDocumentId(url: string): string | null {
    // Google DocsのURLからドキュメントIDを抽出
    const docMatch = url.match(/\/document\/d\/([a-zA-Z0-9-_]+)/);
    if (docMatch) return docMatch[1];

    // Google SlidesのURLからプレゼンテーションIDを抽出
    const slideMatch = url.match(/\/presentation\/d\/([a-zA-Z0-9-_]+)/);
    if (slideMatch) return slideMatch[1];

    return null;
  }

  private sendMessage(request: MessageRequest): Promise<MessageResponse> {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(request, (response: MessageResponse) => {
        resolve(response || { success: false, error: 'No response' });
      });
    });
  }
}

// 通知管理クラス
class NotificationManager {
  private static readonly NOTIFICATION_DURATION = 3000;

  static show(message: string, type: 'info' | 'success' | 'error' = 'info'): void {
    // 既存の通知を削除
    const existingNotification = document.getElementById('ai-review-notification');
    if (existingNotification) {
      existingNotification.remove();
    }

    // 新しい通知を作成
    const notification = document.createElement('div');
    notification.id = 'ai-review-notification';
    notification.className = `ai-review-notification ${type}`;
    notification.textContent = message;

    // ページに追加
    document.body.appendChild(notification);

    // 自動的に削除
    setTimeout(() => {
      notification.classList.add('fade-out');
      setTimeout(() => {
        notification.remove();
      }, 300);
    }, this.NOTIFICATION_DURATION);
  }
}

// ドキュメント情報取得ユーティリティ
class DocumentInfoExtractor {
  static getInfo(): DocumentInfo {
    const title = document.title
      .replace(' - Google ドキュメント', '')
      .replace(' - Google スライド', '');

    const url = window.location.href;
    const isDoc = url.includes('docs.google.com/document');
    const isSlide = url.includes('docs.google.com/presentation');

    return {
      title,
      type: isDoc ? 'document' : isSlide ? 'presentation' : 'unknown',
      url,
      documentId: this.extractId(url),
    };
  }

  private static extractId(url: string): string | null {
    const docMatch = url.match(/\/document\/d\/([a-zA-Z0-9-_]+)/);
    if (docMatch) return docMatch[1];

    const slideMatch = url.match(/\/presentation\/d\/([a-zA-Z0-9-_]+)/);
    if (slideMatch) return slideMatch[1];

    return null;
  }
}

// コンテンツハイライト機能（将来の拡張用）
class ContentHighlighter {
  static highlight(text: string, className: string = 'ai-review-highlight'): void {
    // TODO: テキストをハイライトする処理を実装
    console.log('Highlighting:', text, 'with class:', className);
  }

  static removeHighlight(className: string = 'ai-review-highlight'): void {
    const elements = document.querySelectorAll(`.${className}`);
    elements.forEach((element) => {
      const parent = element.parentNode;
      if (parent) {
        while (element.firstChild) {
          parent.insertBefore(element.firstChild, element);
        }
        parent.removeChild(element);
      }
    });
  }
}

// メッセージリスナー（拡張機能の他の部分からのメッセージを受信）
chrome.runtime.onMessage.addListener(
  (request: MessageRequest, _sender, sendResponse: (response: MessageResponse) => void) => {
    (async () => {
      try {
        switch (request.action) {
          case 'getDocumentInfo':
            sendResponse({
              success: true,
              data: DocumentInfoExtractor.getInfo(),
            });
            break;

          case 'highlightText':
            ContentHighlighter.highlight(request.payload?.text || '');
            sendResponse({ success: true });
            break;

          default:
            sendResponse({
              success: false,
              error: `Unknown action: ${request.action}`,
            });
        }
      } catch (error: any) {
        sendResponse({
          success: false,
          error: error.message || 'Unknown error',
        });
      }
    })();

    return true; // 非同期レスポンスのためにtrueを返す
  }
);

// スクリプトを初期化
new ReviewButton();

// エクスポート（テスト用）
export { ContentHighlighter, DocumentInfoExtractor, NotificationManager, ReviewButton };
