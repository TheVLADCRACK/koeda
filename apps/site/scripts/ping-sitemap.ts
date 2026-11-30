// Signale le sitemap et les pages clés à IndexNow (Bing, Yandex…). Google lit le sitemap via robots.txt et la Search Console.
const site = process.env.NEXT_PUBLIC_SITE_URL;
const key = process.env.INDEXNOW_KEY;
if (!site?.startsWith('https://') || !key) throw new Error('NEXT_PUBLIC_SITE_URL (https) et INDEXNOW_KEY sont requis.');
const paths = ['/', '/fonctionnalites', '/tarifs', '/comment-ca-marche', '/livreur', '/aide', '/blog', '/sitemap.xml'];
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/indexnow-key`, urlList: paths.map((p) => `${site}${p}`) }),
});
console.log(`IndexNow : ${res.status}`);

export {};
