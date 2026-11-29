import { headers } from 'next/headers';
import { getDb } from './db';

export type CountryOption = { code: string; currency: string };

// Les noms et symboles viennent d'Intl côté navigateur : la base ne garde que les codes.
export async function listCountries(): Promise<CountryOption[]> {
  const { rows } = await getDb().pool.query<CountryOption>(
    'select code, currency_code as currency from ref.countries order by code',
  );
  return rows;
}

/** Pays proposé par défaut : région de la langue du navigateur si elle est africaine, sinon Cameroun. */
export async function guessCountry(countries: CountryOption[]): Promise<string> {
  const accept = (await headers()).get('accept-language') ?? '';
  const region = accept.match(/^[a-z]{2,3}-([A-Z]{2})/i)?.[1]?.toUpperCase();
  return countries.some((c) => c.code === region) ? region! : 'CM';
}
