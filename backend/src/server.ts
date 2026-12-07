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

// SSRF Protection
async function isSafeUrl(targetUrl: string): Promise<boolean> {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const addresses = await dns.lookup(parsed.hostname, { all: true });
    for (const { address } of addresses) {
      const ip = ipaddr.parse(address);
      if (['loopback', 'private', 'linkLocal', 'reserved'].includes(ip.range()) || address === '169.254.169.254') {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

// Auto Failover Hierarchy
const MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-4-carbon',
  'gemini-2.5-flash'
];

async function runGeminiWithFallback(apiKey: string, prompt: string) {
  const ai = new GoogleGenAI({ apiKey });
  let lastError: any = null;

  for (const model of MODELS) {
    try {
      const res = await ai.models.generateContent({ model, contents: prompt });
      if (res && res.text) {
        return { text: res.text, modelUsed: model };
      }
    } catch (err: any) {
      lastError = err;
      console.warn(`Model ${model} unavailable: ${err.message}. Routing to next model...`);
    }
  }
  throw lastError || new Error('All failover models currently busy.');
}

// 1. Health Check
app.get('/api/health', async (req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (error: any) {
    res.status(500).json({ status: 'error', database: 'disconnected', message: error.message });
  }
});

// 2. Real AI Chat with Auto Failover
app.post('/api/ai/chat', async (req: Request, res: Response) => {
  try {
    const { message, apiKey } = req.body;
    const keyToUse = apiKey || process.env.GEMINI_API_KEY;

    if (!keyToUse) {
      return res.status(400).json({ error: 'NO_API_KEY', reply: 'দয়া করে "30 API Slots" ট্যাবে আপনার Gemini Key সেভ করুন।' });
    }

    if (!message) {
      return res.status(400).json({ error: 'Message empty' });
    }

    const result = await runGeminiWithFallback(keyToUse, message);
    res.json({ reply: result.text, engine: result.modelUsed });
  } catch (err: any) {
    res.status(500).json({ reply: `⚠️ Error: ${err.message}` });
  }
});

// 3. Website Telemetry & Master Prompt
app.post('/api/research', async (req: Request, res: Response) => {
  try {
    const { url, apiKey } = req.body;
    if (!url) return res.status(400).json({ error: 'URL required' });

    const safe = await isSafeUrl(url);
    if (!safe) return res.status(400).json({ error: 'SSRF Blocked: Private destination.' });

    const response = await fetch(url);
    const html = await response.text();

    const titleMatch = html.match(/<title[^>]*>(.*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1] : url;

    const hasForms = html.includes('<form');
    const hasPassword = html.includes('type="password"') || html.includes("type='password'");
    const hasSearch = html.includes('type="search"') || html.includes('name="q"');
    const hasUpload = html.includes('type="file"');

    const keyToUse = apiKey || process.env.GEMINI_API_KEY;
    let masterPrompt = '';
    let engineUsed = 'Default Rules';

    if (keyToUse) {
      const prompt = `Create a Master Development Prompt in Markdown for ${url} (Title: ${title}). Detected: Forms=${hasForms}, Auth=${hasPassword}, Search=${hasSearch}, Uploads=${hasUpload}. Include Tech Stack, DB Schema, and Features.`;
      const aiRes = await runGeminiWithFallback(keyToUse, prompt);
      masterPrompt = aiRes.text;
      engineUsed = aiRes.modelUsed;
    } else {
      masterPrompt = `# MASTER PROMPT FOR ${url}\nTitle: ${title}\nForms: ${hasForms}\nAuth Gate: ${hasPassword}`;
    }

    res.json({
      title,
      url,
      features: { hasForms, hasPassword, hasSearch, hasUpload },
      masterPrompt,
      engineUsed
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/', (req: Request, res: Response) => {
  res.send('AI Website Intelligence Backend Running');
});

app.listen(PORT, () => {
  console.log(`Server online on port ${PORT}`);
});
