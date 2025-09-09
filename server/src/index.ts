import { VertexAI } from '@google-cloud/vertexai';
import { serve } from '@hono/node-server';
import { google } from 'googleapis';
import { Hono } from 'hono';
import { cors } from 'hono/cors';

const app = new Hono();

// Vertex AI初期化（サービスアカウントは環境変数から自動取得）
const vertexAI = new VertexAI({
  project: process.env.GOOGLE_CLOUD_PROJECT || 'your-project-id',
  location: 'asia-northeast1',
});

const model = 'gemini-2.5-flash';

// CORS設定
app.use(
  '/*',
  cors({
    origin: (origin, c) => {
      // Chrome拡張機能、Google Docs/Slides、開発環境からのアクセスを許可
      if (!origin) return origin;
      if (origin.startsWith('chrome-extension://')) return origin;
      if (origin.includes('docs.google.com')) return origin;
      if (origin.includes('slides.google.com')) return origin;
      if (origin.includes('localhost')) return origin;
      return null;
    },
    credentials: true,
    allowHeaders: ['Content-Type', 'Authorization'],
    allowMethods: ['GET', 'POST', 'OPTIONS'],
  })
);

// ヘルスチェック
app.get('/health', (c) => {
  return c.json({ status: 'ok' });
});

// ドキュメントレビューエンドポイント（拡張機能から呼ばれる）
app.post('/api/review/document', async (c) => {
  try {
    // Authorizationヘッダーからトークンを取得
    const authHeader = c.req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return c.json({ error: 'Authorization header is required' }, 401);
    }
    const authToken = authHeader.substring(7); // "Bearer " の後のトークン部分を取得
    const { documentId, documentType, reviewCriteria } = await c.req.json();

    if (!documentId) {
      return c.json({ error: 'Document ID is required' }, 400);
    }

    // Google Docs APIクライアントを初期化
    const auth = new google.auth.OAuth2();
    auth.setCredentials({ access_token: authToken });

    const docs = google.docs({ version: 'v1', auth });
    const drive = google.drive({ version: 'v3', auth });

    // ドキュメント内容を取得
    const docResponse = await docs.documents.get({
      documentId: documentId,
    });

    if (!docResponse.data) {
      throw new Error('Failed to fetch document');
    }

    // テキストと位置情報を抽出
    const { text: content, textMap } = extractTextFromDocumentWithPositions(docResponse.data);

    if (!content || content.trim().length === 0) {
      return c.json({ error: 'No text content found in document' }, 400);
    }

    // Geminiでレビュー実行
    const generativeModel = vertexAI.preview.getGenerativeModel({
      model: model,
      generationConfig: {
        temperature: 0.4,
        topP: 0.95,
      },
    });

    const prompt = buildReviewPromptWithLines(content, 'docs', reviewCriteria);
    const result = await generativeModel.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    });

    const response = result.response;
    const reviewText = response.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!reviewText) {
      throw new Error('No review generated');
    }

    // レビュー結果をパース
    const reviewResults = parseReviewResultsWithContext(reviewText, content);
    // アンカー付きコメントをドキュメントに追加
    let addedComments = 0;
    const maxComments = Math.min(reviewResults.length, 5);

    for (let i = 0; i < maxComments; i++) {
      const review = reviewResults[i];

      try {
        // レビュー対象のテキストを特定
        let quotedText = review.quotedText || '';
        // quotedTextがない場合、contextから推測
        if (!quotedText && review.context) {
          quotedText = review.context.substring(0, 50); // 最大50文字
        }

        // コメントリクエストボディを構築
        // 通常のコメントとして作成し、引用テキストは本文に含める
        let commentContent = `🤖 AIレビュー [${review.type.toUpperCase()}]\n\n`;
        
        // 引用テキストがある場合は本文に含める
        if (quotedText) {
          commentContent += `📌 該当箇所: 「${quotedText}」\n\n`;
        }
        
        commentContent += `📝 指摘内容: ${review.message}\n\n💡 改善提案: ${review.suggestion}`;
        
        const commentBody: any = {
          content: commentContent,
        };

        const commentResponse = await drive.comments.create({
          fileId: documentId,
          fields: 'id,content,createdTime,author,quotedFileContent,anchor',
          requestBody: commentBody,
        });
        addedComments++;
      } catch (error: any) {
        console.error(`❌ コメント ${i + 1} の追加に失敗:`);
        console.error('エラー内容:', error.message || error);
        if (error.response) {
          console.error('APIレスポンス:', error.response.data);
        }
        console.error('詳細エラー情報:', JSON.stringify(error, null, 2));
      }
    }


    return c.json({
      success: true,
      reviewCount: reviewResults.length,
      addedComments,
      message: `${addedComments}件のレビューコメントを追加しました`,
    });
  } catch (error) {
    console.error('Document review error:', error);
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      500
    );
  }
});

// スライドレビューエンドポイント
app.post('/api/review/slides', async (c) => {
  try {
    // Authorizationヘッダーからトークンを取得
    const authHeader = c.req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return c.json({ error: 'Authorization header is required' }, 401);
    }
    const authToken = authHeader.substring(7);

    const { presentationId, reviewCriteria } = await c.req.json();

    if (!presentationId) {
      return c.json({ error: 'Presentation ID is required' }, 400);
    }

    // Google Slides APIクライアントを初期化
    const auth = new google.auth.OAuth2();
    auth.setCredentials({ access_token: authToken });

    const slides = google.slides({ version: 'v1', auth });
    const drive = google.drive({ version: 'v3', auth });

    // プレゼンテーション内容を取得
    const presentationResponse = await slides.presentations.get({
      presentationId: presentationId,
    });

    if (!presentationResponse.data) {
      throw new Error('Failed to fetch presentation');
    }

    // テキストを抽出
    const content = extractTextFromPresentation(presentationResponse.data);

    if (!content || content.trim().length === 0) {
      return c.json({ error: 'No text content found in presentation' }, 400);
    }

    // Geminiでレビュー実行
    const generativeModel = vertexAI.preview.getGenerativeModel({
      model: model,
      generationConfig: {
        maxOutputTokens: 2048,
        temperature: 0.4,
        topP: 0.95,
      },
    });

    const prompt = buildReviewPrompt(content, 'slides', reviewCriteria);
    const result = await generativeModel.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    });

    const response = result.response;
    const reviewText = response.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!reviewText) {
      throw new Error('No review generated');
    }

    // レビュー結果をパース
    const reviewResults = parseReviewResults(reviewText);

    // コメントをプレゼンテーションに追加
    let addedComments = 0;
    for (const review of reviewResults.slice(0, 5)) {
      // 最大5件
      try {
        await drive.comments.create({
          fileId: presentationId,
          fields: 'id,content,createdTime,author',
          requestBody: {
            content: `🤖 AIレビュー [${review.type.toUpperCase()}]\n\n📝 指摘内容: ${review.message}\n\n💡 改善提案: ${review.suggestion}`,
          },
        });
        addedComments++;
      } catch (error) {
        console.error('コメント追加エラー:', error);
        console.error('Error details:', JSON.stringify(error, null, 2));
      }
    }

    return c.json({
      success: true,
      reviewCount: reviewResults.length,
      addedComments,
      message: `${addedComments}件のレビューコメントを追加しました`,
    });
  } catch (error) {
    console.error('Slides review error:', error);
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      500
    );
  }
});

// 簡易レビューエンドポイント（拡張機能から直接呼ばれる）
app.post('/review', async (c) => {
  try {
    const { documentId, documentType } = await c.req.json();

    if (!documentId) {
      return c.json({ error: 'Document ID is required' }, 400);
    }

    // とりあえずモックレスポンスを返す（後で実装）
    return c.json({
      success: true,
      message: 'レビュー機能は準備中です',
      documentId,
      documentType,
      reviewCount: 0,
    });
  } catch (error) {
    console.error('Review error:', error);
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      500
    );
  }
});

// テキストのみのレビューエンドポイント（テスト用）
app.post('/api/review', async (c) => {
  try {
    const { content, type, instructions } = await c.req.json();

    if (!content) {
      return c.json({ error: 'Content is required' }, 400);
    }

    // Geminiモデルの取得
    const generativeModel = vertexAI.preview.getGenerativeModel({
      model: model,
      generationConfig: {
        maxOutputTokens: 2048,
        temperature: 0.4,
        topP: 0.95,
      },
    });

    // レビュープロンプトの構築
    const prompt = buildReviewPrompt(content, type, instructions);

    // Geminiでレビュー実行
    const result = await generativeModel.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    });

    const response = result.response;
    const reviewText = response.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!reviewText) {
      throw new Error('No review generated');
    }

    // レビュー結果をパース
    const reviewResults = parseReviewResults(reviewText);

    return c.json({
      success: true,
      results: reviewResults,
      rawResponse: reviewText,
    });
  } catch (error) {
    console.error('Review error:', error);
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      500
    );
  }
});

// Google Docsからテキストを抽出
function extractTextFromDocument(document: any): string {
  let text = '';

  if (document.body && document.body.content) {
    for (const element of document.body.content) {
      if (element.paragraph && element.paragraph.elements) {
        for (const textRun of element.paragraph.elements) {
          if (textRun.textRun && textRun.textRun.content) {
            text += textRun.textRun.content;
          }
        }
      }
    }
  }

  return text;
}

// Google Docsからテキストと位置情報を抽出
function extractTextFromDocumentWithPositions(document: any): { text: string; textMap: any[] } {
  let text = '';
  const textMap: any[] = [];
  let currentIndex = 0;

  if (document.body && document.body.content) {
    for (const element of document.body.content) {
      if (element.paragraph && element.paragraph.elements) {
        for (const textRun of element.paragraph.elements) {
          if (textRun.textRun && textRun.textRun.content) {
            const content = textRun.textRun.content;
            textMap.push({
              startIndex: currentIndex,
              endIndex: currentIndex + content.length,
              text: content,
              element: textRun,
            });
            text += content;
            currentIndex += content.length;
          }
        }
      }
    }
  }

  return { text, textMap };
}

// Google Slidesからテキストを抽出
function extractTextFromPresentation(presentation: any): string {
  let text = '';

  if (presentation.slides) {
    for (const slide of presentation.slides) {
      if (slide.pageElements) {
        for (const element of slide.pageElements) {
          if (element.shape && element.shape.text) {
            const textElements = element.shape.text.textElements;
            if (textElements) {
              for (const textElement of textElements) {
                if (textElement.textRun && textElement.textRun.content) {
                  text += textElement.textRun.content;
                }
              }
            }
          }
        }
      }
    }
  }

  return text;
}

// レビュープロンプトの構築
function buildReviewPrompt(content: string, type: string, instructions?: string): string {
  const basePrompt = `
あなたは経験豊富なドキュメントレビュアーです。
以下の${type === 'slides' ? 'プレゼンテーション' : 'ドキュメント'}をレビューし、改善点を指摘してください。

レビューの観点：
1. 文法・誤字脱字のチェック
2. 内容の明確性と一貫性
3. 構成と論理展開
4. 読みやすさと理解しやすさ
${instructions ? `\n追加指示：\n${instructions}` : ''}

レビュー結果は以下のJSON形式で返してください：
[
  {
    "type": "error" | "warning" | "suggestion",
    "line": 該当する行番号（概算）,
    "message": "具体的な指摘内容",
    "suggestion": "改善案"
  }
]

対象コンテンツ：
---
${content}
---
`;

  return basePrompt;
}

// コンテキスト付きレビュープロンプトの構築
function buildReviewPromptWithLines(content: string, type: string, instructions?: string): string {
  const basePrompt = `
あなたは経験豊富なドキュメントレビュアーです。
以下の${type === 'slides' ? 'プレゼンテーション' : 'ドキュメント'}をレビューし、改善点を指摘してください。

レビューの観点：
1. 文法・誤字脱字のチェック
2. 内容の明確性と一貫性
3. 構成と論理展開
4. 読みやすさと理解しやすさ
${instructions ? `\n追加指示：\n${instructions}` : ''}

レビュー結果は以下のJSON形式で返してください。各指摘に対して、該当箇所のテキストの一部（quotedText）を含めてください：
[
  {
    "type": "error" | "warning" | "suggestion",
    "quotedText": "指摘対象のテキスト（20-50文字程度）",
    "context": "前後の文脈を含む該当箇所のテキスト（オプション）",
    "message": "具体的な指摘内容",
    "suggestion": "改善案"
  }
]

対象コンテンツ：
---
${content}
---
`;

  return basePrompt;
}

// レビュー結果のパース
function parseReviewResults(reviewText: string): any[] {
  try {
    // JSONブロックを抽出
    const jsonMatch = reviewText.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }

    // フォールバック：構造化されていないテキストを返す
    return [
      {
        type: 'info',
        line: 0,
        message: reviewText,
        suggestion: '',
      },
    ];
  } catch (error) {
    console.error('Failed to parse review results:', error);
    return [
      {
        type: 'info',
        line: 0,
        message: reviewText,
        suggestion: '',
      },
    ];
  }
}

// コンテキスト付きレビュー結果のパース
function parseReviewResultsWithContext(reviewText: string, originalContent: string): any[] {
  try {
    // JSONブロックを抽出
    const jsonMatch = reviewText.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const results = JSON.parse(jsonMatch[0]);

      // 各結果にquotedTextが含まれているか確認
      return results.map((result: any) => {
        // quotedTextがない場合、messageから推測
        if (!result.quotedText && result.message) {
          // メッセージに引用符で囲まれたテキストがある場合、それを使用
          const quotedMatch = result.message.match(/[「『"']([^」』"']{10,50})[」』"']/);
          if (quotedMatch) {
            result.quotedText = quotedMatch[1];
          }
        }
        return result;
      });
    }

    // フォールバック：構造化されていないテキストを返す
    return [
      {
        type: 'info',
        quotedText: '',
        message: reviewText,
        suggestion: '',
      },
    ];
  } catch (error) {
    console.error('Failed to parse review results:', error);
    return [
      {
        type: 'info',
        quotedText: '',
        message: reviewText,
        suggestion: '',
      },
    ];
  }
}

const port = parseInt(process.env.PORT || '8080');

serve({
  fetch: app.fetch,
  port,
});

console.log(`Server is running on port ${port}`);
