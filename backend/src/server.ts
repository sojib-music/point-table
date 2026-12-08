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
app.use(express.json({ limit: '5mb' }));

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
      // Give up on a slow model after 90 seconds and try the next one
      let timer: any;
      const res = await Promise.race([
        ai.models.generateContent({ model, contents: prompt }),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`${model} timed out`)), 90000); })
      ]).finally(() => clearTimeout(timer));
      if (res && res.text) return { text: res.text, modelUsed: model };
    } catch (err: any) {
      lastError = err;
    }
  }
  throw lastError || new Error('All failover models busy.');
}

// LOGIN + FEATURE MATCHING HELPERS
const LOGIN_MARKER = 'LOGIN_REQUIRED';

const text = { type: 'string' };
const AUDIT_SCHEMA = {
  type: 'object',
  properties: {
    answer: text,
    loginStatus: { type: 'string', enum: ['success', 'failed', 'not_required'] },
    pages: {
      type: 'array',
      items: {
        type: 'object',
        properties: { url: text, visited: { type: 'boolean' } },
        required: ['url', 'visited']
      }
    },
    features: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          page: text, name: text, trigger: text, inputs: text, validation: text,
          behavior: text, output: text, backend: text,
          evidence: { type: 'string', enum: ['interacted', 'seen_only'] }
        },
        required: ['page', 'name', 'trigger', 'behavior', 'evidence']
      }
    },
    unvisited: { type: 'array', items: text }
  },
  required: ['answer', 'loginStatus', 'pages', 'features', 'unvisited']
};

const AUDIT_RULES = `

REPORTING AND SAFETY RULES:
- First list all pages you can discover, then visit them one by one.
- Add one "features" entry for each separate button, form, filter, or tool.
- Use evidence "interacted" only if you actually used it; otherwise "seen_only".
- Put every page or control you could not check in "unvisited".
- Never click anything that deletes, pays, purchases, sends, publishes, changes account settings, or logs out. Record it as "seen_only".
- Never include passwords, codes, or tokens in your report.
- Write every short progress step description in simple Bangla.`;

function readReport(data: any): any {
  let report = data?.data ?? data;
  if (report && !report.features && typeof report.answer === 'string') {
    try {
      report = JSON.parse(report.answer.replace(/```json|```/g, '').trim());
    } catch {
      return null;
    }
  }
  return Array.isArray(report?.features) && report.features.length ? report : null;
}

const TEST_MODE_RULES = `

TEST MODE (the account owner allows creating test data). This overrides the earlier rules only for creating and saving your own test data:
- First create one tournament named "TEST-ROBOT" (reuse it if it already exists), then add 2 teams, 2 players per team, and points for 1 match, all starting with "TEST-".
- Then open every view that needs this data and preview the design presets.
- Edit and save only items starting with "TEST-". Never touch other existing data.
- Deleting, paying, purchasing, sending, publishing, account settings, and logout remain forbidden.`;

// 1. Health Check
app.get('/api/health', async (req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (error: any) {
    res.status(500).json({ status: 'error', database: 'disconnected' });
  }
});

// SAVED HISTORY
app.get('/api/history', async (req: Request, res: Response) => {
  try {
    const items = await prisma.scanHistory.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(items);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/history/:id', async (req: Request, res: Response) => {
  try {
    await prisma.scanHistory.delete({ where: { id: String(req.params.id) } });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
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
    const { startUrl, authCredentials, profileName, authDomains, testMode } = req.body;

    if (!startUrl) return res.status(400).json({ error: 'Valid URL required.' });

    let targetHostname = '';
    try {
      targetHostname = new URL(startUrl).hostname;
    } catch {
      return res.status(400).json({ error: 'Invalid URL format.' });
    }

    const cleanDomain = targetHostname.replace(/^www\./, '');
    const allowedDomains = [cleanDomain, `www.${cleanDomain}`, targetHostname];
    // Extra login (SSO) domains, e.g. ["auth.example.com"]
    if (Array.isArray(authDomains)) {
      allowedDomains.push(...authDomains.filter((d: unknown): d is string => typeof d === 'string' && d.length > 0));
    }

    const hasEmail = Boolean(authCredentials?.email);
    const hasPassword = Boolean(authCredentials?.password);
    if (hasEmail !== hasPassword) {
      return res.status(400).json({ error: 'Both email and password are required for login.' });
    }

    let authInstructions = '';
    if (authCredentials && authCredentials.email && authCredentials.password) {
      authInstructions = `FIRST, IF A LOGIN SCREEN APPEARS: Enter "${authCredentials.email}" into the email/username field and "${authCredentials.password}" into the password field, then click the login button and wait to enter the logged-in dashboard.`;
    }
    if (hasEmail || profileName) {
      authInstructions += `\n${LOGIN_MARKER}: Confirm you are logged in (account menu, dashboard, or logout control visible) before exploring. If the password is rejected, do not retry it. If a successful session later resets to the login page, log in again (at most 2 more times). After login, move between pages by clicking menus and links rather than opening URLs directly. If an OTP, MFA, or CAPTCHA blocks you, request human help. Set loginStatus to "success" only after confirming; otherwise "failed".`;
    }

    // Exhaustive 1-by-1 Feature Audit Query
    
const cloneAuditTask = `You are an Expert Full-Stack Website Research Engineer.

Explore ${startUrl} completely and prepare a comprehensive technical research report for developing a new website with comparable functionality and user experience.

${authInstructions}

SYSTEMATIC 1-BY-1 EXPLORATION STEPS:

1. UI/UX AUDIT:
Analyze the website's general visual structure, dark/light theme, navigation, layout, typography, card patterns, header, sidebar, and mobile responsiveness.

The new implementation must use original branding, different colors, original styling, and independently designed UI components.

2. PAGE-BY-PAGE NAVIGATION:
Discover all accessible pages, routes, tabs, menus, and navigation links within the authorized website.

3. BUTTON-BY-BUTTON INTERACTION:
Inspect every safely accessible interactive button, dropdown, filter, modal trigger, and form.

Record:
- Feature name
- Button name/label
- Required input fields
- Validation rules
- Expected behavior
- Expected output
- Backend requirements

4. COMPLETE FEATURE INVENTORY:
Document every observable tool, calculator, table, user setting, upload/download flow, notification, dashboard component, and core functionality.

5. USER FLOW:
Document registration, login, navigation, dashboard usage, feature interactions, and other observable user journeys.

6. TECHNICAL REQUIREMENTS:
Identify observable architecture patterns, authentication behavior, API requirements, data relationships, and backend functionality.

7. ORIGINAL IMPLEMENTATION:
Preserve the researched general functionality and user workflows while independently implementing the website with original branding, colors, typography, layouts, and components.

Do not reproduce copyrighted text, images, logos, proprietary assets, or source code.

Do not claim inaccessible or unverified features as confirmed.

Return a deeply detailed, structured breakdown of every discovered page, button, workflow, and feature.

The goal is comprehensive functional research and an independently designed implementation.`;


    const response = await fetch(`${BROWSERLESS_HOST}/agent/run?token=${BROWSERLESS_TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startUrl: startUrl,
        query: cloneAuditTask + AUDIT_RULES + (testMode === true ? TEST_MODE_RULES : ''),
        allowedDomains: allowedDomains,
        maxSteps: 90, // Higher step limit to inspect every single tab & button
        timeout: 900000,
        onHumanNeeded: 'pause',
        profile: profileName || undefined,
        responseSchema: AUDIT_SCHEMA,
        replay: true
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

    const result: any = await response.json();

    // The query holds the password: never send it back to the client
    let loginRequired = false;
    for (const turn of result.turns || []) {
      if (turn.query?.includes(LOGIN_MARKER)) loginRequired = true;
      delete turn.query;
    }
    if (loginRequired && result.status === 'succeeded') {
      const report = readReport(result.data);
      if (report?.loginStatus !== 'success') {
        result.status = 'failed';
        result.error = 'Login could not be confirmed.';
        result.data = null;
        delete result.turns;
      }
    }

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// STOP RUN
app.delete('/api/agent/run/:runId', async (req: Request, res: Response) => {
  try {
    const runId = encodeURIComponent(String(req.params.runId));
    const response = await fetch(`${BROWSERLESS_HOST}/agent/run/${runId}?token=${BROWSERLESS_TOKEN}`, { method: 'DELETE' });
    if (!response.ok) return res.status(response.status).json({ error: await response.text() });
    res.json(await response.json());
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 5. FULL REBUILD / CLONE MASTER PROMPT SYNTHESIZER
app.post('/api/agent/synthesize', async (req: Request, res: Response) => {
  try {
    const { url, actions, data, apiKey } = req.body;
    const keyToUse = apiKey || process.env.GEMINI_API_KEY;

    const report = readReport(data);
    if (!report) return res.status(422).json({ error: 'No feature list found. Run the agent again.' });
    if (report.loginStatus === 'failed') return res.status(422).json({ error: 'Login failed. Run the agent again.' });
    const features: any[] = report.features.map((f: any, i: number) => ({ id: `F${String(i + 1).padStart(3, '0')}`, ...f }));

    
const rebuildPrompt = `You are a Principal AI Software Architect.

A user wants to build a completely original website based on the research of this reference platform:

REFERENCE WEBSITE:
${url}

Here is the real-world telemetry captured by our cloud browser research agent.

AGENT ACTIONS EXECUTED:
${JSON.stringify(actions, null, 2)}

DISCOVERED PAGES, UI/UX, BUTTONS & DATA:
${JSON.stringify(data, null, 2)}

YOUR MISSION:

Write an ultra-comprehensive, zero-ambiguity MASTER DEVELOPMENT PROMPT.

The new website must preserve all verified general features, functionality, workflows, and user requirements while using a completely original visual identity.

IMPORTANT DESIGN REQUIREMENTS:

- Use a different color palette.
- Create original branding.
- Use independently designed UI components.
- Use original typography and visual styling.
- Create a distinct layout and visual presentation.
- Preserve the researched general functionality.
- Do not reproduce copyrighted text, images, logos, or proprietary assets.

MANDATORY MASTER PROMPT SECTIONS:

1. PROJECT IDENTITY & CORE PURPOSE:
Define the project goal, target audience, features, and complete user journey.

2. UI/UX DESIGN SYSTEM:
Specify original color palette, typography, layout, header, sidebar, mobile navigation, cards, buttons, forms, and modal behavior.

3. COMPLETE PAGE-BY-PAGE ARCHITECTURE:
Document every discovered page, tab, route, and UI component.

4. FEATURE-BY-FEATURE SPECIFICATION:
List every verified button, form, tool, and interactive feature.

For each feature specify:
- Feature name
- Trigger/button
- Required input fields
- Validation
- Frontend behavior
- Backend action
- Expected output

5. DATABASE SCHEMA:
Design the required Prisma and PostgreSQL models, columns, relations, indexes, and enums.

6. BACKEND REST API:
Specify every required endpoint, HTTP method, request payload, authentication, and response structure.

7. AUTHENTICATION:
Define registration, login, password recovery, sessions, and role permissions where applicable.

8. RESPONSIVE FRONTEND:
Define desktop, tablet, and Android mobile layouts.

9. SECURITY:
Specify input validation, authorization, rate limiting, secure file handling, and API protection.

10. STEP-BY-STEP BUILD INSTRUCTIONS:
Provide a complete development sequence with frontend, backend, database, testing, and deployment.

CRITICAL REQUIREMENTS:

- Do not omit any verified feature.
- Do not replace detailed features with generic descriptions.
- Preserve comparable functionality and user workflows.
- Use a different original visual design.
- Do not invent unobserved features.
- Clearly label assumptions and recommendations.
- Every button must have a defined functional purpose.
- Every form must have validation.
- Every feature must have its required backend integration.

Generate a deeply detailed, professional MASTER DEVELOPMENT PROMPT that an AI coding tool can use to build the complete original website.`;

    const checklist = `

FEATURE CHECKLIST (specify every item and write its ID next to it; label "seen_only" behavior as an assumption):
${JSON.stringify(features, null, 2)}`;

    let masterPrompt = '';
    let engineUsed = 'none';
    if (keyToUse) {
      try {
        const aiRes = await runGeminiEngine(keyToUse, rebuildPrompt + checklist);
        masterPrompt = aiRes.text;
        engineUsed = aiRes.modelUsed;
      } catch (aiErr) {
        console.error('Blueprint AI failed, saving raw report:', aiErr);
      }
    }
    if (!masterPrompt) {
      masterPrompt = `# CLONE BLUEPRINT FOR ${url}\nActions executed: ${actions?.length || 0}\n\nDiscovered Telemetry:\n${JSON.stringify(data, null, 2)}`;
    }

    // Feature matching: any ID missing from the output is appended as is
    const missing = features.filter((f) => !new RegExp(`\\b${f.id}\\b`).test(masterPrompt));
    if (missing.length) {
      masterPrompt += `\n\n## ADDITIONAL REQUIRED FEATURES\n${JSON.stringify(missing, null, 2)}`;
    }
    const coverage = {
      total: features.length,
      matchedByAI: features.length - missing.length,
      appended: missing.map((f) => f.id),
      unvisited: report.unvisited || []
    };

    let saved = true;
    try {
      await prisma.scanHistory.create({
        data: { targetUrl: String(url), masterPrompt, actionsCount: actions?.length || 0, engineUsed }
      });
    } catch (dbErr) {
      saved = false;
      console.error('History save failed:', dbErr);
    }

    res.json({ masterPrompt, coverage, saved });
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
