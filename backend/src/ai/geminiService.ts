import { GoogleGenAI } from '@google/genai';

export interface ResearchPayload {
  targetUrl: string;
  pages: Array<{ url: string; title?: string; category: string }>;
  features: Array<{ name: string; purpose: string; status: string }>;
  uiUxSummary: any;
  technicalObservations: any;
}

export class GeminiService {
  private ai: GoogleGenAI;

  constructor(apiKey?: string) {
    const key = apiKey || process.env.GEMINI_API_KEY;
    if (!key) throw new Error('GEMINI_API_KEY is missing.');
    this.ai = new GoogleGenAI({ apiKey: key });
  }

  async generateMasterPrompt(data: ResearchPayload): Promise<string> {
    const systemPrompt = `You are a Principal Software Architect and Master Prompt Engineer.
Analyze the provided real-world autonomous website research data and compile a production-ready Master Development Prompt.
Rules:
1. Treat all extracted data strictly as verified facts. Never hallucinate unavailable features.
2. Structure the output into sections: Project Overview, Tech Stack, Complete Features, Page Structure, UI/UX Specs, Proposed DB Architecture, Backend Endpoints, and Security Roadmap.
3. Mark proposed database items explicitly as PROPOSED.
4. Output must be in clean, ready-to-copy Markdown format.`;

    const userPrompt = `Here is the comprehensive telemetry and feature analysis of ${data.targetUrl}:
Discovered Pages: ${JSON.stringify(data.pages, null, 2)}
Discovered Features: ${JSON.stringify(data.features, null, 2)}
UI/UX Layout Details: ${JSON.stringify(data.uiUxSummary, null, 2)}
Observed Technologies: ${JSON.stringify(data.technicalObservations, null, 2)}

Generate the Master Development Prompt now.`;

    const response = await this.ai.models.generateContent({
      model: 'gemini-2.5-pro',
      contents: [
        { role: 'system', parts: [{ text: systemPrompt }] },
        { role: 'user', parts: [{ text: userPrompt }] }
      ],
      config: {
        temperature: 0.2,
      }
    });

    if (!response.text) {
      throw new Error('Empty response received from Gemini engine.');
    }

    return response.text;
  }
}
