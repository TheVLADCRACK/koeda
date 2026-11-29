import { describe, expect, it } from 'vitest';
import { matchPlace, normalizePlace } from './places.ts';
import { parseWhatsApp } from './whatsapp.ts';

const CM = { country: 'CM', decimals: 0 };
const MSG1 = `Nombre de commande : 1
Produit : Powerbank
Montant total : 13 900 FCFA
Heure de livraison :
Lieu de livraison : jouvence
Téléphone : +237 6 58 56 06 86`;
const MSG2 = `Nombre de commande : 1
Produit : Powerbank
Montant total : 12. 9 00 FCFA
Heure de livraison :
Lieu de livraison: Bonamoussadi
Téléphone :+237 6 99 94 91 01`;

// Annexe C du cahier des charges : cas obligatoires.
describe('analyseur WhatsApp — annexe C', () => {
  it('cas 1 : message réel complet', () => {
    const [o] = parseWhatsApp(MSG1, CM);
    expect(o!.quantity.value).toBe(1);
    expect(o!.product.value).toBe('Powerbank');
    expect(o!.amount).toMatchObject({ value: 13900, state: 'ok' });
    expect(o!.hour).toMatchObject({ value: null, state: 'ok' });
    expect(o!.place.value).toBe('Jouvence');
    expect(o!.phone).toMatchObject({ value: '+237658560686', state: 'ok' });
  });

  it('cas 2 : séparateurs parasites, deux-points collé, pas d’espace après les deux-points', () => {
    const [o] = parseWhatsApp(MSG2, CM);
    expect(o!.amount.value).toBe(12900);
    expect(o!.place.value).toBe('Bonamoussadi');
    expect(o!.phone.value).toBe('+237699949101');
  });

  it('cas 3 : deux messages collés ensemble donnent deux fiches', () => {
    const orders = parseWhatsApp(`${MSG1}\n${MSG2}`, CM);
    expect(orders).toHaveLength(2);
    expect(orders.map((o) => o.amount.value)).toEqual([13900, 12900]);
  });

  it('cas 4 : « 15k » vaut 15 000', () => {
    expect(parseWhatsApp('Produit : Sac\nMontant : 15k', CM)[0]!.amount.value).toBe(15000);
  });

  it('cas 5 : numéro local de l’agence', () => {
    expect(parseWhatsApp('Produit : Sac\nTel: 699949101', CM)[0]!.phone.value).toBe('+237699949101');
  });

  it('cas 6 : 15h30 donne le créneau de 15 h, signalé pour vérification', () => {
    expect(parseWhatsApp('Produit : Sac\nHeure de livraison : 15h30', CM)[0]!.hour).toMatchObject({ value: 15, state: 'uncertain' });
  });

  it('cas 7 : montant absent, champ manquant', () => {
    expect(parseWhatsApp('Produit : Sac\nLieu : Akwa', CM)[0]!.amount).toMatchObject({ value: null, state: 'missing' });
  });

  it('cas 8 : « biyem assi » reconnu dans une zone « Biyem-Assi »', () => {
    const [o] = parseWhatsApp('Produit : Sac\nLieu : biyem assi', CM);
    const zone = { place: 'Biyem-Assi', normalized: normalizePlace('Biyem-Assi'), fee: 1000 };
    expect(matchPlace(o!.place.value, [zone])?.fee).toBe(1000);
  });
});

describe('analyseur WhatsApp — messages désordonnés', () => {
  it('étiquettes variées, gras WhatsApp, heure « à 15 h »', () => {
    const [o] = parseWhatsApp('*Article* : Robe rouge\n*Qté* : 2\n*Prix*: 25.000F\nQuartier : Bonapriso\n*Tél* : 6 77 12 34 56\nHeure : à 15 h', CM);
    expect(o).toMatchObject({
      product: { value: 'Robe rouge' },
      quantity: { value: 2 },
      amount: { value: 25000 },
      place: { value: 'Bonapriso' },
      phone: { value: '+237677123456' },
      hour: { value: 15, state: 'ok' },
    });
  });

  it('numéro invalide signalé, montant inhabituel signalé, texte libre ignoré', () => {
    const [o] = parseWhatsApp('Bonjour madame\nProduit : Montre\nMontant : 50\nTéléphone : 6 77 12', CM);
    expect(o!.phone.state).toBe('uncertain');
    expect(o!.amount.state).toBe('uncertain');
  });

  it('reconnaît un partenaire connu cité dans le message', () => {
    const [o] = parseWhatsApp('Kanga Shop\nProduit : Powerbank\nMontant : 13900', { ...CM, partners: ['Skine Beauty', 'Kanga Shop'] });
    expect(o!.partner).toBe('Kanga Shop');
  });

  it('deux lignes vides séparent deux commandes sans « Nombre de commande »', () => {
    expect(parseWhatsApp('Produit : A\nMontant : 1000\n\n\nProduit : B\nMontant : 2000', CM)).toHaveLength(2);
  });

  it('un texte sans étiquette ne donne aucune fiche', () => {
    expect(parseWhatsApp('Bonsoir, vous livrez demain ?', CM)).toHaveLength(0);
  });
});
