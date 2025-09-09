// 設定ファイル - APIエンドポイントやその他の設定を管理

export const CONFIG = {
  // APIエンドポイント
  API: {
    // Cloud Run APIのベースURL
    CLOUD_RUN_URL: 'http://localhost:8080',

    // 各エンドポイント
    ENDPOINTS: {
      REVIEW: '/api/review',
      HEALTH: '/health',
    },
  },

  // Google Workspace API設定
  GOOGLE_API: {
    DOCS_API_URL: 'https://docs.googleapis.com/v1',
    SLIDES_API_URL: 'https://slides.googleapis.com/v1',
    DRIVE_API_URL: 'https://www.googleapis.com/drive/v3',

    // OAuth スコープ
    SCOPES: [
      'https://www.googleapis.com/auth/documents.readonly',
      'https://www.googleapis.com/auth/presentations.readonly',
      'https://www.googleapis.com/auth/drive.file',
    ],
  },

  // レビュー設定
  REVIEW: {
    // レビューのタイムアウト時間（ミリ秒）
    TIMEOUT: 60000,

    // 最大リトライ回数
    MAX_RETRIES: 3,

    // デフォルトのレビュー基準
    DEFAULT_CRITERIA: {
      clarity: true,
      accuracy: true,
      consistency: true,
      structure: true,
    },
  },

  // Chrome Storage キー
  STORAGE_KEYS: {
    AUTH_TOKEN: 'authToken',
    IS_AUTHENTICATED: 'isAuthenticated',
    CLOUD_RUN_URL: 'cloudRunUrl',
    REVIEW_CRITERIA: 'reviewCriteria',
    USER_PREFERENCES: 'userPreferences',
  },
} as const;

export type ConfigType = typeof CONFIG;
