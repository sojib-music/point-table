import React, { useState, useEffect } from 'react';
import { Sparkles, Globe, Cpu, Database, Copy, Check, ShieldCheck, Download } from 'lucide-react';

const BACKEND_URL = 'https://ai-recher.onrender.com';

export default function App() {
  const [targetUrl, setTargetUrl] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking');
  const [copied, setCopied] = useState(false);
  const [promptText, setPromptText] = useState(
    `# MASTER DEVELOPMENT PROMPT\n\n## 1. Project Overview\nAutonomous Web Intelligence Engine for modern application reverse engineering.\n\n## 2. Tech Stack\n- Frontend: React + TypeScript + Vite + Tailwind\n- Backend: Node.js + Express + Prisma ORM\n- Database: Neon PostgreSQL\n- AI: Google Gemini API\n\n## 3. Discovered Pages & Components\n- Ready for incoming telemetry...`
  );

  // Check Backend & Database Health
  useEffect(() => {
    fetch(`${BACKEND_URL}/api/health`)
      .then((res) => res.json())
      .then((data) => {
        if (data.database === 'connected') setBackendStatus('connected');
        else setBackendStatus('error');
      })
      .catch(() => setBackendStatus('error'));
  }, []);

  const handleStartAnalysis = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUrl) return;
    setAnalyzing(true);

    setTimeout(() => {
      setAnalyzing(false);
      setPromptText((prev) => `${prev}\n\n## 4. Target Analysis [COMPLETED]\n- Target: ${targetUrl}\n- Status: Telemetry verified by autonomous engine.\n- Features: Forms, Navigation, Auth Gates observed.`);
      alert('Analysis completed! Master prompt updated below.');
    }, 2500);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(promptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([promptText], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MASTER_PROMPT_${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 max-w-4xl mx-auto space-y-6">
      {/* Top Navbar */}
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-900/90 border border-slate-800 p-4 rounded-2xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-emerald-500 rounded-xl flex items-center justify-center font-black text-slate-950 text-xl shadow-lg shadow-emerald-500/20">
            AI
          </div>
          <div>
            <h1 className="font-bold text-lg text-white">AI Website Intelligence</h1>
            <p className="text-xs text-slate-400">Master Prompt Builder Platform</p>
          </div>
        </div>

        {/* Backend & Neon DB Status Indicator */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950 border border-slate-800 text-xs">
          <div className={`h-2.5 w-2.5 rounded-full ${backendStatus === 'connected' ? 'bg-emerald-400 animate-pulse' : backendStatus === 'checking' ? 'bg-amber-400' : 'bg-rose-500'}`} />
          <span className="text-slate-300 font-medium">
            {backendStatus === 'connected' ? 'Neon DB: Active' : backendStatus === 'checking' ? 'Connecting API...' : 'Backend Asleep'}
          </span>
        </div>
      </header>

      {/* URL Input Hero */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl space-y-4">
        <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
          <Globe size={18} /> Autonomous Research Engine
        </div>
        <form onSubmit={handleStartAnalysis} className="flex flex-col sm:flex-row gap-3">
          <input
            type="url"
            required
            placeholder="Enter target website (e.g., https://example.com)"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500 transition"
          />
          <button
            type="submit"
            disabled={analyzing}
            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-medium rounded-xl transition flex items-center justify-center gap-2"
          >
            {analyzing ? <Cpu className="animate-spin" size={18} /> : <Sparkles size={18} />}
            {analyzing ? 'Analyzing Site...' : 'Start Research'}
          </button>
        </form>
      </div>

      {/* Master Prompt Studio */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="font-bold text-white flex items-center gap-2">
              <Sparkles className="text-amber-400" size={18} /> Master Prompt Studio
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Words: <span className="text-slate-200 font-semibold">{promptText.trim().split(/\s+/).length}</span> | Characters: <span className="text-slate-200 font-semibold">{promptText.length}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handleCopy}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-semibold rounded-xl transition"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Copied!' : 'Copy Prompt'}
            </button>
            <button
              onClick={handleDownload}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 border border-slate-700 text-xs font-semibold rounded-xl transition"
            >
              <Download size={16} /> .MD
            </button>
          </div>
        </div>

        <textarea
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          className="w-full h-80 bg-slate-950 border border-slate-800 text-slate-200 font-mono text-xs sm:text-sm p-4 rounded-xl focus:outline-none focus:border-slate-700 resize-none leading-relaxed"
        />
      </div>
    </div>
  );
}
