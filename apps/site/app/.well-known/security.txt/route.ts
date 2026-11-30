// RFC 9116. Adresse de contact lue dans SECURITY_CONTACT (.env).
export const dynamic = 'force-static';

export function GET() {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://koeda.nerix.site';
  const contact = process.env.SECURITY_CONTACT ?? `${site}/contact`;
  const expires = new Date(Date.now() + 300 * 864e5).toISOString();
  const body = `Contact: ${contact}\nExpires: ${expires}\nPreferred-Languages: fr, en\nCanonical: ${site}/.well-known/security.txt\nPolicy: ${site}/legal/cgu\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
