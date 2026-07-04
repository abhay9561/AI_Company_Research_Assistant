'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Settings2, Sparkles } from 'lucide-react';
import MessageBubble from './MessageBubble';
import ProgressTimeline, { ProgressLogEntry } from './ProgressTimeline';
import CompanyReportCard from './CompanyReportCard';
import SettingsPanel, { AppSettings } from './SettingsPanel';
import type { CompanyReport, ProgressEvent } from '@/lib/types';
import { FALLBACK_MODELS } from '@/lib/openrouter';

type ChatMessage =
  | { id: string; role: 'assistant'; kind: 'welcome' }
  | { id: string; role: 'user'; kind: 'text'; content: string }
  | { id: string; role: 'assistant'; kind: 'progress'; entries: ProgressLogEntry[]; active: boolean }
  | { id: string; role: 'assistant'; kind: 'report'; report: CompanyReport }
  | { id: string; role: 'assistant'; kind: 'error'; message: string };

const EXAMPLES = ['Stripe', 'https://tesla.com', 'Notion', 'Zerodha'];

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export default function ChatInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: uid(), role: 'assistant', kind: 'welcome' }]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [models, setModels] = useState(FALLBACK_MODELS);
  const [settings, setSettings] = useState<AppSettings>({
    applicantName: '',
    applicantEmail: '',
    botToken: '',
    channelId: '',
    model: FALLBACK_MODELS[0].id,
  });
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/models')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.models) && d.models.length) {
          setModels(d.models);
          setSettings((s) => ({ ...s, model: d.models[0].id }));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  function updateMessage(id: string, updater: (m: ChatMessage) => ChatMessage) {
    setMessages((prev) => prev.map((m) => (m.id === id ? updater(m) : m)));
  }

  async function runResearch(query: string) {
    const userMsg: ChatMessage = { id: uid(), role: 'user', kind: 'text', content: query };
    const progressId = uid();
    const progressMsg: ChatMessage = { id: progressId, role: 'assistant', kind: 'progress', entries: [], active: true };
    setMessages((prev) => [...prev, userMsg, progressMsg]);
    setIsStreaming(true);

    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: query, model: settings.model }),
      });

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to start research.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';

        for (const part of parts) {
          const line = part.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          let event: ProgressEvent;
          try {
            event = JSON.parse(jsonStr);
          } catch {
            continue;
          }

          if (event.type === 'progress') {
            updateMessage(progressId, (m) => {
              if (m.kind !== 'progress') return m;
              return {
                ...m,
                entries: [...m.entries, { step: event.step, message: event.message ?? '', percent: event.percent }],
              };
            });
          } else if (event.type === 'result' && event.data) {
            updateMessage(progressId, (m) => (m.kind === 'progress' ? { ...m, active: false } : m));
            setMessages((prev) => [
              ...prev,
              { id: uid(), role: 'assistant', kind: 'report', report: event.data as CompanyReport },
            ]);
          } else if (event.type === 'error') {
            updateMessage(progressId, (m) => (m.kind === 'progress' ? { ...m, active: false } : m));
            setMessages((prev) => [
              ...prev,
              { id: uid(), role: 'assistant', kind: 'error', message: event.error || 'Something went wrong.' },
            ]);
          }
        }
      }
    } catch (e: any) {
      updateMessage(progressId, (m) => (m.kind === 'progress' ? { ...m, active: false } : m));
      setMessages((prev) => [
        ...prev,
        { id: uid(), role: 'assistant', kind: 'error', message: e.message || 'Something went wrong.' },
      ]);
    } finally {
      setIsStreaming(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput('');
    runResearch(trimmed);
  }

  async function handleSendDiscord(pdfBase64: string, report: CompanyReport) {
    const res = await fetch('/api/discord', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        botToken: settings.botToken,
        channelId: settings.channelId,
        applicantName: settings.applicantName,
        applicantEmail: settings.applicantEmail,
        companyName: report.companyName,
        companyWebsite: report.website,
        pdfBase64,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, message: json.error || 'Failed to send to Discord.' };
    }
    return { ok: true, message: 'Sent to Discord ✓' };
  }

  const discordConfigured = Boolean(settings.botToken && settings.channelId);

  return (
    <div className="flex flex-1 flex-col rounded-xl border border-ink-700 bg-ink-900/40">
      <div className="flex items-center justify-between border-b border-ink-700 px-4 py-3">
        <div className="flex items-center gap-2 font-mono text-[11px] text-ink-600">
          <Sparkles className="h-3.5 w-3.5 text-signal-teal" />
          model: <span className="text-paper">{settings.model}</span>
        </div>
        <button
          onClick={() => setSettingsOpen(true)}
          className="flex items-center gap-1.5 rounded-md border border-ink-600 px-2.5 py-1.5 text-xs text-ink-600 transition hover:border-signal-teal/40 hover:text-signal-teal"
        >
          <Settings2 className="h-3.5 w-3.5" />
          Settings
        </button>
      </div>

      <div ref={scrollRef} className="dossier-scroll flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6" style={{ maxHeight: '58vh' }}>
        {messages.map((m) => {
          if (m.kind === 'welcome') {
            return (
              <MessageBubble key={m.id} role="assistant">
                <div className="rounded-lg border border-ink-700 bg-ink-900/60 p-4 text-sm text-ink-600">
                  <p className="text-paper/90">
                    Drop in a company name or a website URL and I&rsquo;ll put together a full
                    research dossier — crawled site content, AI-generated insights, competitor
                    analysis, and a downloadable PDF.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {EXAMPLES.map((ex) => (
                      <button
                        key={ex}
                        onClick={() => !isStreaming && runResearch(ex)}
                        className="rounded-full border border-ink-600 px-3 py-1 font-mono text-[11px] text-ink-600 transition hover:border-signal-teal/50 hover:text-signal-teal"
                      >
                        {ex}
                      </button>
                    ))}
                  </div>
                </div>
              </MessageBubble>
            );
          }
          if (m.kind === 'text') {
            return (
              <MessageBubble key={m.id} role="user">
                <div className="rounded-lg bg-signal-teal/10 border border-signal-teal/30 px-4 py-2.5 text-sm text-paper">
                  {m.content}
                </div>
              </MessageBubble>
            );
          }
          if (m.kind === 'progress') {
            return (
              <MessageBubble key={m.id} role="assistant">
                <ProgressTimeline entries={m.entries} active={m.active} />
              </MessageBubble>
            );
          }
          if (m.kind === 'report') {
            return (
              <MessageBubble key={m.id} role="assistant">
                <CompanyReportCard
                  report={m.report}
                  discordConfigured={discordConfigured}
                  applicantName={settings.applicantName}
                  applicantEmail={settings.applicantEmail}
                  onSendDiscord={(pdfBase64) => handleSendDiscord(pdfBase64, m.report)}
                />
              </MessageBubble>
            );
          }
          if (m.kind === 'error') {
            return (
              <MessageBubble key={m.id} role="assistant">
                <div className="rounded-lg border border-signal-coral/40 bg-signal-coral/10 px-4 py-2.5 text-sm text-signal-coral">
                  {m.message}
                </div>
              </MessageBubble>
            );
          }
          return null;
        })}
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-ink-700 p-3 sm:p-4">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter a company name or website URL…"
          disabled={isStreaming}
          className="flex-1 rounded-lg border border-ink-600 bg-ink-800 px-4 py-2.5 text-sm text-paper outline-none placeholder:text-ink-700 focus:border-signal-teal disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isStreaming || !input.trim()}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-signal-teal text-ink-950 transition hover:bg-signal-teal/90 disabled:opacity-40"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>

      <SettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSave={(s) => {
          setSettings(s);
          setSettingsOpen(false);
        }}
        models={models}
      />
    </div>
  );
}
