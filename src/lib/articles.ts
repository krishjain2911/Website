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
