import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { ApiError, apiFetch, isNetworkError, NETWORK_MESSAGE } from '@/src/api/client';
import { FormScroll, LabeledField, PrimaryButton, Screen, SecondaryButton } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useAuth } from '@/src/lib/auth';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { fonts } from '@/src/theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY = { name: '', email: '', organisation: '', sport: '', players: '', sizes: '', notes: '' };

/** The website's /teamwear quote form: the request lands in the same staff inbox and admin list. */
export default function TeamwearQuoteScreen() {
  const { t } = useLocale();
  const { colors } = useTheme();
  const styles = useStyles();
  const { session } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const user = session?.user;
    if (!user) return;
    setForm((f) => ({
      ...f,
      email: f.email || user.email || '',
      name: f.name || ((user.user_metadata?.full_name as string | undefined) ?? ''),
    }));
  }, [session]);

  const set = (key: keyof typeof EMPTY) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const ready = form.name.trim() && EMAIL.test(form.email.trim()) && form.organisation.trim();

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch('/api/teamwear-quote', { method: 'POST', body: { ...form, email: form.email.trim() }, fallbackMessage: t('quote.failed') });
      setSent(true);
    } catch (err) {
      setError(isNetworkError(err) ? NETWORK_MESSAGE : err instanceof ApiError ? err.message : t('quote.failed'));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <Screen title={t('quote.title')} back>
        <View style={styles.done}>
          <Ionicons name="checkmark-circle" size={48} color={colors.accent} />
          <Text style={styles.heading}>{t('quote.thanksTitle')}</Text>
          <Text style={styles.body}>{t('quote.thanksBody')}</Text>
          <SecondaryButton
            label={t('quote.another')}
            onPress={() => {
              setForm((f) => ({ ...EMPTY, name: f.name, email: f.email }));
              setSent(false);
            }}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen title={t('quote.title')} back>
      <FormScroll gap={12}>
        <Text style={styles.heading}>{t('quote.heading')}</Text>
        <Text style={styles.body}>{t('quote.intro')}</Text>
        <LabeledField label={t('quote.name')} value={form.name} onChangeText={set('name')} autoComplete="name" />
        <LabeledField label={t('quote.email')} value={form.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <LabeledField label={t('quote.organisation')} placeholder={t('quote.organisationPh')} value={form.organisation} onChangeText={set('organisation')} />
        <LabeledField label={t('quote.sport')} optional placeholder={t('quote.sportPh')} value={form.sport} onChangeText={set('sport')} />
        <LabeledField label={t('quote.players')} optional placeholder={t('quote.playersPh')} value={form.players} onChangeText={set('players')} keyboardType="number-pad" />
        <LabeledField label={t('quote.sizes')} optional placeholder={t('quote.sizesPh')} value={form.sizes} onChangeText={set('sizes')} />
        <LabeledField label={t('quote.notes')} optional placeholder={t('quote.notesPh')} value={form.notes} onChangeText={set('notes')} multiline style={styles.notes} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PrimaryButton label={busy ? t('quote.sending') : t('quote.submit')} disabled={!ready || busy} onPress={() => void submit()} />
      </FormScroll>
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  heading: { fontFamily: fonts.displayBold, fontSize: 26, letterSpacing: 0.5, textTransform: 'uppercase', color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.muted },
  notes: { minHeight: 100, textAlignVertical: 'top', paddingTop: 12 },
  error: { fontFamily: fonts.body, fontSize: 14, color: colors.danger },
  done: { flex: 1, padding: 24, gap: 14, justifyContent: 'center' },
}));
