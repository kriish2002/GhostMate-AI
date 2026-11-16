import React from 'react';
import { MessageSquare, Bot, ShieldCheck, Zap } from 'lucide-react';
import { AnalyticsData } from '../types';

interface StatsCardsProps {
  stats: AnalyticsData | null;
}

export const StatsCards: React.FC<StatsCardsProps> = ({ stats }) => {
  const cards = [
    {
      title: 'Active Conversations',
      value: stats?.total_conversations || 0,
      subtext: `${stats?.total_contacts || 0} registered contacts`,
      icon: MessageSquare,
      color: 'text-indigo-400',
      bg: 'bg-indigo-500/10 border-indigo-500/20',
    },
    {
      title: 'Messages Processed',
      value: stats?.total_messages || 0,
      subtext: `${stats?.messages_received || 0} received / ${stats?.manual_takeover_messages || 0} manual`,
      icon: Zap,
      color: 'text-sky-400',
      bg: 'bg-sky-500/10 border-sky-500/20',
    },
    {
      title: 'AI Replies Generated',
      value: stats?.ai_replies_generated || 0,
      subtext: `${stats?.avg_latency_ms || 0}ms avg latency`,
      icon: Bot,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/10 border-emerald-500/20',
    },
    {
      title: 'Safety Interventions',
      value: stats?.sensitive_escalations || 0,
      subtext: `${stats?.pending_approvals || 0} pending review`,
      icon: ShieldCheck,
      color: 'text-amber-400',
      bg: 'bg-amber-500/10 border-amber-500/20',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={idx}
            className="p-4 rounded-xl bg-[#111726]/80 border border-zinc-800/80 shadow-sm hover:border-zinc-700/80 transition-all flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-400">{card.title}</span>
              <div className={`w-8 h-8 rounded-lg ${card.bg} border flex items-center justify-center`}>
                <Icon className={`w-4 h-4 ${card.color}`} />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-bold font-mono tracking-tight text-zinc-100">
                {card.value.toLocaleString()}
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5">{card.subtext}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
};
