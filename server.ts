import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const KERALA_CAMERA_FEED_URL =
  'https://raw.githubusercontent.com/rameshvoltella/KeralaAICameraTracker/refs/heads/main/app/src/main/assets/ailocations.json';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.get('/api/app-info', (_req: Request, res: Response) => {
    const rawUrl = process.env.APP_URL?.trim() || null;
    const sharedUrl =
      rawUrl && rawUrl.includes('ais-dev-')
        ? rawUrl.replace('ais-dev-', 'ais-pre-')
        : rawUrl;
    res.json({
      appUrl: rawUrl,
      sharedUrl,
    });
  });

  app.get('/api/kerala-cameras', async (_req: Request, res: Response) => {
    try {
      const upstream = await fetch(KERALA_CAMERA_FEED_URL, {
        headers: { Accept: 'application/json' },
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: `Upstream dataset returned HTTP ${upstream.status}`,
          source: KERALA_CAMERA_FEED_URL,
        });
        return;
      }
      const data = await upstream.json();
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json({
        source: KERALA_CAMERA_FEED_URL,
        fetchedAt: new Date().toISOString(),
        records: data,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch Kerala AI camera dataset';
      res.status(502).json({ error: message, source: KERALA_CAMERA_FEED_URL });
    }
  });

  app.post('/api/vision/analyze', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { imageBase64?: unknown; mimeType?: unknown };
    const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : 'image/jpeg';

    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedMimes.has(mimeType)) {
      res.status(400).json({ error: 'Unsupported image format. Use JPEG, PNG, or WebP.' });
      return;
    }
    if (!rawBase64 || rawBase64.length > 9_000_000) {
      res.status(400).json({ error: 'Invalid or oversized image payload.' });
      return;
    }

    const cleanBase64 = rawBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text:
                'Analyze this forward road image from a motorcycle/scooter rider in India (especially Kerala). ' +
                'Identify visible Indian traffic road signs (Speed Limit, No Entry, School Zone, Sharp Turn, Speed Breaker, Railway Crossing, Stop, Give Way, Slippery Road, Road Work, Falling Rocks, Men at Work, Horn Prohibited, Overtaking Prohibited) ' +
                'and visible road hazards (potholes, waterlogging, flooded road, stalled vehicle, stray animals, gravel/sand, construction barriers, blind curve, oncoming traffic). ' +
                'Be strictly truthful: only report signs or hazards clearly visible in the image. If the image is indoors, dark, or shows no road signs or hazards, return an empty detections array and explain clearly.',
            },
          ],
        },
        config: {
          systemInstruction:
            'You are RIDER X AI Road Vision, a safety-critical Indian two-wheeler riding assistant. Never invent signs or hazards that are not visible in the frame. Keep meanings and recommended actions concise and practical for riders.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'Brief 1-sentence summary of what is visible in the frame.',
              },
              roadCondition: {
                type: Type.STRING,
                enum: ['clear', 'caution', 'hazardous'],
                description: 'Overall riding caution level based on visible detections.',
              },
              voiceReadout: {
                type: Type.STRING,
                description: 'Short spoken alert for a rider headset (max 20 words).',
              },
              detections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    category: { type: Type.STRING, enum: ['sign', 'hazard', 'traffic'] },
                    severity: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
                    meaning: { type: Type.STRING },
                    recommendedAction: { type: Type.STRING },
                  },
                  required: ['label', 'category', 'severity', 'meaning', 'recommendedAction'],
                },
              },
            },
            required: ['summary', 'roadCondition', 'voiceReadout', 'detections'],
          },
        },
      });

      const text = (response.text ?? '{}').trim();
      const parsed = JSON.parse(text);
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Vision analysis failed';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/copilot', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      query?: unknown;
      context?: Record<string, unknown>;
    };

    const query = typeof body.query === 'string' ? body.query.trim().slice(0, 500) : '';
    if (!query) {
      res.status(400).json({ error: 'Query text is required.' });
      return;
    }

    const context = body.context && typeof body.context === 'object' ? body.context : {};

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Rider voice/text command: "${query}"\nLive Rider Telemetry Context: ${JSON.stringify(context)}`,
        config: {
          systemInstruction:
            'You are RIDER X Voice Copilot for two-wheeler riders in India and Kerala. ' +
            'Classify the command into an actionable intent and give a brief, clear spoken reply (1-2 sentences, no markdown). ' +
            'Use ONLY the real telemetry values provided in context; if GPS or weather data is unavailable, say so honestly instead of guessing. ' +
            'Intents: navigate (extract destinationQuery), find_service (fuel/hospital/repair/restaurant/parking/police), ' +
            'check_speed, check_distance, check_weather, start_trip, stop_trip, show_cameras, switch_theme_mode (day/night/auto), quick_dial (extract contactQuery), general_info.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
              intent: {
                type: Type.STRING,
                enum: [
                  'navigate',
                  'find_service',
                  'check_speed',
                  'check_distance',
                  'check_weather',
                  'start_trip',
                  'stop_trip',
                  'show_cameras',
                  'switch_theme_mode',
                  'quick_dial',
                  'general_info',
                ],
              },
              destinationQuery: { type: Type.STRING },
              serviceCategory: {
                type: Type.STRING,
                enum: ['fuel', 'hospital', 'repair', 'restaurant', 'parking', 'police'],
              },
              themeMode: {
                type: Type.STRING,
                enum: ['day', 'night', 'auto'],
              },
              contactQuery: { type: Type.STRING },
            },
            required: ['reply', 'intent'],
          },
        },
      });

      const text = (response.text ?? '{}').trim();
      const parsed = JSON.parse(text);
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Copilot request failed';
      res.status(502).json({ error: message });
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
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`RIDER X server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RIDER X server:', err);
  process.exit(1);
});
