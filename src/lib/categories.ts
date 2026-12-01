export const CATEGORY_NAMES: Record<string, string> = {
  sportswear: 'Sportswear',
  shoes: 'Shoes',
  football: 'Football',
  basketball: 'Basketball',
  'running-fitness': 'Running',
  'balls-bags': 'Balls & bags',
  swimming: 'Swimming',
  rugby: 'Rugby',
  cricket: 'Cricket',
  boxing: 'Boxing',
  hockey: 'Hockey',
  brama: 'Brama',
  padel: 'Padel',
  hiking: 'Hiking',
  resort: 'Resort',
  lifestyle: 'Lifestyle',
  'teampro-2026': 'Team Pro',
};

export const CATEGORY_NAMES_FR: Record<string, string> = {
  sportswear: 'Sportswear',
  shoes: 'Chaussures',
  football: 'Football',
  basketball: 'Basketball',
  'running-fitness': 'Course',
  'balls-bags': 'Ballons & Sacs',
  swimming: 'Natation',
  rugby: 'Rugby',
  cricket: 'Cricket',
  boxing: 'Boxe',
  hockey: 'Hockey',
  brama: 'Brama',
  padel: 'Padel',
  hiking: 'Randonnée',
  resort: 'Resort',
  lifestyle: 'Lifestyle',
  'teampro-2026': 'Teampro',
};

export const PRIMARY_CATEGORY_ORDER = [
  'sportswear',
  'shoes',
  'football',
  'basketball',
  'running-fitness',
  'balls-bags',
  'swimming',
] as const;

export function categoryName(slug: string | null | undefined, language: 'en' | 'fr' = 'en'): string {
  if (!slug) return '';
  const names = language === 'fr' ? CATEGORY_NAMES_FR : CATEGORY_NAMES;
  if (names[slug]) return names[slug];
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function isHiddenCategory(slug: string): boolean {
  return slug === 'netball';
}
