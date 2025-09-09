// 共通の型定義

// Google Docs/Slides ドキュメント情報
export interface DocumentInfo {
  title: string;
  type: 'document' | 'presentation' | 'unknown';
  url: string;
  documentId: string | null;
}

// レビュー結果
export interface ReviewItem {
  quote: string;
  suggestion: string;
  priority: 'high' | 'medium' | 'low';
  position?: DocumentPosition;
}

export interface ReviewResult {
  reviews: ReviewItem[];
  totalCount: number;
  timestamp: Date;
}

// ドキュメント内の位置情報
export interface DocumentPosition {
  paragraphIndex?: number;
  textOffset?: number;
  slideNumber?: number;
}

// 拡張機能の設定
export interface ExtensionSettings {
  geminiApiKey?: string;
  reviewCriteria?: string;
  isAuthenticated?: boolean;
  autoReview?: boolean;
  reviewLanguage?: 'ja' | 'en';
}

// メッセージ通信用の型
export interface MessageRequest {
  action: MessageAction;
  payload?: any;
}

export type MessageAction = 
  | 'authenticate'
  | 'getAuthToken'
  | 'reviewDocument'
  | 'saveSettings'
  | 'getDocumentInfo'
  | 'highlightText'
  | 'getSettings';

export interface MessageResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

// Google Docs API関連
export interface GoogleDocument {
  documentId: string;
  title: string;
  body: {
    content: DocumentElement[];
  };
}

export interface DocumentElement {
  paragraph?: {
    elements: TextRun[];
    paragraphStyle?: any;
  };
  table?: any;
  sectionBreak?: any;
}

export interface TextRun {
  textRun?: {
    content: string;
    textStyle?: any;
  };
}

// Gemini API関連
export interface GeminiRequest {
  contents: GeminiContent[];
  generationConfig?: {
    temperature?: number;
    maxOutputTokens?: number;
    topP?: number;
    topK?: number;
  };
}

export interface GeminiContent {
  parts: GeminiPart[];
  role?: 'user' | 'model';
}

export interface GeminiPart {
  text: string;
}

export interface GeminiResponse {
  candidates: GeminiCandidate[];
  promptFeedback?: any;
}

export interface GeminiCandidate {
  content: {
    parts: GeminiPart[];
    role: string;
  };
  finishReason: string;
  index: number;
  safetyRatings?: any[];
}

// OAuth関連
export interface AuthToken {
  token: string;
  expiresAt?: number;
}

// エラー型
export class ExtensionError extends Error {
  constructor(
    message: string,
    public code: ErrorCode,
    public details?: any
  ) {
    super(message);
    this.name = 'ExtensionError';
  }
}

export enum ErrorCode {
  AUTH_FAILED = 'AUTH_FAILED',
  API_ERROR = 'API_ERROR',
  DOCUMENT_NOT_FOUND = 'DOCUMENT_NOT_FOUND',
  INVALID_SETTINGS = 'INVALID_SETTINGS',
  NETWORK_ERROR = 'NETWORK_ERROR',
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR'
}