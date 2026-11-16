import React from 'react';
import { AnalyticsData, AuditLog } from '../types';
import { BarChart3, Globe, Clock, Zap, ShieldCheck } from 'lucide-react';

interface AnalyticsPageProps {
  stats: AnalyticsData | null;
  auditLogs: AuditLog[];
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  stats,
  auditLogs,
}) => {
  const languageData = stats?.language_distribution || {};
  const totalLangMessages = Object.values(languageData).reduce((a, b) => a + b, 0) || 1;

  const languages = [
    { key: 'hinglish', label: 'Hinglish (Colloquial)', color: 'bg-indigo-500' },
    { key: 'english', label: 'English', color: 'bg-emerald-500' },
    { key: 'hindi', label: 'Hindi (Devanagari)', color: 'bg-sky-500' },
    { key: 'mixed', label: 'Mixed Hindi-English', color: 'bg-amber-500' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-indigo-400" />
          Analytics & Performance Metrics
        </h2>
        <p className="text-xs text-zinc-400">
          Telemetry insights, adaptive language breakdown, response latencies, and security audit history.
        </p>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-1">
          <span className="text-xs text-zinc-400 font-medium">Average Latency</span>
          <div className="text-2xl font-bold font-mono text-emerald-400">
            {stats?.avg_latency_ms || 120}ms
          </div>
          <p className="text-[11px] text-zinc-500">Fast streaming response time</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-1">
          <span className="text-xs text-zinc-400 font-medium">Total Messages Processed</span>
          <div className="text-2xl font-bold font-mono text-zinc-100">
            {stats?.total_messages || 0}
          </div>
          <p className="text-[11px] text-zinc-500">Across all contacts</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-1">
          <span className="text-xs text-zinc-400 font-medium">Autonomous Automation Rate</span>
          <div className="text-2xl font-bold font-mono text-indigo-400">
            {stats?.total_messages
              ? Math.round(((stats.ai_replies_generated || 0) / (stats.total_messages || 1)) * 100)
              : 100}
            %
          </div>
          <p className="text-[11px] text-zinc-500">Handled without manual takeover</p>
        </div>
      </div>

      {/* Language Distribution */}
      <div className="p-5 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
          <Globe className="w-4 h-4 text-indigo-400" />
          Adaptive Language Engine Distribution
        </h3>

        <div className="space-y-3">
          {languages.map((lang) => {
            const count = languageData[lang.key] || 0;
            const pct = Math.round((count / totalLangMessages) * 100);
            return (
              <div key={lang.key} className="space-y-1">
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-zinc-300">{lang.label}</span>
                  <span className="font-mono text-zinc-400">{count} ({pct}%)</span>
                </div>
                <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className={`h-full ${lang.color} transition-all duration-500`}
                    style={{ width: `${Math.max(pct, count > 0 ? 5 : 0)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* System Audit Logs */}
      <div className="p-5 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-sky-400" />
          Detailed System Audit Trail ({auditLogs.length})
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-zinc-300">
            <thead className="bg-zinc-950/60 text-zinc-500 font-mono text-[10px] uppercase border-b border-zinc-800">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Event Type</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 font-mono text-[11px]">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-zinc-800/20">
                  <td className="px-4 py-2 text-zinc-500 whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="px-4 py-2 text-indigo-300 font-bold uppercase text-[10px]">
                    {log.event_type}
                  </td>
                  <td className="px-4 py-2 text-zinc-400 capitalize">
                    {log.actor}
                  </td>
                  <td className="px-4 py-2 text-zinc-300 font-sans text-xs">
                    {log.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
