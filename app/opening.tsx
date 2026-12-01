import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { openSitePage } from '@/src/api/account';
import { ApiError, isNetworkError, NETWORK_MESSAGE } from '@/src/api/client';
import { needsOrgStep, OPENING, submitOpening, type OpeningAnswers } from '@/src/api/opening';
import { OPENING_CODE_KEY } from '@/src/components/PromoBits';
import { Chip, FormScroll, LabeledField, PrimaryButton, Screen, SecondaryButton } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useAuth } from '@/src/lib/auth';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { fonts, radius } from '@/src/theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Step = 'you' | 'sports' | 'pick' | 'org' | 'finish';

const EMPTY: OpeningAnswers = {
  name: '',
  email: '',
  whatsapp: '',
  town: '',
  sports: [],
  buysFor: [],
  wants: [],
  spend: '',
  wishCode: '',
  draws: [],
  orgName: '',
  orgRole: '',
  orgSize: '',
  notes: '',
  marketingConsent: false,
  privacyConsent: false,
};

/** Website /opening: questionnaire for the Walvis Bay store opening, ending in a personal 5% coupon. */
export default function OpeningScreen() {
  const { t } = useLocale();
  const { colors, sectionLabel } = useTheme();
  const styles = useStyles();
  const { session } = useAuth();
  const [a, setA] = useState<OpeningAnswers>(EMPTY);
  const [step, setStep] = useState(0);
  const [code, setCode] = useState<string | null>(null);
  const [existing, setExisting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem(OPENING_CODE_KEY).then((saved) => saved && setCode(saved));
  }, []);
  useEffect(() => {
    const user = session?.user;
    if (!user) return;
    setA((cur) => ({
      ...cur,
      email: cur.email || user.email || '',
      name: cur.name || ((user.user_metadata?.full_name as string | undefined) ?? ''),
    }));
  }, [session]);

  const set = <K extends keyof OpeningAnswers>(key: K, value: OpeningAnswers[K]) => setA((cur) => ({ ...cur, [key]: value }));
  const toggle = (key: 'sports' | 'buysFor' | 'wants' | 'draws', value: string, max = 99) =>
    setA((cur) => {
      const list = cur[key];
      if (list.includes(value)) return { ...cur, [key]: list.filter((v) => v !== value) };
      if (key === 'sports') {
        // "I don't play sports" clears the others, and the other way round.
        return { ...cur, sports: value === OPENING.NO_SPORT ? [value] : [...list.filter((v) => v !== OPENING.NO_SPORT), value] };
      }
      if (list.length >= max) return cur;
      return { ...cur, [key]: [...list, value] };
    });

  const steps: Step[] = ['you', 'sports', 'pick', ...(needsOrgStep(a.buysFor) ? (['org'] as Step[]) : []), 'finish'];
  const at = Math.min(step, steps.length - 1);
  const current = steps[at];
  const youOk = a.name.trim().length >= 2 && EMAIL.test(a.email.trim()) && a.whatsapp.replace(/\D/g, '').length >= 7 && !!a.town;
  const canNext = current !== 'you' || youOk;

  const submit = async () => {
    setError(null);
    if (!a.marketingConsent) return setError('Tick the box to receive your coupon and offers.');
    if (!a.privacyConsent) return setError('Please agree to the privacy policy.');
    setBusy(true);
    try {
      const res = await submitOpening({ ...a, email: a.email.trim(), name: a.name.trim() });
      if (res.code) {
        await AsyncStorage.setItem(OPENING_CODE_KEY, res.code);
        setCode(res.code);
      } else {
        setExisting(true);
      }
    } catch (err) {
      setError(isNetworkError(err) ? NETWORK_MESSAGE : err instanceof ApiError ? err.message : 'Could not save your answers. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (code || existing) {
    return (
      <Screen title={t('opening.title')} back>
        <View style={styles.done}>
          <Ionicons name={code ? 'ticket' : 'mail-outline'} size={44} color={colors.accent} />
          <Text style={styles.heading}>{code ? t('opening.doneTitle') : t('opening.existingTitle')}</Text>
          {code ? (
            <>
              <Text style={styles.code} selectable>
                {code}
              </Text>
              <Text style={styles.body}>{t('opening.doneBody', { valid: OPENING.COUPON_VALID_LABEL })}</Text>
              <PrimaryButton label={t('opening.showQr')} onPress={() => openSitePage(`c/${code}`)} />
            </>
          ) : (
            <Text style={styles.body}>{t('opening.existingBody')}</Text>
          )}
        </View>
      </Screen>
    );
  }

  const options = (key: 'sports' | 'buysFor' | 'wants' | 'draws', list: readonly string[], max?: number) => (
    <View style={styles.chips}>
      {list.map((v) => (
        <Chip key={v} label={v} selected={a[key].includes(v)} onPress={() => toggle(key, v, max)} />
      ))}
    </View>
  );
  const single = (key: 'town' | 'spend' | 'orgSize', list: readonly string[]) => (
    <View style={styles.chips}>
      {list.map((v) => (
        <Chip key={v} label={v} selected={a[key] === v} onPress={() => set(key, a[key] === v ? '' : v)} />
      ))}
    </View>
  );
  const check = (key: 'marketingConsent' | 'privacyConsent', label: string, link?: () => void) => (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: a[key] }} onPress={() => set(key, !a[key])} style={styles.check}>
      <Ionicons name={a[key] ? 'checkbox' : 'square-outline'} size={24} color={a[key] ? colors.accent : colors.muted} />
      <Text style={[styles.body, styles.flex]}>
        {label}
        {link ? (
          <Text style={styles.link} onPress={link}>
            {' '}
            ↗
          </Text>
        ) : null}
      </Text>
    </Pressable>
  );

  return (
    <Screen title={t('opening.title')} back>
      <FormScroll gap={12}>
        <Text style={styles.eyebrow}>
          {t('opening.stepOf', { n: at + 1, total: steps.length }).toUpperCase()} · {t(`opening.${current}`).toUpperCase()}
        </Text>
        <View style={styles.progress}>
          <View style={[styles.bar, { width: `${((at + 1) / steps.length) * 100}%` }]} />
        </View>
        {at === 0 ? (
          <>
            <Text style={styles.heading}>{t('opening.heading')}</Text>
            <Text style={styles.body}>{t('opening.intro', { valid: OPENING.COUPON_VALID_LABEL })}</Text>
          </>
        ) : null}

        {current === 'you' ? (
          <>
            <LabeledField label={t('opening.name')} value={a.name} onChangeText={(v) => set('name', v)} autoComplete="name" />
            <LabeledField
              label={t('opening.email')}
              value={a.email}
              onChangeText={(v) => set('email', v)}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
            <LabeledField
              label={t('opening.whatsapp')}
              value={a.whatsapp}
              onChangeText={(v) => set('whatsapp', v)}
              keyboardType="phone-pad"
              placeholder="081 234 5678"
            />
            <Text style={sectionLabel}>{t('opening.town')}</Text>
            {single('town', OPENING.TOWNS)}
          </>
        ) : current === 'sports' ? (
          <>
            <Text style={sectionLabel}>{t('opening.sportsQ')}</Text>
            {options('sports', OPENING.SPORTS)}
            <Text style={[sectionLabel, styles.block]}>{t('opening.buysForQ')}</Text>
            {options('buysFor', OPENING.BUYS_FOR)}
          </>
        ) : current === 'pick' ? (
          <>
            <Text style={sectionLabel}>{t('opening.wantsQ')}</Text>
            {options('wants', OPENING.WANTS, OPENING.MAX_WANTS)}
            <Text style={[sectionLabel, styles.block]}>{t('opening.spendQ')}</Text>
            {single('spend', OPENING.SPEND)}
            <Text style={[sectionLabel, styles.block]}>{t('opening.drawsQ')}</Text>
            {options('draws', OPENING.DRAWS, OPENING.MAX_DRAWS)}
            <LabeledField label={t('opening.wishCode')} optional value={a.wishCode} onChangeText={(v) => set('wishCode', v)} autoCapitalize="characters" />
          </>
        ) : current === 'org' ? (
          <>
            <LabeledField label={t('opening.orgName')} value={a.orgName} onChangeText={(v) => set('orgName', v)} />
            <LabeledField label={t('opening.orgRole')} value={a.orgRole} onChangeText={(v) => set('orgRole', v)} />
            <Text style={sectionLabel}>{t('opening.orgSize')}</Text>
            {single('orgSize', OPENING.ORG_SIZES)}
          </>
        ) : (
          <>
            <LabeledField label={t('opening.notes')} optional multiline value={a.notes} onChangeText={(v) => set('notes', v)} style={styles.notes} />
            {check('marketingConsent', t('opening.marketing'))}
            {check('privacyConsent', t('opening.privacy'), () => openSitePage('privacy'))}
          </>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {current === 'finish' ? (
          <PrimaryButton label={busy ? t('opening.sending') : t('opening.submit')} disabled={busy} onPress={() => void submit()} />
        ) : (
          <PrimaryButton label={t('opening.next')} disabled={!canNext} onPress={() => setStep(at + 1)} />
        )}
        {at > 0 ? <SecondaryButton label={t('opening.back')} onPress={() => setStep(at - 1)} /> : null}
      </FormScroll>
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  flex: { flex: 1 },
  eyebrow: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.2, color: colors.accentText },
  progress: { height: 4, borderRadius: 2, backgroundColor: colors.skeleton, overflow: 'hidden' },
  bar: { height: '100%', backgroundColor: colors.accent },
  heading: { fontFamily: fonts.displayBold, fontSize: 28, letterSpacing: 0.5, textTransform: 'uppercase', color: colors.text, textAlign: 'left' },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.muted },
  block: { marginTop: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  check: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 4 },
  link: { color: colors.text, fontFamily: fonts.bodySemi },
  notes: { minHeight: 90, textAlignVertical: 'top', paddingTop: 12 },
  error: { fontFamily: fonts.body, fontSize: 14, color: colors.danger },
  done: { flex: 1, padding: 24, gap: 14, justifyContent: 'center' },
  code: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
    letterSpacing: 2,
    color: colors.text,
    textAlign: 'center',
    paddingVertical: 18,
    borderRadius: radius.card,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.accent,
  },
}));
