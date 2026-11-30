import { auth } from '@/lib/auth';

// Proxy Neon Auth, réduit au strict nécessaire : lecture de session et déconnexion.
// La connexion, les codes et les mots de passe passent uniquement par les actions serveur de l'admin
// (contrôle ADMIN_EMAILS, limitation, Turnstile) : aucun point d'entrée direct pour créer un compte ou demander un code.
const ALLOWED = new Set(['get-session', 'sign-out']);

async function guard(req: Request, ctx: { params: Promise<{ path: string[] }> }, method: 'GET' | 'POST') {
  const { path } = await ctx.params;
  if (!ALLOWED.has(path.join('/'))) return Response.json({ error: 'not_found' }, { status: 404 });
  const h = auth().handler();
  return h[method](req, ctx);
}

export const GET = (req: Request, ctx: { params: Promise<{ path: string[] }> }) => guard(req, ctx, 'GET');
export const POST = (req: Request, ctx: { params: Promise<{ path: string[] }> }) => guard(req, ctx, 'POST');
