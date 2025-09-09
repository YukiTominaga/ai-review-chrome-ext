// Background Service Worker - 認証とメッセージ中継のみ
import { MessageRequest, MessageResponse } from '../types';

// OAuth認証を実行
async function authenticate(): Promise<string> {
  try {
    const authResult = await chrome.identity.getAuthToken({ interactive: true });
    const token = authResult.token || '';

    // 認証成功を保存
    await chrome.storage.sync.set({
      isAuthenticated: true,
      authToken: token,
    });

    return token;
  } catch (error) {
    console.error('認証エラー:', error);
    throw new Error('認証に失敗しました');
  }
}

// メッセージリスナー
chrome.runtime.onMessage.addListener(
  (request: MessageRequest, _sender, sendResponse: (response: MessageResponse) => void) => {
    (async () => {
      try {
        switch (request.action) {
          case 'authenticate':
            const token = await authenticate();
            sendResponse({
              success: true,
              data: { token, isAuthenticated: true },
            });
            break;

          case 'getAuthToken':
            const stored = await chrome.storage.sync.get(['authToken']);
            if (!stored.authToken) {
              const newToken = await authenticate();
              sendResponse({ success: true, data: { token: newToken } });
            } else {
              sendResponse({ success: true, data: { token: stored.authToken } });
            }
            break;

          case 'saveSettings':
            await chrome.storage.sync.set(request.payload);
            sendResponse({ success: true });
            break;

          case 'getSettings':
            const settings = await chrome.storage.sync.get(null);
            sendResponse({ success: true, data: settings });
            break;

          default:
            sendResponse({
              success: false,
              error: `Unknown action: ${request.action}`,
            });
        }
      } catch (error: any) {
        console.error('メッセージ処理エラー:', error);
        sendResponse({
          success: false,
          error: error.message || 'Unknown error',
        });
      }
    })();

    return true; // 非同期レスポンスのためにtrueを返す
  }
);

// 初期化
chrome.runtime.onInstalled.addListener(() => {
  console.log('AI Document Reviewer拡張機能がインストールされました');

  // デフォルト設定を保存
  chrome.storage.sync.get(['cloudRunUrl'], (result) => {
    if (!result.cloudRunUrl) {
      chrome.storage.sync.set({
        cloudRunUrl: 'https://ai-review-server-xxxxx-an.a.run.app', // デプロイ後に更新
      });
    }
  });
});
