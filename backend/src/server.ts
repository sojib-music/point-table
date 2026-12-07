import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const BROWSERLESS_TOKEN = process.env.BROWSER_WORKER_TOKEN || '2VldA5QnJMzPzfF7bdd9b9e254b30bf1ce774490feb9a7712';
const BROWSERLESS_HOST = 'https://production-sfo.browserless.io';

const MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-4-carbon'
];

async function runGeminiWithFallback(apiKey: string, prompt: string) {
  const ai = new GoogleGenAI({ apiKey });
  let lastError: any = null;

  for (const model of MODELS) {
    try {
      const res = await ai.models.generateContent({ model, contents: prompt });
      if (res && res.text) return { text: res.text, modelUsed: model };
    } catch (err: any) {
      lastError = err;
    }
  }
  throw lastError || new Error('All failover models busy.');
}

// 1. Health Check
app.get('/api/health', async (req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (error: any) {
    res.status(500).json({ status: 'error', database: 'disconnected' });
  }
});

// 2. Real AI Chat
app.post('/api/ai/chat', async (req: Request, res: Response) => {
  try {
    const { message, apiKey } = req.body;
    const keyToUse = apiKey || process.env.GEMINI_API_KEY;
    if (!keyToUse) return res.status(400).json({ reply: 'API Key missing' });

    const result = await runGeminiWithFallback(keyToUse, message);
    res.json({ reply: result.text, engine: result.modelUsed });
  } catch (err: any) {
    res.status(500).json({ reply: `⚠️ Error: ${err.message}` });
  }
});

// 3. UNIVERSAL AUTONOMOUS AGENT RUN (Works on ANY Website)
app.post('/api/agent/start', async (req: Request, res: Response) => {
  try {
    const { startUrl } = req.body;

    if (!startUrl) {
      return res.status(400).json({ error: 'Please provide a valid website URL.' });
    }

    // Dynamically extract domain so robot stays locked to the given website
    let targetHostname = '';
    try {
      const parsed = new URL(startUrl);
      targetHostname = parsed.hostname;
    } catch {
      return res.status(400).json({ error: 'Invalid URL format. Example: https://example.com' });
    }

    const cleanDomain = targetHostname.replace(/^www\./, '');
    const allowedDomains = [cleanDomain, `www.${cleanDomain}`, targetHostname];

    // Universal 1-by-1 button-clicking instructions for Browserless AI
    const universalTask = `Explore ${startUrl} autonomously. 
1. Find all navigation links, menu bars, and interactive buttons.
2. Click on the buttons one by one (dropdowns, modals, popups, tabs, forms).
3. If a modal or popup opens, observe its content and safely close it.
4. Detect all interactive features (authentication, search, forms, tools, e-commerce, uploads).
5. Return a comprehensive summary of every single button clicked and every feature observed.`;

    const response = await fetch(`${BROWSERLESS_HOST}/agent/run?token=${BROWSERLESS_TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startUrl: startUrl,
        query: universalTask,
        allowedDomains: allowedDomains,
        maxSteps: 30
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: `Browserless Agent Error: ${errText}` });
    }

    const data = await response.json();
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 4. POLL STATUS
app.get('/api/agent/status/:runId', async (req: Request, res: Response) => {
  try {
    const { runId } = req.params;

    const response = await fetch(`${BROWSERLESS_HOST}/agent/run/${runId}?token=${BROWSERLESS_TOKEN}`);
    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: errText });
    }

    const result = await response.json();
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 5. UNIVERSAL MASTER PROMPT SYNTHESIZER
app.post('/api/agent/synthesize', async (req: Request, res: Response) => {
  try {
    const { url, actions, data, apiKey } = req.body;
    const keyToUse = apiKey || process.env.GEMINI_API_KEY;

    const prompt = `You are a Principal Software Architect reverse-engineering: ${url}
An autonomous AI browser robot physically visited this website in the cloud and clicked on buttons one by one:

VERIFIED ACTIONS EXECUTED:
${JSON.stringify(actions, null, 2)}

EXTRACTED DATA:
${JSON.stringify(data, null, 2)}

TASK:
Write an exhaustive, high-fidelity MASTER DEVELOPMENT PROMPT for this specific website.
Base your output STRICTLY on the real buttons and features verified above:
1. Executive Project Overview (Purpose, Target Users, Core Value).
2. Technology Stack (Frontend, Backend, Neon PostgreSQL, APIs).
3. Every Discovered Feature (with inputs, outputs, user journey).
4. Proposed Database Architecture (Prisma Schema with models for all verified data).
5. Backend REST API Endpoints.
6. Step-by-Step Implementation Roadmap.`;

    let masterPrompt = '';
    if (keyToUse) {
      const aiRes = await runGeminiWithFallback(keyToUse, prompt);
      masterPrompt = aiRes.text;
    } else {
      masterPrompt = `# BROWSERLESS AGENT COMPLETED FOR ${url}\nActions executed: ${actions?.length || 0}\n\nSummary:\n${JSON.stringify(data, null, 2)}`;
    }

    res.json({ masterPrompt });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/', (req: Request, res: Response) => {
  res.send('Universal Autonomous Browser Agent is Active');
});

app.listen(PORT, () => {
  console.log(`Server actively running on port ${PORT}`);
});
