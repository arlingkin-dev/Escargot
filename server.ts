import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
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

const SLIDE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    layout: {
      type: Type.STRING,
      enum: [
        'cover',
        'executive_summary',
        'metrics_grid',
        'two_column',
        'timeline_roadmap',
        'closing',
      ],
      description: 'Visual layout template for the slide.',
    },
    kicker: {
      type: Type.STRING,
      description: 'Short section label such as "01 · Executive Overview".',
    },
    title: {
      type: Type.STRING,
      description: 'Action-oriented slide headline (8-12 words max).',
    },
    subtitle: {
      type: Type.STRING,
      description: 'One concise supporting sentence or framing statement.',
    },
    bullets: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Up to 4 crisp bullet points for executive_summary, timeline_roadmap, or closing layouts.',
    },
    metrics: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          value: { type: Type.STRING },
          delta: { type: Type.STRING },
          context: { type: Type.STRING },
        },
        required: ['label', 'value', 'delta', 'context'],
      },
      description: '2 to 4 quantified metrics for metrics_grid or cover/closing callouts.',
    },
    columns: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          heading: { type: Type.STRING },
          points: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['heading', 'points'],
      },
      description: 'Exactly 2 columns when layout is two_column (e.g. Challenge vs Solution, or Delivered vs Next Quarter).',
    },
    callout: {
      type: Type.STRING,
      description: 'Single crisp takeaway or proof banner at the bottom of the slide.',
    },
    speakerNotes: {
      type: Type.STRING,
      description: '2-3 natural spoken sentences for the presenter.',
    },
  },
  required: [
    'layout',
    'kicker',
    'title',
    'subtitle',
    'bullets',
    'metrics',
    'columns',
    'callout',
    'speakerNotes',
  ],
};

const DECK_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    deckTitle: {
      type: Type.STRING,
      description: 'Refined presentation title.',
    },
    executiveThesis: {
      type: Type.STRING,
      description: 'One-sentence core narrative thread connecting the brief and metrics.',
    },
    slides: {
      type: Type.ARRAY,
      items: SLIDE_SCHEMA,
      description: 'Ordered array of slides starting with cover and ending with closing.',
    },
  },
  required: ['deckTitle', 'executiveThesis', 'slides'],
};

interface MetricBody {
  label?: string;
  value?: string;
  delta?: string;
  context?: string;
}

interface GenerateDeckBody {
  deckType?: 'pitch' | 'qbr';
  deckTitle?: string;
  companyName?: string;
  customerName?: string;
  timeframe?: string;
  productBrief?: string;
  keyGoals?: string;
  metrics?: MetricBody[];
  slideCount?: number;
}

interface RefineSlideBody {
  deckType?: 'pitch' | 'qbr';
  companyName?: string;
  customerName?: string;
  instruction?: string;
  slide?: Record<string, unknown>;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.post('/api/decks/generate', async (req: Request, res: Response) => {
    try {
      const body = req.body as GenerateDeckBody;
      const deckType = body.deckType === 'qbr' ? 'qbr' : 'pitch';
      const productBrief = (body.productBrief || '').trim();
      const companyName = (body.companyName || '').trim() || 'Our Company';
      const customerName = (body.customerName || '').trim() || (deckType === 'qbr' ? 'Enterprise Partner' : 'Prospective Customer');
      const timeframe = (body.timeframe || '').trim() || 'Q4 2026';
      const deckTitle = (body.deckTitle || '').trim() || (deckType === 'qbr' ? `${customerName} ${timeframe} Business Review` : `${companyName} Customer Pitch`);
      const keyGoals = (body.keyGoals || '').trim();
      const slideCount = Math.min(Math.max(Number(body.slideCount || 7), 5), 10);
      const metrics = Array.isArray(body.metrics)
        ? body.metrics.filter((m) => (m.label || '').trim() && (m.value || '').trim())
        : [];

      if (!productBrief || productBrief.length < 15) {
        res.status(400).json({
          error: 'Please provide a product brief (at least 15 characters) so the deck can be structured accurately.',
        });
        return;
      }

      const metricsText =
        metrics.length > 0
          ? metrics
              .map(
                (m, i) =>
                  `${i + 1}. ${m.label}: ${m.value}${m.delta ? ` (${m.delta})` : ''}${m.context ? ` — ${m.context}` : ''}`
              )
              .join('\n')
          : 'No explicit quantitative metrics supplied; keep numeric claims grounded in the brief without inventing unverified customer percentages.';

      const deckArcGuide =
        deckType === 'pitch'
          ? `Create a ${slideCount}-slide Customer Pitch deck with this narrative arc:
1. cover: Sharp value proposition headline tailored to ${customerName}
2. executive_summary: Customer pain points & market shift
3. two_column: Legacy Approach vs. ${companyName} Solution
4. metrics_grid: Proven Impact & Key Metrics (incorporate the exact provided metrics cleanly)
5. executive_summary or two_column: Core Capabilities & Architecture / Security
6. timeline_roadmap: 30-60-90 Day Deployment & Onboarding Plan
7. closing: Commercial Next Steps & Call to Action`
          : `Create a ${slideCount}-slide Quarterly Business Review (QBR) deck for ${customerName} (${timeframe}) with this narrative arc:
1. cover: ${customerName} x ${companyName} ${timeframe} Business Review
2. executive_summary: Quarter in Review & Executive Partnership Outcomes
3. metrics_grid: KPI Scorecard & Value Realized (incorporate every provided metric faithfully)
4. two_column: Key Wins Delivered vs. Friction Points & Resolutions
5. two_column: Adoption Depth & Expansion Opportunities
6. timeline_roadmap: Next Quarter Strategic Roadmap & Milestones
7. closing: Mutual Action Plan & Executive Alignment`;

      const prompt = `You are a senior enterprise B2B strategist crafting a crisp, boardroom-ready presentation.

Deck Type: ${deckType === 'qbr' ? 'Quarterly Business Review (QBR)' : 'Customer Pitch Deck'}
Title: ${deckTitle}
Presenter Company: ${companyName}
Target Customer / Account: ${customerName}
Timeframe: ${timeframe}
Desired Slide Count: ${slideCount}

Product / Partnership Brief:
${productBrief}

${keyGoals ? `Strategic Goals / Meeting Objectives:\n${keyGoals}\n` : ''}
Key Metrics Provided:
${metricsText}

${deckArcGuide}

Strict content rules:
- Use exact numbers and units from the provided Key Metrics; never fabricate contradictory numbers.
- Keep slide titles active and outcome-focused (under 12 words).
- Keep bullets concise (10-16 words max per bullet, max 4 bullets per slide) so they fit cleanly on 16:9 Google Slides without overflowing.
- For "metrics_grid" slides, provide 2 to 4 metric cards in "metrics" and leave "columns" empty.
- For "two_column" slides, provide exactly 2 items in "columns" (each with a short heading and 3-4 concise points).
- For "cover" slides, put presenter/customer/timeframe in subtitle and 1-2 headline stats in callout or metrics if appropriate.
- Always include natural, actionable presenter speakerNotes (2-3 sentences).
- Format kicker with editorial numbering like "01 · Overview", "02 · Impact Scorecard".`;

      const ai = createGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'Return strictly valid JSON matching the schema. Produce concise, executive-grade presentation copy with zero filler or buzzword fluff.',
          responseMimeType: 'application/json',
          responseSchema: DECK_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const rawText = (response.text || '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        deckTitle: string;
        executiveThesis: string;
        slides: Array<Record<string, unknown>>;
      };

      const normalizedSlides = (parsed.slides || []).map((slide, index) => ({
        id: `slide-${Date.now()}-${index + 1}`,
        slideNumber: index + 1,
        layout: (slide.layout as string) || 'executive_summary',
        kicker: String(slide.kicker || `0${index + 1} · Slide`),
        title: String(slide.title || 'Untitled Slide'),
        subtitle: String(slide.subtitle || ''),
        bullets: Array.isArray(slide.bullets) ? slide.bullets.map(String) : [],
        metrics: Array.isArray(slide.metrics)
          ? slide.metrics.map((m: Record<string, unknown>) => ({
              label: String(m.label || ''),
              value: String(m.value || ''),
              delta: String(m.delta || ''),
              context: String(m.context || ''),
            }))
          : [],
        columns: Array.isArray(slide.columns)
          ? slide.columns.slice(0, 2).map((c: Record<string, unknown>) => ({
              heading: String(c.heading || ''),
              points: Array.isArray(c.points) ? c.points.map(String) : [],
            }))
          : [],
        callout: String(slide.callout || ''),
        speakerNotes: String(slide.speakerNotes || ''),
      }));

      res.json({
        deckTitle: parsed.deckTitle || deckTitle,
        executiveThesis: parsed.executiveThesis || '',
        slides: normalizedSlides,
      });
    } catch (err: unknown) {
      console.error('Error generating deck:', err);
      const message = err instanceof Error ? err.message : 'Failed to generate presentation structure.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/decks/refine-slide', async (req: Request, res: Response) => {
    try {
      const body = req.body as RefineSlideBody;
      const instruction = (body.instruction || '').trim();
      const slide = body.slide;

      if (!instruction || !slide) {
        res.status(400).json({ error: 'Both slide content and a refinement instruction are required.' });
        return;
      }

      const ai = createGeminiClient();
      const prompt = `Refine this single ${body.deckType === 'qbr' ? 'QBR' : 'Customer Pitch'} slide for ${body.companyName || 'the company'} presenting to ${body.customerName || 'the customer'}.

Refinement instruction: ${instruction}

Current slide JSON:
${JSON.stringify(slide, null, 2)}

Keep text concise enough for a 16:9 Google Slides canvas without overflowing. Preserve factual numbers unless asked to adjust formatting.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: 'Return strictly valid JSON matching the slide schema.',
          responseMimeType: 'application/json',
          responseSchema: SLIDE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const rawText = (response.text || '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model returned an empty response during refinement.' });
        return;
      }

      const refined = JSON.parse(rawText) as Record<string, unknown>;
      res.json({ slide: refined });
    } catch (err: unknown) {
      console.error('Error refining slide:', err);
      const message = err instanceof Error ? err.message : 'Failed to refine slide.';
      res.status(500).json({ error: message });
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
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
