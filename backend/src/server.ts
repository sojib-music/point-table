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

// 3. AUTONOMOUS AGENT RUN (With Auto-Login Assistance Support)
app.post('/api/agent/start', async (req: Request, res: Response) => {
  try {
    const { startUrl, authCredentials } = req.body;

    if (!startUrl) {
      return res.status(400).json({ error: 'Please provide a valid website URL.' });
    }

    let targetHostname = '';
    try {
      const parsed = new URL(startUrl);
      targetHostname = parsed.hostname;
    } catch {
      return res.status(400).json({ error: 'Invalid URL format.' });
    }

    const cleanDomain = targetHostname.replace(/^www\./, '');
    const allowedDomains = [cleanDomain, `www.${cleanDomain}`, targetHostname];

    // Dynamic Task: If credentials provided, log in first, then crawl inner dashboard!
    let dynamicTask = '';
    if (authCredentials && authCredentials.email && authCredentials.password) {
      dynamicTask = `Navigate to ${startUrl}. 
1. If redirected to /login.html or a login form, automatically type "${authCredentials.email}" into the email input field and "${authCredentials.password}" into the password field.
2. Click the submit/login button (e.g. button#b or button[type="submit"]).
3. Wait for authentication redirect into the private dashboard (e.g. /app/dashboard or main portal).
4. Once logged in, systematically explore all inner pages: tournament tables, esports point tables, leaderboards, player profiles, and user settings.
5. Click on buttons and tabs inside the dashboard and report an exhaustive breakdown of the internal platform.`;
    } else {
      dynamicTask = `Explore ${startUrl} autonomously. 
1. Find all navigation links, buttons, and portals.
2. Test buttons one by one (dropdowns, modals, forms).
3. If an auth gate is found, document the login/signup inputs.
4. Report an exhaustive summary of every discovered feature.`;
    }

    const response = await fetch(`${BROWSERLESS_HOST}/agent/run?token=${BROWSERLESS_TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startUrl: startUrl,
        query: dynamicTask,
        allowedDomains: allowedDomains,
        maxSteps: 35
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

// 5. MASTER PROMPT SYNTHESIZER
app.post('/api/agent/synthesize', async (req: Request, res: Response) => {
  try {
    const { url, actions, data, apiKey } = req.body;
    const keyToUse = apiKey || process.env.GEMINI_API_KEY;

    const prompt = `You are a Principal Software Architect reverse-engineering: ${url}
An autonomous AI browser robot successfully explored the site (and navigated past login gates if authenticated).

VERIFIED ACTIONS EXECUTED:
${JSON.stringify(actions, null, 2)}

EXTRACTED DATA:
${JSON.stringify(data, null, 2)}

TASK:
Write an exhaustive, high-fidelity MASTER DEVELOPMENT PROMPT.
Include ALL internal features discovered (Point tables, Tournaments, Authentication, Dashboards, Leaderboards):
1. Executive Project Overview.
2. Technology Stack (Frontend, Backend, Neon PostgreSQL, APIs).
3. Complete Page Structure (Authentication pages + Logged-in Dashboard pages).
4. Proposed Database Architecture (Prisma Schema with models for Users, Points, Tournaments, Teams, Sessions).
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
  res.send('Autonomous Browser Agent with Auto-Login Active');
});

app.listen(PORT, () => {
  console.log(`Server actively running on port ${PORT}`);
});
