// Background Service Worker - 認証とメッセージ中継のみ
import { CONFIG } from '../config/config';
import { MessageRequest, MessageResponse } from '../types';

console.log('Background script loaded');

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

          case 'reviewDocument':
            // レビュー実行処理
            const { documentId, documentType, reviewCriteria } = request.payload || {};
            console.log('Review request:', { documentId, documentType, reviewCriteria });

            if (!documentId) {
              sendResponse({
                success: false,
                error: 'ドキュメントIDが指定されていません',
              });
              break;
            }

            try {
              // 認証トークンを取得
              const authData = await chrome.storage.sync.get(['authToken']);
              console.log('Auth data retrieved:', { hasToken: !!authData.authToken });

              if (!authData.authToken) {
                console.log('No token found, authenticating...');
                const newToken = await authenticate();
                authData.authToken = newToken;
              }

              // Cloud Run URLを直接使用
              const cloudRunUrl = CONFIG.API.CLOUD_RUN_URL;
              const requestUrl = `${cloudRunUrl}/api/review/document`;
              const requestBody = {
                documentId,
                documentType: documentType || 'document',
                reviewCriteria: reviewCriteria || '', // レビュー基準を含める
              };
              console.log('API Request:', {
                url: requestUrl,
                body: requestBody,
                hasToken: !!authData.authToken,
              });

              // Cloud Run APIを呼び出し
              const response = await fetch(requestUrl, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${authData.authToken}`,
                },
                body: JSON.stringify(requestBody),
              });

              console.log('API Response:', {
                status: response.status,
                statusText: response.statusText,
                ok: response.ok,
              });

              if (!response.ok) {
                const errorText = await response.text();
                console.error('API Error Response:', errorText);
                throw new Error(
                  `APIエラー: ${response.status} ${response.statusText} - ${errorText}`
                );
              }

              const result = await response.json();
              console.log('API Result:', result);

              sendResponse({
                success: true,
                data: {
                  message: 'レビューが完了しました',
                  result,
                },
              });
            } catch (error: any) {
              console.error('レビュー実行エラー:', error);
              sendResponse({
                success: false,
                error: error.message || 'レビューの実行に失敗しました',
              });
            }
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
});
