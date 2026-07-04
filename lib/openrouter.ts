const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_MODELS_URL = 'https://openrouter.ai/api/v1/models';

export async function listOpenRouterModels(): Promise<{ id: string; name: string }[]> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return FALLBACK_MODELS;

  try {
    const res = await fetch(OPENROUTER_MODELS_URL, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 3600 },
    });
    if (!res.ok) return FALLBACK_MODELS;
    const json = await res.json();
    const models = (json.data ?? [])
      .map((m: any) => ({ id: m.id as string, name: (m.name as string) ?? m.id }))
      .filter((m: any) => !!m.id);
    return models.length ? models : FALLBACK_MODELS;
  } catch {
    return FALLBACK_MODELS;
  }
}

export const FALLBACK_MODELS = [
  { id: 'openai/gpt-4o-mini', name: 'OpenAI: GPT-4o mini' },
  { id: 'anthropic/claude-3.5-sonnet', name: 'Anthropic: Claude 3.5 Sonnet' },
  { id: 'google/gemini-2.0-flash-001', name: 'Google: Gemini 2.0 Flash' },
  { id: 'meta-llama/llama-3.1-70b-instruct', name: 'Meta: Llama 3.1 70B Instruct' },
  { id: 'mistralai/mistral-large', name: 'Mistral: Large' },
];

// Asks OpenRouter for a single JSON object matching the report shape.
// Doesn't validate the shape beyond parsing — caller does that.
export async function generateCompanyAnalysis(params: {
  model: string;
  companyNameHint: string;
  websiteHint: string;
  crawledText: string;
  searchContext: string;
}): Promise<any> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY is not configured on the server.');
  }

  const systemPrompt = `You are a meticulous B2B company research analyst. You are given raw text scraped from a company's website plus supplementary web search snippets. Produce ONLY a single valid JSON object (no markdown fences, no commentary) with exactly this shape:

{
  "companyName": string,
  "website": string,
  "phone": string,           // "" if unknown
  "address": string,         // "" if unknown
  "products": string[],      // key products/services, concise bullet phrases
  "painPoints": string[],    // 3-6 plausible business pain points this company likely has, inferred from their industry/positioning
  "summary": string,         // 2-4 sentence neutral company overview
  "competitors": [{ "name": string, "website": string, "reason": string }] // 3-5 real, plausible competitors in the same country/industry with similar products
}

Rules:
- Base facts (phone, address, products) strictly on the provided text; do not invent specific data you weren't given.
- Pain points and competitors may use reasonable industry inference, but competitors must be real named companies, not placeholders.
- Return raw JSON only — the response will be parsed directly with JSON.parse.`;

  const userPrompt = `Company name hint: ${params.companyNameHint}
Website: ${params.websiteHint}

--- CRAWLED WEBSITE CONTENT ---
${params.crawledText.slice(0, 12000)}

--- SUPPLEMENTARY SEARCH RESULTS ---
${params.searchContext.slice(0, 4000)}`;

  const res = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://company-research-assistant.vercel.app',
      'X-Title': 'AI Company Research Assistant',
    },
    body: JSON.stringify({
      model: params.model,
      temperature: 0.3,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
    }),
    signal: AbortSignal.timeout(45_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenRouter request failed (${res.status}): ${errText.slice(0, 300)}`);
  }

  const json = await res.json();
  const content: string = json.choices?.[0]?.message?.content ?? '';
  return safeParseJson(content);
}

function safeParseJson(raw: string): any {
  const cleaned = raw
    .trim()
    .replace(/^```json/i, '')
    .replace(/^```/, '')
    .replace(/```$/, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    // Attempt to salvage the first {...} block if the model added prose.
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        /* fall through */
      }
    }
    throw new Error('The AI model returned a response that could not be parsed as JSON.');
  }
}
