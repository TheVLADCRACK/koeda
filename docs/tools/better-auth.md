# Better Auth : documentation de référence (FR)

**Date de consultation : 20/11/2026**

**Version :** Better Auth 1.7 (« Latest », branche stable). La version 1.8 est en bêta. Source : https://better-auth.com/llms.txt et https://better-auth.com/docs/llms.txt (« This index covers the Better Auth 1.7.x documentation »). Aucun numéro de version exact du paquet n'est indiqué dans les pages lues. Non trouvé dans la documentation : version précise du paquet `better-auth`.

**URLs sources lues (en tête) :**
- https://www.better-auth.com/docs (renvoie la page Introduction, `/docs/introduction`)
- https://www.better-auth.com/docs/installation
- https://www.better-auth.com/docs/basic-usage
- https://www.better-auth.com/docs/integrations/hono
- https://www.better-auth.com/docs/integrations/next
- https://www.better-auth.com/docs/adapters/drizzle
- https://better-auth.com/docs/adapters/postgresql.md (équivalent de l'URL PostgreSQL)
- https://www.better-auth.com/docs/concepts/database
- https://www.better-auth.com/docs/concepts/cli
- https://www.better-auth.com/docs/authentication/email-password
- https://www.better-auth.com/docs/authentication/google
- https://www.better-auth.com/docs/authentication/apple
- https://www.better-auth.com/docs/plugins/email-otp
- https://www.better-auth.com/docs/plugins/organization (lecture partielle, voir section 11)
- https://www.better-auth.com/docs/plugins/admin
- https://www.better-auth.com/docs/concepts/session-management
- https://www.better-auth.com/docs/concepts/rate-limit
- https://www.better-auth.com/docs/concepts/cookies
- https://www.better-auth.com/docs/reference/security
- https://www.better-auth.com/docs/concepts/hooks
- https://www.better-auth.com/docs/concepts/plugins
- https://better-auth.com/docs/guides/your-first-plugin.md (remplace `/docs/guides/create-a-plugin`, qui renvoie 404)
- https://www.better-auth.com/docs/concepts/client
- https://www.better-auth.com/docs/plugins/bearer
- https://better-auth.com/docs/integrations/expo.md (page mobile la plus proche de Capacitor)

**Pages en échec :**
- `https://www.better-auth.com/docs/guides/create-a-plugin` : HTTP 404 (échec permanent, ne pas réessayer). Remplacée par `/docs/guides/your-first-plugin` et `/docs/concepts/plugins`.
- `https://www.better-auth.com/docs/integrations/capacitor` : HTTP 404. Capacitor n'apparaît pas dans l'index officiel (`/docs/llms.txt`). **Non trouvé dans la documentation.**

**Conventions :** le code est reproduit tel quel depuis les pages, parfois raccourci (« extrait »). Les paragraphes sont résumés en français. Les passages issus d'une extraction résumée (et non du texte verbatim) sont signalés.

---

## 1. Installation

Source : `/docs/installation`

```bash
npm install better-auth
```

Variables d'environnement :

```txt
BETTER_AUTH_SECRET=        # au moins 32 caractères ; openssl rand -base64 32
BETTER_AUTH_URL=http://localhost:3000
```

- `BETTER_AUTH_SECRETS` (pluriel) permet la rotation de secret.
- Fichier `auth.ts` : racine du projet, `lib/`, `utils/`, ou sous `src/`, `app/`, `server/`. Exporter sous le nom `auth` ou en `default`.

```ts title="auth.ts"
import { betterAuth } from "better-auth";

export const auth = betterAuth({
  //...
});
```

Base de données (extraits de la page) :

```ts
import { betterAuth } from "better-auth";
import { Pool } from "pg";

export const auth = betterAuth({
    database: new Pool({
        // connection options
    }),
})
```

Les adaptateurs ORM sont listés sur cette page. Le Drizzle s'y écrit `import { drizzleAdapter } from "better-auth/adapters/drizzle";` (voir section 5 pour l'incohérence avec la page Drizzle).

Activation email/mot de passe et GitHub :

```ts
export const auth = betterAuth({
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    github: {
      clientId: process.env.GITHUB_CLIENT_ID as string,
      clientSecret: process.env.GITHUB_CLIENT_SECRET as string,
    },
  },
});
```

Tables : `npx auth@latest generate` (génère le schéma ou un SQL) puis `npx auth@latest migrate` (Kysely uniquement). Voir section 7.

Client : `createAuthClient` depuis `better-auth/react`, `better-auth/vue`, `better-auth/svelte`, `better-auth/solid` ou `better-auth/client` (vanilla). Voir section 18.

---

## 2. Basic usage

Source : `/docs/basic-usage`

Le serveur active l'email/mot de passe ainsi :

```ts
import { betterAuth } from "better-auth"

export const auth = betterAuth({
    emailAndPassword: {
        enabled: true
    }
})
```

**Inscription (client)** :

```ts
const { data, error } = await authClient.signUp.email({
    email,        // adresse e-mail
    password,     // min 8 caractères par défaut
    name,         // nom affiché
    image,        // URL d'image (optionnel)
    callbackURL: "/dashboard"
});
```

Connexion automatique après inscription : active par défaut, désactivable avec `emailAndPassword: { enabled: true, autoSignIn: false }`.

**Connexion (client)** :

```ts
const { data, error } = await authClient.signIn.email({
  email,
  password,
  callbackURL: "/dashboard",
  rememberMe: false   // défaut : true
});
```

**Connexion côté serveur** :

```ts
import { auth } from "./auth";

const response = await auth.api.signInEmail({
    body: {
        email,
        password
    },
    asResponse: true
});
```

**Connexion sociale (client)** : `signIn.social` avec `provider`, `callbackURL`, `errorCallbackURL`, `newUserCallbackURL`, `disableRedirect` (défaut `false`).

```ts
await authClient.signIn.social({
    provider: "github",
    callbackURL: "/dashboard",
    errorCallbackURL: "/error",
    newUserCallbackURL: "/welcome",
    disableRedirect: true,
});
```

**Déconnexion** : `await authClient.signOut();` (avec `fetchOptions.onSuccess` possible).

**Session** :

```tsx
const { data: session, isPending, error, refetch } = authClient.useSession()
```

```ts
const { data: session, error } = await authClient.getSession()
```

Côté serveur :

```ts
const session = await auth.api.getSession({
    headers: await headers() // headers requis
})
```

Avertissement de la page : ne pas appeler les méthodes client côté serveur.

**Plugins** : ajout dans `plugins: [ ... ]` côté serveur, puis `migrate` ou `generate`, puis le plugin client. Exemple donné : `twoFactor()` (`better-auth/plugins`) et `twoFactorClient({ twoFactorPage: "/two-factor" })` (`better-auth/client/plugins`).

---

## 3. Intégration Hono

Source : `/docs/integrations/hono`

Hono et Better Auth utilisent les API Web `Request`/`Response` : montage direct, sans adaptateur.

```ts title="src/index.ts"
import { Hono } from "hono";
import { auth } from "./auth";

const app = new Hono();

app.all("/api/auth/*", (c) => auth.handler(c.req.raw));

export default app;
```

- La route doit correspondre au `basePath` de Better Auth (par défaut `/api/auth`).
- Si l'application utilise `new Hono().basePath("/api")`, monter `app.all("/auth/*", (c) => auth.handler(c.req.raw));`.
- Enregistrer la route d'auth avant tout catch-all.

**CORS** (requêtes cross-origin) :

```ts title="src/index.ts"
import { cors } from "hono/cors";

app.use(
	"/api/auth/*",
	cors({
		origin: "http://localhost:3001",
		credentials: true,
	}),
);
```

Ajouter la même origine dans `trustedOrigins` (`trustedOrigins: ["http://localhost:3001"]`). Avec `credentials`, ne pas utiliser `*`.

**Middleware de session** :

```ts title="src/session-middleware.ts"
import { createMiddleware } from "hono/factory";
import { auth } from "./auth";

type Env = {
	Variables: {
		session: typeof auth.$Infer.Session | null;
	};
};

export const sessionMiddleware = createMiddleware<Env>(async (c, next) => {
	const session = await auth.api.getSession({
		headers: c.req.raw.headers,
	});

	c.set("session", session);

	await next();
});
```

Hono RPC cross-origin : `hc<AppType>(url, { init: { credentials: "include" } })`.

Cloudflare Workers : renvoi vers `/docs/guides/cloudflare` (non lu).

---

## 4. Intégration Next.js

Source : `/docs/integrations/next`

**Route handler** (App Router) :

```ts title="app/api/auth/[...all]/route.ts"
import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);
```

Pages Router : `toNodeHandler` depuis `better-auth/node`, avec `export const config = { api: { bodyParser: false } };`. Le chemin `/api/auth/[...all]` est recommandé.

**Client** : `createAuthClient` depuis `better-auth/react`.

```ts title="lib/auth-client.ts"
import { createAuthClient } from "better-auth/react"

export const authClient = createAuthClient({
})
```

**Server actions : plugin `nextCookies`** (doit être le dernier de la liste) :

```ts title="auth.ts"
import { nextCookies } from "better-auth/next-js";

export const auth = betterAuth({
    plugins: [nextCookies()]
})
```

**Session côté serveur** (RSC, server actions) : `auth.api.getSession({ headers: await headers() })` avec `headers` de `next/headers`. Avertissement : les RSC ne peuvent pas poser de cookie, le cookie cache n'est rafraîchi que via server actions ou route handlers.

**Protection des routes** :

- Next.js 16+ : `middleware.ts` renommé en `proxy.ts`, fonction `proxy`. Exemple avec `auth.api.getSession` (runtime Node) et redirection vers `/sign-in`.
- Vérification par cookie seule (rapide, non sécurisée) :

```ts
import { getSessionCookie } from "better-auth/cookies";

export async function proxy(request: NextRequest) {
	const sessionCookie = getSessionCookie(request);
	if (!sessionCookie) {
		return NextResponse.redirect(new URL("/", request.url));
	}
	return NextResponse.next();
}
```

La page avertit que `getSessionCookie` ne valide pas le cookie : toujours revalider côté serveur. Une variante `getCookieCache(request)` existe dans `better-auth/cookies`.

- Next.js 15.2+ : runtime Node expérimental dans le middleware (`runtime: "nodejs"`). Next.js 13 à 15.1.x : runtime Edge, vérification par cookie uniquement, ou appel HTTP à `/api/auth/get-session`.

Migration : `npx @next/codemod@canary middleware-to-proxy .`

Page de dashboard (exemple) : `auth.api.getSession` puis `redirect("/sign-in")` si vide.

---

## 5. Adaptateur Drizzle / PostgreSQL

Sources : `/docs/adapters/drizzle`, `/docs/adapters/postgresql.md`, `/docs/installation`

**Drizzle : installation** (page Drizzle) :

```bash
npm install @better-auth/drizzle-adapter
```

**Drizzle : configuration** (page Drizzle) :

```ts title="auth.ts"
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { db } from "./database.ts";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "sqlite", // or "pg" or "mysql"
  }),
});
```

> Incohérence : la page Installation utilise `import { drizzleAdapter } from "better-auth/adapters/drizzle";` avec `provider: "pg"`. La page Drizzle utilise le paquet `@better-auth/drizzle-adapter`. Les deux existent dans la doc ; le paquet recommandé pour Drizzle semble être `@better-auth/drizzle-adapter` (non tranché par la doc).

Options utiles : `usePlural: true` ; `schema: { ...schema, user: schema.users }` (renommage de table) ; `schemaName: "auth"` pour PostgreSQL (schéma dédié) ; `@better-auth/drizzle-adapter/relations-v2` pour Drizzle Relations v2.

Jointures : `advanced: { database: { joins: true } }` (depuis la version 1.4.0 pour Drizzle). Les relations doivent figurer dans le schéma Drizzle.

**Migration Drizzle** : `npx auth@latest generate` produit le schéma Drizzle, puis `npx drizzle-kit generate` et `npx drizzle-kit migrate`. `npx auth@latest migrate` ne fonctionne que pour Kysely.

**PostgreSQL direct (Kysely, par défaut)** :

```ts title="auth.ts"
import { betterAuth } from "better-auth";
import { Pool } from "pg";

export const auth = betterAuth({
  database: new Pool({
    connectionString: "postgres://user:password@localhost:5432/database",
  }),
});
```

**Schéma PostgreSQL dédié** :

```ts
export const auth = betterAuth({
  database: {
    dialect: new PostgresDialect({
      pool: new Pool({ connectionString: "postgres://..." }),
    }),
    type: "postgres",
    schemaName: "auth",
  },
});
```

Alternative via `search_path` : `new Pool({ connectionString, options: "-c search_path=auth" })`. Dans ce cas, le schéma doit exister avant `migrate`. Le rôle doit pouvoir créer le schéma et les tables.

Note : `getMigrations` (voir section 7) ne fonctionne pas avec les adaptateurs Drizzle et Prisma.

---

## 6. Schéma de base

Source : `/docs/concepts/database`

Tables requises : `user`, `session`, `account`, `verification`. Les tableaux de champs ne sont pas rendus dans l'extraction, donc les colonnes détaillées sont **non vérifiées** (renvoyer à la page source).

Champs de `session` cités dans `/docs/concepts/session-management` : `id`, `token`, `userId`, `expiresAt`, `ipAddress`, `userAgent`.

- `account` : un compte représente une méthode d'authentification. Le couple `providerId` + `accountId` identifie le compte côté fournisseur ; `id` identifie la ligne locale. Les comptes de mot de passe utilisent `providerId` = `credential`, avec l'`id` de l'utilisateur comme `accountId`.
- Les mots de passe sont stockés dans `account` (et non dans `user`).

**Champs additionnels** (`user.additionalFields`) :

```ts title="auth.ts"
export const auth = betterAuth({
  user: {
    additionalFields: {
      role: {
        type: ["user", "admin"],
        required: false,
        defaultValue: "user",
        input: false,
      },
      lang: {
        type: "string",
        required: false,
        defaultValue: "en",
      },
    },
  },
});
```

`input` (défaut `true`) : accepte la valeur à la création. `returned` (défaut `true`) : la valeur apparaît dans les réponses.

**Renommage de tables et colonnes** :

```ts
export const auth = betterAuth({
  user: {
    modelName: "users",
    fields: { name: "full_name", email: "email_address" },
  },
  session: {
    modelName: "user_sessions",
    fields: { userId: "user_id" },
  },
});
```

**Génération d'ID** : `advanced.database.generateId` accepte `false`, `"serial"`, `"uuid"`, ou une fonction (`() => crypto.randomUUID()`).

**Hooks de base de données** : `databaseHooks.user|session|account` avec `create|update|delete` et `before|after` (voir section 16).

**Stockage secondaire** : interface `SecondaryStorage` (`get`, `getAndDelete`, `increment`, `set`, `delete`). Paquet officiel : `@better-auth/redis-storage` avec `ioredis`.

**Validation du schéma** : au premier usage, Better Auth vérifie les tables. Désactivable avec `advanced.database.validateSchema: false`.

---

## 7. CLI

Source : `/docs/concepts/cli`

Commandes (version courante `auth@latest`) :

| Commande | Rôle |
|---|---|
| `npx auth@latest generate` | Génère le schéma ORM ou un fichier SQL (`schema.sql` pour Kysely). |
| `npx auth@latest migrate` | Applique le schéma (Kysely uniquement). |
| `npx auth@latest check` / `check schema` | Vérifie la configuration. |
| `npx auth@latest create-admin` | Crée un admin (plugin Admin requis). |
| `npx auth@latest init` | Initialise le projet. |
| `npx auth@latest upgrade` | Met à jour les paquets `better-auth` et `@better-auth/*`. |
| `npx auth@latest info` | Diagnostic (`--json` disponible). |
| `npx auth@latest secret` | Génère un secret. |

Les gestionnaires `pnpm dlx`, `yarn dlx` et `bun x` s'utilisent de la même façon.

**Options de `generate`** : `-c, --cwd`, `--output`, `--config`, `-y, --yes`, `--adapter` (`prisma`, `drizzle`, `kysely`), `--dialect` (obligatoire avec `--adapter drizzle`, défaut `postgresql` pour Prisma). Exemple : `npx auth@latest generate --adapter prisma --dialect postgresql`.

**Options de `migrate`** : `--config`, `--yes`. Pour PostgreSQL non standard, `database.schemaName` ou `search_path`.

**Options de `create-admin`** : `--email`, `--password` (demandé si absent), `--name` (défaut `Admin`), `--role` (défaut `admin`), `--data` (JSON), `--no-email-verified`, `--config`, `--force`, `--yes`.

```bash
npx auth@latest create-admin --email admin@example.com --name "Admin" --role admin
```

**CI** : `npx auth@latest migrate --yes`.

**Migration programmatique** (sans CLI, Kysely uniquement) :

```typescript
import { getMigrations } from "better-auth/db/migration";
import { auth } from "./auth";

const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(auth.options);

await runMigrations();
```

Fonctionne avec SQLite/D1, PostgreSQL, MySQL, MSSQL. Ne fonctionne pas avec Prisma ou Drizzle.

**Vérification de schéma** : `npx auth@latest check schema --config ./src/auth.ts`.

---

## 8. Email & mot de passe

Source : `/docs/authentication/email-password`

**Activation** :

```ts
export const auth = betterAuth({
  emailAndPassword: {
    enabled: true,
  },
});
```

Sans `enabled: true`, l'inscription et la connexion par e-mail sont refusées.

**Points documentés** :

- Mot de passe : 8 caractères minimum et 128 maximum par défaut (texte de la page). Le nom exact de l'option de longueur minimale n'apparaît pas dans l'extrait : **non vérifié**.
- Endpoints : `POST /sign-up/email`, `POST /sign-in/email`, `POST /sign-out`, `POST /request-password-reset`, `POST /reset-password`, `POST /change-password`.
- Les méthodes serveur `signUpEmail` nécessitent que les cookies soient renvoyés au client (plugins `nextCookies` ou équivalent).

**Hachage des mots de passe** : **scrypt** par défaut (page Email & Password et page Security). La doc justifie ce choix : OWASP recommande scrypt si argon2id n'est pas disponible, et scrypt est natif dans Node.js. Personnalisation :

```ts title="auth.ts"
import { betterAuth } from "better-auth";
import { hashPassword, verifyPassword } from "./password";

export const auth = betterAuth({
  emailAndPassword: {
    enabled: true,
    password: {
      hash: hashPassword,
      verify: verifyPassword,
    },
  },
});
```

L'exemple de la doc utilise `@node-rs/argon2` (`hash`, `verify`, `algorithm: 2` pour Argon2id). Ce n'est qu'un exemple.

**Vérification d'e-mail** :

```ts title="auth.ts"
import { betterAuth } from "better-auth";
import { sendEmail } from "./email";

export const auth = betterAuth({
  emailVerification: {
    sendVerificationEmail: async ({ user, url, token }, request) => {
      void sendEmail({
        to: user.email,
        subject: "Verify your email address",
        text: `Click the link to verify your email: ${url}`,
      });
    },
  },
});
```

- Ne pas `await` l'envoi (risque de timing attack) ; sur serverless, utiliser `waitUntil`.
- Lien invalide : redirection vers `callbackURL` avec `?error=invalid_token`.
- Obligation de vérification : `emailAndPassword: { requireEmailVerification: true }`. Sans `sendVerificationEmail`, cela ne fonctionne pas pour l'e-mail/mot de passe. Une connexion non vérifiée renvoie un statut `403`.
- Déclenchement manuel : `authClient.sendVerificationEmail({ email, callbackURL: "/" })`.
- `onExistingUserSignUp` : notifier un utilisateur existant lors d'une tentative d'inscription.
- Protection contre l'énumération : active si `requireEmailVerification` est vrai ou si `autoSignIn` est faux ; la réponse est alors identique (200).

**Réinitialisation du mot de passe** :

```ts title="auth.ts"
export const auth = betterAuth({
  emailAndPassword: {
    enabled: true,
    sendResetPassword: async ({ user, url, token }, request) => {
      void sendEmail({
        to: user.email,
        subject: "Reset your password",
        text: `Click the link to reset your password: ${url}`,
      });
    },
    onPasswordReset: async ({ user }, request) => {
      console.log(`Password for user ${user.email} has been reset.`);
    },
    revokeSessionsOnPasswordReset: true,
  },
});
```

- Par défaut, les autres sessions ne sont **pas** révoquées au reset ; `revokeSessionsOnPasswordReset: true` les révoque.
- Demande côté client : `authClient.requestPasswordReset({ email, redirectTo })`.
- Application du nouveau mot de passe : `authClient.resetPassword({ newPassword, token })` (`token` lu dans l'URL).

**Changement de mot de passe (connecté)** :

```ts
const { data, error } = await authClient.changePassword({
    newPassword: "newpassword1234",
    currentPassword: "oldpassword1234",
    revokeOtherSessions: true,
});
```

Le mot de passe est stocké dans `account` avec `providerId` = `credential`.

---

## 9. Fournisseurs sociaux : Google et Apple

### 9.1 Google

Source : `/docs/authentication/google`

**Callback à déclarer** dans la console Google Cloud (Web application) :
- Local : `http://localhost:3000/api/auth/callback/google`
- Production : `https://example.com/api/auth/callback/google`

**Configuration** :

```ts title="auth.ts"
import { betterAuth } from "better-auth"

export const auth = betterAuth({
    baseURL: process.env.BETTER_AUTH_URL,
    socialProviders: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID as string,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
        },
    },
})
```

`baseURL` (ou `BETTER_AUTH_URL`) est requis pour éviter `redirect_uri_mismatch`.

**Connexion** :

```ts
await authClient.signIn.social({
    provider: "google",
});
```

**ID token (sans redirection)** :

```ts
const data = await authClient.signIn.social({
    provider: "google",
    idToken: {
        token: // Google ID Token,
        accessToken: // Google Access Token
    }
})
```

**Plusieurs clients (web, iOS, Android)** : `clientId` peut être un tableau (`[WEB, IOS, ANDROID]`). Le tableau ne sert qu'à la vérification d'audience des ID tokens ; le flux code utilise le premier élément.

**Options** :
- `prompt: "select_account"` : force le choix de compte.
- `hd: "company.com"` : restreint à un domaine Google Workspace (`hd: "*"` pour tout domaine Workspace). Les tokens sans claim `hd` sont rejetés si `hd` est configuré.
- `accessType: "offline"` avec `prompt: "select_account consent"` : obtenir un refresh token à chaque fois.
- `includeGrantedScopes: false` : désactive l'autorisation incrémentale (défaut : `include_granted_scopes=true`).
- Scopes supplémentaires : `authClient.linkSocial({ provider: "google", scopes: ["https://www.googleapis.com/auth/drive.file"] })` (Better Auth ≥ 1.2.7).

### 9.2 Apple

Source : `/docs/authentication/apple`

**Éléments requis** (Apple Developer) : App ID avec « Sign In with Apple », Service ID (qui devient le `clientId`), clé `.p8` (téléchargeable une seule fois), Key ID, Team ID. Return URL : `https://yourdomain.com/api/auth/callback/apple`.

**Client secret = JWT**, à générer avec `jose` (`npm install jose`). Apple refuse une validité supérieure à 15 777 000 secondes (six mois). La doc utilise 180 jours.

```ts title="auth.ts"
import { betterAuth } from "better-auth"
import { importPKCS8, SignJWT } from "jose";

async function generateAppleClientSecret(clientId, teamId, keyId, privateKey) {
    const key = await importPKCS8(privateKey, "ES256");
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({})
        .setProtectedHeader({ alg: "ES256", kid: keyId })
        .setIssuer(teamId)
        .setSubject(clientId)
        .setAudience("https://appleid.apple.com")
        .setIssuedAt(now)
        .setExpirationTime(now + 180 * 24 * 60 * 60)
        .sign(key);
}

export const auth = betterAuth({
    socialProviders: {
        apple: async () => ({
            clientId: process.env.APPLE_CLIENT_ID as string,
            clientSecret: await generateAppleClientSecret(
                process.env.APPLE_CLIENT_ID!,
                process.env.APPLE_TEAM_ID!,
                process.env.APPLE_KEY_ID!,
                process.env.APPLE_PRIVATE_KEY!,
            ),
            // Optional
            appBundleIdentifier: process.env.APPLE_APP_BUNDLE_IDENTIFIER as string,
        }),
    },
    trustedOrigins: ["https://appleid.apple.com"],
})
```

- Sur iOS natif, l'audience est le bundle ID : `appBundleIdentifier` est nécessaire pour l'ID token. Plusieurs audiences : `clientId: string[]` ou `audience: string[]`.
- Apple n'émet l'e-mail qu'à la première autorisation et n'a pas d'endpoint userinfo : prévoir `mapProfileToUser`.
- **Apple ne prend pas en charge `localhost` ni HTTP non TLS** en redirection.

Connexion : `authClient.signIn.social({ provider: "apple" })`. Avec ID token : `idToken: { token, nonce?, accessToken? }`.

---

## 10. Plugin Email OTP

Source : `/docs/plugins/email-otp`

**Serveur** :

```ts title="auth.ts"
import { betterAuth } from "better-auth"
import { emailOTP } from "better-auth/plugins"

export const auth = betterAuth({
    plugins: [
        emailOTP({
            async sendVerificationOTP({ email, otp, type }) {
                if (type === "sign-in") {
                    // Send the OTP for sign in
                } else if (type === "email-verification") {
                    // Send the OTP for email verification
                } else {
                    // Send the OTP for password reset
                }
            },
        })
    ]
})
```

**Client** :

```ts title="auth-client.ts"
import { createAuthClient } from "better-auth/client"
import { emailOTPClient } from "better-auth/client/plugins"

export const authClient = createAuthClient({
    plugins: [
        emailOTPClient()
    ]
})
```

**Types d'OTP** : `sign-in`, `email-verification`, `forget-password` (et `change-email` pour le changement d'e-mail).

**Méthodes client** :
- Envoi : `authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" })`. Endpoint : `POST /email-otp/send-verification-otp`.
- Vérification optionnelle : `authClient.emailOtp.checkVerificationOtp({ email, type, otp })`. Endpoint : `POST /email-otp/check-verification-otp`.
- Connexion : `authClient.signIn.emailOtp({ email, otp, name?, image? })`. Endpoint : `POST /sign-in/email-otp`. Inscription automatique si l'utilisateur n'existe pas (désactivable avec `disableSignUp: true`).
- Vérification d'e-mail : `authClient.emailOtp.verifyEmail({ email, otp })`. Endpoint : `POST /email-otp/verify-email`.
- Réinitialisation : `authClient.emailOtp.requestPasswordReset({ email })` (endpoint `POST /email-otp/request-password-reset`), puis `authClient.emailOtp.resetPassword({ email, otp, password })` (endpoint `POST /email-otp/reset-password`).
- Changement d'e-mail : `requestEmailChange({ newEmail, otp? })` et `changeEmail({ newEmail, otp })`. Désactivé par défaut (`changeEmail: { enabled: true }`). `verifyCurrentEmail: true` exige une confirmation par l'e-mail actuel.

Note : `/forget-password/email-otp` est déprécié.

**Options** (valeurs par défaut documentées) :
- `otpLength` : `6`.
- `expiresIn` : `300` secondes.
- `allowedAttempts` : `3`. Dépassement : erreur `TOO_MANY_ATTEMPTS`.
- `sendVerificationOnSignUp` : `false`.
- `disableSignUp` : `false`.
- `generateOTP` : fonction (défaut : nombre aléatoire à 6 chiffres).
- `resendStrategy` : `"rotate"` (défaut) ou `"reuse"`.
- `storeOTP` : `plain` (défaut), `hashed`, `encrypted`, ou objet `{ encrypt, decrypt }` / `{ hash }`.
- `overrideDefaultEmailVerification: true` : remplace le lien de vérification par un OTP.

Exemple : `emailOTP({ otpLength: 8, expiresIn: 600 })`.

**Important** : `sendVerificationOTP` ne doit pas être `await`-é côté envoi (risque de timing attack).

---

## 11. Plugin Organization (multi-tenant)

Source : `/docs/plugins/organization`. **Lecture partielle** : la première partie du document est verbatim ; la suite (rôles, permissions, schéma, options, teams) provient d'un résumé du modèle d'extraction et n'est pas vérifiée mot pour mot.

**Serveur** :

```ts title="auth.ts"
import { betterAuth } from "better-auth"
import { organization } from "better-auth/plugins"

export const auth = betterAuth({
    plugins: [
        organization()
    ]
})
```

**Client** :

```ts title="auth-client.ts"
import { createAuthClient } from "better-auth/client"
import { organizationClient } from "better-auth/client/plugins"

export const authClient = createAuthClient({
    plugins: [
        organizationClient()
    ]
})
```

**Migration** : `npx auth migrate` ou `npx auth generate` (sans `@latest` dans cette page).

**Création** :

```ts
const { data, error } = await authClient.organization.create({
    name: "My Organization",
    slug: "my-org",
    logo: "https://example.com/logo.png",
    metadata,
    keepCurrentActiveOrganization: false,
});
```

Endpoint : `POST /organization/create`. Côté serveur : `auth.api.createOrganization({ body: { ..., userId } , headers })`. Si des headers de session sont fournis, `userId` est ignoré. `userId` ne sert qu'aux appels serveur sans session.

**Restreindre la création** :

```ts
organization({
  allowUserToCreateOrganization: async (user) => {
    const subscription = await getSubscription(user.id);
    return subscription.plan === "pro";
  },
})
```

**Slug** : `authClient.organization.checkSlug({ slug })` (endpoint `POST /organization/check-slug`).

**Hooks d'organisation** (`organizationHooks`) : `beforeCreateOrganization`, `afterCreateOrganization`, `beforeUpdateOrganization`, `afterUpdateOrganization`, `beforeAddMember`, `afterAddMember`, `beforeRemoveMember`, `afterRemoveMember`, `beforeUpdateMemberRole`, `afterUpdateMemberRole`, `beforeCreateInvitation`, `afterCreateInvitation`, `beforeAcceptInvitation`, `afterAcceptInvitation`, `beforeRejectInvitation`, `afterRejectInvitation`, `beforeCancelInvitation`, `afterCancelInvitation`, et les hooks d'équipe (`beforeCreateTeam`, `afterAddTeamMember`, etc.). Une erreur levée dans un hook `before` stoppe l'opération. Le hook `organizationCreation` est déprécié.

**Organisation active** :

```ts
const { data, error } = await authClient.organization.setActive({
    organizationId: "org-id",
    organizationSlug: "org-slug",
});
```

Endpoint : `POST /organization/set-active`. `null` désactive l'organisation active. Hooks React : `authClient.useActiveOrganization()` et `authClient.useListOrganizations()`.

Lecture : `organization.list()` (`GET /organization/list`), `getOrganization` (`GET /organization/get-organization`), `getFullOrganization` (`GET /organization/get-full-organization`, `membersLimit` défaut 100).

Mise à jour : `authClient.organization.update({ data: { name, slug, logo, metadata }, organizationId })` (`POST /organization/update`).

Suppression : `authClient.organization.delete({ organizationId })` (`POST /organization/delete`). `disableOrganizationDeletion: true` la désactive.

**Invitations** :

```ts title="auth.ts"
organization({
  async sendInvitationEmail(data) {
    const inviteLink = `https://example.com/accept-invitation/${data.id}`;
    sendOrganizationInvitation({
      email: data.email,
      invitedByUsername: data.inviter.user.name,
      invitedByEmail: data.inviter.user.email,
      teamName: data.organization.name,
      inviteLink,
    });
  },
})
```

```ts
await authClient.organization.inviteMember({
    email: "example@gmail.com",
    role: "member",
    organizationId: "org-id",
    resend: true,
    teamId: "team-id",
});
```

Endpoint : `POST /organization/invite-member` (serveur : `auth.api.createInvitation`). Acceptation : `authClient.organization.acceptInvitation({ invitationId })` (`POST /organization/accept-invitation`), à appeler après connexion, avec la session dont l'e-mail correspond à l'invitation.

`requireEmailVerificationOnInvitation: true` : recommandé si les IDs d'invitation peuvent être vus hors de la boîte de l'invité.

Annulation : `authClient.organization.cancelInvitation({ invitationId })`. Refus : `rejectInvitation` (`POST /organization/reject-invitation`, résumé).

**Teams** : `organization({ teams: { enabled: true } })`. Options résumées (non vérifiées) : `maximumTeams`, `maximumMembersPerTeam`, `allowRemovingAllTeams`.

**Rôles et permissions** (résumé, non vérifié verbatim) : `owner`, `admin`, `member` ; contrôle d'accès dynamique via `createAccessControl`, `ac.newRole` et `dynamicAccessControl: { enabled: true }`. Options résumées : `organizationLimit`, `creatorRole`, `membershipLimit` (100), `invitationExpiresIn` (48 h), `invitationLimit` (100).

---

## 12. Plugin Admin

Source : `/docs/plugins/admin`

**Serveur** :

```ts title="auth.ts"
import { betterAuth } from "better-auth"
import { admin } from "better-auth/plugins"

export const auth = betterAuth({
    plugins: [
        admin()
    ]
})
```

**Client** :

```ts title="auth-client.ts"
import { createAuthClient } from "better-auth/client"
import { adminClient } from "better-auth/client/plugins"

export const authClient = createAuthClient({
    plugins: [
        adminClient()
    ]
})
```

**Premier administrateur** : `npx auth@latest create-admin --email admin@example.com --name "Admin" --role admin` (voir section 7).

**Qui est admin** : un utilisateur avec le rôle `admin`, ou dont l'ID figure dans `adminUserIds`.

**Méthodes client** (chacune avec endpoint associé) :

```ts
await authClient.admin.createUser({ email, password, name, role: "user", data: { customField: "customValue" } });  // POST /admin/create-user
await authClient.admin.listUsers({ query: { searchValue, searchField: "name", searchOperator: "contains", limit: 100, offset: 0 } }); // GET /admin/list-users
await authClient.admin.getUser({ query: { id: "user-id" } }); // GET /admin/get-user
await authClient.admin.setRole({ userId: "user-id", role: "admin" }); // POST /admin/set-role
await authClient.admin.setUserPassword({ newPassword, userId }); // POST /admin/set-user-password
await authClient.admin.updateUser({ userId, data: { name: "John Doe" } }); // POST /admin/update-user
await authClient.admin.banUser({ userId, banReason: "Spamming", banExpiresIn: 60 * 60 * 24 * 7 }); // POST /admin/ban-user
await authClient.admin.unbanUser({ userId }); // POST /admin/unban-user
await authClient.admin.listUserSessions({ userId }); // POST /admin/list-user-sessions
await authClient.admin.revokeUserSession({ sessionToken }); // POST /admin/revoke-user-session
await authClient.admin.revokeUserSessions({ userId }); // POST /admin/revoke-user-sessions
await authClient.admin.impersonateUser({ userId }); // POST /admin/impersonate-user
await authClient.admin.stopImpersonating(); // POST /admin/stop-impersonating
await authClient.admin.removeUser({ userId }); // POST /admin/remove-user (suppression définitive)
```

- `banUser` révoque toutes les sessions de l'utilisateur. Sans `banExpiresIn`, le bannissement est permanent.
- `impersonateUser` : session de 1 heure par défaut (option `impersonationSessionDuration`). Par défaut, un admin ne peut pas impersonner un autre admin ; il faut la permission `impersonate-admins` (`allowImpersonatingAdmins` est déprécié).
- `listUsers` : 100 lignes par défaut. Retourne `users`, `total`, `limit`, `offset`.

**Options** :

```ts
admin({
  defaultRole: "regular",            // défaut : "user"
  adminRoles: ["admin", "superadmin"], // défaut : ["admin"]
  adminUserIds: ["user_id_1"],        // défaut : []
  impersonationSessionDuration: 60 * 60 * 24, // défaut : 1 heure
  defaultBanReason: "Spamming",       // défaut : "No reason"
  defaultBanExpiresIn: 60 * 60 * 24,  // défaut : permanent
  bannedUserMessage: "Custom banned user message", // ou fonction (user) => string
})
```

**Contrôle d'accès** : `createAccessControl` depuis `better-auth/plugins/access`. Les statements par défaut sont dans `better-auth/plugins/admin/access` (`defaultStatements`, `adminAc`).

```ts title="permissions.ts"
import { createAccessControl } from "better-auth/plugins/access";

const statement = {
    project: ["create", "share", "update", "delete"],
} as const;

const ac = createAccessControl(statement);

export const user = ac.newRole({
    project: ["create"],
});
```

Passage au plugin serveur et client : `adminPlugin({ ac, roles: { admin, user, myCustomRole } })`.

Permissions par défaut : `user` (`create`, `list`, `set-role`, `ban`, `impersonate`, `impersonate-admins`, `delete`, `set-password`, `set-email`, `set-phone`, `get`, `update`) et `session` (`list`, `revoke`, `delete`).

Vérification : `authClient.admin.hasPermission({ permissions: { project: ["create"] } })` ; côté serveur `auth.api.userHasPermission({ body: { userId, permissions } })` ; `authClient.admin.checkRolePermission({ role, permissions })` (synchrone, côté client).

**Schéma** : colonnes ajoutées à `user` (`role`, `banned`, `banReason`, `banExpires`, d'après l'exemple `customSyntheticUser`) et une colonne à `session` (détail non rendu : **non vérifié**). Plusieurs rôles sont stockés séparés par des virgules.

---

## 13. Sessions

Source : `/docs/concepts/session-management`

**Table `session`** : `id`, `token`, `userId`, `expiresAt`, `ipAddress`, `userAgent`.

**Expiration** :

```ts title="auth.ts"
export const auth = betterAuth({
    session: {
        expiresIn: 60 * 60 * 24 * 7, // 7 days
        updateAge: 60 * 60 * 24 // 1 day
    }
})
```

- Défaut : 7 jours (`expiresIn`).
- Quand la session est utilisée et que `updateAge` est atteint, l'expiration est repoussée à maintenant + `expiresIn`. La valeur par défaut de `updateAge` n'est pas indiquée dans la page (**non vérifié**, l'exemple utilise 1 jour).
- `disableSessionRefresh: true` désactive le rafraîchissement.
- `deferSessionRefresh: true` : `GET /get-session` devient en lecture seule (`needsRefresh: true`), et le client appelle `POST` pour rafraîchir (utile avec réplicas en lecture).

**Fraîcheur** : `freshAge` (défaut 1 jour, soit `60 * 60 * 24`) ; `freshAge: 0` désactive le contrôle.

**Gestion** (client) :

```ts
const { data: session } = await authClient.getSession()
const { data } = authClient.useSession()
const sessions = await authClient.listSessions()
await authClient.revokeSession({ token: "session-token" })
await authClient.revokeOtherSessions()
await authClient.revokeSessions()
await authClient.updateSession({ theme: "dark", language: "en" }) // champs additionnels uniquement
```

`changePassword({ newPassword, currentPassword, revokeOtherSessions: true })` révoque les autres sessions.

**Cookie cache** (`session_data`) :

```ts title="auth.ts"
export const auth = betterAuth({
    session: {
        cookieCache: {
            enabled: true,
            maxAge: 5 * 60,
            strategy: "compact" // ou "jwt" ou "jwe"
        }
    }
});
```

- Stratégies : `compact` (défaut, base64url + HMAC-SHA256), `jwt` (HS256 par défaut), `jwe` (chiffré, A256CBC-HS512).
- Avertissement : une session révoquée peut rester active sur d'autres appareils jusqu'à l'expiration du cache (`maxAge`). Solutions : désactiver le cache, réduire `maxAge`, ou `disableCookieCache: true` pour les opérations sensibles.
- Avec base de données ou stockage secondaire, passkey, 2FA, liaison de compte et changement de téléphone revérifient toujours la session en base.
- Forcer la base : `authClient.getSession({ query: { disableCookieCache: true } })`.
- `refreshCache` (stateless) : `true` (rafraîchit à 80 % de `maxAge`) ou `{ updateAge: 60 }`.
- `cookieCache.version` : changer la version invalide toutes les sessions en mode stateless.

**Stockage secondaire** : `storeSessionInDatabase: true` (écrit aussi en base) ; `preserveSessionInDatabase: true` (conserve la ligne, marquée terminée, après révocation).

**Mode stateless** : sans base de données, Better Auth active automatiquement le mode stateless. Configuration manuelle :

```ts
session: {
    cookieCache: {
        enabled: true,
        maxAge: 7 * 24 * 60 * 60,
        strategy: "jwe",
        refreshCache: true,
    },
},
account: {
    storeStateStrategy: "cookie",
    storeAccountCookie: true,
}
```

**Champs personnalisés de session** : `customSession` (plugin `better-auth/plugins`) modifie la réponse de `getSession`/`useSession` ; le cache ne contient pas les champs personnalisés.

---

## 14. Rate limiting

Source : `/docs/concepts/rate-limit`

- **Défaut en production** : fenêtre de 10 secondes, 100 requêtes.
- **Développement** : désactivé par défaut ; activer avec `rateLimit: { enabled: true }`.
- Les appels `auth.api` ne sont **pas** limités ; seules les requêtes client le sont.

```ts title="auth.ts"
export const auth = betterAuth({
    rateLimit: {
        window: 60,  // secondes
        max: 100,
        customRules: {
            "/sign-in/email": {
                window: 10,
                max: 3,
            },
            "/two-factor/*": async (request) => {
                return { window: 10, max: 3 };
            },
            "/get-session": false, // désactive la limite pour cette route
        },
    },
})
```

Règles par plugin : `twoFactor` ajoute `/two-factor/*` (3 requêtes / 10 s).

**Stockage** :
- `memory` (défaut).
- `storage: "database"` avec `modelName: "rateLimit"` (optionnel). Exécuter `npx auth@latest migrate` (Kysely) ou `generate` puis migration ORM.
- `storage: "secondary-storage"`.
- `customStorage.consume(key, rule)` : doit vérifier et incrémenter en une seule opération (retourne `{ allowed, retryAfter }`). Les méthodes séparées `get`/`set` ne sont plus acceptées.

**IP** : par défaut, lecture de `X-Forwarded-For`, que le client peut forger. Configurations documentées :

| Situation | Réglage |
|---|---|
| Un proxy pose l'adresse dans son propre en-tête | `advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } }` |
| Des proxys ajoutent à `X-Forwarded-For` | `advanced: { ipAddress: { trustedProxies: ["192.0.2.10", "10.0.0.0/24"] } }` |
| Clients directs | `ipAddressHeaders: []` (un seul compteur par chemin), ou un en-tête posé par le serveur |

- `advanced.ipAddress.disableIpTracking: true` désactive le rate limiting pour toutes les requêtes HTTP.
- IPv6 : limité par sous-réseau `/64` (option `ipv6Subnet`).

**Réponse 429** : en-tête `X-Retry-After` (secondes). Gestion côté client via `fetchOptions.onError` (`response.status === 429`).

**Schéma** (si stockage en base) : table `rateLimit` (colonnes non rendues : non vérifié).

---

## 15. Sécurité : trustedOrigins, CSRF, cookies

Sources : `/docs/reference/security`, `/docs/concepts/cookies`

### 15.1 trustedOrigins

```typescript
{
  trustedOrigins: [
    "https://example.com",
    "https://app.example.com",
    "http://localhost:3000"
  ]
}
```

- Ne pas laisser `localhost` dans la liste en production (avertissement de la page).
- Jokers : `"*.example.com"` (tout protocole), `"https://*.example.com"` (HTTPS seulement), `"http://*.dev.example.com"`.
- Schémas personnalisés : `"myapp://"`, `"chrome-extension://ID"`, `"exp://**"`, `"exp://10.0.0.*:*/**"`.
- Liste dynamique : `trustedOrigins: async (request) => { ... }` (appelée à chaque requête).
- Chemins relatifs de callback : doivent commencer par un seul `/` (pas de `//`, pas de barre oblique inverse).
- `baseURL` est automatiquement de confiance.

### 15.2 CSRF

- Requêtes non « simples » exigées pour les changements d'état (en-tête non simple ou `Content-Type: application/json`). Certaines routes (inscription/connexion e-mail) acceptent `application/x-www-form-urlencoded`, protégées par validation d'origine et Fetch Metadata.
- Validation de l'en-tête `Origin` contre `trustedOrigins`.
- Fetch Metadata (`Sec-Fetch-Site`, `Sec-Fetch-Mode`, `Sec-Fetch-Dest`) pour la protection de première connexion sans cookie.
- Les appels `auth.api` directs **ne passent pas** ces contrôles. Pour une route personnalisée qui modifie un état, la doc recommande de vérifier : `const context = await auth.$context; if (!origin || !context.isTrustedOrigin(origin)) { ... }`.

Désactivation (à éviter en production) :

```typescript
{
  advanced: {
    disableCSRFCheck: true   // désactive la protection CSRF
  }
}
```

```typescript
{
  advanced: {
    disableOriginCheck: true // désactive la validation des URL ET la CSRF (rétrocompatibilité)
  }
}
```

### 15.3 Cookies

- Défauts documentés : `httpOnly` ; `secure` si l'URL de base est en `https` (ou en production) ; `SameSite=Lax`.
- Préfixe : `advanced: { cookiePrefix: "my-app" }` (défaut `better-auth`, format `${prefix}.${name}`).
- Noms personnalisés : `advanced: { cookies: { session_token: { name: "custom_session_token", attributes: {} } } }`.
- Cookies par défaut : `session_token`, `session_data` (si cookie cache), `dont_remember`.
- Forcer le mode sécurisé : `advanced: { useSecureCookies: true }`.
- Sous-domaines : `advanced: { crossSubDomainCookies: { enabled: true, domain: "example.com" } }`. Limiter le domaine au minimum nécessaire.
- Attributs par défaut modifiables : `defaultCookieAttributes` (`advanced`).
- Safari ITP : éviter les API cross-domain. Solutions documentées : reverse proxy (Netlify `[[redirects]]` ou Vercel `rewrites`) ou domaine parent partagé.

**Proxy de confiance** : `advanced: { trustedProxyHeaders: true }` permet de dériver l'URL de base depuis `X-Forwarded-Host` et `X-Forwarded-Proto`. Activer uniquement si le proxy réécrit ces en-têtes.

### 15.4 Autres

- Hachage : scrypt (section 8).
- OAuth : `state` et PKCE, stockés en verification ou dans un cookie (`storeStateStrategy: "cookie"`).
- Requêtes sortantes vers les fournisseurs OAuth/OIDC : pas de suivi de redirection.
- Signalement de vulnérabilités : GitHub Security Advisories (lien dans la page).
- Rotation de secret : `secrets` (option) ou `BETTER_AUTH_SECRETS`.

---

## 16. Hooks

Sources : `/docs/concepts/hooks`, `/docs/concepts/database` (database hooks), `/docs/concepts/plugins` (hooks de plugin)

**Hooks d'endpoint** (`hooks.before` et `hooks.after`, un seul `createAuthMiddleware` par clé) :

```ts title="auth.ts"
import { betterAuth } from "better-auth";
import { createAuthMiddleware, APIError } from "better-auth/api";

export const auth = betterAuth({
    hooks: {
        before: createAuthMiddleware(async (ctx) => {
            if (ctx.path !== "/sign-up/email") {
                return;
            }
            if (!ctx.body?.email.endsWith("@example.com")) {
                throw new APIError("BAD_REQUEST", {
                    message: "Email must end with @example.com",
                });
            }
        }),
    },
});
```

Hook after :

```ts
after: createAuthMiddleware(async (ctx) => {
    if (ctx.path.startsWith("/sign-up")) {
        const newSession = ctx.context.newSession;
        if (newSession) {
            sendMessage({ type: "user-register", name: newSession.user.name })
        }
    }
}),
```

Modifier la requête (before) : retourner `{ context: { ...ctx, body: { ...ctx.body, name: "John Doe" } } }`.

**Éléments de `ctx`** : `ctx.path`, `ctx.body`, `ctx.headers`, `ctx.request`, `ctx.query`, `ctx.context`.

- Réponses : `ctx.json({...})` ; redirection : `throw ctx.redirect("/sign-up/name")`.
- Cookies : `ctx.setCookie`, `ctx.setSignedCookie`, `ctx.getCookie`, `ctx.getSignedCookie`.
- Erreurs : `throw new APIError("BAD_REQUEST", { message })` (import depuis `better-auth/api`).
- `ctx.context` : `newSession` (after), `returned`, `responseHeaders`, `authCookies.sessionToken.name`, `secret`, `password.hash` / `password.verify`, `adapter`, `internalAdapter`, `generateId`, `runInBackground(task)`, `runInBackgroundOrAwait(task)` (configuré par `advanced.backgroundTasks`).

**Hooks de base de données** (`databaseHooks`) : modèles `user`, `session`, `account`, avec `create`/`update`/`delete` et `before`/`after`.

```typescript title="auth.ts"
export const auth = betterAuth({
  databaseHooks: {
    user: {
      create: {
        before: async (user, ctx) => {
          return {
            data: {
              ...user,
              firstName: user.name.split(" ")[0],
            },
          };
        },
        after: async (user) => {
          // ex. créer un client Stripe
        },
      },
    },
  },
});
```

- `before` : retourner `false` pour annuler, ou `{ data }` pour remplacer la charge utile.
- Erreur : `throw new APIError("BAD_REQUEST", { message: "..." })`.
- `after` : exécuté après commit si transaction ; ignoré si rollback.
- Avec `ctx.context.session` dans un hook `update`, on accède à l'utilisateur connecté.

**Hooks de plugin** (`hooks.before` / `hooks.after` sous forme de tableaux) : voir section 17.

---

## 17. Création de plugin personnalisé

Sources : `/docs/concepts/plugins`, `/docs/guides/your-first-plugin.md` (remplace la page 404 `/docs/guides/create-a-plugin`)

**Plugin serveur minimal** (`id` est la seule propriété requise) :

```ts title="plugin.ts"
import type { BetterAuthPlugin } from "better-auth";

export const myPlugin = () => {
    return {
        id: "my-plugin",
    } satisfies BetterAuthPlugin
}
```

Recommandé : une fonction, pour accepter des options.

**Endpoints** : `createAuthEndpoint` depuis `better-auth/api`, basé sur better-call. Règles : chemin en kebab-case, méthodes `GET` (lecture) ou `POST` (modification), préfixer les chemins par le nom du plugin.

```ts title="plugin.ts"
import { createAuthEndpoint } from "better-auth/api";
import type { BetterAuthPlugin } from "better-auth";

const myPlugin = () => {
    return {
        id: "my-plugin",
        endpoints: {
            getHelloWorld: createAuthEndpoint("/my-plugin/hello-world", {
                method: "GET",
            }, async(ctx) => {
                return ctx.json({
                    message: "Hello World"
                })
            })
        }
    } satisfies BetterAuthPlugin
}
```

**Contexte** (`ctx.context`) : `options`, `tables`, `baseURL`, `session`, `secret`, `authCookie`, `logger`, `db` (Kysely), `adapter` (recommandé), `internalAdapter` (ex. `internalAdapter.createSession(userId)`), `createAuthCookie`, `trustedOrigins`, `isTrustedOrigin`.

**Schéma** (tables et colonnes) :

```ts title="plugin.ts"
const myPlugin = () => {
    return {
        id: "my-plugin",
        schema: {
            myTable: {
                fields: {
                    name: {
                        type: "string"
                    }
                },
                modelName: "myTable"
            }
        }
    } satisfies BetterAuthPlugin
}
```

Types : `string`, `number`, `boolean`, `date`. Options : `required`, `unique`, `references: { model, field, onDelete }` (défaut `cascade`), `fieldName`, `indexes` (tableau), `disableMigration`.

> Incohérence : la page Concepts indique que `required` vaut `true` par défaut ; le guide indique `false`. Vérifier la valeur attendue avant d'écrire le schéma.

Champs sur `user` ou `session` : `schema: { user: { fields: { birthday: { type: "date", required: true } } } }`. Les types sont inférés. La doc recommande de ne pas stocker de données sensibles dans `user` ou `session`.

**Hooks de plugin** (tableaux `before` / `after` avec `matcher` et `handler`) :

```ts title="plugin.ts"
import { createAuthMiddleware, APIError } from "better-auth/api";

hooks: {
    before: [{
        matcher: (context) => context.path.startsWith("/sign-up/email"),
        handler: createAuthMiddleware(async (ctx) => {
            // ...
            return { context: ctx };
        }),
    }],
    after: [{
        matcher: (context) => context.path === "/sign-up/email",
        handler: createAuthMiddleware(async (ctx) => {
            return ctx.json({ message: "Hello World" });
        }),
    }],
}
```

**Middlewares** : `middlewares: [{ path: "/my-plugin/hello-world", middleware: createAuthMiddleware(...) }]`. Ne s'exécutent que pour les requêtes API client, pas pour un appel direct à `auth.api`.

**onRequest / onResponse** : `onRequest(request, context)` peut retourner `{ response }` pour interrompre, ou un `request` modifié. `onResponse(response, context)` peut retourner une réponse modifiée.

**Rate limit de plugin** :

```ts
rateLimit: [{
    pathMatcher: (path) => path === "/my-plugin/hello-world",
    limit: 10,
    window: 60,
}]
```

**Origines de confiance** : `trustedOrigins` dans le plugin ; vérification avec `ctx.context.isTrustedOrigin(url, { allowRelativePaths: false })` et `APIError("FORBIDDEN", ...)`.

**Helpers** (`better-auth/api`) : `getSessionFromCtx(ctx)`, `sessionMiddleware` (ajouté via `use: [sessionMiddleware]`), `requireResourceOwnership({ model, idParam, idSource })`, `requireOrgRole({ orgIdParam, orgIdSource, allowedRoles })`.

**Enregistrement de type** (facultatif, paquets publiés) : augmenter `BetterAuthPluginRegistry` depuis `@better-auth/core`.

**Plugin client** :

```ts title="client-plugin.ts"
import type { BetterAuthClientPlugin } from "better-auth/client";
import type { myPlugin } from "./plugin";

export const myPluginClient = () => {
    return {
        id: "my-plugin",
        $InferServerPlugin: {} as ReturnType<typeof myPlugin>,
    } satisfies BetterAuthClientPlugin
}
```

- `$InferServerPlugin` : déduit les endpoints ; `/my-plugin/hello-world` devient `authClient.myPlugin.helloWorld`.
- `getActions($fetch)` : ajouter des méthodes personnalisées.
- `getAtoms($fetch)` : atomes nanostores pour des hooks (`useSession`-like).
- `pathMethods` : forcer `"GET"` ou `"POST"` pour un chemin.

**Exemple officiel (guide)** : plugin « birthday » avec un champ `birthday` sur `user` et un hook `before` sur `/sign-up/email` qui lève `APIError("BAD_REQUEST", ...)`. Le guide utilise `ctx.body.birthday` et vérifie qu'il s'agit d'une `Date`.

**Application au « code d'activation livreur »** (suggestion, **non issue de la doc**) : un plugin pourrait déclarer une table dans `schema`, un endpoint `POST` (génération/validation de code) via `createAuthEndpoint` avec `use: [sessionMiddleware]`, et un client via `$InferServerPlugin`. La doc ne traite pas de ce cas d'usage précis.

---

## 18. Client : createAuthClient

Source : `/docs/concepts/client`

**Installation** : `npm i better-auth` (ou pnpm, yarn, bun).

**Imports selon l'environnement** :

```ts
import { createAuthClient } from "better-auth/client"  // vanilla
import { createAuthClient } from "better-auth/react"   // React
import { createAuthClient } from "better-auth/vue"     // Vue
import { createAuthClient } from "better-auth/svelte"  // Svelte
import { createAuthClient } from "better-auth/solid"   // Solid
```

```ts title="lib/auth-client.ts"
import { createAuthClient } from "better-auth/react"
export const authClient = createAuthClient({
    baseURL: "http://localhost:3000"
})
```

Si le serveur est sur le même domaine, `baseURL` est facultatif. Si `basePath` diffère de `/api/auth`, passer l'URL complète (`http://localhost:3000/custom-path/auth`) ou utiliser l'option `basePath`.

**Options** :
- `plugins: [ ... ]` : plugins client.
- `fetchOptions` : options better-fetch globales (ex. `onError`, `onSuccess`, `auth: { type: "Bearer", token }`).
- `disableDefaultFetchPlugins: true` : désactive les plugins de redirection (utile pour React Native / Expo).
- `sessionOptions` : `refetchInterval`, `refetchOnWindowFocus`, `refetchWhenOffline`.

**Options par appel** : second argument ou `fetchOptions` (`onSuccess`, `onError`, `onRequest`, `disableSignal`).

**Gestion des erreurs** : chaque méthode renvoie `{ data, error }`. `error` contient `message`, `status`, `statusText` (et `code` selon les réponses). Codes disponibles via `authClient.$ERROR_CODES`.

**Hooks** : tous commencent par `use` (ex. `useSession` avec `data`, `isPending`, `error`, `refetch`).

**Hydratation SSR** : `authClient.hydrateSession(initialSession)` (première valeur non nulle uniquement).

**Inférence** : `authClient.$Infer.Session`.

**Plugins** : `createAuthClient({ plugins: [magicLinkClient()] })` puis `authClient.signIn.magicLink({ email })`.

---

## 19. Mobile : Expo, Bearer, Capacitor

### 19.1 Bearer

Source : `/docs/plugins/bearer`

**Avertissement de la page** : à utiliser uniquement pour les API qui ne supportent pas les cookies ou qui exigent un Bearer. Une mauvaise implémentation crée des failles.

**Serveur** :

```ts title="auth.ts"
import { betterAuth } from "better-auth";
import { bearer } from "better-auth/plugins";

export const auth = betterAuth({
    plugins: [bearer()]
});
```

Option : `requireSignature` (booléen, défaut `false`) : exige un token signé.

**Récupérer le token** : après connexion, lire l'en-tête `set-auth-token` :

```ts
const { data } = await authClient.signIn.email({ email, password }, {
  onSuccess: (ctx) => {
    const authToken = ctx.response.headers.get("set-auth-token")
    localStorage.setItem("bearer_token", authToken);
  }
});
```

Configuration globale du client :

```ts title="auth-client.ts"
export const authClient = createAuthClient({
    fetchOptions: {
        auth: {
           type: "Bearer",
           token: () => localStorage.getItem("bearer_token") || ""
        }
    }
});
```

Par requête : `fetchOptions: { headers: { Authorization: `Bearer ${token}` } }`.

Hors client : `fetch(url, { headers: { Authorization: `Bearer ${token}` } })`. Côté serveur : `auth.api.getSession({ headers: req.headers })`.

**Capacitor** : la page Bearer ne mentionne pas Capacitor. **Non trouvé dans la documentation** : page Capacitor (404 et absente de l'index).

### 19.2 Expo (page mobile la plus proche)

Source : `/docs/integrations/expo.md` (SDK Expo 55 indiqué ; New Architecture requise)

**Serveur** :

```ts title="lib/auth.ts"
import { betterAuth } from "better-auth";
import { expo } from "@better-auth/expo";

export const auth = betterAuth({
    plugins: [expo()],
    emailAndPassword: {
        enabled: true,
    },
});
```

Paquets : `npm install better-auth @better-auth/expo` (serveur et client). Client : `expo-network`, `expo-secure-store`. Pour les social providers : `expo-linking expo-web-browser expo-constants`.

**Client** :

```ts title="lib/auth-client.ts"
import { createAuthClient } from "better-auth/react";
import { expoClient } from "@better-auth/expo/client";
import * as SecureStore from "expo-secure-store";

export const authClient = createAuthClient({
    baseURL: "http://localhost:8081",
    plugins: [
        expoClient({
            scheme: "myapp",
            storagePrefix: "myapp",
            storage: SecureStore,
        })
    ]
});
```

Options `expoClient` documentées : `storage`, `scheme`, `disableCache`, `cookiePrefix` (défaut `"better-auth"`).

**Deep links** : `scheme` dans `app.json` (`"expo": { "scheme": "myapp" }`), puis `trustedOrigins: ["myapp://"]`. En développement : `exp://`, `exp://**`, `exp://192.168.*.*:*/**` (à restreindre au développement uniquement).

**Social** : `authClient.signIn.social({ provider: "google", callbackURL: "/dashboard" })`. Sur natif, la navigation se gère manuellement. ID token : `idToken: { token, nonce? }` (fournisseurs supportés : google, apple, facebook).

**Cookies** : sur natif, récupérer `await authClient.getCookie()` et l'ajouter à l'en-tête `Cookie`, avec `credentials: "omit"`.

**Serveur Expo API routes** : `app/api/auth/[...auth]+api.ts` avec `const handler = auth.handler; export { handler as GET, handler as POST };`. Option serveur `disableOriginOverride` si CORS pose problème.

Metro : `unstable_enablePackageExports` ne doit pas être `false`.

### 19.3 Google sur mobile

`clientId` en tableau (web, iOS, Android) et `idToken` natif : voir section 9.1.

---

## 20. Points non trouvés et incohérences

- **Capacitor** : non trouvé dans la documentation (page 404, absente de `/docs/llms.txt`). Les pages mobiles sont Expo et Bearer.
- **Page `/docs/guides/create-a-plugin`** : 404. Équivalents lus : `/docs/guides/your-first-plugin` et `/docs/concepts/plugins`.
- **Adaptateur Drizzle** : deux imports coexistent (`better-auth/adapters/drizzle` dans Installation, `@better-auth/drizzle-adapter` dans la page Drizzle).
- **`required` par défaut dans un schéma de plugin** : `true` selon Concepts, `false` selon le guide.
- **Commande CLI** : `npx auth@latest` (pages récentes) et `npx auth` (pages de plugins). Les deux écritures figurent dans la doc.
- **Organisation** : la partie rôles, options, teams, schéma est issue d'un résumé de l'extraction, non vérifié verbatim.
- **Colonnes des tables** : `user`, `account`, `verification`, `rateLimit`, `session` (plugin Admin) : les tableaux de champs ne sont pas rendus ; à consulter sur les pages sources.
- **Longueur minimale du mot de passe** : 8 caractères par défaut (texte), nom de l'option non vérifié.
- **`updateAge` par défaut** : non indiqué (exemple à 1 jour).
- **Adaptateurs Prisma/MongoDB** : non lus (hors périmètre demandé).
- **Pages non lues** : `/docs/concepts/oauth`, `/docs/reference/options`, `/docs/adapters/community-adapters`, `/docs/guides/cloudflare`, `/docs/plugins/2fa`, `/docs/plugins/multi-session`, `/docs/plugins/one-time-token`.

---

## 21. URLs lues (liste finale)

- https://www.better-auth.com/docs
- https://www.better-auth.com/docs/installation
- https://www.better-auth.com/docs/basic-usage
- https://www.better-auth.com/docs/integrations/hono
- https://www.better-auth.com/docs/integrations/next
- https://www.better-auth.com/docs/adapters/drizzle
- https://better-auth.com/docs/adapters/postgresql.md
- https://www.better-auth.com/docs/concepts/database
- https://www.better-auth.com/docs/concepts/cli
- https://www.better-auth.com/docs/authentication/email-password
- https://www.better-auth.com/docs/authentication/google
- https://www.better-auth.com/docs/authentication/apple
- https://www.better-auth.com/docs/plugins/email-otp
- https://www.better-auth.com/docs/plugins/organization
- https://www.better-auth.com/docs/plugins/admin
- https://www.better-auth.com/docs/concepts/session-management
- https://www.better-auth.com/docs/concepts/rate-limit
- https://www.better-auth.com/docs/concepts/cookies
- https://www.better-auth.com/docs/reference/security
- https://www.better-auth.com/docs/concepts/hooks
- https://www.better-auth.com/docs/concepts/plugins
- https://better-auth.com/docs/guides/your-first-plugin.md
- https://www.better-auth.com/docs/concepts/client
- https://www.better-auth.com/docs/plugins/bearer
- https://better-auth.com/docs/integrations/expo.md
- https://better-auth.com/llms.txt (index de versions)
- https://better-auth.com/docs/llms.txt (index des pages)

Pages en échec : `/docs/guides/create-a-plugin` (404), `/docs/integrations/capacitor` (404).