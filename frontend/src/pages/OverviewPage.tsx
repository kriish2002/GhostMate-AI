import React from 'react';
import { StatsCards } from '../components/StatsCards';
import { ApprovalsQueue } from '../components/ApprovalsQueue';
import { AnalyticsData, AISettings, Message, Conversation, AuditLog } from '../types';
import { Bot, MessageSquare, ShieldCheck, Play, ArrowRight, ShieldAlert, Cpu } from 'lucide-react';

interface OverviewPageProps {
  stats: AnalyticsData | null;
  aiSettings: AISettings | null;
  pendingMessages: Message[];
  conversations: Conversation[];
  auditLogs: AuditLog[];
  onOpenSimulator: () => void;
  onSelectConversation: (contactId: number) => void;
  onRefreshData: () => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  stats,
  aiSettings,
  pendingMessages,
  conversations,
  auditLogs,
  onOpenSimulator,
  onSelectConversation,
  onRefreshData,
}) => {
  return (
    <div className="space-y-6">
      {/* Top Banner / Hero */}
      <div className="relative overflow-hidden p-6 rounded-2xl bg-gradient-to-r from-indigo-950/40 via-[#111726] to-emerald-950/20 border border-zinc-800">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold tracking-tight text-zinc-100 flex items-center gap-2">
              GhostMate AI Intelligence Hub
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono border border-emerald-500/30">
                v1.0.0
              </span>
            </h2>
            <p className="text-xs text-zinc-400 max-w-xl">
              Autonomous personal chat assistant powered by Google Gemini, adaptive language detection (Hinglish/Hindi/English), contact-wise memory, and safety gates.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onOpenSimulator}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/25 transition-all active:scale-95"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Launch Simulator</span>
            </button>
          </div>
        </div>
      </div>

      {/* Primary Statistics */}
      <StatsCards stats={stats} />

      {/* Main Grid: Approvals + Recent Chats + Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Approvals Queue + Active Conversations */}
        <div className="lg:col-span-2 space-y-6">
          {/* Pending Approvals */}
          <div className="p-5 rounded-2xl bg-[#111726]/80 border border-zinc-800/80">
            <ApprovalsQueue
              pendingMessages={pendingMessages}
              onActionComplete={onRefreshData}
            />
          </div>

          {/* Active Conversations */}
          <div className="p-5 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-indigo-400" />
                Active Direct Conversations
              </h3>
              <span className="text-[11px] text-zinc-500 font-mono">
                {conversations.length} total
              </span>
            </div>

            <div className="divide-y divide-zinc-800/60">
              {conversations.map((conv) => {
                const contact = conv.contact;
                return (
                  <div
                    key={conv.id}
                    onClick={() => contact && onSelectConversation(contact.id)}
                    className="py-3 px-2 flex items-center justify-between hover:bg-zinc-800/30 rounded-xl cursor-pointer transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-zinc-800 border border-zinc-700/60 flex items-center justify-center font-bold text-xs text-indigo-300">
                        {contact?.display_name?.charAt(0) || 'C'}
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                          <span>{contact?.display_name || 'Contact'}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800/90 text-zinc-400 capitalize">
                            {contact?.preferred_language || 'Auto'}
                          </span>
                          {contact?.is_takeover && (
                            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              Manual Takeover
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {contact?.phone_or_handle || `@${contact?.contact_identifier}`} • {conv.total_messages} messages
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-mono text-zinc-500">
                        {new Date(conv.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-indigo-400 transition-all" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Col: AI Status & Live Audit Stream */}
        <div className="space-y-6">
          {/* Engine Parameters Card */}
          <div className="p-5 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
              <Bot className="w-4 h-4 text-emerald-400" />
              Engine Configuration
            </h3>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-zinc-800/50">
                <span className="text-zinc-500">Operating Mode:</span>
                <span className="font-mono capitalize font-semibold text-zinc-200">
                  {aiSettings?.operating_mode}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-zinc-800/50">
                <span className="text-zinc-500">Gemini Model:</span>
                <span className="font-mono text-indigo-300">
                  {aiSettings?.model_name}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-zinc-800/50">
                <span className="text-zinc-500">Personality Profile:</span>
                <span className="capitalize text-zinc-200">
                  {aiSettings?.personality}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-zinc-800/50">
                <span className="text-zinc-500">Response Length:</span>
                <span className="capitalize text-zinc-200">
                  {aiSettings?.response_length} (text cadence)
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-zinc-800/50">
                <span className="text-zinc-500">Sensitive Filter:</span>
                <span className="text-emerald-400 font-medium">Enforced & Active</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-zinc-500">Messaging Adapter:</span>
                <span className="font-mono text-zinc-300">MockChatAdapter (Simulated)</span>
              </div>
            </div>
          </div>

          {/* Audit Logs Stream */}
          <div className="p-5 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              System Audit Trail
            </h3>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {auditLogs.slice(0, 7).map((log) => (
                <div key={log.id} className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60 text-[11px] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-indigo-300 uppercase text-[10px]">
                      {log.event_type}
                    </span>
                    <span className="text-[10px] text-zinc-500 font-mono">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-zinc-400 font-sans leading-tight">
                    {log.details}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
