import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
]);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw Object.assign(new Error('Gemini API key is not configured on the server.'), {
      statusCode: 500,
      code: 'MISSING_API_KEY',
    });
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyGeminiError(err: unknown): { status: number; message: string; code: string } {
  const errObj = err as { status?: number; statusCode?: number; message?: string; code?: string };
  const rawMsg = errObj?.message || 'Unexpected AI service error.';
  const upper = rawMsg.toUpperCase();

  if (errObj?.code === 'MISSING_API_KEY') {
    return {
      status: 500,
      code: 'MISSING_API_KEY',
      message: 'AI API key is missing. Add GEMINI_API_KEY in Settings > Secrets to analyze notes.',
    };
  }
  if (upper.includes('API_KEY_INVALID') || upper.includes('PERMISSION_DENIED') || errObj?.status === 403) {
    return {
      status: 403,
      code: 'INVALID_API_KEY',
      message: 'The configured Gemini API key was rejected. Please verify your key in Settings > Secrets.',
    };
  }
  if (upper.includes('RESOURCE_EXHAUSTED') || errObj?.status === 429) {
    return {
      status: 429,
      code: 'QUOTA_EXHAUSTED',
      message: 'AI rate limit reached right now. Wait a moment and tap Retry.',
    };
  }
  if (upper.includes('NETWORK') || upper.includes('ENOTFOUND') || upper.includes('FETCH FAILED')) {
    return {
      status: 503,
      code: 'NETWORK_ERROR',
      message: 'Could not reach the AI analysis service. Check your connection and retry.',
    };
  }
  return {
    status: errObj?.statusCode || 500,
    code: 'AI_GENERATION_FAILED',
    message: rawMsg,
  };
}

const flashcardGenerationSchema = {
  type: Type.OBJECT,
  properties: {
    isReadable: {
      type: Type.BOOLEAN,
      description: 'True if the uploaded image contains legible textbook, lecture, or handwritten study notes. False if blank, severely blurry, dark, or unreadable.',
    },
    unreadableReason: {
      type: Type.STRING,
      description: 'If isReadable is false, explain clearly why the image is unreadable and how to retake a clear photo. Empty string if readable.',
    },
    topic: {
      type: Type.STRING,
      description: 'Concise main document topic or chapter title extracted directly from the image (max 100 chars).',
    },
    subject: {
      type: Type.STRING,
      description: 'Broad academic subject (e.g., Biology, Chemistry, Computer Science, History, Mathematics, Physics, Economics).',
    },
    topicSummary: {
      type: Type.STRING,
      description: 'Two-sentence factual summary of the key concepts visible in the uploaded page.',
    },
    hasSufficientContent: {
      type: Type.BOOLEAN,
      description: 'True if the visible study material contains enough distinct facts/concepts for 20 reliable non-duplicate flashcards.',
    },
    insufficientSourceNote: {
      type: Type.STRING,
      description: 'If hasSufficientContent is false, state clearly why fewer than 20 cards were created without fabricating outside facts. Empty string if 20 cards were generated.',
    },
    flashcards: {
      type: Type.ARRAY,
      description: 'List of up to 20 high-quality flashcards strictly grounded in the uploaded image. Target exactly 20 when the source material supports 20 distinct non-repetitive cards.',
      items: {
        type: Type.OBJECT,
        properties: {
          question: {
            type: Type.STRING,
            description: 'Short, clear question or term for the card front. No duplicates.',
          },
          answer: {
            type: Type.STRING,
            description: 'Accurate, concise answer or explanation grounded in the uploaded image.',
          },
          category: {
            type: Type.STRING,
            description: 'Specific concept or sub-topic label from the notes.',
          },
          questionFormat: {
            type: Type.STRING,
            description: 'One of: Definition, Concept, Identification, Understanding, Application.',
          },
          difficulty: {
            type: Type.STRING,
            description: 'One of: Easy, Medium, Hard.',
          },
          uncertainTextNote: {
            type: Type.STRING,
            description: 'If handwriting or text in this section is partially unclear, describe the uncertain word/phrase without guessing. Empty string if clear.',
          },
        },
        required: ['question', 'answer', 'category', 'questionFormat', 'difficulty', 'uncertainTextNote'],
      },
    },
  },
  required: [
    'isReadable',
    'unreadableReason',
    'topic',
    'subject',
    'topicSummary',
    'hasSufficientContent',
    'insufficientSourceNote',
    'flashcards',
  ],
};

const singleCardSchema = {
  type: Type.OBJECT,
  properties: {
    question: { type: Type.STRING },
    answer: { type: Type.STRING },
    category: { type: Type.STRING },
    questionFormat: { type: Type.STRING },
    difficulty: { type: Type.STRING },
    uncertainTextNote: { type: Type.STRING },
  },
  required: ['question', 'answer', 'category', 'questionFormat', 'difficulty', 'uncertainTextNote'],
};

function sanitizeFormat(val: string): 'Definition' | 'Concept' | 'Identification' | 'Understanding' | 'Application' {
  const norm = (val || '').trim().toLowerCase();
  if (norm === 'definition') return 'Definition';
  if (norm === 'identification') return 'Identification';
  if (norm === 'understanding') return 'Understanding';
  if (norm === 'application') return 'Application';
  return 'Concept';
}

function sanitizeDifficulty(val: string): 'Easy' | 'Medium' | 'Hard' {
  const norm = (val || '').trim().toLowerCase();
  if (norm === 'easy') return 'Easy';
  if (norm === 'hard') return 'Hard';
  return 'Medium';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/flashcards/generate', async (req, res) => {
    try {
      const { imageBase64, mimeType, customSubject } = req.body ?? {};

      if (typeof imageBase64 !== 'string' || imageBase64.length < 100) {
        return res.status(400).json({
          error: 'No image data was provided. Please capture or upload a study photo first.',
          code: 'NO_IMAGE',
        });
      }

      const normalizedMime = typeof mimeType === 'string' ? mimeType.toLowerCase().trim() : 'image/jpeg';
      if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
        return res.status(400).json({
          error: 'Unsupported image format. Please use JPEG, PNG, or WebP.',
          code: 'INVALID_MIME',
        });
      }

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '').trim();
      if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
        return res.status(400).json({
          error: 'Invalid base64 image payload.',
          code: 'INVALID_IMAGE_DATA',
        });
      }

      const ai = getGeminiClient();

      const subjectHint =
        typeof customSubject === 'string' && customSubject.trim().length > 0
          ? `Student subject hint (verify against image): ${customSubject.trim().slice(0, 80)}.`
          : '';

      const prompt = [
        'Analyze this photographed study material (textbook page, lecture slide, printed sheet, or handwritten notes).',
        subjectHint,
        'Strict Rules:',
        '1. First check readability. If the image has no study text, is too blurry, dark, or unreadable, set isReadable=false, explain why in unreadableReason, and return an empty flashcards array.',
        '2. Base every flashcard ONLY on what is visibly written or illustrated in this image. Never invent outside facts.',
        '3. Target EXACTLY 20 distinct, non-duplicate flashcards covering main topic, definitions, concepts, facts, processes, diagrams, and examples visible on the page.',
        '4. If the page genuinely has too little visible material for 20 reliable non-repetitive flashcards, set hasSufficientContent=false, explain why in insufficientSourceNote, and return only the strictly grounded cards without fabricating content.',
        '5. Vary questionFormat across Definition, Concept, Identification, Understanding, and Application. Vary difficulty across Easy, Medium, and Hard.',
        '6. Preserve exact technical terms, formulas, and units from the image. Keep questions and answers concise and student-friendly.',
        '7. If any handwriting is unclear or ambiguous, note that uncertainty in uncertainTextNote instead of guessing.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime,
                data: cleanBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          systemInstruction:
            'You are Snap-to-Study AI, an expert academic flashcard extractor. Return strictly valid JSON matching the schema. Never fabricate facts absent from the image.',
          responseMimeType: 'application/json',
          responseSchema: flashcardGenerationSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'The AI returned an empty response. Please try again.',
          code: 'EMPTY_AI_RESPONSE',
        });
      }

      const parsed = JSON.parse(rawText);

      if (!parsed.isReadable) {
        return res.status(422).json({
          error:
            parsed.unreadableReason ||
            'This photo appears too blurry or dark to read reliably. Please retake the photo in brighter light.',
          code: 'UNREADABLE_IMAGE',
        });
      }

      const seenQuestions = new Set<string>();
      const normalizedCards = Array.isArray(parsed.flashcards)
        ? parsed.flashcards
            .filter((card: Record<string, unknown>) => {
              const q = String(card?.question ?? '').trim();
              const a = String(card?.answer ?? '').trim();
              if (!q || !a) return false;
              const key = q.toLowerCase();
              if (seenQuestions.has(key)) return false;
              seenQuestions.add(key);
              return true;
            })
            .slice(0, 20)
            .map((card: Record<string, unknown>, idx: number) => ({
              orderIndex: idx,
              question: String(card.question).trim().slice(0, 600),
              answer: String(card.answer).trim().slice(0, 1200),
              category: String(card.category || parsed.subject || 'Key Concept').trim().slice(0, 80),
              questionFormat: sanitizeFormat(String(card.questionFormat || 'Concept')),
              difficulty: sanitizeDifficulty(String(card.difficulty || 'Medium')),
              uncertainTextNote: String(card.uncertainTextNote || '').trim().slice(0, 300),
            }))
        : [];

      if (normalizedCards.length === 0) {
        return res.status(422).json({
          error:
            parsed.unreadableReason ||
            'Could not extract reliable study concepts from this image. Please capture a clearer page.',
          code: 'UNREADABLE_IMAGE',
        });
      }

      return res.json({
        topic: String(parsed.topic || 'Scanned Study Notes').trim().slice(0, 140),
        subject: String(parsed.subject || 'General Study').trim().slice(0, 80),
        topicSummary: String(parsed.topicSummary || '').trim().slice(0, 400),
        hasSufficientContent: Boolean(parsed.hasSufficientContent) && normalizedCards.length === 20,
        insufficientSourceNote:
          normalizedCards.length < 20
            ? String(
                parsed.insufficientSourceNote ||
                  `This page contained enough verified facts for ${normalizedCards.length} reliable flashcards without inventing outside material.`
              )
                .trim()
                .slice(0, 500)
            : '',
        flashcards: normalizedCards,
      });
    } catch (error) {
      console.error('Error in /api/flashcards/generate:', error);
      const classified = classifyGeminiError(error);
      return res.status(classified.status).json({
        error: classified.message,
        code: classified.code,
      });
    }
  });

  app.post('/api/flashcards/regenerate-card', async (req, res) => {
    try {
      const { imageBase64, mimeType, topic, existingQuestions, currentCard } = req.body ?? {};
      if (typeof topic !== 'string' || !topic.trim()) {
        return res.status(400).json({ error: 'Topic is required to regenerate a card.' });
      }

      const ai = getGeminiClient();
      const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];

      if (typeof imageBase64 === 'string' && imageBase64.length > 100) {
        const normalizedMime = typeof mimeType === 'string' ? mimeType.toLowerCase().trim() : 'image/jpeg';
        const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '').trim();
        if (ALLOWED_MIME_TYPES.has(normalizedMime) && /^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
          parts.push({
            inlineData: {
              mimeType: normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime,
              data: cleanBase64,
            },
          });
        }
      }

      const avoidList = Array.isArray(existingQuestions)
        ? existingQuestions.slice(0, 25).map((q) => `- ${String(q).slice(0, 140)}`).join('\n')
        : '';

      parts.push({
        text: [
          `Topic: ${topic.trim().slice(0, 140)}`,
          currentCard?.question ? `Replacing card: "${String(currentCard.question).slice(0, 200)}"` : '',
          avoidList ? `Do NOT duplicate these existing questions:\n${avoidList}` : '',
          'Create ONE fresh, concise, accurate replacement flashcard strictly grounded in the provided study image (or the topic context if no image was re-attached).',
        ]
          .filter(Boolean)
          .join('\n\n'),
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction:
            'You are Snap-to-Study AI. Return one replacement flashcard as valid JSON without duplicating existing questions.',
          responseMimeType: 'application/json',
          responseSchema: singleCardSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      const card = JSON.parse(rawText);

      return res.json({
        question: String(card.question || '').trim().slice(0, 600),
        answer: String(card.answer || '').trim().slice(0, 1200),
        category: String(card.category || 'Concept').trim().slice(0, 80),
        questionFormat: sanitizeFormat(String(card.questionFormat || 'Concept')),
        difficulty: sanitizeDifficulty(String(card.difficulty || 'Medium')),
        uncertainTextNote: String(card.uncertainTextNote || '').trim().slice(0, 300),
      });
    } catch (error) {
      console.error('Error in /api/flashcards/regenerate-card:', error);
      const classified = classifyGeminiError(error);
      return res.status(classified.status).json({
        error: classified.message,
        code: classified.code,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Snap-to-Study AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
