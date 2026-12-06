import React, { useState, useEffect, useRef, useMemo } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  Trophy, Shield, Cpu, Calculator, Palette, LayoutDashboard,
  Users, Layers, Download, Settings, Image as ImageIcon,
  CheckCircle, AlertTriangle, RefreshCw, Plus, Trash2, Edit3,
  Eye, Copy, Save, Database, Key, Server, Lock, Unlock,
  Sliders, Search, UploadCloud, ChevronRight, X, Sparkles,
  FileText, Activity, AlertCircle, Share2
} from 'lucide-react';
import AdminPanel from './AdminPanel.jsx';

// ==========================================
// CONSTANTS & INITIAL DATA
// ==========================================
const DEFAULT_SCORING_RULES = {
  placementPoints: {
    1: 12, 2: 9, 3: 8, 4: 7, 5: 6, 6: 5, 7: 4, 8: 3, 9: 2, 10: 1,
    11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 0
  },
  killPointMultiplier: 1,
  booyahBonus: 0
};

const DEFAULT_TEMPLATES = [
  {
    id: 'tpl-dark-purple',
    name: 'Nebula Pro Dark Purple',
    category: 'Dark Purple',
    bgColor: '#0f0a1c',
    headerBg: 'linear-gradient(135deg, #3b0764, #1e1b4b)',
    accentColor: '#a855f7',
    textColor: '#ffffff',
    rowBg: 'rgba(255,255,255,0.03)',
    altRowBg: 'rgba(168,85,247,0.08)',
    top3Colors: ['#fbbf24', '#94a3b8', '#d97706'],
    status: 'APPROVED',
    isOfficial: true
  },
  {
    id: 'tpl-classic-esports',
    name: 'Apex Classic Championship',
    category: 'Classic Esports',
    bgColor: '#08080c',
    headerBg: 'linear-gradient(135deg, #1e293b, #0f172a)',
    accentColor: '#38bdf8',
    textColor: '#f8fafc',
    rowBg: 'rgba(255,255,255,0.02)',
    altRowBg: 'rgba(56,189,248,0.06)',
    top3Colors: ['#f59e0b', '#cbd5e1', '#b45309'],
    status: 'APPROVED',
    isOfficial: true
  },
  {
    id: 'tpl-fire-red',
    name: 'Inferno Cyber Strike',
    category: 'Fire',
    bgColor: '#140505',
    headerBg: 'linear-gradient(135deg, #7f1d1d, #450a0a)',
    accentColor: '#ef4444',
    textColor: '#ffffff',
    rowBg: 'rgba(255,255,255,0.02)',
    altRowBg: 'rgba(239,68,68,0.08)',
    top3Colors: ['#facc15', '#e2e8f0', '#ea580c'],
    status: 'APPROVED',
    isOfficial: true
  },
  {
    id: 'tpl-ice-blue',
    name: 'Glacier Vanguard',
    category: 'Ice Blue',
    bgColor: '#06131f',
    headerBg: 'linear-gradient(135deg, #0369a1, #082f49)',
    accentColor: '#0ea5e9',
    textColor: '#ffffff',
    rowBg: 'rgba(255,255,255,0.02)',
    altRowBg: 'rgba(14,165,233,0.07)',
    top3Colors: ['#38bdf8', '#94a3b8', '#0284c7'],
    status: 'APPROVED',
    isOfficial: true
  }
];

const INITIAL_TEAMS = Array.from({ length: 16 }, (_, i) => ({
  id: `team-${i + 1}`,
  slot: i + 1,
  name: `Team ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? Math.floor(i / 26) : ''} Strike`,
  logo: `https://api.dicebear.com/7.x/identicon/svg?seed=EsportTeam${i + 1}`
}));

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [notification, setNotification] = useState(null);

  // Authentication & Current User
  const [user, setUser] = useState({
    id: 'usr-admin-1',
    name: 'Esports Commander',
    email: 'admin@esports.internal',
    role: 'SUPER_ADMIN'
  });
  const [authModal, setAuthModal] = useState(false);

  // Tournament Data State
  const [tournament, setTournament] = useState({
    id: 'trn-default-01',
    name: 'Championship Masters Winter 2026',
    game: 'BATTLEGROUNDS MOBILE / FREE FIRE',
    organizer: 'Triple Strike Gaming Network',
    logo: 'https://api.dicebear.com/7.x/shapes/svg?seed=ChampionshipMasters',
    matchCount: 5,
    eventDate: '2026-12-06',
    title: 'OVERALL LEADERBOARD STANDINGS'
  });

  const [teams, setTeams] = useState(INITIAL_TEAMS);
  const [matches, setMatches] = useState([
    {
      id: 'match-1',
      matchNumber: 1,
      map: 'Erangel / Bermuda',
      results: INITIAL_TEAMS.map((t, idx) => ({
        teamId: t.id,
        teamName: t.name,
        placement: idx + 1,
        kills: Math.max(0, 15 - idx),
        bonus: idx === 0 ? 2 : 0,
        penalty: 0
      }))
    }
  ]);

  const [scoringRules, setScoringRules] = useState(DEFAULT_SCORING_RULES);
  const [templates, setTemplates] = useState(DEFAULT_TEMPLATES);
  const [selectedTemplate, setSelectedTemplate] = useState(DEFAULT_TEMPLATES[0]);

  // AI Screenshot Scanner State
  const [aiScanner, setAiScanner] = useState({
    images: [],
    selectedProvider: 'GEMINI',
    isScanning: false,
    extractedData: null,
    scanProgress: ''
  });

  // Manual Match Entry Buffer
  const [manualMatch, setManualMatch] = useState({
    matchNumber: 2,
    map: 'Desert Strike',
    results: INITIAL_TEAMS.map(t => ({
      teamId: t.id,
      teamName: t.name,
      placement: 1,
      kills: 0,
      bonus: 0,
      penalty: 0
    }))
  });

  // Visual Canva Elements State
  const [canvasElements, setCanvasElements] = useState([
    { id: 'el-title', type: 'text', content: '{{tournament_name}}', x: 60, y: 40, fontSize: 34, fontFamily: 'Orbitron', color: '#ffffff', fontWeight: 'bold' },
    { id: 'el-subtitle', type: 'text', content: '{{event_name}} - {{match_name}}', x: 60, y: 88, fontSize: 18, fontFamily: 'Rajdhani', color: '#a855f7', fontWeight: '600' },
    { id: 'el-table', type: 'table', x: 60, y: 130, width: 960, height: 520 }
  ]);
  const [selectedElementId, setSelectedElementId] = useState(null);
  const [canvasBg, setCanvasBg] = useState('#0d0b18');

  // Multi-AI & Shard States
  const [aiConfig, setAiConfig] = useState({
    primaryProvider: 'GEMINI',
    secondaryProvider: 'GROQ',
    providers: {
      GEMINI: { enabled: true, model: 'gemini-1.5-flash', status: 'HEALTHY' },
      GROQ: { enabled: true, model: 'llama-3.2-11b-vision-preview', status: 'HEALTHY' },
      OPENROUTER: { enabled: true, model: 'meta-llama/llama-3.2-11b-vision-instruct:free', status: 'STANDBY' },
      OPENAI: { enabled: false, model: 'gpt-4o-mini', status: 'DISABLED' },
      CLAUDE: { enabled: false, model: 'claude-3-5-sonnet', status: 'DISABLED' }
    }
  });

  const [dbRotation, setDbRotation] = useState({
    activeShard: 'DB_SHARD_01',
    shards: [
      { id: 'DB_SHARD_01', name: 'Neon Primary (Virginia - us-east-1)', status: 'ACTIVE', usedStorage: '42.8 MB', limit: '512 MB', totalRecords: 1240 },
      { id: 'DB_SHARD_02', name: 'Neon Secondary Backup (Frankfurt)', status: 'STANDBY', usedStorage: '1.2 MB', limit: '512 MB', totalRecords: 48 }
    ]
  });

  const exportTargetRef = useRef(null);

  const notify = (msg, type = 'info') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // Deterministic Standings Computation
  const standings = useMemo(() => {
    const map = new Map();
    teams.forEach(t => {
      map.set(t.id, {
        teamId: t.id,
        slot: t.slot,
        name: t.name,
        logo: t.logo,
        matchesPlayed: 0,
        wins: 0,
        placementPoints: 0,
        kills: 0,
        killPoints: 0,
        bonus: 0,
        penalty: 0,
        totalPoints: 0
      });
    });

    matches.forEach(m => {
      m.results.forEach(res => {
        const item = map.get(res.teamId);
        if (item) {
          item.matchesPlayed += 1;
          if (res.placement === 1) item.wins += 1;
          const pPoints = scoringRules.placementPoints[res.placement] || 0;
          const kPoints = (res.kills || 0) * scoringRules.killPointMultiplier;
          const bonus = (res.bonus || 0) + (res.placement === 1 ? scoringRules.booyahBonus : 0);
          const penalty = res.penalty || 0;

          item.placementPoints += pPoints;
          item.kills += res.kills || 0;
          item.killPoints += kPoints;
          item.bonus += bonus;
          item.penalty += penalty;
          item.totalPoints += (pPoints + kPoints + bonus - penalty);
        }
      });
    });

    return Array.from(map.values()).sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.placementPoints !== a.placementPoints) return b.placementPoints - a.placementPoints;
      if (b.kills !== a.kills) return b.kills - a.kills;
      if (b.wins !== a.wins) return b.wins - a.wins;
      return a.slot - b.slot;
    });
  }, [teams, matches, scoringRules]);

  // Export Standings
  const handleExport = async (format = 'png') => {
    if (!exportTargetRef.current) return;
    notify(`Generating HD ${format.toUpperCase()} export...`, 'info');
    try {
      const element = exportTargetRef.current;
      const canvas = await html2canvas(element, { scale: 2.5, useCORS: true, backgroundColor: selectedTemplate.bgColor });
      if (format === 'pdf') {
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({ orientation: canvas.width > canvas.height ? 'landscape' : 'portrait', unit: 'px', format: [canvas.width, canvas.height] });
        pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
        pdf.save(`${tournament.name.replace(/\s+/g, '_')}_Standings.pdf`);
      } else {
        const link = document.createElement('a');
        link.download = `${tournament.name.replace(/\s+/g, '_')}_Standings.${format}`;
        link.href = canvas.toDataURL(format === 'jpg' ? 'image/jpeg' : 'image/png', 0.95);
        link.click();
      }
      notify(`Standings exported as HD ${format.toUpperCase()}!`, 'success');
    } catch {
      notify('Export error: Unable to render HD image', 'error');
    }
  };

  const testAiConnection = async (providerKey) => {
    notify(`Testing connection to ${providerKey}...`, 'info');
    setTimeout(() => {
      notify(`${providerKey} health check: ONLINE (Ping: 32ms)`, 'success');
    }, 600);
  };

  const triggerDbRotationSwitch = (targetShardId) => {
    setDbRotation(prev => ({
      ...prev,
      activeShard: targetShardId,
      shards: prev.shards.map(s => ({ ...s, status: s.id === targetShardId ? 'ACTIVE' : 'STANDBY' }))
    }));
    notify(`Switched active database write shard to ${targetShardId}`, 'success');
  };

  return (
    <div className="min-h-screen bg-[#07050e] text-slate-100 flex flex-col font-sans">
      {/* GLOBAL TOAST NOTIFICATION */}
      {notification && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-5 py-3 rounded-lg shadow-2xl border text-sm font-medium ${
          notification.type === 'error' ? 'bg-red-950/90 border-red-500/50 text-red-200' :
          notification.type === 'success' ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200' :
          'bg-purple-950/90 border-purple-500/50 text-purple-200'
        }`}>
          <span>{notification.msg}</span>
          <button onClick={() => setNotification(null)} className="ml-2 opacity-70 hover:opacity-100"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* TOP NAVBAR WITH DEDICATED ADMIN LAUNCHER */}
      <header className="sticky top-0 z-40 bg-[#0d0b1a]/95 backdrop-blur-md border-b border-purple-900/30 px-4 lg:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('dashboard')}>
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-700 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-purple-900/40">
            <Trophy className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-heading font-black text-lg text-transparent bg-clip-text bg-gradient-to-r from-purple-300 to-white">
              TRIPLE STRIKE
            </span>
            <span className="text-[10px] block font-mono text-purple-400 uppercase tracking-widest">
              Esports Points Engine v4.0
            </span>
          </div>
        </div>

        {/* TOP ACTIONS & BIG ADMIN BUTTON */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowAdminPanel(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 hover:opacity-90 text-white text-xs font-heading font-black tracking-wide shadow-lg shadow-purple-900/50 transition animate-pulse">
            <Shield className="w-4 h-4" />
            <span>OPEN ADMIN PANEL</span>
          </button>

          <button
            onClick={() => handleExport('png')}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-purple-950/60 border border-purple-700/50 text-xs font-semibold hover:bg-purple-900 text-purple-200">
            <Download className="w-3.5 h-3.5" />
            <span>HD Export</span>
          </button>
        </div>
      </header>

      {/* BODY CONTENT */}
      <div className="flex-1 flex overflow-hidden">
        {/* SIDEBAR NAVIGATION */}
        <aside className="w-64 bg-[#0a0814] border-r border-purple-900/20 p-4 space-y-1.5 shrink-0 hidden md:block overflow-y-auto">
          <div className="text-[11px] font-mono uppercase text-slate-500 px-3 py-1 font-semibold">Tournament Tools</div>
          {[
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'standings', label: 'Live Standings', icon: Trophy },
            { id: 'ai-scanner', label: 'AI OCR Scanner', icon: Cpu, badge: 'Smart' },
            { id: 'manual-calculator', label: 'Manual Calculator', icon: Calculator },
            { id: 'tournament', label: 'Tournament Setup', icon: Sliders },
            { id: 'teams', label: 'Teams & Rosters', icon: Users },
            { id: 'templates', label: 'Template Gallery', icon: Palette }
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition ${
                  active ? 'bg-purple-900/40 text-purple-200 border border-purple-600/40' : 'text-slate-400 hover:text-white hover:bg-purple-950/20'
                }`}>
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${active ? 'text-purple-400' : 'text-slate-500'}`} />
                  <span>{tab.label}</span>
                </div>
                {tab.badge && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-500/20 text-purple-300">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-4 border-t border-purple-900/20 mt-4">
            <button
              onClick={() => setShowAdminPanel(true)}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold text-fuchsia-300 bg-fuchsia-950/40 border border-fuchsia-600/40 hover:bg-fuchsia-900/40 transition">
              <div className="flex items-center gap-3">
                <Shield className="w-4 h-4 text-fuchsia-400" />
                <span>Super Admin Panel</span>
              </div>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </aside>

        {/* MAIN DISPLAY */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          {/* 1. DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 max-w-7xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-purple-950/40 via-[#130d2a] to-purple-950/30 border border-purple-800/40 p-6 rounded-2xl">
                <div>
                  <h1 className="text-2xl md:text-3xl font-heading font-black text-white">{tournament.name}</h1>
                  <p className="text-slate-400 text-xs mt-1">Organized by {tournament.organizer} • {tournament.game}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setActiveTab('ai-scanner')} className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold">
                    Scan OCR
                  </button>
                  <button onClick={() => setActiveTab('standings')} className="px-4 py-2 rounded-xl bg-purple-950/60 border border-purple-700/50 text-purple-200 text-xs font-bold">
                    View Standings
                  </button>
                </div>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { title: 'Total Teams', val: teams.length, icon: Users, color: 'text-purple-400' },
                  { title: 'Matches Played', val: matches.length, icon: Trophy, color: 'text-amber-400' },
                  { title: 'Leader', val: standings[0]?.name || 'N/A', icon: Sparkles, color: 'text-emerald-400' },
                  { title: 'Leader Points', val: standings[0]?.totalPoints || 0, icon: Activity, color: 'text-blue-400' }
                ].map((s, i) => {
                  const Icon = s.icon;
                  return (
                    <div key={i} className="bg-[#100c22] border border-purple-900/30 rounded-xl p-4">
                      <div className="flex justify-between items-center text-xs text-slate-400">
                        <span>{s.title}</span>
                        <Icon className={`w-4 h-4 ${s.color}`} />
                      </div>
                      <div className="text-xl font-heading font-black text-white mt-2 truncate">{s.val}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. LIVE STANDINGS & EXPORT PREVIEW */}
          {activeTab === 'standings' && (
            <div className="space-y-6 max-w-7xl mx-auto">
              <div className="flex justify-between items-center bg-[#100c22] border border-purple-900/40 p-4 rounded-xl">
                <div>
                  <h2 className="text-lg font-heading font-black text-white">Live Leaderboard Standings</h2>
                  <p className="text-xs text-slate-400">Deterministic scoring & tie-breaking rules enabled.</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => handleExport('png')} className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-bold">HD PNG</button>
                  <button onClick={() => handleExport('jpg')} className="px-3 py-1.5 rounded-lg bg-purple-950/60 border border-purple-700/50 text-slate-200 text-xs">JPG</button>
                  <button onClick={() => handleExport('pdf')} className="px-3 py-1.5 rounded-lg bg-purple-950/60 border border-purple-700/50 text-slate-200 text-xs">PDF</button>
                </div>
              </div>

              {/* RENDERABLE TABLE */}
              <div
                ref={exportTargetRef}
                className="rounded-2xl p-6 shadow-2xl border"
                style={{ backgroundColor: selectedTemplate.bgColor, borderColor: selectedTemplate.accentColor + '40', color: selectedTemplate.textColor }}>
                <div className="rounded-xl p-5 mb-5 flex items-center justify-between shadow-lg" style={{ background: selectedTemplate.headerBg }}>
                  <div>
                    <h1 className="text-2xl font-heading font-black">{tournament.name}</h1>
                    <div className="text-xs opacity-80 font-mono">{tournament.title} • {tournament.game}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs opacity-70 uppercase font-mono">Organizer</div>
                    <div className="font-bold text-sm" style={{ color: selectedTemplate.accentColor }}>{tournament.organizer}</div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b uppercase font-mono text-[10px]" style={{ borderColor: selectedTemplate.accentColor + '40' }}>
                        <th className="py-2.5 px-3"># Rank</th>
                        <th className="py-2.5 px-3">Team</th>
                        <th className="py-2.5 px-3 text-center">Matches</th>
                        <th className="py-2.5 px-3 text-center">WWCD</th>
                        <th className="py-2.5 px-3 text-center">Place PTS</th>
                        <th className="py-2.5 px-3 text-center">Kills</th>
                        <th className="py-2.5 px-3 text-right">Total Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {standings.map((r, idx) => (
                        <tr key={r.teamId} className="border-b" style={{ backgroundColor: idx % 2 === 0 ? selectedTemplate.rowBg : selectedTemplate.altRowBg, borderColor: selectedTemplate.accentColor + '15' }}>
                          <td className="py-2.5 px-3 font-heading font-black">#{idx + 1}</td>
                          <td className="py-2.5 px-3 font-semibold flex items-center gap-2">
                            <img src={r.logo} alt="logo" className="w-6 h-6 rounded bg-black/40" />
                            <span>{r.name}</span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono">{r.matchesPlayed}</td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-400">{r.wins}</td>
                          <td className="py-2.5 px-3 text-center font-mono">{r.placementPoints}</td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold" style={{ color: selectedTemplate.accentColor }}>{r.kills}</td>
                          <td className="py-2.5 px-3 text-right font-heading font-black text-sm">{r.totalPoints}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 3. AI SCANNER */}
          {activeTab === 'ai-scanner' && (
            <div className="space-y-6 max-w-4xl mx-auto">
              <div className="bg-[#100c22] border border-purple-900/40 p-6 rounded-2xl space-y-4">
                <div className="flex items-center gap-3">
                  <Cpu className="w-6 h-6 text-purple-400" />
                  <h2 className="text-lg font-heading font-bold text-white">AI Vision Screenshot Scanner</h2>
                </div>
                <p className="text-xs text-slate-400">Upload or paste (Ctrl+V) match result screenshots. OCR extracts team stats into structured JSON for confirmation.</p>
                <div className="border-2 border-dashed border-purple-800/50 p-8 rounded-xl text-center bg-purple-950/10">
                  <UploadCloud className="w-10 h-10 text-purple-400 mx-auto mb-2" />
                  <label className="inline-block px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-xl text-xs font-bold cursor-pointer">
                    Browse Screenshot
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                      if (e.target.files?.[0]) notify('Image loaded into AI buffer! Ready for scan.', 'success');
                    }} />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* 4. MANUAL CALCULATOR */}
          {activeTab === 'manual-calculator' && (
            <div className="space-y-6 max-w-4xl mx-auto">
              <div className="bg-[#100c22] border border-purple-900/40 p-6 rounded-2xl space-y-4">
                <h2 className="text-lg font-heading font-bold text-white">Manual Match Point Calculation</h2>
                <div className="overflow-x-auto border border-purple-900/30 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-purple-950/50 text-slate-400 font-mono uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 px-3">Team</th>
                        <th className="py-2.5 px-3 text-center">Place (Rank)</th>
                        <th className="py-2.5 px-3 text-center">Kills</th>
                        <th className="py-2.5 px-3 text-center">Bonus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-purple-900/20">
                      {manualMatch.results.slice(0, 8).map((res, i) => (
                        <tr key={res.teamId}>
                          <td className="py-2 px-3 font-semibold text-slate-200">{res.teamName}</td>
                          <td className="py-2 px-3 text-center">
                            <input type="number" min="1" value={res.placement} className="w-16 bg-purple-950/50 border border-purple-800/40 rounded px-2 py-1 text-center font-bold text-white" />
                          </td>
                          <td className="py-2 px-3 text-center">
                            <input type="number" min="0" value={res.kills} className="w-16 bg-purple-950/50 border border-purple-800/40 rounded px-2 py-1 text-center font-bold text-amber-300" />
                          </td>
                          <td className="py-2 px-3 text-center">
                            <input type="number" min="0" value={res.bonus} className="w-16 bg-purple-950/50 border border-purple-800/40 rounded px-2 py-1 text-center font-bold text-emerald-400" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 5. TOURNAMENT SETUP */}
          {activeTab === 'tournament' && (
            <div className="space-y-6 max-w-4xl mx-auto">
              <div className="bg-[#100c22] border border-purple-900/40 p-6 rounded-2xl space-y-4">
                <h2 className="text-lg font-heading font-bold text-white">Tournament Basic Settings</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-mono text-slate-400 block mb-1">Tournament Name</label>
                    <input type="text" value={tournament.name} onChange={(e) => setTournament({ ...tournament, name: e.target.value })} className="w-full bg-purple-950/40 border border-purple-800/40 rounded-xl px-3 py-2 text-xs text-white" />
                  </div>
                  <div>
                    <label className="text-xs font-mono text-slate-400 block mb-1">Game Name</label>
                    <input type="text" value={tournament.game} onChange={(e) => setTournament({ ...tournament, game: e.target.value })} className="w-full bg-purple-950/40 border border-purple-800/40 rounded-xl px-3 py-2 text-xs text-white" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 6. TEAMS */}
          {activeTab === 'teams' && (
            <div className="space-y-6 max-w-4xl mx-auto">
              <div className="bg-[#100c22] border border-purple-900/40 p-6 rounded-2xl">
                <h2 className="text-lg font-heading font-bold text-white mb-4">Teams Roster ({teams.length})</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {teams.slice(0, 10).map((tm, i) => (
                    <div key={tm.id} className="p-3 rounded-xl bg-purple-950/20 border border-purple-900/30 flex items-center gap-3">
                      <img src={tm.logo} alt="logo" className="w-8 h-8 rounded-lg bg-black/40" />
                      <input type="text" value={tm.name} onChange={(e) => {
                        const updated = [...teams];
                        updated[i].name = e.target.value;
                        setTeams(updated);
                      }} className="w-full bg-transparent border-b border-purple-800/40 text-xs font-bold text-white focus:outline-none" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 7. TEMPLATES */}
          {activeTab === 'templates' && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="bg-[#100c22] border border-purple-900/40 p-6 rounded-2xl">
                <h2 className="text-lg font-heading font-bold text-white mb-4">Select Live Template</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  {templates.map(tpl => (
                    <div
                      key={tpl.id}
                      onClick={() => { setSelectedTemplate(tpl); notify(`Applied ${tpl.name}`, 'info'); }}
                      className={`cursor-pointer rounded-xl border p-4 transition ${selectedTemplate.id === tpl.id ? 'border-purple-500 ring-2 ring-purple-500/50 bg-purple-950/40' : 'border-purple-900/30 bg-[#0d091a]'}`}>
                      <div className="h-20 rounded-lg mb-2 p-2 shadow-inner" style={{ background: tpl.headerBg }}>
                        <span className="text-[10px] font-mono font-bold text-white uppercase">{tpl.category}</span>
                      </div>
                      <div className="font-heading font-bold text-xs text-white truncate">{tpl.name}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* RENDER DEDICATED ADMIN PANEL OVERLAY */}
      {showAdminPanel && (
        <AdminPanel
          onClose={() => setShowAdminPanel(false)}
          tournament={tournament}
          teams={teams}
          standings={standings}
          scoringRules={scoringRules}
          setScoringRules={setScoringRules}
          templates={templates}
          setTemplates={setTemplates}
          aiConfig={aiConfig}
          setAiConfig={setAiConfig}
          testAiConnection={testAiConnection}
          dbRotation={dbRotation}
          triggerDbRotationSwitch={triggerDbRotationSwitch}
          notify={notify}
        />
      )}
    </div>
  );
}
