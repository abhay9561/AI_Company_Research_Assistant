import { NextRequest } from 'next/server';
import { resolveOfficialWebsite, serperSearch } from '@/lib/serper';
import { crawlWebsite } from '@/lib/crawler';
import { generateCompanyAnalysis } from '@/lib/openrouter';
import { looksLikeUrl, normalizeToHttps, hostnameOf } from '@/lib/url-utils';
import type { CompanyReport, ResearchRequestBody } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

function sseEncode(obj: unknown): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(obj)}\n\n`);
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as ResearchRequestBody;
  const rawInput = (body.input || '').trim();
  const model = body.model || process.env.DEFAULT_OPENROUTER_MODEL || 'openai/gpt-4o-mini';

  if (!rawInput) {
    return new Response(JSON.stringify({ error: 'Please provide a company name or website URL.' }), {
      status: 400,
    });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const emit = (e: object) => controller.enqueue(sseEncode(e));

      try {
        const sources: { label: string; url: string }[] = [];

        // --- Step 1: resolve official website ---
        emit({ type: 'progress', step: 'resolve', message: 'Identifying the official website…', percent: 8 });

        let website: string;
        let resolverSnippets: Awaited<ReturnType<typeof serperSearch>> = [];

        if (looksLikeUrl(rawInput)) {
          website = normalizeToHttps(rawInput);
        } else {
          const resolved = await resolveOfficialWebsite(rawInput);
          resolverSnippets = resolved.snippets;
          if (!resolved.url) {
            throw new Error(`Could not find an official website for "${rawInput}". Try providing the URL directly.`);
          }
          website = resolved.url;
        }
        resolverSnippets.forEach((s) => s.link && sources.push({ label: s.title || s.link, url: s.link }));

        emit({ type: 'progress', step: 'resolve', message: `Resolved website: ${hostnameOf(website)}`, percent: 18 });

        // --- Step 2: crawl website ---
        emit({ type: 'progress', step: 'crawl', message: `Crawling ${hostnameOf(website)}…`, percent: 28 });

        const pages = await crawlWebsite(website, {
          onPage: (p) =>
            emit({
              type: 'progress',
              step: 'crawl',
              message: `Extracted "${p.category}" page (${p.title.slice(0, 60)})`,
              percent: 30,
            }),
        });

        emit({
          type: 'progress',
          step: 'crawl',
          message: `Crawled ${pages.length} page${pages.length === 1 ? '' : 's'} from the site.`,
          percent: 45,
        });

        // --- Step 3: supplementary public search ---
        emit({ type: 'progress', step: 'search', message: 'Searching for contact details and public info…', percent: 55 });

        const companyGuess = looksLikeUrl(rawInput) ? hostnameOf(website) : rawInput;
        const [contactSnippets, competitorSnippets] = await Promise.all([
          serperSearch(`${companyGuess} headquarters address phone number contact`, 5).catch(() => []),
          serperSearch(`${companyGuess} top competitors alternatives`, 6).catch(() => []),
        ]);
        [...contactSnippets, ...competitorSnippets].forEach(
          (s) => s.link && sources.push({ label: s.title || s.link, url: s.link })
        );

        emit({ type: 'progress', step: 'search', message: 'Public search complete.', percent: 65 });

        // --- Step 4: AI analysis ---
        emit({ type: 'progress', step: 'analyze', message: `Analyzing with ${model}…`, percent: 75 });

        const crawledText = pages
          .map((p) => `### [${p.category.toUpperCase()}] ${p.title}\n${p.textExcerpt}`)
          .join('\n\n');
        const searchContext = [...contactSnippets, ...competitorSnippets]
          .map((s) => `- ${s.title}: ${s.snippet} (${s.link})`)
          .join('\n');

        const ai = await generateCompanyAnalysis({
          model,
          companyNameHint: companyGuess,
          websiteHint: website,
          crawledText,
          searchContext,
        });

        emit({ type: 'progress', step: 'competitors', message: 'Identifying competitors…', percent: 88 });

        const report: CompanyReport = {
          companyName: ai.companyName || companyGuess,
          website: ai.website || website,
          phone: ai.phone || '',
          address: ai.address || '',
          products: Array.isArray(ai.products) ? ai.products : [],
          painPoints: Array.isArray(ai.painPoints) ? ai.painPoints : [],
          summary: ai.summary || '',
          competitors: Array.isArray(ai.competitors) ? ai.competitors : [],
          sources: dedupeSources(sources),
          crawledPages: pages.map((p) => ({ url: p.url, category: p.category })),
          model,
          generatedAt: new Date().toISOString(),
        };

        emit({ type: 'progress', step: 'done', message: 'Report ready.', percent: 100 });
        emit({ type: 'result', data: report });
      } catch (err: any) {
        emit({ type: 'error', error: err?.message || 'Something went wrong during research.' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}

function dedupeSources(sources: { label: string; url: string }[]) {
  const seen = new Set<string>();
  const out: { label: string; url: string }[] = [];
  for (const s of sources) {
    if (!s.url || seen.has(s.url)) continue;
    seen.add(s.url);
    out.push(s);
  }
  return out.slice(0, 15);
}
