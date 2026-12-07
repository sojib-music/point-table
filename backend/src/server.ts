import express from 'express';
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

// SSRF Guard to prevent local/private network scanning
async function isSafeUrl(targetUrl: string): Promise<boolean> {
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
}

// 1. Health Check
app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected', timestamp: new Date() });
  } catch (error: any) {
    res.status(500).json({ status: 'error', database: 'disconnected', message: error.message });
  }
});

// 2. REAL GEMINI 3.5 AI CHAT ENDPOINT
app.post('/api/ai/chat', async (req, res) => {
  try {
    const { message, apiKey, model } = req.body;
    const activeKey = apiKey || process.env.GEMINI_API_KEY;
    const targetModel = model || 'gemini-3.5-flash-lite'; // Updated to 3.5

    if (!activeKey) {
      return res.status(400).json({
        error: 'NO_API_KEY',
        reply: '⚠️ কোনো Gemini API Key পাওয়া যায়নি! দয়া করে "30 API Slots" ট্যাবে আপনার আসল Gemini API Key বসিয়ে Save করুন।'
      });
    }

    const ai = new GoogleGenAI({ apiKey: activeKey });
    const response = await ai.models.generateContent({
      model: targetModel,
      contents: message
    });

    res.json({ reply: response.text });
  } catch (error: any) {
    console.error('Gemini error:', error);
    res.status(500).json({ reply: `⚠️ Gemini Error: ${error.message}` });
  }
});

// 3. REAL AUTONOMOUS WEBSITE RESEARCH & PROMPT GENERATOR
app.post('/api/research', async (req, res) => {
  try {
    const { url, apiKey, model } = req.body;
    if (!url) return res.status(400).json({ error: 'URL is required' });

    const safe = await isSafeUrl(url).catch(() => false);
    if (!safe) {
      return res.status(400).json({ error: 'SSRF Guard: Private, localhost or blocked destination.' });
    }

    const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 AI-Website-Intelligence-Engine/1.0' } });
    const html = await response.text();

    const titleMatch = html.match(/<title>(.*?)<\/title>/i);
    const pageTitle = titleMatch ? titleMatch[1] : url;

    const hasForms = /<form/i.test(html);
    const hasPassword = /type=["']password["']/i.test(html);
    const hasSearch = /type=["']search["']|name=["']q["']/i.test(html);

    const activeKey = apiKey || process.env.GEMINI_API_KEY;
    const targetModel = model || 'gemini-3.5-flash-lite'; // Updated to 3.5
    let masterPrompt = '';

    if (activeKey) {
      const ai = new GoogleGenAI({ apiKey: activeKey });
      const prompt = `Analyze this website telemetry and generate a Master Development Prompt in Markdown:
Target: ${url}
Title: ${pageTitle}
Detected Elements: Form=${hasForms}, Auth Gate=${hasPassword}, Search=${hasSearch}
Generate: Overview, Tech Stack, Components, Database Schema, and Development Steps.`;

      const aiRes = await ai.models.generateContent({
        model: targetModel,
        contents: prompt
      });
      masterPrompt = aiRes.text || '';
    } else {
      masterPrompt = `# MASTER DEVELOPMENT PROMPT FOR ${url}\n\n## 1. Overview\nTarget: ${url}\nTitle: ${pageTitle}\n\n## 2. Detected Features\n- Authentication Gate: ${hasPassword ? 'Detected' : 'None'}\n- Form Input Elements: ${hasForms ? 'Detected' : 'None'}\n- Site Search: ${hasSearch ? 'Detected' : 'None'}\n\n*(Note: Add Gemini Key to Slot 1 for full AI architecture breakdown)*`;
    }

    res.json({
      title: pageTitle,
      url,
      features: { hasForms, hasPassword, hasSearch },
      masterPrompt
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/', (req, res) => {
  res.send('AI Website Intelligence Engine API is Running...');
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
