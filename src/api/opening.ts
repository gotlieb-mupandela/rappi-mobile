import { apiFetch } from '@/src/api/client';

/** Store-opening questionnaire options, the same as the website's lib/opening-options.ts. */
export const OPENING = {
  COUPON_VALID_LABEL: '5–31 January 2027',
  /** The invitation shows until the end of January. */
  PROMO_ENDS_AT: Date.parse('2027-02-01T00:00:00+02:00'),
  TOWNS: ['Walvis Bay', 'Swakopmund', 'Elsewhere in Namibia'],
  NO_SPORT: "I don't play sports",
  SPORTS: [
    'Football', 'Rugby', 'Netball', 'Basketball', 'Padel / tennis', 'Running', 'Gym / fitness',
    'Swimming', 'Volleyball', 'Hockey', 'Other', "I don't play sports",
  ],
  BUYS_FOR: ['Myself', 'My partner', 'My kids', 'Gifts for others', 'A school', 'A club or team'],
  WANTS: [
    'Football boots', 'Running shoes', 'Kids & school shoes', 'Team kits', 'Gym wear', 'Swimwear',
    'Padel / tennis gear', 'Balls & equipment', 'Casual wear', 'Everyday shoes',
  ],
  SPEND: ['Under N$500', 'N$500–1,000', 'N$1,000–2,000', 'Over N$2,000'],
  DRAWS: ['Opening discounts', 'A free gift with purchase', 'Giveaways & lucky draws', "Kids' activities", 'Meeting local athletes'],
  ORG_SIZES: ['1–15', '16–50', '51–200', '200+'],
  MAX_WANTS: 3,
  MAX_DRAWS: 2,
} as const;

export const needsOrgStep = (buysFor: string[]) => buysFor.includes('A school') || buysFor.includes('A club or team');

export type OpeningAnswers = {
  name: string;
  email: string;
  whatsapp: string;
  town: string;
  sports: string[];
  buysFor: string[];
  wants: string[];
  spend: string;
  wishCode: string;
  draws: string[];
  orgName: string;
  orgRole: string;
  orgSize: string;
  notes: string;
  marketingConsent: boolean;
  privacyConsent: boolean;
};

/** `code` comes back on a first sign-up; an existing sign-up gets the coupon by email instead. */
export function submitOpening(answers: OpeningAnswers) {
  return apiFetch<{ ok: true; code?: string; existing?: boolean }>('/api/opening', {
    method: 'POST',
    body: answers,
    fallbackMessage: 'Could not save your answers. Please try again.',
  });
}
