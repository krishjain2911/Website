import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { siteConfig } from '../../../config/site';
import { listArticles } from '../../../lib/articles';

export const GET: APIRoute = async (context) => {
  const articles = await listArticles();
  const site = context.site ?? new URL(siteConfig.url);

  return rss({
    title: 'RHSP Field Notes',
    description:
      'Architectural notes, enterprise AI analysis, and technical comparisons from Round Hole Square Peg (RHSP).',
    site,
    items: articles.map((article) => ({
      title: article.title,
      pubDate: new Date(`${article.publishedAt}T00:00:00Z`),
      description: article.excerpt ?? article.subtitle,
      link: `/peg-board/articles/${article.slug}`,
      author: `${siteConfig.contact.email} (${article.author.name})`,
      categories: [article.kicker, ...article.tags],
    })),
    customData: '<language>en-IN</language>',
  });
};
