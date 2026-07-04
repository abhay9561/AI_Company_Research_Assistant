export interface CrawledPage {
  url: string;
  title: string;
  category: string; // home | about | products | services | solutions | contact | pricing | other
  textExcerpt: string;
}

export interface SearchSnippet {
  title: string;
  link: string;
  snippet: string;
}

export interface Competitor {
  name: string;
  website: string;
  reason?: string;
}

export interface CompanyReport {
  companyName: string;
  website: string;
  phone: string;
  address: string;
  products: string[];
  painPoints: string[];
  summary: string;
  competitors: Competitor[];
  sources: { label: string; url: string }[];
  crawledPages: { url: string; category: string }[];
  model: string;
  generatedAt: string;
}

export interface ProgressEvent {
  type: 'progress' | 'result' | 'error';
  step?: string;
  message?: string;
  percent?: number;
  data?: CompanyReport;
  error?: string;
}

export interface ResearchRequestBody {
  input: string;
  model?: string;
}

export interface DiscordRequestBody {
  botToken: string;
  channelId: string;
  applicantName: string;
  applicantEmail: string;
  companyName: string;
  companyWebsite: string;
  pdfBase64: string;
}
