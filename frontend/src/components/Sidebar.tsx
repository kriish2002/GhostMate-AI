import React from 'react';
import {
  MessageSquareText,
  Users,
  Bot,
  Brain,
  BarChart3,
  ShieldCheck,
  Settings,
  ShieldAlert,
  Power,
  MessageCircle,
  Sparkles
} from 'lucide-react';
import { AISettings } from '../types';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  pendingApprovalsCount: number;
  aiSettings: AISettings | null;
  onEmergencyStopToggle: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  pendingApprovalsCount,
  aiSettings,
  onEmergencyStopToggle,
}) => {
  const navItems = [
    { id: 'chat', label: 'Live Chat', icon: MessageSquareText },
    { id: 'contacts', label: 'Contacts', icon: Users },
    { id: 'approvals', label: 'Approvals Queue', icon: ShieldAlert, badge: pendingApprovalsCount },
    { id: 'personality', label: 'AI Personality', icon: Bot },
    { id: 'integrations', label: 'Integrations & Webhooks', icon: ShieldCheck },
    { id: 'memory', label: 'Memory & Context', icon: Brain },
    { id: 'analytics', label: 'Analytics & Audits', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-[#0e131f] border-r border-zinc-800/80 flex flex-col h-screen select-none">
      {/* Brand */}
      <div className="p-5 border-b border-zinc-800/80 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <MessageCircle className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-sm tracking-wide text-zinc-100 flex items-center gap-1.5">
              GhostMate <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">AI</span>
            </h1>
            <p className="text-[11px] text-zinc-400 font-medium">Personal AI Chat Assistant</p>
          </div>
        </div>
      </div>

      {/* Mode Status Pill */}
      <div className="px-4 py-3 border-b border-zinc-800/50 bg-zinc-900/30">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-400 font-medium flex items-center gap-1.5">
            <Sparkles className={`w-3.5 h-3.5 ${aiSettings?.emergency_stop ? 'text-red-400 animate-pulse' : aiSettings?.global_ai_enabled ? 'text-emerald-400' : 'text-zinc-500'}`} />
            Chat Mode
          </span>
          <span className={`text-[11px] font-mono px-2 py-0.5 rounded-full capitalize font-semibold ${
            aiSettings?.emergency_stop 
              ? 'bg-red-500/20 text-red-300 border border-red-500/30 animate-pulse'
              : aiSettings?.operating_mode === 'autonomous'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              : aiSettings?.operating_mode === 'assisted'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              : 'bg-zinc-800 text-zinc-400'
          }`}>
            {aiSettings?.emergency_stop ? 'EMERGENCY STOP' : aiSettings?.operating_mode || 'autonomous'}
          </span>
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
          Messaging Assistant
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-400' : 'text-zinc-500'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Emergency Stop Switch Footer */}
      <div className="p-4 border-t border-zinc-800/80 bg-zinc-950/40">
        <button
          onClick={onEmergencyStopToggle}
          className={`w-full py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all border ${
            aiSettings?.emergency_stop
              ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-600/30'
              : 'bg-red-600/15 text-red-300 border-red-500/30 hover:bg-red-600/25'
          }`}
        >
          <Power className="w-4 h-4" />
          <span>{aiSettings?.emergency_stop ? 'Resume AI Responses' : 'Emergency Stop AI'}</span>
        </button>
      </div>
    </aside>
  );
};
