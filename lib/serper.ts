import type { SearchSnippet } from './types';

const SERPER_URL = 'https://google.serper.dev/search';

// Runs one search query and normalizes results into simple snippets.
export async function serperSearch(query: string, num = 8): Promise<SearchSnippet[]> {
  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) {
    throw new Error('SERPER_API_KEY is not configured on the server.');
  }

  const res = await fetch(SERPER_URL, {
    method: 'POST',
    headers: {
      'X-API-KEY': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ q: query, num }),
    // Serper responses are fast; keep a hard ceiling so one bad query
    // can't stall the whole research pipeline.
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(`Serper search failed (${res.status}) for query: "${query}"`);
  }

  const json = await res.json();
  const organic = Array.isArray(json.organic) ? json.organic : [];

  const snippets: SearchSnippet[] = organic.map((r: any) => ({
    title: r.title ?? '',
    link: r.link ?? '',
    snippet: r.snippet ?? '',
  }));

  // Serper also returns a knowledge graph for well-known entities — fold it
  // in as an extra high-confidence snippet when present.
  if (json.knowledgeGraph) {
    const kg = json.knowledgeGraph;
    snippets.unshift({
      title: kg.title ?? '',
      link: kg.website ?? kg.link ?? '',
      snippet: [kg.description, kg.type, kg.address, kg.phone].filter(Boolean).join(' | '),
    });
  }

  return snippets.filter((s) => s.link || s.snippet);
}

// Tries to guess the official site for a bare company name — searches,
// then skips over social media / directory results to find a real domain.
export async function resolveOfficialWebsite(companyName: string): Promise<{
  url: string | null;
  snippets: SearchSnippet[];
}> {
  const snippets = await serperSearch(`${companyName} official website`, 8);

  const blockedHosts = [
    'linkedin.com',
    'facebook.com',
    'twitter.com',
    'x.com',
    'instagram.com',
    'wikipedia.org',
    'crunchbase.com',
    'glassdoor.com',
    'indeed.com',
    'youtube.com',
    'g2.com',
    'trustpilot.com',
    'bloomberg.com',
    'reddit.com',
  ];

  for (const s of snippets) {
    if (!s.link) continue;
    try {
      const host = new URL(s.link).hostname.replace(/^www\./, '');
      if (blockedHosts.some((b) => host.includes(b))) continue;
      return { url: `https://${host}`, snippets };
    } catch {
      continue;
    }
  }

  return { url: null, snippets };
}
