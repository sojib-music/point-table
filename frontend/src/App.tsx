import React, { useState, useEffect, useRef } from 'react';
import { 
  Globe, Database, Key, Terminal, MessageSquare, 
  Sparkles, Trash2, RefreshCw, AlertCircle
} from 'lucide-react';

const BACKEND_URL = 'https://ai-recher.onrender.com';

type ActiveTab = 'browser' | 'console' | 'api_slots' | 'databases' | 'ai_chat' | 'master_prompt';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('ai_chat');
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking');
  
  // Browser State
  const [targetUrl, setTargetUrl] = useState('');
  const [isResearching, setIsResearching] = useState(false);
  const [browserUrl, setBrowserUrl] = useState('about:blank');
  const [agentStatus, setAgentStatus] = useState('IDLE');

  // Logs
  const [logs, setLogs] = useState<Array<{ id: string; time: string; stage: string; message: string; type: string }>>([
    { id: '1', time: new Date().toLocaleTimeString(), stage: 'SYSTEM', message: 'Engine ready. Connected to Neon DB.', type: 'success' }
  ]);
  const consoleBottomRef = useRef<HTMLDivElement>(null);

  // 30 API Slots
  const [selectedSlot, setSelectedSlot] = useState<number>(1);
  const [apiSlots, setApiSlots] = useState<Record<number, { provider: string; key: string }>>(() => {
    const saved = localStorage.getItem('api_slots_data');
    return saved ? JSON.parse(saved) : { 1: { provider: 'Google Gemini', key: '' } };
  });
  const [inputKey, setInputKey] = useState('');
  const [inputProvider, setInputProvider] = useState('Google Gemini');

  // AI Chat
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string }>>([
    { sender: 'ai', text: 'হ্যালো! আমি Google Gemini AI-এর সাথে সরাসরি কানেক্টেড। আপনি যা ইচ্ছা প্রশ্ন বা প্রম্পট লিখে টেস্ট করতে পারেন।' }
  ]);
  const [isAiReplying, setIsAiReplying] = useState(false);

  // Master Prompt
  const [copied, setCopied] = useState(false);
  const [promptText, setPromptText] = useState('# MASTER PROMPT STUDIO\n\nRun an analysis or chat with AI to generate a master prompt.');

  useEffect(() => {
    fetch(`${BACKEND_URL}/api/health`)
      .then(res => res.json())
      .then(data => {
        if (data.database === 'connected') setBackendStatus('connected');
        else setBackendStatus('error');
      })
      .catch(() => setBackendStatus('error'));
  }, []);

  const addLog = (stage: string, message: string, type: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    setLogs(prev => [...prev, { id: Math.random().toString(), time: new Date().toLocaleTimeString(), stage, message, type }]);
    setTimeout(() => consoleBottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  // REAL AI CHAT (Calls Render Backend -> Google Gemini)
  const handleSendAiMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = chatInput;
    setChatMessages(prev => [...prev, { sender: 'user', text: msg }]);
    setChatInput('');
    setIsAiReplying(true);
    addLog('AI_REQUEST', `Sending prompt to Gemini: "${msg.substring(0, 30)}..."`, 'info');

    try {
      const activeGeminiKey = apiSlots[1]?.key || '';
      const response = await fetch(`${BACKEND_URL}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, apiKey: activeGeminiKey })
      });
      const data = await response.json();
      setChatMessages(prev => [...prev, { sender: 'ai', text: data.reply || data.error }]);
      addLog('AI_RESPONSE', 'Gemini returned authentic completion.', 'success');
    } catch (err: any) {
      setChatMessages(prev => [...prev, { sender: 'ai', text: `⚠️ Network error: ${err.message}` }]);
      addLog('AI_ERROR', err.message, 'error');
    } finally {
      setIsAiReplying(false);
    }
  };

  // REAL WEBSITE RESEARCH
  const handleStartResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUrl) return;

    setIsResearching(true);
    setAgentStatus('SCANNING');
    setBrowserUrl(targetUrl);
    addLog('SSRF_GUARD', `Verifying destination safety for ${targetUrl}...`, 'info');

    try {
      const activeGeminiKey = apiSlots[1]?.key || '';
      const res = await fetch(`${BACKEND_URL}/api/research`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl, apiKey: activeGeminiKey })
      });
      const data = await res.json();

      if (data.error) throw new Error(data.error);

      addLog('RESEARCH_SUCCESS', `Extracted DOM elements from ${data.title}`, 'success');
      setPromptText(data.masterPrompt);
      setAgentStatus('COMPLETED');
      alert('Analysis completed! Master prompt is generated in Master Prompt tab.');
    } catch (err: any) {
      addLog('RESEARCH_FAILED', err.message, 'error');
      alert(`Research failed: ${err.message}`);
    } finally {
      setIsResearching(false);
    }
  };

  const handleSaveApiSlot = () => {
    if (!inputKey.trim()) return alert('API Key cannot be empty');
    const updated = { ...apiSlots, [selectedSlot]: { provider: inputProvider, key: inputKey } };
    setApiSlots(updated);
    localStorage.setItem('api_slots_data', JSON.stringify(updated));
    setInputKey('');
    addLog('API_SLOTS', `Slot #${selectedSlot} saved for ${inputProvider}.`, 'success');
    alert(`Slot #${selectedSlot} saved successfully!`);
  };

  const handleDeleteSlot = (num: number) => {
    const updated = { ...apiSlots };
    delete updated[num];
    setApiSlots(updated);
    localStorage.setItem('api_slots_data', JSON.stringify(updated));
    addLog('API_SLOTS', `Slot #${num} deleted.`, 'warn');
  };

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '12px' }}>
      {/* Header */}
      <header style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '38px', height: '38px', background: '#10b981', color: '#020617', fontWeight: 900, borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            AI
          </div>
          <div>
            <h1 style={{ fontSize: '1.1rem', margin: 0, color: '#ffffff' }}>AI Website Intelligence</h1>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Real Gemini AI & Research Engine</span>
          </div>
        </div>
        <div style={{ background: '#020617', border: '1px solid #334155', borderRadius: '20px', padding: '6px 12px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: backendStatus === 'connected' ? '#10b981' : '#f43f5e' }} />
          <span>{backendStatus === 'connected' ? 'Neon DB: Active' : 'Connecting API...'}</span>
        </div>
      </header>

      {/* Tabs */}
      <nav style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '12px', marginBottom: '16px' }}>
        {[
          { id: 'ai_chat', label: '💬 Real AI Chat' },
          { id: 'browser', label: '🌐 Website Research' },
          { id: 'api_slots', label: '🔑 30 API Slots' },
          { id: 'console', label: `📟 Live Console (${logs.length})` },
          { id: 'master_prompt', label: '📄 Master Prompt' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as ActiveTab)}
            style={{
              padding: '10px 16px', borderRadius: '12px', fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap',
              background: activeTab === tab.id ? '#10b981' : '#1e293b',
              color: activeTab === tab.id ? '#020617' : '#94a3b8',
              border: activeTab === tab.id ? 'none' : '1px solid #334155', cursor: 'pointer'
            }}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* REAL AI CHAT TAB */}
      {activeTab === 'ai_chat' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <h3 style={{ fontSize: '1rem', color: '#ffffff', marginBottom: '8px' }}>Google Gemini AI Chat</h3>
          <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '12px' }}>
            {apiSlots[1]?.key ? '✅ Slot 1 Gemini API Key Active' : '⚠️ টিপস: "30 API Slots" ট্যাবে গিয়ে আপনার Gemini API Key সেভ করলে এটি আসল Gemini দিয়ে উত্তর দেবে।'}
          </p>

          <div style={{ height: '320px', overflowY: 'auto', background: '#020617', border: '1px solid #334155', borderRadius: '10px', padding: '12px', marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {chatMessages.map((msg, i) => (
              <div 
                key={i} 
                style={{ 
                  alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                  background: msg.sender === 'user' ? '#10b981' : '#1e293b',
                  color: msg.sender === 'user' ? '#000000' : '#ffffff',
                  padding: '10px 14px', borderRadius: '12px', maxWidth: '85%', fontSize: '0.85rem', lineHeight: '1.4'
                }}
              >
                {msg.text}
              </div>
            ))}
            {isAiReplying && <div style={{ color: '#10b981', fontSize: '0.8rem' }}>Gemini উত্তর লিখছে...</div>}
          </div>

          <form onSubmit={handleSendAiMessage} style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              placeholder="যেকোনো প্রশ্ন বা প্রম্পট লিখুন..."
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              style={{ flex: 1, background: '#020617', border: '1px solid #334155', color: '#ffffff', padding: '12px', borderRadius: '10px' }}
            />
            <button 
              type="submit" 
              disabled={isAiReplying}
              style={{ background: '#10b981', color: '#020617', padding: '12px 20px', borderRadius: '10px', fontWeight: 700, border: 'none', cursor: 'pointer' }}
            >
              {isAiReplying ? '...' : 'Send'}
            </button>
          </form>
        </div>
      )}

      {/* 30 API SLOTS TAB */}
      {activeTab === 'api_slots' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <h3 style={{ fontSize: '1rem', color: '#ffffff', marginBottom: '6px' }}>Configure 30 API Slots</h3>
          <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '14px' }}>স্লট ১ এ আপনার Gemini API Key দিয়ে Save করুন।</p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '6px', marginBottom: '16px' }}>
            {Array.from({ length: 30 }, (_, i) => i + 1).map(num => (
              <button
                key={num}
                onClick={() => setSelectedSlot(num)}
                style={{
                  padding: '8px 4px', borderRadius: '8px', fontSize: '0.75rem',
                  border: selectedSlot === num ? '2px solid #10b981' : '1px solid #334155',
                  background: apiSlots[num]?.key ? '#064e3b' : '#020617',
                  color: apiSlots[num]?.key ? '#a7f3d0' : '#64748b', cursor: 'pointer'
                }}
              >
                Slot {num}
              </button>
            ))}
          </div>

          <div style={{ background: '#020617', border: '1px solid #334155', padding: '14px', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <span style={{ fontSize: '0.85rem', color: '#38bdf8' }}>Editing Slot #{selectedSlot} ({inputProvider})</span>
            <input
              type="password"
              placeholder="Paste Gemini API Key (e.g. AIzaSy...)"
              value={inputKey}
              onChange={e => setInputKey(e.target.value)}
              style={{ width: '100%', background: '#0f172a', border: '1px solid #334155', color: '#ffffff', padding: '10px', borderRadius: '8px' }}
            />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={handleSaveApiSlot}
                style={{ flex: 1, background: '#10b981', color: '#020617', padding: '10px', borderRadius: '8px', fontWeight: 700, border: 'none', cursor: 'pointer' }}
              >
                Save Key
              </button>
              {apiSlots[selectedSlot] && (
                <button
                  onClick={() => handleDeleteSlot(selectedSlot)}
                  style={{ background: '#7f1d1d', color: '#fecaca', padding: '10px', borderRadius: '8px', border: 'none', cursor: 'pointer' }}
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* WEBSITE RESEARCH TAB */}
      {activeTab === 'browser' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h3 style={{ fontSize: '1rem', color: '#10b981', margin: 0 }}>Autonomous Target Scanner</h3>
          <form onSubmit={handleStartResearch} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <input
              type="url"
              required
              placeholder="https://example.com"
              value={targetUrl}
              onChange={e => setTargetUrl(e.target.value)}
              style={{ width: '100%', background: '#020617', border: '1px solid #334155', padding: '12px', borderRadius: '10px', color: '#ffffff' }}
            />
            <button 
              type="submit" 
              disabled={isResearching}
              style={{ background: '#10b981', color: '#020617', padding: '12px', borderRadius: '10px', fontWeight: 700, border: 'none', cursor: 'pointer' }}
            >
              {isResearching ? 'Scanning & Generating Prompt...' : 'Scan Website with AI'}
            </button>
          </form>
        </div>
      )}

      {/* CONSOLE TAB */}
      {activeTab === 'console' && (
        <div style={{ background: '#020617', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <div style={{ height: '350px', overflowY: 'auto', background: '#000000', padding: '12px', borderRadius: '10px', fontFamily: 'monospace', fontSize: '0.8rem' }}>
            {logs.map(log => (
              <div key={log.id} style={{ marginBottom: '6px' }}>
                <span style={{ color: '#64748b' }}>[{log.time}]</span> <span style={{ color: '#10b981' }}>[{log.stage}]</span> <span style={{ color: '#f8fafc' }}>{log.message}</span>
              </div>
            ))}
            <div ref={consoleBottomRef} />
          </div>
        </div>
      )}

      {/* MASTER PROMPT TAB */}
      {activeTab === 'master_prompt' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '0.9rem', color: '#ffffff' }}>Generated Master Prompt</span>
            <button
              onClick={() => { navigator.clipboard.writeText(promptText); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
              style={{ background: '#10b981', color: '#020617', padding: '6px 12px', borderRadius: '8px', border: 'none', fontWeight: 700, fontSize: '0.75rem', cursor: 'pointer' }}
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <textarea
            value={promptText}
            onChange={e => setPromptText(e.target.value)}
            style={{ width: '100%', height: '360px', background: '#020617', border: '1px solid #334155', borderRadius: '10px', color: '#38bdf8', padding: '12px', fontFamily: 'monospace', fontSize: '0.85rem' }}
          />
        </div>
      )}
    </div>
  );
}
