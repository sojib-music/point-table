import React, { useState } from 'react';
import { Menu, X, ShieldAlert, Cpu, Database, FileCode } from 'lucide-react';
import { Link } from 'react-router-dom';

export const MobileHeader: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-50">
      <div className="flex items-center justify-between p-4 max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-emerald-500 flex items-center justify-center font-bold text-black">
            AI
          </div>
          <span className="font-semibold text-lg tracking-wide">Research Engine</span>
        </div>

        {/* Mobile Hamburger Button */}
        <button
          onClick={() => setOpen(!open)}
          className="p-2 rounded-lg bg-slate-800 border border-slate-700 active:scale-95 transition"
          aria-label="Toggle Menu"
        >
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Slide-out Menu for Android */}
      {open && (
        <nav className="p-4 bg-slate-950 border-b border-slate-800 flex flex-col gap-3 transition">
          <Link
            to="/overview"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 active:bg-slate-800"
          >
            <Cpu className="text-emerald-400" size={20} /> Dashboard Overview
          </Link>
          <Link
            to="/api-management"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 active:bg-slate-800"
          >
            <ShieldAlert className="text-blue-400" size={20} /> 30-Slot API Manager
          </Link>
          <Link
            to="/database-manager"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 active:bg-slate-800"
          >
            <Database className="text-amber-400" size={20} /> Database Connections
          </Link>
          <Link
            to="/master-prompt"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 active:bg-slate-800"
          >
            <FileCode className="text-purple-400" size={20} /> Master Prompt Studio
          </Link>
        </nav>
      )}
    </header>
  );
};
