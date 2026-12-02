import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Please add your key in Settings > Secrets.');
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, engine: 'DELTA?!BOOM! GAME ENGINE' });
  });

  app.post('/api/ai-world', async (req: Request, res: Response) => {
    const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!rawPrompt) {
      res.status(400).json({ error: 'Please describe the voxel world or structure you want to create.' });
      return;
    }

    try {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Design a playable 3D voxel world blueprint for: "${rawPrompt}".
Return a compact JSON blueprint that builds recognizable voxel architecture and terrain in a block sandbox engine.
Allowed terrainPreset: "balanced" | "mountains" | "desert" | "snowy" | "archipelago".
Allowed weather: "clear" | "rain" | "snow".
Allowed structure type: "tower" | "cabin" | "pyramid" | "bridge" | "arch" | "platform" | "fortress" | "lamp_post".
Allowed blockMaterial: "stone" | "oak_planks" | "cobblestone" | "brick" | "sand" | "snow" | "glass" | "glowstone" | "obsidian" | "redstone_lamp".
Keep offsetX and offsetZ between -18 and 18, width between 3 and 9, height between 3 and 14, and generate 3 to 7 distinct structures that do not overlap badly.`,
        config: {
          systemInstruction:
            'You are the DELTA?!BOOM! GAME ENGINE voxel architect. Output clean, buildable voxel blueprints matching the schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              terrainPreset: { type: Type.STRING },
              weather: { type: Type.STRING },
              timeOfDay: { type: Type.NUMBER },
              gravity: { type: Type.NUMBER },
              structures: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    blockMaterial: { type: Type.STRING },
                    accentMaterial: { type: Type.STRING },
                    offsetX: { type: Type.INTEGER },
                    offsetZ: { type: Type.INTEGER },
                    width: { type: Type.INTEGER },
                    height: { type: Type.INTEGER },
                  },
                },
              },
            },
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty blueprint.' });
        return;
      }

      const blueprint = JSON.parse(rawText);
      res.json({ blueprint });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to generate AI world blueprint.';
      const status =
        message.includes('not configured')
          ? 400
          : message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')
            ? 403
            : message.includes('RESOURCE_EXHAUSTED')
              ? 429
              : 500;
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DELTA?!BOOM! STUDIOS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
