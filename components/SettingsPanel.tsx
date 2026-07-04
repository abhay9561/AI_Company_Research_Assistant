'use client';

import { useState } from 'react';
import { X, Settings2, Check } from 'lucide-react';

export interface AppSettings {
  applicantName: string;
  applicantEmail: string;
  botToken: string;
  channelId: string;
  model: string;
}

export default function SettingsPanel({
  open,
  onClose,
  settings,
  onSave,
  models,
}: {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSave: (s: AppSettings) => void;
  models: { id: string; name: string }[];
}) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [saved, setSaved] = useState(false);

  if (!open) return null;

  function update<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setSaved(false);
  }

  function handleSave() {
    onSave(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink-950/70 backdrop-blur-sm">
      <div className="h-full w-full max-w-sm overflow-y-auto border-l border-ink-700 bg-ink-900 p-6 animate-rise dossier-scroll">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-signal-teal" />
            <h2 className="font-display text-base font-semibold text-paper">Settings</h2>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-ink-600 hover:bg-ink-800 hover:text-paper">
            <X className="h-4 w-4" />
          </button>
        </div>

        <FieldGroup label="AI Model">
          <select
            value={draft.model}
            onChange={(e) => update('model', e.target.value)}
            className="w-full rounded-md border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-paper outline-none focus:border-signal-teal"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <p className="mt-1.5 font-mono text-[10px] text-ink-600">Routed via OpenRouter.</p>
        </FieldGroup>

        <FieldGroup label="Applicant name">
          <input
            value={draft.applicantName}
            onChange={(e) => update('applicantName', e.target.value)}
            placeholder="Jane Doe"
            className="w-full rounded-md border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-paper outline-none placeholder:text-ink-700 focus:border-signal-teal"
          />
        </FieldGroup>

        <FieldGroup label="Applicant email">
          <input
            value={draft.applicantEmail}
            onChange={(e) => update('applicantEmail', e.target.value)}
            placeholder="jane@example.com"
            type="email"
            className="w-full rounded-md border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-paper outline-none placeholder:text-ink-700 focus:border-signal-teal"
          />
        </FieldGroup>

        <div className="mt-6 border-t border-ink-700 pt-5">
          <p className="mb-1 font-mono text-[10px] uppercase tracking-widest text-signal-amber">
            Discord Integration (Bonus)
          </p>
          <p className="mb-4 text-[12px] text-ink-600">
            After a report is generated, send the applicant &amp; company details plus the PDF
            straight to a Discord channel.
          </p>

          <FieldGroup label="Discord Bot Token">
            <input
              value={draft.botToken}
              onChange={(e) => update('botToken', e.target.value)}
              placeholder="Bot token"
              type="password"
              className="w-full rounded-md border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-paper outline-none placeholder:text-ink-700 focus:border-signal-teal"
            />
          </FieldGroup>

          <FieldGroup label="Discord Channel ID">
            <input
              value={draft.channelId}
              onChange={(e) => update('channelId', e.target.value)}
              placeholder="123456789012345678"
              className="w-full rounded-md border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-paper outline-none placeholder:text-ink-700 focus:border-signal-teal"
            />
          </FieldGroup>

          <p className="font-mono text-[10px] leading-relaxed text-ink-700">
            Stored only in this browser tab&rsquo;s memory for this session — never persisted
            server-side, never sent anywhere except directly to Discord&rsquo;s API when you
            click &ldquo;Send to Discord&rdquo;.
          </p>
        </div>

        <button
          onClick={handleSave}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-md bg-signal-teal px-4 py-2.5 text-sm font-medium text-ink-950 transition hover:bg-signal-teal/90"
        >
          {saved ? (
            <>
              <Check className="h-4 w-4" /> Saved
            </>
          ) : (
            'Save Configuration'
          )}
        </button>
      </div>
    </div>
  );
}

function FieldGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wide text-ink-600">
        {label}
      </label>
      {children}
    </div>
  );
}
