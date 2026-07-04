import { PDFDocument, StandardFonts, rgb, PDFPage, PDFFont } from 'pdf-lib';
import type { CompanyReport } from './types';

const MARGIN = 50;
const PAGE_W = 595.28; // A4
const PAGE_H = 841.89;
const INK = rgb(0.07, 0.09, 0.15);
const MUTED = rgb(0.4, 0.43, 0.5);
const TEAL = rgb(0.18, 0.75, 0.64);
const AMBER = rgb(0.91, 0.64, 0.24);
const LINE = rgb(0.85, 0.85, 0.85);

// pdf-lib's StandardFonts only support the WinAnsi (Latin-1) character set.
// Real-world scraped/AI-generated text often contains currency symbols,
// smart quotes, em dashes, or other glyphs outside that range, which throws
// at draw time. We transliterate the common cases and strip anything else
// unsupported so PDF generation never crashes on unexpected input.
const CHAR_REPLACEMENTS: Record<string, string> = {
  '\u20B9': 'Rs. ', // ₹ Indian Rupee
  '\u20AC': 'EUR ', // €
  '\u00A3': 'GBP ', // £
  '\u00A5': 'JPY ', // ¥
  '\u2013': '-', // – en dash
  '\u2014': '-', // — em dash
  '\u2018': "'", // ‘
  '\u2019': "'", // ’
  '\u201C': '"', // “
  '\u201D': '"', // ”
  '\u2026': '...', // …
  '\u2022': '-', // •
  '\u00A0': ' ', // non-breaking space
};

function sanitizeText(input: unknown): string {
  if (typeof input !== 'string') return '';
  let out = input;
  for (const [from, to] of Object.entries(CHAR_REPLACEMENTS)) {
    out = out.split(from).join(to);
  }
  // Strip any remaining character outside the WinAnsi-safe Latin-1 range.
  out = out.replace(/[^\u0000-\u00FF]/g, '');
  return out;
}

function sanitizeReport(report: CompanyReport): CompanyReport {
  return {
    ...report,
    companyName: sanitizeText(report.companyName),
    website: sanitizeText(report.website),
    phone: sanitizeText(report.phone),
    address: sanitizeText(report.address),
    summary: sanitizeText(report.summary),
    products: (report.products || []).map(sanitizeText),
    painPoints: (report.painPoints || []).map(sanitizeText),
    competitors: (report.competitors || []).map((c) => ({
      name: sanitizeText(c.name),
      website: sanitizeText(c.website),
      reason: c.reason ? sanitizeText(c.reason) : undefined,
    })),
    sources: (report.sources || []).map((s) => ({
      label: sanitizeText(s.label),
      url: sanitizeText(s.url),
    })),
    model: sanitizeText(report.model),
  };
}

interface Cursor {
  page: PDFPage;
  y: number;
  doc: PDFDocument;
  font: PDFFont;
  bold: PDFFont;
  mono: PDFFont;
}

function newPage(doc: PDFDocument): PDFPage {
  return doc.addPage([PAGE_W, PAGE_H]);
}

function ensureSpace(c: Cursor, needed: number) {
  if (c.y - needed < MARGIN) {
    c.page = newPage(c.doc);
    c.y = PAGE_H - MARGIN;
  }
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = sanitizeText(text).split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const trial = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(trial, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = trial;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawParagraph(c: Cursor, text: string, opts: { size?: number; color?: any; bold?: boolean; gap?: number } = {}) {
  const size = opts.size ?? 10.5;
  const color = opts.color ?? INK;
  const font = opts.bold ? c.bold : c.font;
  const lines = wrapText(text, font, size, PAGE_W - MARGIN * 2);
  for (const line of lines) {
    ensureSpace(c, size + 6);
    c.page.drawText(line, { x: MARGIN, y: c.y, size, font, color });
    c.y -= size + 5;
  }
  c.y -= opts.gap ?? 4;
}

function drawSectionHeading(c: Cursor, label: string) {
  ensureSpace(c, 34);
  c.y -= 6;
  c.page.drawText(label.toUpperCase(), {
    x: MARGIN,
    y: c.y,
    size: 11,
    font: c.bold,
    color: TEAL,
  });
  c.y -= 4;
  c.page.drawLine({
    start: { x: MARGIN, y: c.y },
    end: { x: PAGE_W - MARGIN, y: c.y },
    thickness: 0.75,
    color: LINE,
  });
  c.y -= 16;
}

function drawBullets(c: Cursor, items: string[], color = INK) {
  if (!items.length) {
    drawParagraph(c, '— Not specified —', { size: 10, color: MUTED, gap: 6 });
    return;
  }
  for (const item of items) {
    const lines = wrapText(item, c.font, 10.5, PAGE_W - MARGIN * 2 - 14);
    lines.forEach((line, i) => {
      ensureSpace(c, 16);
      const bullet = i === 0 ? '•' : ' ';
      c.page.drawText(bullet, { x: MARGIN, y: c.y, size: 10.5, font: c.font, color });
      c.page.drawText(line, { x: MARGIN + 14, y: c.y, size: 10.5, font: c.font, color });
      c.y -= 15.5;
    });
  }
  c.y -= 6;
}

export async function generatePdfReport(reportInput: CompanyReport): Promise<Uint8Array> {
  const report = sanitizeReport(reportInput);
  const doc = await PDFDocument.create();
  doc.setTitle(`${report.companyName} — Company Research Report`);
  doc.setProducer('AI Company Research Assistant');

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);

  const page = newPage(doc);
  const c: Cursor = { page, y: PAGE_H - MARGIN, doc, font, bold, mono };

  // --- Header band ---
  c.page.drawRectangle({ x: 0, y: PAGE_H - 100, width: PAGE_W, height: 100, color: INK });
  c.page.drawText('COMPANY RESEARCH REPORT', {
    x: MARGIN,
    y: PAGE_H - 46,
    size: 20,
    font: bold,
    color: rgb(1, 1, 1),
  });
  c.page.drawText(report.companyName, {
    x: MARGIN,
    y: PAGE_H - 70,
    size: 13,
    font,
    color: rgb(0.75, 0.95, 0.9),
  });
  c.page.drawText(`Generated ${new Date(report.generatedAt).toLocaleString()}  ·  Model: ${report.model}`, {
    x: MARGIN,
    y: PAGE_H - 87,
    size: 8.5,
    font: mono,
    color: rgb(0.7, 0.73, 0.8),
  });
  c.y = PAGE_H - 128;

  // --- Company info ---
  drawSectionHeading(c, 'Company Information');
  const infoRows: [string, string][] = [
    ['Website', report.website || '—'],
    ['Phone', report.phone || '—'],
    ['Address', report.address || '—'],
  ];
  for (const [label, value] of infoRows) {
    ensureSpace(c, 16);
    c.page.drawText(`${label}:`, { x: MARGIN, y: c.y, size: 10, font: bold, color: MUTED });
    c.page.drawText(value, { x: MARGIN + 70, y: c.y, size: 10, font, color: INK });
    c.y -= 16;
  }
  c.y -= 6;

  // --- Summary ---
  drawSectionHeading(c, 'Summary');
  drawParagraph(c, report.summary || 'No summary available.', { gap: 8 });

  // --- Products / Services ---
  drawSectionHeading(c, 'Products & Services');
  drawBullets(c, report.products);

  // --- Pain points ---
  drawSectionHeading(c, 'AI-Generated Pain Points');
  drawBullets(c, report.painPoints, INK);

  // --- Competitors ---
  drawSectionHeading(c, 'Competitor Analysis');
  if (!report.competitors.length) {
    drawParagraph(c, 'No competitors identified.', { size: 10, color: MUTED });
  } else {
    const colX = [MARGIN, MARGIN + 150, MARGIN + 320];
    ensureSpace(c, 20);
    c.page.drawText('Company', { x: colX[0], y: c.y, size: 9.5, font: bold, color: MUTED });
    c.page.drawText('Website', { x: colX[1], y: c.y, size: 9.5, font: bold, color: MUTED });
    c.page.drawText('Why', { x: colX[2], y: c.y, size: 9.5, font: bold, color: MUTED });
    c.y -= 14;
    c.page.drawLine({ start: { x: MARGIN, y: c.y + 4 }, end: { x: PAGE_W - MARGIN, y: c.y + 4 }, thickness: 0.5, color: LINE });

    for (const comp of report.competitors) {
      const nameLines = wrapText(comp.name, font, 9.5, 140);
      const siteLines = wrapText(comp.website, font, 9.5, 160);
      const reasonLines = wrapText(comp.reason || '—', font, 9, 155);
      const rowLines = Math.max(nameLines.length, siteLines.length, reasonLines.length, 1);
      ensureSpace(c, rowLines * 13 + 6);
      for (let i = 0; i < rowLines; i++) {
        if (nameLines[i]) c.page.drawText(nameLines[i], { x: colX[0], y: c.y, size: 9.5, font, color: INK });
        if (siteLines[i]) c.page.drawText(siteLines[i], { x: colX[1], y: c.y, size: 9.5, font, color: TEAL });
        if (reasonLines[i]) c.page.drawText(reasonLines[i], { x: colX[2], y: c.y, size: 9, font, color: MUTED });
        c.y -= 13;
      }
      c.y -= 4;
    }
  }

  // --- Sources ---
  if (report.sources.length) {
    drawSectionHeading(c, 'Sources & References');
    for (const s of report.sources.slice(0, 12)) {
      ensureSpace(c, 14);
      c.page.drawText(`• ${s.label}`, { x: MARGIN, y: c.y, size: 8.5, font, color: MUTED });
      c.y -= 10;
      c.page.drawText(s.url, { x: MARGIN + 10, y: c.y, size: 8, font: mono, color: rgb(0.55, 0.58, 0.65) });
      c.y -= 14;
    }
  }

  // Footer on every page
  const pages = doc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(`AI Company Research Assistant  ·  Page ${idx + 1} of ${pages.length}`, {
      x: MARGIN,
      y: 24,
      size: 7.5,
      font: mono,
      color: MUTED,
    });
  });

  return doc.save();
}
