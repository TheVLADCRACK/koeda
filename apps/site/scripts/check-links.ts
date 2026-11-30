// Lance la vérification des liens des articles (même tâche que le cron « links »).
const site = process.env.NEXT_PUBLIC_SITE_URL;
if (!site || !process.env.CRON_SECRET) throw new Error('NEXT_PUBLIC_SITE_URL et CRON_SECRET sont requis.');
const res = await fetch(`${site}/api/cron/links`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
console.log(res.status, await res.text());

export {};
