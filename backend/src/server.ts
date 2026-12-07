import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';
import { chromium, Browser, Page } from 'playwright';

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Auto Failover Hierarchy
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

// 2. REAL AI CHAT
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

// 3. AUTONOMOUS 1-BY-1 BUTTON CLICK & DEEP INSPECTOR VIA BROWSERLESS
app.post('/api/research', async (req: Request, res: Response) => {
  const { url, apiKey } = req.body;
  if (!url) return res.status(400).json({ error: 'URL required' });

  let browser: Browser | null = null;
  const inspectedActions: Array<{ buttonText: string; observedAction: string }> = [];

  try {
    const workerUrl = process.env.BROWSER_WORKER_URL || 'wss://production-sfo.browserless.io/chromium/playwright';
    const workerToken = process.env.BROWSER_WORKER_TOKEN;

    // Connect to Browserless Remote Chromium
    const endpoint = workerToken ? `${workerUrl}?token=${workerToken}` : workerUrl;
    browser = await chromium.connect(endpoint, { timeout: 30000 });

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1280, height: 800 }
    });

    const page: Page = await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const pageTitle = await page.title();

    // 1. Find all clickable buttons and navigation anchors
    const buttonElements = await page.$$('button, a[role="button"], nav a');
    const seenTexts = new Set<string>();

    // 2. Click buttons 1 by 1 and observe actions
    for (const btn of buttonElements.slice(0, 15)) {
      try {
        const text = (await btn.innerText()).trim();
        if (!text || seenTexts.has(text) || text.length > 30) continue;
        seenTexts.add(text);

        const currentUrlBefore = page.url();

        // Perform Real Click
        await btn.click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(600); // Wait for modal or transition

        const currentUrlAfter = page.url();

        // Check if modal or dialog popped up
        const hasDialog = await page.$('div[role="dialog"], .modal, .popup, [aria-modal="true"]');
        let actionDesc = 'Hover/Standard Component';

        if (hasDialog) {
          actionDesc = 'Opened interactive modal / overlay popup';
          // Close modal with Escape key
          await page.keyboard.press('Escape').catch(() => {});
        } else if (currentUrlAfter !== currentUrlBefore) {
          actionDesc = `Navigated internally to ${currentUrlAfter}`;
          await page.goBack().catch(() => {});
        }

        inspectedActions.push({
          buttonText: text,
          observedAction: actionDesc
        });
      } catch {
        // Continue to next button safely
      }
    }

    await context.close();
    await browser.close();

    // 3. Feed the REAL clicked observations into Gemini
    const keyToUse = apiKey || process.env.GEMINI_API_KEY;
    let masterPrompt = '';
    let engineUsed = 'Browserless Autonomous Bot';

    if (keyToUse) {
      const analysisPrompt = `You are a Principal Software Architect. An autonomous browser robot has just physically interacted with ${url} ("${pageTitle}") by clicking on its buttons one-by-one.

ACTUAL VERIFIED BUTTON CLICKS & OBSERVED BEHAVIOR:
${inspectedActions.map((a, i) => `${i + 1}. Button: "${a.buttonText}" -> Observed Action: ${a.observedAction}`).join('\n')}

TASK:
Write an exhaustive, enterprise-grade MASTER DEVELOPMENT PROMPT.
Since each button above was physically tested and verified:
1. Specify every discovered feature in detail (e.g. Lucky Spin, Tracking, Checkout, Warranty, etc.).
2. Write full Prisma DB models reflecting all tested features.
3. Define API endpoints for all verified actions.
4. Provide technical architecture and step-by-step implementation guide.`;

      const aiRes = await runGeminiWithFallback(keyToUse, analysisPrompt);
      masterPrompt = aiRes.text;
      engineUsed = aiRes.modelUsed;
    } else {
      masterPrompt = `# BROWSERLESS REAL-CLICK REPORT FOR ${url}\nTitle: ${pageTitle}\n\nInteracted Buttons:\n${inspectedActions.map(a => `- ${a.buttonText}: ${a.observedAction}`).join('\n')}`;
    }

    res.json({
      title: pageTitle,
      url,
      testedActions: inspectedActions,
      masterPrompt,
      engineUsed
    });
  } catch (err: any) {
    if (browser) await browser.close().catch(() => {});
    res.status(500).json({ error: `Browserless Robot Error: ${err.message}` });
  }
});

app.get('/', (req: Request, res: Response) => {
  res.send('Autonomous Browserless Intelligence Engine is Live');
});

app.listen(PORT, () => {
  console.log(`Server actively running on port ${PORT}`);
});
