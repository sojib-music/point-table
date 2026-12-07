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

// Deep Reasoning Priority for Master Blueprint Generation
const BLUEPRINT_MODELS = [
  'gemini-4-carbon',
  'gemini-3.5-flash',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite'
];

async function runGeminiEngine(apiKey: string, prompt: string) {
  const ai = new GoogleGenAI({ apiKey });
  let lastError: any = null;

  for (const model of BLUEPRINT_MODELS) {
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

    const result = await runGeminiEngine(keyToUse, message);
    res.json({ reply: result.text, engine: result.modelUsed });
  } catch (err: any) {
    res.status(500).json({ reply: `⚠️ Error: ${err.message}` });
  }
});

// 3. DEEP CLONE & FEATURE-BY-FEATURE EXPLORER AGENT
app.post('/api/agent/start', async (req: Request, res: Response) => {
  try {
    const { startUrl, authCredentials } = req.body;

    if (!startUrl) return res.status(400).json({ error: 'Valid URL required.' });

    let targetHostname = '';
    try {
      targetHostname = new URL(startUrl).hostname;
    } catch {
      return res.status(400).json({ error: 'Invalid URL format.' });
    }

    const cleanDomain = targetHostname.replace(/^www\./, '');
    const allowedDomains = [cleanDomain, `www.${cleanDomain}`, targetHostname];

    let authInstructions = '';
    if (authCredentials && authCredentials.email && authCredentials.password) {
      authInstructions = `FIRST, IF A LOGIN SCREEN APPEARS: Enter "${authCredentials.email}" into the email/username field and "${authCredentials.password}" into the password field, then click the login button and wait to enter the logged-in dashboard.`;
    }

    // Exhaustive 1-by-1 Feature Audit Query
    const cloneAuditTask = `You are an Expert Full-Stack Reverse Engineer. Explore ${startUrl} completely so we can build an EXACT IDENTICAL copy of this platform.
${authInstructions}

SYSTEMATIC 1-BY-1 EXPLORATION STEPS:
1. UI/UX AUDIT: Record the exact visual style (dark/light mode, primary accent colors, background colors, typography, card styles, navbar/sidebar structure).
2. PAGE-BY-PAGE NAVIGATION: Discover ALL pages, routes, tabs, and sidebar links. Visit each accessible page one by one.
3. BUTTON-BY-BUTTON INTERACTION: On every page, inspect EVERY interactive button, dropdown, filter, modal trigger, and form. Click safe buttons one by one and record:
   - Button name/label
   - Exact input fields required (if form/modal opens)
   - Exact behavior/output when triggered
4. COMPLETE FEATURE INVENTORY: Document every single tool, calculator, table, user setting, upload/download flow, notification, and core mechanism present on the site.
Return a deeply detailed, structured breakdown of every page, every button, and every feature.`;

    const response = await fetch(`${BROWSERLESS_HOST}/agent/run?token=${BROWSERLESS_TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startUrl: startUrl,
        query: cloneAuditTask,
        allowedDomains: allowedDomains,
        maxSteps: 40 // Higher step limit to inspect every single tab & button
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
    if (!response.ok) return res.status(response.status).json({ error: await response.text() });

    const result = await response.json();
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 5. FULL REBUILD / CLONE MASTER PROMPT SYNTHESIZER
app.post('/api/agent/synthesize', async (req: Request, res: Response) => {
  try {
    const { url, actions, data, apiKey } = req.body;
    const keyToUse = apiKey || process.env.GEMINI_API_KEY;

    const rebuildPrompt = `You are a Principal AI Software Architect. A user wants to BUILD AN EXACT SAME WEBSITE (100% feature parity) to: ${url}

Here is the real-world telemetry captured by our cloud browser robot while clicking through pages and buttons 1-by-1:

AGENT ACTIONS EXECUTED:
${JSON.stringify(actions, null, 2)}

DISCOVERED PAGES, UI/UX, BUTTONS & DATA:
${JSON.stringify(data, null, 2)}

YOUR MISSION:
Write an ultra-comprehensive, zero-ambiguity **MASTER REBUILD PROMPT** so that if a developer gives this prompt to an AI coding tool, it will build an EXACT CLONE of this website's functionality, flow, and UI/UX.

Structure the Master Prompt into these mandatory sections:
1. **Project Identity & Core Purpose**: Exact goal, target audience, and complete user journey.
2. **UI/UX Design System**: Color palette (exact observed theme), layout structure (header/sidebar/mobile nav), card components, modal behavior, and typography.
3. **Complete Page-by-Page Architecture**: Every single page/tab discovered, its URL route, and every UI component rendered on that page.
4. **1-by-1 Feature & Button Specification**: List EVERY SINGLE button, form, and interactive tool discovered. For each one specify: [Feature Name] -> [Trigger/Button] -> [Input Fields & Validation] -> [Expected Backend Action & Output].
5. **Exact Database Schema (Prisma / PostgreSQL)**: Every model, column, relation, and enum needed to store and serve all discovered features.
6. **Backend REST API Specification**: Every endpoint, HTTP method, request payload, and response structure.
7. **Step-by-Step Build Instructions**: Exact development sequence to recreate the entire site cleanly.

CRITICAL: Do NOT leave anything out or generalize. Cover every observed feature 1 by 1.`;

    let masterPrompt = '';
    if (keyToUse) {
      const aiRes = await runGeminiEngine(keyToUse, rebuildPrompt);
      masterPrompt = aiRes.text;
    } else {
      masterPrompt = `# CLONE BLUEPRINT FOR ${url}\nActions executed: ${actions?.length || 0}\n\nDiscovered Telemetry:\n${JSON.stringify(data, null, 2)}`;
    }

    res.json({ masterPrompt });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/', (req: Request, res: Response) => {
  res.send('Full Site Clone & Feature Blueprint Engine Active');
});

app.listen(PORT, () => {
  console.log(`Server actively running on port ${PORT}`);
});
