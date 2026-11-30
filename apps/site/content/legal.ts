// Textes juridiques du site (français : version de référence ; anglais : traduction).
export type LegalPage = { title: string; description: string; updated: string; sections: { h: string; p: string[] }[] };

export const LEGAL: Record<string, LegalPage> = {
  'mentions-legales': {
    title: 'Mentions légales',
    description: 'Éditeur, hébergement et contact du site Koeda.',
    updated: '30 novembre 2026',
    sections: [
      { h: 'Éditeur', p: ['Le site koeda.nerix.site est édité par Nerix, dont le siège est situé à Yaoundé, Cameroun.', 'Contact : par le formulaire de la page Contact.'] },
      { h: 'Hébergement', p: ['Site public : Hostinger International Ltd., 61 Lordou Vironos Street, 6023 Larnaca, Chypre.', 'Base de données et fichiers du site : Neon, région AWS Europe (Francfort, Allemagne).', "L'application Koeda (back-office, espace partenaire, application livreur) est hébergée séparément sur un serveur dédié de l'éditeur."] },
      { h: 'Propriété intellectuelle', p: ["Les textes, interfaces, logos et illustrations du site sont la propriété de Nerix, sauf mention contraire. Les photographies issues de banques d'images libres sont créditées dans les articles qui les utilisent."] },
    ],
  },
  confidentialite: {
    title: 'Politique de confidentialité',
    description: 'Quelles données le site Koeda collecte, pourquoi, combien de temps, et vos droits.',
    updated: '30 novembre 2026',
    sections: [
      { h: 'Responsable du traitement', p: ['Nerix, Yaoundé, Cameroun, joignable par le formulaire de la page Contact.'] },
      { h: "Mesure d'audience sans cookie", p: ["Pour savoir quelles pages sont lues, le site enregistre chaque page vue sans déposer de cookie. Un identifiant de visiteur est calculé à partir de votre adresse IP, de votre navigateur et d'une valeur aléatoire renouvelée chaque jour, puis haché : votre adresse IP n'est jamais enregistrée et deux journées ne peuvent pas être reliées.", 'Données conservées : page vue, site de provenance, paramètres de campagne (utm), type d’appareil, navigateur, pays quand il est fourni par notre hébergeur, durée et profondeur de lecture. Données brutes conservées 13 mois, puis seuls des totaux par jour sont gardés.'] },
      { h: 'Attribution des inscriptions', p: ["Quand vous arrivez sur le site, un identifiant de visite aléatoire (sans aucune donnée personnelle) et les paramètres de campagne de votre première page sont gardés dans le stockage de session de votre navigateur (sessionStorage), effacé à la fermeture de l'onglet.", "Si vous cliquez sur « Créer mon compte », cet identifiant est transmis à l'application. Une fois votre compte réellement créé, l'application nous confirme l'inscription avec cet identifiant, la date, la formule choisie et le pays, sans nom ni e-mail ni téléphone. Cela nous permet de savoir quelle page ou campagne a mené à l'inscription."] },
      { h: 'Cookies publicitaires (avec votre accord)', p: ["Avec votre accord seulement (« Tout accepter » ou « Cookies publicitaires »), nous chargeons les outils de mesure de Meta, TikTok, Snapchat, LinkedIn et Google pour mesurer l'efficacité de nos publicités. Ces services peuvent déposer des cookies et traiter des données selon leurs propres politiques.", "Certaines conversions (demande de démo, clic WhatsApp, téléchargement de l'application, inscription confirmée) sont aussi envoyées par notre serveur à ces plateformes avec un identifiant d'événement, votre adresse IP et votre navigateur, pour éviter les doublons. Vous pouvez retirer votre accord à tout moment avec le lien « Gérer les cookies » en bas de page."] },
      { h: 'Formulaire de contact', p: ['Nom, entreprise, ville, pays, numéro WhatsApp, nombre de livreurs et message : utilisés uniquement pour vous recontacter au sujet de Koeda. Conservés 3 ans après le dernier échange, sauf demande de suppression.', 'Le formulaire est protégé par Cloudflare Turnstile, qui vérifie que vous n’êtes pas un robot.'] },
      { h: 'Vos droits', p: ['Vous pouvez demander l’accès, la rectification ou la suppression de vos données, et vous opposer à leur traitement, en nous écrivant par le formulaire de la page Contact. Ces droits s’exercent selon la loi camerounaise n° 2024/017 relative à la protection des données personnelles et, pour les visiteurs concernés, le RGPD.'] },
    ],
  },
  cookies: {
    title: 'Cookies',
    description: 'Les cookies et stockages utilisés par le site Koeda.',
    updated: '30 novembre 2026',
    sections: [
      { h: 'Sans votre accord', p: ['Aucun cookie de mesure : la fréquentation est mesurée sans cookie.', 'Stockage de votre choix de consentement (stockage local du navigateur, 6 mois).', 'Identifiant de visite et paramètres de campagne en stockage de session (effacés à la fermeture de l’onglet), pour attribuer une inscription à la page qui l’a amenée.', 'Cloudflare Turnstile sur le formulaire de contact (sécurité).'] },
      { h: 'Avec votre accord', p: ['Cookies publicitaires de Meta, TikTok, Snapchat, LinkedIn et Google, seulement s’ils sont activés et seulement après « Tout accepter » ou l’acceptation des cookies publicitaires.'] },
      { h: 'Changer d’avis', p: ['Le lien « Gérer les cookies », en bas de chaque page, rouvre le choix à tout moment.'] },
    ],
  },
  cgu: {
    title: "Conditions d'utilisation du site",
    description: "Conditions d'utilisation du site public Koeda.",
    updated: '30 novembre 2026',
    sections: [
      { h: 'Objet', p: ["Ces conditions encadrent l'utilisation du site public koeda.nerix.site. L'utilisation de l'application Koeda est régie par les conditions acceptées lors de la création du compte."] },
      { h: 'Contenus', p: ['Les articles et le simulateur sont fournis à titre informatif. Les estimations du simulateur dépendent des chiffres et des hypothèses saisis : elles ne constituent ni une promesse ni un conseil financier.'] },
      { h: 'Application livreur', p: ["L'application Android est distribuée gratuitement depuis la page /livreur à l'intention des livreurs des agences clientes. Son empreinte SHA-256 est publiée pour vérification."] },
      { h: 'Droit applicable', p: ['Droit camerounais.'] },
    ],
  },
};

export const LEGAL_EN: Record<string, LegalPage> = {
  'mentions-legales': {
    title: 'Legal notice',
    description: 'Publisher, hosting and contact for the Koeda website.',
    updated: '30 November 2026',
    sections: [
      { h: 'Publisher', p: ['The koeda.nerix.site website is published by Nerix, headquartered in Yaoundé, Cameroon.', 'Contact: through the form on the Contact page.'] },
      { h: 'Hosting', p: ['Public website: Hostinger International Ltd., 61 Lordou Vironos Street, 6023 Larnaca, Cyprus.', 'Website database and files: Neon, AWS Europe region (Frankfurt, Germany).', 'The Koeda application (back office, merchant space, rider app) is hosted separately on a dedicated server of the publisher.'] },
      { h: 'Intellectual property', p: ['The texts, interfaces, logos and illustrations of the website belong to Nerix unless stated otherwise. Photographs from free image libraries are credited in the articles that use them.'] },
    ],
  },
  confidentialite: {
    title: 'Privacy policy',
    description: 'What data the Koeda website collects, why, for how long, and your rights.',
    updated: '30 November 2026',
    sections: [
      { h: 'Data controller', p: ['Nerix, Yaoundé, Cameroon, reachable through the form on the Contact page.'] },
      { h: 'Cookieless audience measurement', p: ['To know which pages are read, the website records each page view without setting any cookie. A visitor identifier is computed from your IP address, your browser and a random value renewed every day, then hashed: your IP address is never stored and two different days cannot be linked.', 'Data kept: page viewed, referring site, campaign parameters (utm), device type, browser, country when provided by our host, reading time and depth. Raw data is kept for 13 months, then only daily totals are kept.'] },
      { h: 'Sign-up attribution', p: ['When you arrive on the website, a random visit identifier (with no personal data) and the campaign parameters of your first page are kept in your browser’s session storage (sessionStorage), which is cleared when the tab is closed.', 'If you click “Create my account”, this identifier is passed to the application. Once your account is actually created, the application confirms the sign-up to us with this identifier, the date, the chosen plan and the country, without any name, email or phone number. This tells us which page or campaign led to the sign-up.'] },
      { h: 'Advertising cookies (with your consent)', p: ['Only with your consent (“Accept all” or “Advertising cookies”), we load the measurement tools of Meta, TikTok, Snapchat, LinkedIn and Google to measure the effectiveness of our ads. These services may set cookies and process data under their own policies.', 'Some conversions (demo request, WhatsApp click, app download, confirmed sign-up) are also sent by our server to these platforms with an event identifier, your IP address and your browser, to avoid duplicates. You can withdraw your consent at any time with the “Manage cookies” link at the bottom of the page.'] },
      { h: 'Contact form', p: ['Name, company, city, country, WhatsApp number, number of riders and message: used only to get back to you about Koeda. Kept for 3 years after the last exchange, unless you ask for deletion.', 'The form is protected by Cloudflare Turnstile, which checks that you are not a robot.'] },
      { h: 'Your rights', p: ['You can request access to, correction or deletion of your data, and object to its processing, by writing to us through the form on the Contact page. These rights apply under Cameroonian law no. 2024/017 on personal data protection and, for the visitors concerned, the GDPR.'] },
    ],
  },
  cookies: {
    title: 'Cookies',
    description: 'The cookies and storage used by the Koeda website.',
    updated: '30 November 2026',
    sections: [
      { h: 'Without your consent', p: ['No measurement cookie: traffic is measured without cookies.', 'Storage of your consent choice (browser local storage, 6 months).', 'Visit identifier and campaign parameters in session storage (cleared when the tab is closed), to attribute a sign-up to the page that led to it.', 'Cloudflare Turnstile on the contact form (security).'] },
      { h: 'With your consent', p: ['Advertising cookies from Meta, TikTok, Snapchat, LinkedIn and Google, only if they are enabled and only after “Accept all” or acceptance of advertising cookies.'] },
      { h: 'Changing your mind', p: ['The “Manage cookies” link at the bottom of every page reopens the choice at any time.'] },
    ],
  },
  cgu: {
    title: 'Website terms of use',
    description: 'Terms of use of the Koeda public website.',
    updated: '30 November 2026',
    sections: [
      { h: 'Purpose', p: ['These terms govern the use of the public website koeda.nerix.site. Use of the Koeda application is governed by the terms accepted when creating the account.'] },
      { h: 'Content', p: ['Articles and the simulator are provided for information. The simulator’s estimates depend on the figures and assumptions entered: they are neither a promise nor financial advice.'] },
      { h: 'Rider app', p: ['The Android app is distributed free of charge from the /livreur page for the riders of client agencies. Its SHA-256 fingerprint is published for verification.'] },
      { h: 'Governing law', p: ['Cameroonian law.'] },
    ],
  },
};
