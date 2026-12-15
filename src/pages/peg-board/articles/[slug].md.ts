import type { APIRoute, GetStaticPaths } from 'astro';
import { siteConfig } from '../../../config/site';
import { articleToMarkdown, getArticle, listArticles } from '../../../lib/articles';

export const getStaticPaths: GetStaticPaths = async () => {
  const articles = await listArticles();
  return articles.map((article) => ({
    params: { slug: article.slug },
  }));
};

export const GET: APIRoute = async ({ params }) => {
  const slug = params.slug ?? '';
  const article = await getArticle(slug);
  if (!article) {
    return new Response('Not found', { status: 404 });
  }

  const markdown = articleToMarkdown(article, siteConfig.url);
  return new Response(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  });
};
