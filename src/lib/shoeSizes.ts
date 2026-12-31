import type { Market } from '@/src/i18n/market';

/**
 * Catalogue shoe sizes are EU. Namibia buys in UK sizes, so the NA market
 * displays UK sizes while France/EU keeps EU sizes. Matches rappi-webapp/lib/shoe-sizes.ts 1:1.
 */
export const EU_TO_UK: Record<string, string> = {
  '20': '2',
  '21': '3',
  '22': '4',
  '23': '5',
  '24': '6',
  '25': '7',
  '26': '8',
  '27': '9',
  '28': '10',
  '29': '11',
  '30': '12',
  '31': '12.5',
  '32': '13',
  '33': '13.5',
  '33.5': '1',
  '34': '1.5',
  '34.5': '2',
  '35': '2',
  '35.5': '2.5',
  '36': '3',
  '36.5': '3.5',
  '37': '4',
  '37.5': '4.5',
  '38': '5',
  '38.5': '5',
  '39': '5.5',
  '39.5': '6',
  '40': '6',
  '40.5': '6.5',
  '41': '7',
  '42': '7.5',
  '42.5': '8',
  '43': '8.5',
  '43.5': '9',
  '44': '9',
  '44.5': '9.5',
  '45': '10',
  '45.5': '10.5',
  '46': '11',
  '47': '11.5',
  '48': '12',
  '49': '13',
  '50': '14',
};

export function ukShoeSize(size: string): string | null {
  return EU_TO_UK[size.trim()] ?? null;
}

export function marketShoeSize(size: string, market: Market): { uk: string; eu: string } | null {
  if (market !== 'na') return null;
  const uk = ukShoeSize(size);
  return uk ? { uk, eu: size.trim() } : null;
}

export function displaySizeLabel(size: string, market: Market): string {
  const shoe = marketShoeSize(size, market);
  if (shoe) return `UK ${shoe.uk}`;
  const bib: Record<string, string> = { S01: '3XS', S02: 'XS', S03: 'M', S04: 'XL' };
  const mapped = bib[size.trim().toUpperCase()];
  return mapped ? `${size} · ${mapped}` : size;
}

export function isShoeSizeRun(sizes: readonly { size: string }[]): boolean {
  return sizes.length > 0 && sizes.some((s) => ukShoeSize(s.size) !== null);
}
