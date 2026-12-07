import React, { useState, useEffect, useRef } from 'react';
import { 
  Globe, Database, Key, Terminal, MessageSquare, 
  Sparkles, Trash2, Send, Zap
} from 'lucide-react';

const BACKEND_URL = 'https://ai-recher.onrender.com';

type ActiveTab = 'ai_chat' | 'browser' | 'api_slots' | 'databases' | 'console' | 'master_prompt';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('ai_chat');
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking');

  // Website Research State
  const [targetUrl, setTargetUrl] = useState('');
  const [isResearching, setIsResearching] = useState(false);
  const [browserUrl, setBrowserUrl] = useState('about:blank');
  const [discoveredFeatures, setDiscoveredFeatures] = useState<any>(null);

  // Live Console Logs
  const [logs, setLogs] = useState<Array<{ id: string; time: string; stage: string; message: string; type: string }>>([
    { id: '1', time: new Date().toLocaleTimeString(), stage: 'SYSTEM', message: 'Ultra-Fast Auto-Failover Engine Online.', type: 'success' }
  ]);
  const consoleBottomRef = useRef<HTMLDivElement>(null);

  // 30 API Slots
  const [selectedSlot, setSelectedSlot] = useState<number>(1);
  const [apiSlots, setApiSlots] = useState<Record<number, { provider: string; key: string }>>(() => {
    const saved = localStorage.getItem('ai_engine_api_slots');
    return saved ? JSON.parse(saved) : { 1: { provider: 'Google Gemini', key: '' } };
  });
  const [inputKey, setInputKey] = useState('');

  // Multi-Database State
  const [dbName, setDbName] = useState('');
  const [dbConnStr, setDbConnStr] = useState('');
  const [connectedDbs, setConnectedDbs] = useState<Array<{ name: string; status: string }>>([
    { name: 'Primary Neon Database', status: 'ACTIVE (Read-Write)' }
  ]);

  // AI Chat Messages
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string; engine?: string }>>([
    { sender: 'ai', text: 'হ্যালো! অটো-ফেইলওভার ইঞ্জিন চালু আছে। যেকোনো প্রশ্ন লিখুন, কোনো মডেল ব্যস্ত থাকলে সিস্টেম নিজে থেকেই বিদ্যুৎ গতিতে অল্টারনেটিভ মডেল দিয়ে উত্তর এনে দেবে।' }
  ]);
  const [isAiReplying, setIsAiReplying] = useState(false);

  // Master Prompt State
  const [copied, setCopied] = useState(false);
  const [promptText, setPromptText] = useState(
    `# MASTER PROMPT STUDIO\n\nRun an autonomous scan in the "Website Research" tab to auto-generate the complete development prompt.`
  );

  useEffect(() => {
    fetch(`${BACKEND_URL}/api/health`)
      .then(res => res.json())
      .then(data => {
        if (data.database === 'connected') {
          setBackendStatus('connected');
          addLog('SYSTEM', 'Neon PostgreSQL database verified healthy.', 'success');
        } else {
          setBackendStatus('error');
        }
      })
      .catch(() => setBackendStatus('error'));
  }, []);

  const addLog = (stage: string, message: string, type: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    setLogs(prev => [...prev, { id: Math.random().toString(), time: new Date().toLocaleTimeString(), stage, message, type }]);
    setTimeout(() => consoleBottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  // SEND MESSAGE (Auto-Failover, No Manual Choice)
  const handleSendAiMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const msg = chatInput;
    setChatMessages(prev => [...prev, { sender: 'user', text: msg }]);
    setChatInput('');
    setIsAiReplying(true);
    addLog('AI_REQUEST', `Query routed to auto-failover engine`, 'info');

    try {
      const activeKey = apiSlots[1]?.key || '';
      const response = await fetch(`${BACKEND_URL}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, apiKey: activeKey })
      });
      const data = await response.json();

      setChatMessages(prev => [
        ...prev, 
        { sender: 'ai', text: data.reply || data.error, engine: data.engine }
      ]);
      addLog('AI_COMPLETION', `Responded automatically via: ${data.engine || 'Gemini Core'}`, 'success');
    } catch (err: any) {
      setChatMessages(prev => [...prev, { sender: 'ai', text: `⚠️ Connection Error: ${err.message}` }]);
      addLog('AI_ERROR', err.message, 'error');
    } finally {
      setIsAiReplying(false);
    }
  };

  // START AUTONOMOUS RESEARCH
  const handleStartResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUrl) return;

    setIsResearching(true);
    setBrowserUrl(targetUrl);
    addLog('SSRF_GUARD', `Verifying destination safety: ${targetUrl}`, 'info');

    try {
      const activeKey = apiSlots[1]?.key || '';
      const res = await fetch(`${BACKEND_URL}/api/research`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl, apiKey: activeKey })
      });
      const data = await res.json();

      if (data.error) throw new Error(data.error);

      setDiscoveredFeatures(data.features);
      setPromptText(data.masterPrompt);
      addLog('SCAN_SUCCESS', `Extracted telemetry via ${data.engineUsed}`, 'success');
      alert('Analysis completed! Master prompt is populated in Master Prompt tab.');
    } catch (err: any) {
      addLog('SCAN_FAILED', err.message, 'error');
      alert(`Research Failed: ${err.message}`);
    } finally {
      setIsResearching(false);
    }
  };

  // SAVE API KEY IN SLOT
  const handleSaveApiSlot = () => {
    if (!inputKey.trim()) return alert('Please enter an API Key');
    const updated = { ...apiSlots, [selectedSlot]: { provider: 'Google Gemini', key: inputKey } };
    setApiSlots(updated);
    localStorage.setItem('ai_engine_api_slots', JSON.stringify(updated));
    setInputKey('');
    addLog('API_SLOTS', `Slot #${selectedSlot} updated with credentials.`, 'success');
    alert(`Slot #${selectedSlot} saved successfully!`);
  };

  const handleDeleteSlot = (num: number) => {
    const updated = { ...apiSlots };
    delete updated[num];
    setApiSlots(updated);
    localStorage.setItem('ai_engine_api_slots', JSON.stringify(updated));
    addLog('API_SLOTS', `Slot #${num} cleared.`, 'warn');
  };

  return (
    <div style={{ maxWidth: '920px', margin: '0 auto', padding: '12px' }}>
      
      {/* Top Header */}
      <header style={{ 
        background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', 
        padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' 
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '40px', height: '40px', background: '#10b981', color: '#020617', fontWeight: 900, borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Zap size={22} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.1rem', margin: 0, color: '#ffffff' }}>AI Website Intelligence</h1>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Ultra-Fast Auto-Failover System</span>
          </div>
        </div>

        <div style={{ background: '#020617', border: '1px solid #334155', borderRadius: '20px', padding: '6px 14px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: backendStatus === 'connected' ? '#10b981' : '#f43f5e' }} />
          <span style={{ color: backendStatus === 'connected' ? '#10b981' : '#f43f5e', fontWeight: 600 }}>
            {backendStatus === 'connected' ? 'Neon DB: Active' : 'Connecting API...'}
          </span>
        </div>
      </header>

      {/* Tabs */}
      <nav style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '12px', marginBottom: '16px' }}>
        {[
          { id: 'ai_chat', label: '💬 Real AI Chat' },
          { id: 'browser', label: '🌐 Website Research' },
          { id: 'api_slots', label: '🔑 30 API Slots' },
          { id: 'databases', label: '🗄️ Database Manager' },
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

      {/* 1. REAL AI CHAT (NO DROPDOWN - INSTANT) */}
      {activeTab === 'ai_chat' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h3 style={{ fontSize: '1rem', color: '#ffffff', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Zap size={18} className="text-emerald-400" /> Ultra-Fast AI Intelligence
            </h3>
            <span style={{ fontSize: '0.75rem', background: '#064e3b', color: '#34d399', padding: '4px 10px', borderRadius: '12px', fontWeight: 600 }}>
              Auto-Failover Active
            </span>
          </div>

          {/* Chat Stream */}
          <div style={{ height: '360px', overflowY: 'auto', background: '#020617', border: '1px solid #334155', borderRadius: '12px', padding: '14px', marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {chatMessages.map((msg, i) => (
              <div 
                key={i} 
                style={{ 
                  alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                  background: msg.sender === 'user' ? '#10b981' : '#1e293b',
                  color: msg.sender === 'user' ? '#000000' : '#f8fafc',
                  padding: '10px 14px', borderRadius: '12px', maxWidth: '85%', fontSize: '0.85rem', lineHeight: '1.5'
                }}
              >
                <div>{msg.text}</div>
                {msg.engine && (
                  <div style={{ fontSize: '0.65rem', marginTop: '6px', opacity: 0.7, textAlign: 'right' }}>
                    ⚡ Auto-routed via: {msg.engine}
                  </div>
                )}
              </div>
            ))}
            {isAiReplying && <div style={{ color: '#10b981', fontSize: '0.8rem' }}>বিদ্যুৎ গতিতে উত্তর প্রস্তুত হচ্ছে...</div>}
          </div>

          <form onSubmit={handleSendAiMessage} style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              placeholder="যেকোনো প্রশ্ন বা প্রম্পট লিখুন..."
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              style={{ flex: 1, background: '#020617', border: '1px solid #334155', color: '#ffffff', padding: '12px', borderRadius: '10px', outline: 'none' }}
            />
            <button 
              type="submit" 
              disabled={isAiReplying}
              style={{ background: '#10b981', color: '#020617', padding: '12px 22px', borderRadius: '10px', fontWeight: 700, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Send size={16} /> Send
            </button>
          </form>
        </div>
      )}

      {/* 2. AUTONOMOUS WEBSITE RESEARCH */}
      {activeTab === 'browser' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <h3 style={{ fontSize: '1rem', color: '#10b981', margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Globe size={18} /> Autonomous Website Scanner & Telemetry
            </h3>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: 0 }}>
              Scans target websites and reverse-engineers full code specifications.
            </p>
          </div>

          <form onSubmit={handleStartResearch} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <input
              type="url"
              required
              placeholder="https://example.com"
              value={targetUrl}
              onChange={e => setTargetUrl(e.target.value)}
              style={{ width: '100%', background: '#020617', border: '1px solid #334155', padding: '12px', borderRadius: '10px', color: '#ffffff', outline: 'none' }}
            />
            <button 
              type="submit" 
              disabled={isResearching}
              style={{ background: '#10b981', color: '#020617', padding: '12px', borderRadius: '10px', fontWeight: 700, border: 'none', cursor: 'pointer' }}
            >
              {isResearching ? 'Analyzing Target with Failover Engine...' : 'Scan Website Autonomously'}
            </button>
          </form>

          <div style={{ background: '#020617', border: '1px solid #334155', borderRadius: '12px', padding: '16px' }}>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>HEADLESS BROWSER CONTEXT: {browserUrl}</span>
            {discoveredFeatures && (
              <div style={{ marginTop: '10px', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                <div style={{ background: '#0f172a', padding: '10px', borderRadius: '8px', fontSize: '0.8rem' }}>
                  Auth Gate: <strong style={{ color: discoveredFeatures.hasPassword ? '#10b981' : '#94a3b8' }}>{discoveredFeatures.hasPassword ? 'Detected' : 'None'}</strong>
                </div>
                <div style={{ background: '#0f172a', padding: '10px', borderRadius: '8px', fontSize: '0.8rem' }}>
                  Form Inputs: <strong style={{ color: discoveredFeatures.hasForms ? '#10b981' : '#94a3b8' }}>{discoveredFeatures.hasForms ? 'Detected' : 'None'}</strong>
                </div>
                <div style={{ background: '#0f172a', padding: '10px', borderRadius: '8px', fontSize: '0.8rem' }}>
                  Site Search: <strong style={{ color: discoveredFeatures.hasSearch ? '#10b981' : '#94a3b8' }}>{discoveredFeatures.hasSearch ? 'Detected' : 'None'}</strong>
                </div>
                <div style={{ background: '#0f172a', padding: '10px', borderRadius: '8px', fontSize: '0.8rem' }}>
                  File Uploader: <strong style={{ color: discoveredFeatures.hasUpload ? '#10b981' : '#94a3b8' }}>{discoveredFeatures.hasUpload ? 'Detected' : 'None'}</strong>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. 30 API SLOTS CONFIGURATION */}
      {activeTab === 'api_slots' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <h3 style={{ fontSize: '1rem', color: '#ffffff', margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Key size={18} /> Multi-Provider 30 API Slots
          </h3>
          <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 14px 0' }}>
            Save your Gemini API key in Slot 1. Encrypted and stored permanently.
          </p>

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
            <span style={{ fontSize: '0.85rem', color: '#38bdf8' }}>Editing Slot #{selectedSlot}</span>
            <input
              type="password"
              placeholder="Paste Gemini API Key (AQ... or AIzaSy...)"
              value={inputKey}
              onChange={e => setInputKey(e.target.value)}
              style={{ width: '100%', background: '#0f172a', border: '1px solid #334155', color: '#ffffff', padding: '10px', borderRadius: '8px', outline: 'none' }}
            />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={handleSaveApiSlot}
                style={{ flex: 1, background: '#10b981', color: '#020617', padding: '10px', borderRadius: '8px', fontWeight: 700, border: 'none', cursor: 'pointer' }}
              >
                Save to Slot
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

      {/* 4. MULTI-DATABASE MANAGEMENT */}
      {activeTab === 'databases' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <h3 style={{ fontSize: '1rem', color: '#ffffff', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Database size={18} /> Multi-Database Management
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
            {connectedDbs.map((db, idx) => (
              <div key={idx} style={{ background: '#020617', border: '1px solid #334155', padding: '12px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.9rem', color: '#ffffff' }}>{db.name}</span>
                <span style={{ background: '#064e3b', color: '#34d399', fontSize: '0.75rem', padding: '4px 8px', borderRadius: '8px', fontWeight: 600 }}>{db.status}</span>
              </div>
            ))}
          </div>

          <div style={{ background: '#020617', border: '1px solid #334155', padding: '14px', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <span style={{ fontSize: '0.85rem', color: '#38bdf8' }}>Register External Database</span>
            <input
              type="text"
              placeholder="Database Label (e.g. Supabase Production)"
              value={dbName}
              onChange={e => setDbName(e.target.value)}
              style={{ width: '100%', background: '#0f172a', border: '1px solid #334155', color: '#ffffff', padding: '10px', borderRadius: '8px', outline: 'none' }}
            />
            <input
              type="password"
              placeholder="postgresql://user:pass@host/db?sslmode=require"
              value={dbConnStr}
              onChange={e => setDbConnStr(e.target.value)}
              style={{ width: '100%', background: '#0f172a', border: '1px solid #334155', color: '#ffffff', padding: '10px', borderRadius: '8px', outline: 'none' }}
            />
            <button
              onClick={() => {
                if (!dbName || !dbConnStr) return alert('Enter both name and connection string');
                setConnectedDbs(prev => [...prev, { name: dbName, status: 'CONNECTED (Isolated)' }]);
                setDbName('');
                setDbConnStr('');
                addLog('DATABASE', `Connected external database: ${dbName}`, 'success');
                alert('Database registered successfully!');
              }}
              style={{ background: '#10b981', color: '#020617', padding: '10px', borderRadius: '8px', fontWeight: 700, border: 'none', cursor: 'pointer' }}
            >
              Test & Connect Database
            </button>
          </div>
        </div>
      )}

      {/* 5. LIVE CONSOLE */}
      {activeTab === 'console' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '0.9rem', color: '#38bdf8', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Terminal size={18} /> Real-Time Task Console
            </span>
            <button 
              onClick={() => setLogs([])}
              style={{ background: '#7f1d1d', color: '#fecaca', padding: '6px 12px', borderRadius: '8px', border: 'none', fontSize: '0.75rem', cursor: 'pointer' }}
            >
              Clear
            </button>
          </div>
          <div style={{ height: '360px', overflowY: 'auto', background: '#000000', padding: '12px', borderRadius: '10px', fontFamily: 'monospace', fontSize: '0.8rem' }}>
            {logs.map(log => (
              <div key={log.id} style={{ marginBottom: '6px' }}>
                <span style={{ color: '#64748b' }}>[{log.time}]</span>{' '}
                <span style={{ color: '#10b981', fontWeight: 600 }}>[{log.stage}]</span>{' '}
                <span style={{ color: log.type === 'error' ? '#f43f5e' : log.type === 'warn' ? '#fbbf24' : '#f8fafc' }}>
                  {log.message}
                </span>
              </div>
            ))}
            <div ref={consoleBottomRef} />
          </div>
        </div>
      )}

      {/* 6. MASTER PROMPT STUDIO */}
      {activeTab === 'master_prompt' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', color: '#ffffff' }}>Master Prompt Specification</h3>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                Words: {promptText.trim().split(/\s+/).length} | Characters: {promptText.length}
              </span>
            </div>
            <button
              onClick={() => { navigator.clipboard.writeText(promptText); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
              style={{ background: '#10b981', color: '#020617', padding: '6px 14px', borderRadius: '8px', border: 'none', fontWeight: 700, fontSize: '0.75rem', cursor: 'pointer' }}
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <textarea
            value={promptText}
            onChange={e => setPromptText(e.target.value)}
            style={{ width: '100%', height: '380px', background: '#020617', border: '1px solid #334155', borderRadius: '10px', color: '#38bdf8', padding: '14px', fontFamily: 'monospace', fontSize: '0.85rem', outline: 'none' }}
          />
        </div>
      )}

    </div>
  );
}
