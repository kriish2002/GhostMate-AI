import React, { useState } from 'react';
import { AISettings } from '../types';
import { api } from '../services/api';
import { Bot, Sparkles, Smile, ShieldAlert, Sliders, Moon, Check, Heart, Zap, Briefcase } from 'lucide-react';

interface PersonalityPageProps {
  aiSettings: AISettings | null;
  onRefreshData: () => void;
}

export const PersonalityPage: React.FC<PersonalityPageProps> = ({
  aiSettings,
  onRefreshData,
}) => {
  const [formData, setFormData] = useState<Partial<AISettings>>({
    personality: aiSettings?.personality || 'casual',
    response_length: aiSettings?.response_length || 'short',
    custom_system_prompt: aiSettings?.custom_system_prompt || '',
    quiet_hours_enabled: aiSettings?.quiet_hours_enabled || false,
    quiet_hours_start: aiSettings?.quiet_hours_start || '23:00',
    quiet_hours_end: aiSettings?.quiet_hours_end || '07:00',
    disclose_ai_responses: aiSettings?.disclose_ai_responses || false,
  });
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const personalities = [
    {
      id: 'casual',
      title: 'Casual & Chill',
      desc: 'Relaxed, authentic texting cadence of a close buddy. Brief, lowercase-friendly, modern chat style.',
      sampleHinglish: 'Bas yaar thoda kaam kar raha hu, tu bata kya scene?',
      sampleEnglish: 'Just working on some stuff. What are you up to?',
    },
    {
      id: 'friendly',
      title: 'Friendly & Warm',
      desc: 'Enthusiastic, caring, empathetic tone with genuine encouragement and support.',
      sampleHinglish: 'Arre badhiya dost! Sab theek thak hai, aap batao kaisa chal raha?',
      sampleEnglish: 'Doing fantastic! Always great hearing from you, how are things?',
    },
    {
      id: 'funny',
      title: 'Funny & Banter',
      desc: 'Playful humor, quick wit, fun banter, and lighthearted teasing.',
      sampleHinglish: 'Haha arre bhai ye kya scene chal raha hai 😂 full comedy chal raha hai!',
      sampleEnglish: 'Pretending to be wildly productive while staring at memes 😂 you?',
    },
    {
      id: 'professional',
      title: 'Professional & Crisp',
      desc: 'Polite, clear, structured, and articulate. Ideal for colleagues and business contacts.',
      sampleHinglish: 'Namaste, main updates dekh raha hu. Aage kya roadmap hai?',
      sampleEnglish: 'Currently attending to the scheduled deliverables. How may I assist you?',
    },
    {
      id: 'romantic',
      title: 'Romantic & Sweet',
      desc: 'Deeply caring, affectionate, sweet and attentive cadence for intimate partners.',
      sampleHinglish: 'Hey sweetheart ❤️ bas tumhare baare mein soch raha tha... sab theek na?',
      sampleEnglish: 'Hey love ❤️ was just thinking about you. Hope you are having the sweetest day!',
    },
    {
      id: 'short_direct',
      title: 'Short & Direct',
      desc: 'Minimalist words, fast-paced texting cadence, straight to the point with zero fluff.',
      sampleHinglish: 'Kaam chal raha hai. Kal milte.',
      sampleEnglish: 'Working right now. Got it.',
    },
    {
      id: 'custom',
      title: 'Custom Persona',
      desc: 'Define your own unique behavioral instructions and communication style guidelines.',
      sampleHinglish: 'Follows custom system instructions entered below.',
      sampleEnglish: 'Follows custom system instructions entered below.',
    },
  ];

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.updateAISettings(formData);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
      onRefreshData();
    } catch (e) {
      console.error('Failed to update personality settings', e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
          <Bot className="w-5 h-5 text-indigo-400" />
          AI Personality & Communication Engine
        </h2>
        <p className="text-xs text-zinc-400">
          Configure how GhostMate AI speaks: choose communication personas, response cadence, quiet hours, and global custom prompts.
        </p>
      </div>

      {/* Personality Selection Grid */}
      <div className="space-y-3">
        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
          Select Active Global Personality
        </label>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {personalities.map((p) => {
            const isSelected = formData.personality === p.id;
            return (
              <div
                key={p.id}
                onClick={() => setFormData({ ...formData, personality: p.id as any })}
                className={`p-4 rounded-xl border cursor-pointer transition-all space-y-2 relative ${
                  isSelected
                    ? 'bg-indigo-600/15 border-indigo-500 shadow-md shadow-indigo-500/10'
                    : 'bg-[#111726]/60 border-zinc-800 hover:border-zinc-700/80 hover:bg-zinc-900/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold ${isSelected ? 'text-indigo-200' : 'text-zinc-200'}`}>
                    {p.title}
                  </span>
                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">{p.desc}</p>
                <div className="pt-2 border-t border-zinc-800/80 space-y-1 text-[10px] font-mono">
                  <div className="text-zinc-500 truncate">
                    <span className="text-zinc-600">EN: </span>"{p.sampleEnglish}"
                  </div>
                  <div className="text-zinc-500 truncate">
                    <span className="text-zinc-600">HI: </span>"{p.sampleHinglish}"
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom System Prompt */}
      {formData.personality === 'custom' && (
        <div className="p-4 rounded-xl bg-[#111726] border border-zinc-800 space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-300">
            Custom Persona System Instructions
          </label>
          <textarea
            value={formData.custom_system_prompt || ''}
            onChange={(e) => setFormData({ ...formData, custom_system_prompt: e.target.value })}
            rows={4}
            placeholder="Specify custom personality directives, colloquialisms to use, or behavioral boundaries for GhostMate..."
            className="w-full p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 font-mono"
          />
        </div>
      )}

      {/* Response Length & Messaging Cadence */}
      <div className="p-5 rounded-xl bg-[#111726] border border-zinc-800 space-y-3">
        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-300">
          Response Length & Texting Cadence
        </label>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              id: 'short',
              title: 'Short & Punchy (Recommended)',
              desc: '1-2 brief sentences max. Feels like a real mobile WhatsApp chat.',
            },
            {
              id: 'medium',
              title: 'Moderate',
              desc: '2-3 sentences. Thorough answers without feeling overly verbose.',
            },
            {
              id: 'detailed',
              title: 'Detailed & Comprehensive',
              desc: 'Longer replies with in-depth explanations and context.',
            },
          ].map((len) => {
            const isSelected = formData.response_length === len.id;
            return (
              <div
                key={len.id}
                onClick={() => setFormData({ ...formData, response_length: len.id as any })}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all space-y-1 ${
                  isSelected
                    ? 'bg-purple-600/15 border-purple-500 text-purple-200'
                    : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:bg-zinc-800/40'
                }`}
              >
                <div className="text-xs font-bold text-zinc-200">{len.title}</div>
                <div className="text-[11px] text-zinc-400">{len.desc}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quiet Hours & Night Safety */}
      <div className="p-5 rounded-xl bg-[#111726] border border-zinc-800 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Moon className="w-4 h-4 text-indigo-400" />
            <div>
              <div className="text-xs font-bold text-zinc-200">Quiet Hours Protection</div>
              <div className="text-[11px] text-zinc-500">
                Messages received during these hours are automatically queued for approval rather than auto-sent.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={formData.quiet_hours_enabled}
            onChange={(e) => setFormData({ ...formData, quiet_hours_enabled: e.target.checked })}
            className="w-4 h-4 rounded text-indigo-600 focus:ring-0 cursor-pointer"
          />
        </div>

        {formData.quiet_hours_enabled && (
          <div className="flex items-center gap-4 text-xs font-mono pt-2 border-t border-zinc-800/80">
            <div className="flex items-center gap-2">
              <span className="text-zinc-500">Starts:</span>
              <input
                type="time"
                value={formData.quiet_hours_start}
                onChange={(e) => setFormData({ ...formData, quiet_hours_start: e.target.value })}
                className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-500">Ends:</span>
              <input
                type="time"
                value={formData.quiet_hours_end}
                onChange={(e) => setFormData({ ...formData, quiet_hours_end: e.target.value })}
                className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200 focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* AI Disclosure Badge */}
      <div className="p-5 rounded-xl bg-[#111726] border border-zinc-800 flex items-center justify-between">
        <div>
          <div className="text-xs font-bold text-zinc-200">Append AI-Assisted Disclosure Tag</div>
          <div className="text-[11px] text-zinc-500">
            Automatically appends "[AI-Assisted]" to all outgoing autonomous replies.
          </div>
        </div>
        <input
          type="checkbox"
          checked={formData.disclose_ai_responses}
          onChange={(e) => setFormData({ ...formData, disclose_ai_responses: e.target.checked })}
          className="w-4 h-4 rounded text-indigo-600 focus:ring-0 cursor-pointer"
        />
      </div>

      {/* Save Button */}
      <div className="flex items-center justify-between pt-2">
        <div>
          {saveSuccess && (
            <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              Settings saved and active!
            </span>
          )}
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/20 active:scale-95 disabled:opacity-50"
        >
          {saving ? 'Updating Persona...' : 'Save Personality Settings'}
        </button>
      </div>
    </div>
  );
};
