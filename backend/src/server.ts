import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';
import dns from 'dns/promises';
import ipaddr from 'ipaddr.js';

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// SSRF Guard to protect against internal IP access
async function isSafeUrl(targetUrl: string): Promise<boolean> {
  const parsed = new URL(targetUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  
  const addresses = await dns.lookup(parsed.hostname, { all: true });
  for (const { address } of addresses) {
    const ip = ipaddr.parse(address);
    const range = ip.range();
    if (
      ['loopback', 'private', 'linkLocal', 'reserved', 'carrierGradeNat'].includes(range) || 
      address === '169.254.169.254'
    ) {
      return false;
    }
  }
  return true;
}

// Next-Gen Google Gemini 4 & 3.5 Models Fallback Hierarchy
const GEMINI_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-4-carbon',
  'gemini-decision-1'
];

async function callGeminiEngine(apiKey: string, promptText: string, preferredModel?: string) {
  const ai = new GoogleGenAI({ apiKey });
  
  // Arrange models prioritizing preferredModel if selected
  const modelsToTry = preferredModel 
    ? [preferredModel, ...GEMINI_MODELS.filter(m => m !== preferredModel)]
    : GEMINI_MODELS;

  let lastError: any = null;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model: model,
        contents: promptText
      });

      if (response && response.text) {
        return { text: response.text, modelUsed: model };
      }
    } catch (err: any) {
      lastError = err;
      console.warn(`[GEMINI FALLBACK] Model "${model}" failed: ${err.message}. Switching to next backup model...`);
    }
  }

  throw lastError || new Error('All Gemini next-gen models failed to generate response.');
}

// 1. Health Check & Neon DB Ping
app.get('/api/health', async (req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ 
      status: 'ok', 
      database: 'connected', 
      models: GEMINI_MODELS, 
      timestamp: new Date().toISOString() 
    });
  } catch (error: any) {
    res.status(500).json({ status: 'error', database: 'disconnected', message: error.message });
  }
});

// 2. Real AI Chat Endpoint (Supports Next-Gen Models)
app.post('/api/ai/chat', async (req: Request, res: Response) => {
  try {
    const { message, apiKey, model } = req.body;
    const activeKey = apiKey || process.env.GEMINI_API_KEY;

    if (!activeKey) {
      return res.status(400).json({
        error: 'NO_API_KEY',
        reply: '⚠️ কোনো Gemini API Key পাওয়া যায়নি! দয়া করে "30 API Slots" ট্যাবে গিয়ে আপনার আসল কী সেভ করুন।'
      });
    }

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }

    const result = await callGeminiEngine(activeKey, message, model);
    res.json({ reply: result.text, model: result.modelUsed });
  } catch (error: any) {
    console.error('Gemini Execution Error:', error);
    res.status(500).json({ reply: `⚠️ Gemini System Error: ${error.message || 'Please retry in a few moments.'}` });
  }
});

// 3. Autonomous Website Research & Master Prompt Generator
app.post('/api/research', async (req: Request, res: Response) => {
  try {
    const { url, apiKey, model } = req.body;
    if (!url) return res.status(400).json({ error: 'URL is required.' });

    const safe = await isSafeUrl(url).catch(() => false);
    if (!safe) {
      return res.status(400).json({ error: 'SSRF Guard Blocked: Access to private networks, loopback, or metadata endpoints is forbidden.' });
    }

    // Crawl public HTML structure
    const response = await fetch(url, { 
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Autonomous-Website-Intelligence-Engine/1.0)' } 
    });
    
    if (!response.ok) {
      return res.status(400).json({ error: `Target website returned HTTP ${response.status}: ${response.statusText}` });
    }

    const html = await response.text();

    const titleMatch = html.match(/<title[^>]*>(.*?)<\/title>/i);
    const pageTitle = titleMatch ? titleMatch[1].trim() : url;

    // Feature Recognition
    const hasForms = /<form/i.test(html);
    const hasPassword = /type=["']password["']/i.test(html);
    const hasSearch = /type=["']search["']|name=["']q["']/i.test(html);
    const hasUpload = /type=["']file["']/i.test(html);
    const hasTables = /<table/i.test(html);

    const activeKey = apiKey || process.env.GEMINI_API_KEY;
    let masterPrompt = '';
    let modelUsed = 'Fallback Rule Engine';

    if (activeKey) {
      const prompt = `Act as an Enterprise Full-Stack Architect. Analyze this reverse-engineered website telemetry and build an exhaustive, professional MASTER DEVELOPMENT PROMPT:
Target Website: ${url}
Document Title: ${pageTitle}
Observed Capabilities:
- Auth Gateway: ${hasPassword ? 'CONFIRMED' : 'NONE'}
- Form Inputs: ${hasForms ? 'CONFIRMED' : 'NONE'}
- Content Search: ${hasSearch ? 'CONFIRMED' : 'NONE'}
- File Ingestion: ${hasUpload ? 'CONFIRMED' : 'NONE'}
- Tabular Data: ${hasTables ? 'CONFIRMED' : 'NONE'}

Structure the output in clean Markdown with:
1. Executive Project Overview
2. Technology Stack (Frontend, Backend, Neon PostgreSQL DB, Auth)
3. Discovered Functional Modules
4. Proposed Database Schema
5. API Endpoints
6. Step-by-Step Implementation Roadmap.`;

      const aiRes = await callGeminiEngine(activeKey, prompt, model);
      masterPrompt = aiRes.text;
      modelUsed = aiRes.modelUsed;
    } else {
      masterPrompt = `# MASTER DEVELOPMENT PROMPT FOR ${url}\n\n## 1. Project Overview\nTarget URL: ${url}\nTitle: ${pageTitle}\n\n## 2. Detected Observables\n- Auth Gate: ${hasPassword ? 'Present' : 'Not Found'}\n- Form Elements: ${hasForms ? 'Present' : 'Not Found'}\n- Site Search: ${hasSearch ? 'Present' : 'Not Found'}\n- File Ingestion: ${hasUpload ? 'Present' : 'Not Found'}\n\n*(Save your Gemini API key in 30 API Slots to generate full architectural breakdown)*`;
    }

    res.json({
      title: pageTitle,
      url,
      features: { hasForms, hasPassword, hasSearch, hasUpload, hasTables },
      masterPrompt,
      modelUsed
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Root check
app.get('/', (req: Request, res: Response) => {
  res.send('AI Website Intelligence Engine Backend is Online.');
});

app.listen(PORT, () => {
  console.log(`Server actively running on port ${PORT}`);
});
