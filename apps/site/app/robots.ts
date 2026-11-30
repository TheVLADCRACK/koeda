import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// Robots IA autorisés par défaut (être cité par les assistants) ; ALLOW_AI_CRAWLERS=false pour changer d'avis.
const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Meta-ExternalAgent', 'Bytespider', 'Amazonbot', 'cohere-ai', 'DuckAssistBot', 'MistralAI-User'];
const disallow = ['/blog/admin', '/api/', '/*?q=', '/*?*sort=', '/*?*page=', '/livreur/telecharger', '/maintenance', '/en/maintenance', '/affilies', '/en/affilies'];

export default function robots(): MetadataRoute.Robots {
  const allowAi = process.env.ALLOW_AI_CRAWLERS !== 'false';
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow },
      { userAgent: AI_BOTS, ...(allowAi ? { allow: '/', disallow } : { disallow: '/' }) },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
