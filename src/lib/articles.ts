import { articleSchema, type Article, type HeadingBlock } from './articleSchema';

export type {
  Article,
  ArticleBlock,
  ArticleSeo,
  Author,
  CalloutBlock,
  FigureBlock,
  HeadingBlock,
  KnownArticleBlock,
  KpiItem,
  KpisBlock,
  ListBlock,
  ParagraphBlock,
  QuoteBlock,
  TableBadge,
  TableBlock,
} from './articleSchema';

interface JsonModule {
  default?: unknown;
}

const rawArticleModules = import.meta.glob<JsonModule>('../content/articles/*.json', {
  eager: true,
});

function loadValidatedArticles(): Article[] {
  const articles: Article[] = [];
  for (const [filePath, mod] of Object.entries(rawArticleModules)) {
    const raw = mod && typeof mod === 'object' && 'default' in mod ? mod.default : mod;
    const parsed = articleSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`Invalid article JSON at ${filePath}: ${parsed.error.message}`);
    }
    articles.push(parsed.data);
  }
  return articles;
}

/**
 * List all published articles sorted by publishedAt descending (newest first).
 * Swap this implementation to fetch from an external portal API without changing page code.
 */
export async function listArticles(): Promise<Article[]> {
  return loadValidatedArticles()
    .filter((article) => article.status === 'published')
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

/**
 * Fetch a single published article by slug, or null if not found or not published.
 */
export async function getArticle(slug: string): Promise<Article | null> {
  const articles = await listArticles();
  return articles.find((article) => article.slug === slug) ?? null;
}

/**
 * Extract heading blocks for Table of Contents generation.
 */
export function getArticleHeadings(article: Article): HeadingBlock[] {
  return article.blocks.filter(
    (block): block is HeadingBlock => block.type === 'heading'
  );
}

/**
 * Format an ISO date string into a clean editorial date label.
 */
export function formatArticleDate(isoDate: string): string {
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return isoDate;
  return new Date(parsed).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Derive up to two uppercase initials for the author avatar fallback.
 */
export function getAuthorInitials(name: string): string {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'RH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function decodeBasicEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripTags(html: string): string {
  return decodeBasicEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function inlineHtmlToMarkdown(html: string): string {
  const converted = html
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href, text) => {
      return `[${stripTags(text)}](${href})`;
    })
    .replace(/<strong\b[^>]*>([\s\S]*?)<\/strong>/gi, (_m, text) => `**${stripTags(text)}**`)
    .replace(/<em\b[^>]*>([\s\S]*?)<\/em>/gi, (_m, text) => `*${stripTags(text)}*`)
    .replace(/<[^>]*>/g, '');

  return decodeBasicEntities(converted).replace(/\s+/g, ' ').trim();
}

/**
 * Compute approximate word count across all article blocks for BlogPosting JSON-LD.
 */
export function countArticleWords(article: Article): number {
  const chunks: string[] = [article.title, article.subtitle];

  for (const block of article.blocks) {
    if (block.type === 'heading' && typeof block.text === 'string') {
      chunks.push(block.text);
    } else if ((block.type === 'paragraph' || block.type === 'quote') && typeof block.html === 'string') {
      chunks.push(stripTags(block.html));
    } else if (block.type === 'callout') {
      if (typeof block.title === 'string') chunks.push(block.title);
      if (typeof block.html === 'string') chunks.push(stripTags(block.html));
    } else if (block.type === 'list' && Array.isArray(block.items)) {
      for (const item of block.items) {
        if (typeof item === 'string') chunks.push(stripTags(item));
      }
    } else if (block.type === 'kpis' && Array.isArray(block.items)) {
      for (const item of block.items) {
        chunks.push(item.value, item.label, item.sub);
      }
    } else if (block.type === 'table' && Array.isArray(block.headers) && Array.isArray(block.rows)) {
      chunks.push(...block.headers);
      for (const row of block.rows) {
        for (const cell of row) {
          chunks.push(stripTags(cell));
        }
      }
    } else if (block.type === 'figure' && typeof block.caption === 'string') {
      chunks.push(block.caption);
    }
  }

  return chunks
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

/**
 * Render an article into clean Markdown for AI crawlers and text-first consumers.
 */
export function articleToMarkdown(article: Article, siteUrl: string): string {
  const canonicalUrl = new URL(`/peg-board/articles/${article.slug}`, siteUrl).toString();
  const escapeYaml = (val: string) => `"${val.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

  const lines: string[] = [
    '---',
    `title: ${escapeYaml(article.title)}`,
    `author: ${escapeYaml(article.author.name)}`,
    `date: ${escapeYaml(article.publishedAt)}`,
    `canonical: ${escapeYaml(canonicalUrl)}`,
    '---',
    '',
    `# ${article.title}`,
    '',
    article.subtitle,
    '',
  ];

  for (const block of article.blocks) {
    if (block.type === 'heading') {
      const prefix = block.level === 2 ? '##' : '###';
      lines.push(`${prefix} ${block.text}`, '');
    } else if (block.type === 'paragraph' && typeof block.html === 'string') {
      lines.push(inlineHtmlToMarkdown(block.html), '');
    } else if (block.type === 'quote' && typeof block.html === 'string') {
      lines.push(`> ${inlineHtmlToMarkdown(block.html)}`, '');
    } else if (block.type === 'callout' && typeof block.html === 'string') {
      lines.push(`> **${block.title}:** ${inlineHtmlToMarkdown(block.html)}`, '');
    } else if (block.type === 'list' && Array.isArray(block.items)) {
      block.items.forEach((item, idx) => {
        if (typeof item !== 'string') return;
        const bullet = block.ordered ? `${idx + 1}.` : '-';
        lines.push(`${bullet} ${inlineHtmlToMarkdown(item)}`);
      });
      lines.push('');
    } else if (block.type === 'kpis' && Array.isArray(block.items)) {
      for (const item of block.items) {
        lines.push(`- **${item.value}** — ${item.label}: ${item.sub}`);
      }
      lines.push('');
    } else if (block.type === 'table' && Array.isArray(block.headers) && Array.isArray(block.rows)) {
      const escapeCell = (s: string) => inlineHtmlToMarkdown(s).replace(/\|/g, '\\|');
      lines.push(`| ${block.headers.map(escapeCell).join(' | ')} |`);
      lines.push(`| ${block.headers.map(() => '---').join(' | ')} |`);
      for (const row of block.rows) {
        lines.push(`| ${row.map(escapeCell).join(' | ')} |`);
      }
      lines.push('');
    } else if (block.type === 'figure' && typeof block.src === 'string') {
      const imgUrl = new URL(block.src, siteUrl).toString();
      lines.push(`![${block.alt}](${imgUrl})`);
      if (block.caption) {
        lines.push('', `*${block.caption}*`);
      }
      lines.push('');
    }
  }

  return `${lines.join('\n').trimEnd()}\n`;
}
