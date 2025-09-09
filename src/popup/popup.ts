// Popup UI のTypeScript

import { ExtensionSettings, MessageRequest, MessageResponse } from '../types';

interface PopupElements {
  authButton: HTMLButtonElement;
  authStatus: HTMLElement;
  authStatusText: HTMLElement;
  mainSection: HTMLElement;
  reviewButton: HTMLButtonElement;
  reviewStatus: HTMLElement;
  loadingSpinner: HTMLElement;
  reviewResult: HTMLElement;
  resultMessage: HTMLElement;
  saveSettingsButton: HTMLButtonElement;
  geminiApiKeyInput: HTMLInputElement;
  reviewCriteriaInput: HTMLTextAreaElement;
  documentType: HTMLElement;
  documentTitle: HTMLElement;
}

class PopupUI {
  private elements: PopupElements;
  private isAuthenticated: boolean = false;

  constructor() {
    this.elements = this.getElements();
    this.init();
  }

  private getElements(): PopupElements {
    const getElement = <T extends HTMLElement>(id: string): T => {
      const element = document.getElementById(id) as T;
      if (!element) {
        throw new Error(`Element with id "${id}" not found`);
      }
      return element;
    };

    return {
      authButton: getElement<HTMLButtonElement>('authButton'),
      authStatus: getElement('authStatus'),
      authStatusText: getElement('authStatusText'),
      mainSection: getElement('mainSection'),
      reviewButton: getElement<HTMLButtonElement>('reviewButton'),
      reviewStatus: getElement('reviewStatus'),
      loadingSpinner: getElement('loadingSpinner'),
      reviewResult: getElement('reviewResult'),
      resultMessage: getElement('resultMessage'),
      saveSettingsButton: getElement<HTMLButtonElement>('saveSettingsButton'),
      geminiApiKeyInput: getElement<HTMLInputElement>('geminiApiKey'),
      reviewCriteriaInput: getElement<HTMLTextAreaElement>('reviewCriteria'),
      documentType: getElement('documentType'),
      documentTitle: getElement('documentTitle')
    };
  }

  private async init(): Promise<void> {
    await this.loadSettings();
    await this.checkCurrentTab();
    this.setupEventListeners();
  }

  private async loadSettings(): Promise<void> {
    const settings = await chrome.storage.sync.get([
      'geminiApiKey',
      'reviewCriteria',
      'isAuthenticated'
    ]) as ExtensionSettings;
    
    if (settings.geminiApiKey) {
      this.elements.geminiApiKeyInput.value = settings.geminiApiKey;
    }
    
    if (settings.reviewCriteria) {
      this.elements.reviewCriteriaInput.value = settings.reviewCriteria;
    }

    if (settings.isAuthenticated) {
      this.showAuthenticatedState();
      await this.updateDocumentInfo();
    }
  }

  private async checkCurrentTab(): Promise<void> {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (tab.url && this.isGoogleDocsOrSlides(tab.url)) {
      this.elements.mainSection.style.display = 'block';
    }
  }

  private isGoogleDocsOrSlides(url: string): boolean {
    return url.includes('docs.google.com/document') || 
           url.includes('docs.google.com/presentation');
  }

  private setupEventListeners(): void {
    this.elements.authButton.addEventListener('click', () => this.handleAuth());
    this.elements.reviewButton.addEventListener('click', () => this.handleReview());
    this.elements.saveSettingsButton.addEventListener('click', () => this.handleSaveSettings());
  }

  private async handleAuth(): Promise<void> {
    this.setButtonState(this.elements.authButton, true, '認証中...');

    try {
      const response = await this.sendMessage({ action: 'authenticate' });
      
      if (response.success) {
        this.showAuthenticatedState();
        await chrome.storage.sync.set({ isAuthenticated: true });
        await this.updateDocumentInfo();
      } else {
        this.showError('認証に失敗しました: ' + response.error);
      }
    } catch (error: any) {
      this.showError('認証エラー: ' + error.message);
    } finally {
      this.setButtonState(this.elements.authButton, false, 
        this.isAuthenticated ? '再認証' : 'Googleアカウントでログイン');
    }
  }

  private async handleReview(): Promise<void> {
    this.setButtonState(this.elements.reviewButton, true);
    this.elements.reviewStatus.style.display = 'block';
    this.elements.loadingSpinner.style.display = 'flex';
    this.elements.reviewResult.style.display = 'none';

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab.url) {
        throw new Error('タブのURLを取得できませんでした');
      }

      const documentId = this.extractDocumentId(tab.url);
      if (!documentId) {
        throw new Error('ドキュメントIDを取得できませんでした');
      }

      // 保存されたレビュー基準を取得
      const settings = await chrome.storage.sync.get(['reviewCriteria']);
      const reviewCriteria = settings.reviewCriteria || '';

      const response = await this.sendMessage({
        action: 'reviewDocument',
        payload: { 
          documentId,
          reviewCriteria  // レビュー基準を含める
        }
      });

      if (response.success) {
        this.showSuccess(response.data?.message || 'レビューが完了しました');
      } else {
        this.showError('レビューに失敗しました: ' + response.error);
      }
    } catch (error: any) {
      this.showError('エラー: ' + error.message);
    } finally {
      this.setButtonState(this.elements.reviewButton, false);
      this.elements.loadingSpinner.style.display = 'none';
      this.elements.reviewResult.style.display = 'block';
    }
  }

  private async handleSaveSettings(): Promise<void> {
    const apiKey = this.elements.geminiApiKeyInput.value.trim();
    const criteria = this.elements.reviewCriteriaInput.value.trim();

    if (!apiKey) {
      this.showError('Gemini API Keyを入力してください');
      return;
    }

    this.setButtonState(this.elements.saveSettingsButton, true, '保存中...');

    try {
      const response = await this.sendMessage({
        action: 'saveSettings',
        payload: {
          geminiApiKey: apiKey,
          reviewCriteria: criteria
        }
      });

      if (response.success) {
        this.showSuccess('設定を保存しました');
      } else {
        this.showError('設定の保存に失敗しました');
      }
    } catch (error: any) {
      this.showError('エラー: ' + error.message);
    } finally {
      this.setButtonState(this.elements.saveSettingsButton, false, '設定を保存');
    }
  }

  private showAuthenticatedState(): void {
    this.isAuthenticated = true;
    this.elements.authStatus.classList.add('authenticated');
    this.elements.authStatusText.textContent = '認証済み';
    this.elements.authButton.textContent = '再認証';
    this.elements.mainSection.style.display = 'block';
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

  private async updateDocumentInfo(): Promise<void> {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab.url || !tab.title) return;

    if (tab.url.includes('docs.google.com/document')) {
      this.elements.documentType.textContent = 'ドキュメントタイプ: Google Docs';
    } else if (tab.url.includes('docs.google.com/presentation')) {
      this.elements.documentType.textContent = 'ドキュメントタイプ: Google Slides';
    }

    const title = tab.title
      .replace(' - Google ドキュメント', '')
      .replace(' - Google スライド', '');
    this.elements.documentTitle.textContent = `タイトル: ${title}`;
  }

  private showSuccess(message: string): void {
    this.elements.resultMessage.textContent = message;
    this.elements.resultMessage.classList.remove('error');
    
    setTimeout(() => {
      this.elements.reviewStatus.style.display = 'none';
    }, 3000);
  }

  private showError(message: string): void {
    this.elements.resultMessage.textContent = message;
    this.elements.resultMessage.classList.add('error');
  }

  private setButtonState(
    button: HTMLButtonElement,
    disabled: boolean,
    text?: string
  ): void {
    button.disabled = disabled;
    if (text) {
      button.textContent = text;
    }
  }

  private sendMessage(request: MessageRequest): Promise<MessageResponse> {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(request, (response: MessageResponse) => {
        if (chrome.runtime.lastError) {
          resolve({
            success: false,
            error: chrome.runtime.lastError.message || 'Unknown error'
          });
        } else {
          resolve(response || { success: false, error: 'No response' });
        }
      });
    });
  }
}

// DOMContentLoadedイベントで初期化
document.addEventListener('DOMContentLoaded', () => {
  new PopupUI();
});