import React from 'react';
import { Wifi, WifiOff, Play, ShieldAlert, Cpu, Sparkles, Power, ShieldCheck } from 'lucide-react';
import { AISettings } from '../types';

interface HeaderProps {
  wsConnected: boolean;
  aiSettings: AISettings | null;
  onOpenSimulator: () => void;
  pendingApprovalsCount: number;
  onModeChange: (mode: 'off' | 'assisted' | 'autonomous') => void;
  onEmergencyStopToggle: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  wsConnected,
  aiSettings,
  onOpenSimulator,
  pendingApprovalsCount,
  onModeChange,
  onEmergencyStopToggle,
}) => {
  const currentMode = aiSettings?.operating_mode || 'autonomous';
  const isEmergency = aiSettings?.emergency_stop;

  return (
    <header className="h-16 border-b border-zinc-800/80 bg-[#0e131f]/90 backdrop-blur px-6 flex items-center justify-between z-10">
      {/* Left: Mode Selector & Model Info */}
      <div className="flex items-center gap-5">
        {/* Chat Mode Control */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Mode:</span>
          <div className="flex bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-xs font-semibold">
            <button
              onClick={() => onModeChange('autonomous')}
              className={`px-3 py-1 rounded-md transition-all ${
                currentMode === 'autonomous'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Automatically reply to safe messages. Sensitive messages require human approval."
            >
              Autonomous
            </button>
            <button
              onClick={() => onModeChange('assisted')}
              className={`px-3 py-1 rounded-md transition-all ${
                currentMode === 'assisted'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Generate suggested replies and wait for user approval before sending."
            >
              Assisted
            </button>
            <button
              onClick={() => onModeChange('off')}
              className={`px-3 py-1 rounded-md transition-all ${
                currentMode === 'off'
                  ? 'bg-zinc-700 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Do not generate automatic replies. Messages are recorded only."
            >
              Off
            </button>
          </div>
        </div>

        {/* Model & Personality Badges */}
        <div className="hidden lg:flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-zinc-900/90 text-zinc-300 font-mono text-[11px] border border-zinc-800 flex items-center gap-1.5">
            <Cpu className="w-3 h-3 text-indigo-400" />
            {aiSettings?.model_name || 'gemini-2.5-flash'}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-zinc-900/90 text-zinc-300 text-[11px] border border-zinc-800 capitalize flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-purple-400" />
            {aiSettings?.personality?.replace('_', ' ') || 'Casual'}
          </span>
        </div>

        {/* Approvals banner */}
        {pendingApprovalsCount > 0 && (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold animate-pulse">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>{pendingApprovalsCount} Message{pendingApprovalsCount > 1 ? 's' : ''} Need Review</span>
          </div>
        )}
      </div>

      {/* Right: Emergency Stop, WS Connection, and Simulator */}
      <div className="flex items-center gap-4">
        {/* Instant Emergency Kill Switch */}
        <button
          onClick={onEmergencyStopToggle}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
            isEmergency
              ? 'bg-red-600 text-white border-red-500 animate-pulse shadow-md shadow-red-600/30'
              : 'bg-zinc-900 hover:bg-red-950/40 text-red-400 border-zinc-800 hover:border-red-700/60'
          }`}
          title="Instant Emergency Kill Switch: immediately halts all AI responses"
        >
          <Power className="w-3.5 h-3.5" />
          <span>{isEmergency ? 'KILL SWITCH ACTIVE' : 'Kill Switch'}</span>
        </button>

        {/* WebSocket Connection status */}
        <div className="flex items-center gap-1.5 text-xs text-zinc-400 px-2 py-1 rounded-lg bg-zinc-900/60 border border-zinc-800/60">
          {wsConnected ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-[11px] font-mono text-emerald-400">Live</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-zinc-500" />
              <span className="text-[11px] font-mono text-zinc-500">Offline</span>
            </>
          )}
        </div>

        {/* Quick Simulator / Test Presets */}
        <button
          onClick={onOpenSimulator}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-semibold transition-all shadow-md shadow-indigo-600/20 active:scale-95"
        >
          <Play className="w-3 h-3 fill-current" />
          <span>Test Simulator</span>
        </button>
      </div>
    </header>
  );
};
