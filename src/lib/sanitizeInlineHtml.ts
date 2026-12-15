import sanitizeHtml from 'sanitize-html';

/**
 * Sanitize inline article markup so only <strong>, <em>, and safe <a> tags remain.
 */
export function sanitizeInlineHtml(dirty: string): string {
  return sanitizeHtml(dirty, {
    allowedTags: ['strong', 'em', 'a'],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }),
    },
  });
}
