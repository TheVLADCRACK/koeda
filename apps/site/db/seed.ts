// Données de départ du blog : catégories et auteur « Équipe Koeda ». Rejouable sans doublon (upsert sur l'adresse).
// Usage : npm run db:seed -w @koeda/site
import pg from 'pg';

export const CATEGORIES = [
  { slug: 'gestion-agence', name: "Gérer une agence de livraison", description: "Organisation, rentabilité et pilotage au quotidien d'une agence de livraison en Afrique francophone." },
  { slug: 'livreurs', name: 'Livreurs et terrain', description: 'Recruter, équiper, suivre et fidéliser les livreurs, de la première course à la caisse du soir.' },
  { slug: 'paiement-livraison', name: 'Paiement à la livraison et Mobile Money', description: "Encaisser, contrôler et reverser l'argent des livraisons, en espèces comme en Mobile Money." },
  { slug: 'e-commerce-whatsapp', name: 'E-commerce et WhatsApp', description: "Vendre et livrer avec WhatsApp, travailler avec les e-commerçants et réduire les échecs de livraison." },
  { slug: 'expeditions', name: 'Expéditions inter-villes', description: "Envoyer des colis d'une ville à l'autre par les agences de voyage, sans perdre la trace ni l'argent." },
  { slug: 'outils', name: 'Outils et méthodes', description: 'Logiciels, tableurs, applications et méthodes pour remplacer le cahier sans compliquer la journée.' },
  { slug: 'equipe-paie', name: 'Équipe, recrutement et paie', description: "Rôles, permissions, contrats et paie de l'équipe d'une agence de livraison." },
];

export const AUTHOR = {
  slug: 'equipe-koeda',
  name: 'Équipe Koeda',
  role: 'Rédaction',
  bio: "L'équipe qui conçoit Koeda, le logiciel des agences de livraison d'Afrique francophone, à partir des journées réelles des gérants, dispatchers et livreurs.",
};

export async function seed(client: pg.ClientBase) {
  for (const [i, c] of CATEGORIES.entries()) {
    await client.query(
      `insert into categories (lang, slug, name, description, intro, seo_title, seo_description, position)
       values ('fr', $1, $2, $3, $3, $4, $3, $5)
       on conflict (lang, slug) do update set name = excluded.name, description = excluded.description, position = excluded.position, updated_at = now()`,
      [c.slug, c.name, c.description, `${c.name} : guides et conseils`, i],
    );
  }
  await client.query(
    `insert into authors (slug, name, role, bio) values ($1, $2, $3, $4)
     on conflict (slug) do update set name = excluded.name, role = excluded.role, bio = excluded.bio`,
    [AUTHOR.slug, AUTHOR.name, AUTHOR.role, AUTHOR.bio],
  );
}

if (import.meta.main) {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await seed(client);
    console.log(`${CATEGORIES.length} catégories et 1 auteur prêts.`);
  } finally {
    await client.end();
  }
}
