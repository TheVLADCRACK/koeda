// Crée un compte administrateur du blog dans Neon Auth. Refuse toute adresse absente de ADMIN_EMAILS.
// Usage : npm run admin:create -- --email adresse@exemple.com --name "Prénom Nom"
// Le mot de passe se choisit ensuite sur /blog/admin/mot-de-passe-oublie (code reçu par e-mail, 12 caractères minimum).
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { email: { type: 'string' }, name: { type: 'string' } } });
const email = values.email?.trim().toLowerCase();
const allowed = (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Adresse e-mail invalide (--email).');
if (!allowed.includes(email)) throw new Error('Adresse absente de ADMIN_EMAILS : ajoutez-la au .env avant de créer le compte.');
const { NEON_API_KEY: key, NEON_PROJECT_ID: project, NEON_BRANCH_ID: branch } = process.env;
if (!key || !project || !branch) throw new Error('NEON_API_KEY, NEON_PROJECT_ID et NEON_BRANCH_ID sont requis pour ce script.');

const res = await fetch(`https://console.neon.tech/api/v2/projects/${project}/branches/${branch}/auth/users`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'application/json' },
  body: JSON.stringify({ email, name: values.name?.trim() || email.split('@')[0] }),
});
if (!res.ok) throw new Error(`Neon a refusé la création (${res.status}) : ${(await res.text()).slice(0, 300)}`);
console.log(`Compte créé. Choisissez le mot de passe sur ${process.env.NEXT_PUBLIC_SITE_URL ?? ''}/blog/admin/mot-de-passe-oublie`);
