import * as cheerio from 'cheerio';
import type { CrawledPage } from './types';

const PAGE_CATEGORY_HINTS: { category: string; patterns: RegExp[] }[] = [
  { category: 'home', patterns: [/^\/?$/] },
  { category: 'about', patterns: [/about/i, /company/i, /who-we-are/i, /our-story/i] },
  { category: 'products', patterns: [/product/i, /platform/i, /features/i] },
  { category: 'services', patterns: [/service/i, /what-we-do/i] },
  { category: 'solutions', patterns: [/solution/i, /use-case/i, /industries/i] },
  { category: 'pricing', patterns: [/pricing/i, /plans/i] },
  { category: 'contact', patterns: [/contact/i, /reach-us/i, /get-in-touch/i] },
];

const IGNORE_PATTERNS = [
  /login/i,
  /signin/i,
  /sign-in/i,
  /signup/i,
  /sign-up/i,
  /register/i,
  /account/i,
  /cart/i,
  /checkout/i,
  /privacy/i,
  /terms/i,
  /cookie/i,
  /\.(pdf|png|jpg|jpeg|svg|gif|zip|mp4|mp3|ico|css|js|xml|json)$/i,
  /^mailto:/i,
  /^tel:/i,
  /^#/,
];

function categorize(pathname: string): string {
  for (const { category, patterns } of PAGE_CATEGORY_HINTS) {
    if (patterns.some((p) => p.test(pathname))) return category;
  }
  return 'other';
}

function normalizeUrl(base: string, href: string): string | null {
  try {
    const url = new URL(href, base);
    url.hash = '';
    // Strip trailing slash for de-duplication purposes (except root).
    if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
      url.pathname = url.pathname.slice(0, -1);
    }
    return url.toString();
  } catch {
    return null;
  }
}

async function fetchHtml(url: string, timeoutMs: number): Promise<string | null> {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; CompanyResearchBot/1.0; +https://example.com/bot)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) return null;
    return await res.text();
  } catch {
    return null;
  }
}

function extractReadableText($: cheerio.CheerioAPI): string {
  $('script, style, noscript, svg, nav, footer, iframe').remove();
  const text = $('body').text().replace(/\s+/g, ' ').trim();
  return text.slice(0, 4000);
}

// Crawls a site starting from the homepage, discovers internal links,
// buckets them by page type, and fetches one page per category.
// Skips logins, legal pages, and anything outside the same domain.
export async function crawlWebsite(
  siteUrl: string,
  opts: { maxPages?: number; timeoutMs?: number; onPage?: (p: CrawledPage) => void } = {}
): Promise<CrawledPage[]> {
  const maxPages = opts.maxPages ?? Number(process.env.CRAWLER_MAX_PAGES ?? 8);
  const timeoutMs = opts.timeoutMs ?? Number(process.env.CRAWLER_TIMEOUT_MS ?? 8000);

  const base = siteUrl.startsWith('http') ? siteUrl : `https://${siteUrl}`;
  const pages: CrawledPage[] = [];
  const visited = new Set<string>();

  const homeHtml = await fetchHtml(base, timeoutMs);
  if (!homeHtml) {
    throw new Error(`Could not reach the website at ${base}`);
  }

  const $home = cheerio.load(homeHtml);
  const homePage: CrawledPage = {
    url: base,
    title: $home('title').first().text().trim() || base,
    category: 'home',
    textExcerpt: extractReadableText($home),
  };
  pages.push(homePage);
  visited.add(normalizeUrl(base, base) ?? base);
  opts.onPage?.(homePage);

  // Discover internal links from the homepage nav/body.
  const homeUrl = new URL(base);
  const candidates = new Map<string, string>(); // category -> url

  $home('a[href]').each((_, el) => {
    const href = $home(el).attr('href');
    if (!href) return;
    if (IGNORE_PATTERNS.some((p) => p.test(href))) return;

    const abs = normalizeUrl(base, href);
    if (!abs) return;

    let parsed: URL;
    try {
      parsed = new URL(abs);
    } catch {
      return;
    }
    if (parsed.hostname.replace(/^www\./, '') !== homeUrl.hostname.replace(/^www\./, '')) {
      return; // external link, skip
    }
    if (IGNORE_PATTERNS.some((p) => p.test(parsed.pathname))) return;

    const category = categorize(parsed.pathname);
    if (category === 'home' || category === 'other') return;
    if (!candidates.has(category)) {
      candidates.set(category, abs);
    }
  });

  for (const [category, url] of candidates) {
    if (pages.length >= maxPages) break;
    const normalized = normalizeUrl(url, url) ?? url;
    if (visited.has(normalized)) continue;
    visited.add(normalized);

    const html = await fetchHtml(url, timeoutMs);
    if (!html) continue;

    const $page = cheerio.load(html);
    const page: CrawledPage = {
      url,
      title: $page('title').first().text().trim() || url,
      category,
      textExcerpt: extractReadableText($page),
    };
    pages.push(page);
    opts.onPage?.(page);
  }

  return pages;
}
