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
