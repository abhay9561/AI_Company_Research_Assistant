'use client';

import { useState } from 'react';
import { Download, Send, Globe, Phone, MapPin, Building2, AlertTriangle, Users, Link2 } from 'lucide-react';
import type { CompanyReport } from '@/lib/types';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export default function CompanyReportCard({
  report,
  discordConfigured,
  applicantName,
  applicantEmail,
  onSendDiscord,
}: {
  report: CompanyReport;
  discordConfigured: boolean;
  applicantName: string;
  applicantEmail: string;
  onSendDiscord: (pdfBase64: string) => Promise<{ ok: boolean; message: string }>;
}) {
  const [downloading, setDownloading] = useState(false);
  const [sending, setSending] = useState(false);
  const [discordStatus, setDiscordStatus] = useState<string | null>(null);

  async function fetchPdfBase64(): Promise<{ bytes: ArrayBuffer; base64: string }> {
    const res = await fetch('/api/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to generate PDF.');
    }
    const bytes = await res.arrayBuffer();
    const base64 = arrayBufferToBase64(bytes);
    return { bytes, base64 };
  }

  async function handleDownload() {
    setDownloading(true);
    try {
      const { bytes } = await fetchPdfBase64();
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report.companyName.replace(/[^a-z0-9-_]+/gi, '_')}_report.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setDiscordStatus(e.message || 'Download failed.');
    } finally {
      setDownloading(false);
    }
  }

  async function handleSendDiscord() {
    setSending(true);
    setDiscordStatus(null);
    try {
      const { base64 } = await fetchPdfBase64();
      const result = await onSendDiscord(base64);
      setDiscordStatus(result.message);
    } catch (e: any) {
      setDiscordStatus(e.message || 'Failed to send to Discord.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="rounded-xl border border-ink-700 bg-ink-900/70 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink-700 pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-signal-teal">
            Research Dossier
          </p>
          <h3 className="font-display text-xl font-semibold text-paper">{report.companyName}</h3>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="flex items-center gap-1.5 rounded-md border border-signal-teal/40 bg-signal-teal/10 px-3 py-1.5 text-xs font-medium text-signal-teal transition hover:bg-signal-teal/20 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {downloading ? 'Preparing…' : 'Download PDF'}
          </button>
          {discordConfigured && (
            <button
              onClick={handleSendDiscord}
              disabled={sending}
              className="flex items-center gap-1.5 rounded-md border border-ink-600 bg-ink-800 px-3 py-1.5 text-xs font-medium text-paper transition hover:border-signal-amber/50 hover:text-signal-amber disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {sending ? 'Sending…' : 'Send to Discord'}
            </button>
          )}
        </div>
      </div>

      {discordStatus && (
        <p className="mt-3 rounded-md bg-ink-800 px-3 py-2 font-mono text-[11px] text-ink-600">
          {discordStatus}
        </p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <InfoTile icon={<Globe className="h-3.5 w-3.5" />} label="Website" value={report.website} link />
        <InfoTile icon={<Phone className="h-3.5 w-3.5" />} label="Phone" value={report.phone || '—'} />
        <InfoTile icon={<MapPin className="h-3.5 w-3.5" />} label="Address" value={report.address || '—'} />
      </div>

      {report.summary && (
        <p className="mt-5 text-[13.5px] leading-relaxed text-ink-600">{report.summary}</p>
      )}

      <Section icon={<Building2 className="h-3.5 w-3.5" />} title="Products & Services">
        <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {report.products.length ? (
            report.products.map((p, i) => (
              <li key={i} className="flex items-start gap-2 text-[13px] text-paper/90">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-signal-teal" />
                {p}
              </li>
            ))
          ) : (
            <li className="text-[13px] text-ink-600">Not specified</li>
          )}
        </ul>
      </Section>

      <Section icon={<AlertTriangle className="h-3.5 w-3.5" />} title="AI-Generated Pain Points">
        <ul className="space-y-1.5">
          {report.painPoints.length ? (
            report.painPoints.map((p, i) => (
              <li key={i} className="flex items-start gap-2 text-[13px] text-paper/90">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-signal-amber" />
                {p}
              </li>
            ))
          ) : (
            <li className="text-[13px] text-ink-600">None identified</li>
          )}
        </ul>
      </Section>

      <Section icon={<Users className="h-3.5 w-3.5" />} title="Competitors">
        {report.competitors.length ? (
          <div className="overflow-hidden rounded-lg border border-ink-700">
            <table className="w-full text-left text-[12.5px]">
              <thead>
                <tr className="bg-ink-800 text-ink-600">
                  <th className="px-3 py-2 font-mono text-[10px] uppercase tracking-wide">Company</th>
                  <th className="px-3 py-2 font-mono text-[10px] uppercase tracking-wide">Website</th>
                  <th className="hidden px-3 py-2 font-mono text-[10px] uppercase tracking-wide sm:table-cell">
                    Why
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.competitors.map((c, i) => (
                  <tr key={i} className="border-t border-ink-700/70">
                    <td className="px-3 py-2 text-paper/90">{c.name}</td>
                    <td className="px-3 py-2">
                      <a
                        href={c.website}
                        target="_blank"
                        rel="noreferrer"
                        className="text-signal-teal hover:underline"
                      >
                        {c.website?.replace(/^https?:\/\//, '')}
                      </a>
                    </td>
                    <td className="hidden px-3 py-2 text-ink-600 sm:table-cell">{c.reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[13px] text-ink-600">No competitors identified.</p>
        )}
      </Section>

      {report.sources.length > 0 && (
        <Section icon={<Link2 className="h-3.5 w-3.5" />} title={`Sources (${report.sources.length})`}>
          <ul className="space-y-1">
            {report.sources.slice(0, 8).map((s, i) => (
              <li key={i} className="truncate font-mono text-[11px] text-ink-600">
                <a href={s.url} target="_blank" rel="noreferrer" className="hover:text-signal-teal hover:underline">
                  {s.url}
                </a>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <p className="mt-5 font-mono text-[10px] text-ink-700">
        applicant: {applicantName || 'not set'} · {applicantEmail || 'no email set'}
      </p>
    </div>
  );
}

function InfoTile({
  icon,
  label,
  value,
  link,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  link?: boolean;
}) {
  return (
    <div className="rounded-lg border border-ink-700 bg-ink-800/60 p-3">
      <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wide text-ink-600">
        {icon}
        {label}
      </div>
      {link && value !== '—' ? (
        <a
          href={value}
          target="_blank"
          rel="noreferrer"
          className="mt-1 block truncate text-[13px] text-signal-teal hover:underline"
        >
          {value.replace(/^https?:\/\//, '')}
        </a>
      ) : (
        <p className="mt-1 truncate text-[13px] text-paper/90">{value}</p>
      )}
    </div>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-5 border-t border-ink-700 pt-4">
      <div className="mb-2.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-signal-teal">
        {icon}
        {title}
      </div>
      {children}
    </div>
  );
}
