import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, isNetworkError, isRouteMissing } from '@/src/api/client';
import {
  downloadBagQuotation,
  emailBagQuotation,
  isQuotationEmail,
  quoteRefFromError,
  type QuoteLine,
  type QuoteRef,
} from '@/src/api/quotation';
import { Field, PrimaryButton, SecondaryButton, TextButton } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { useAuth } from '@/src/lib/auth';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { fonts, space } from '@/src/theme';

type Props = {
  visible: boolean;
  lines: QuoteLine[];
  onClose: () => void;
};

function noticeFor(error: unknown, t: (key: string) => string): string {
  if (isRouteMissing(error)) return t('bag.quotationUnavailable');
  if (isNetworkError(error) || !(error instanceof ApiError)) return t('bag.quotationFailed');
  switch (error.code) {
    case 'rate_limit':
      return t('bag.quotationRateLimit');
    case 'invalid_email':
      return t('bag.quotationEmailInvalid');
    case 'email_unavailable':
      return t('bag.quotationEmailUnavailable');
    case 'email_failed':
      return t('bag.quotationEmailFailed');
    case 'not_found':
      return t('bag.quotationNotFound');
    case 'cart':
      return error.message || t('bag.quotationFailed');
    case 'failed':
      return t('bag.quotationFailed');
    default:
      return error.message || t('bag.quotationFailed');
  }
}

export function BagQuotationSheet({ visible, lines, onClose }: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const userEmail = user?.email ?? '';
  const [email, setEmail] = useState('');
  const [session, setSession] = useState<QuoteRef | null>(null);
  const [pending, setPending] = useState<'download' | 'email' | null>(null);
  const [notice, setNotice] = useState('');
  const signature = lines.map((line) => `${line.code}\0${line.size}\0${line.qty}`).join('\n');
  const visibleRef = useRef(visible);
  const signatureRef = useRef(signature);
  visibleRef.current = visible;
  signatureRef.current = signature;

  useEffect(() => {
    setSession(null);
    setNotice('');
  }, [signature]);

  useEffect(() => {
    if (!visible) {
      setSession(null);
      setNotice('');
      setPending(null);
      return;
    }
    setEmail((current) => current || userEmail);
  }, [visible, userEmail]);

  const remember = (quote: QuoteRef | null) => {
    if (quote) setSession(quote);
  };

  const request = async (delivery: 'download' | 'email') => {
    if (!lines.length || pending) return;
    if (delivery === 'email' && !isQuotationEmail(email)) {
      setNotice(t('bag.quotationEmailInvalid'));
      return;
    }
    const started = signature;
    setPending(delivery);
    setNotice('');
    const stillCurrent = () => visibleRef.current && signatureRef.current === started;
    try {
      if (delivery === 'email') {
        const quote = await emailBagQuotation({ lines, email, quote: session });
        if (!stillCurrent()) return;
        setSession(quote);
        setNotice(t('bag.quotationSent', { email: email.trim() }));
        return;
      }
      const pdf = await downloadBagQuotation({ lines, quote: session });
      if (!stillCurrent()) return;
      remember(pdf.quote);
      try {
        const { sharePdf } = await import('@/src/lib/sharePdf');
        await sharePdf(pdf.bytes, pdf.filename);
      } catch (error) {
        const cancelled = error instanceof Error && (error.name === 'ShareCancelled' || /cancel/i.test(error.message));
        if (stillCurrent() && !cancelled) {
          setNotice(t('bag.quotationShareFailed'));
        }
        return;
      }
      if (!stillCurrent()) return;
      setNotice(t('bag.quotationDownloaded'));
    } catch (error) {
      if (!stillCurrent()) return;
      remember(quoteRefFromError(error));
      setNotice(noticeFor(error, t));
    } finally {
      setPending(null);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      accessibilityViewIsModal
      onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessibilityLabel={t('common.close')} style={styles.scrim} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.handle} />
          <View style={styles.heading}>
            <Text style={styles.title} accessibilityRole="header">
              {t('bag.quotationTitle')}
            </Text>
            <TextButton label={t('common.close')} onPress={onClose} muted />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false} contentContainerStyle={styles.body}>
            <Text style={styles.intro}>{t('bag.quotationIntro')}</Text>
            <Text style={styles.note}>{t('bag.quotationNote')}</Text>
            {session ? <Text style={styles.number}>{t('bag.quotationNumber', { id: session.id })}</Text> : null}
            {notice ? (
              <Text accessibilityLiveRegion="polite" style={styles.notice}>
                {notice}
              </Text>
            ) : null}
            <Text style={styles.fieldLabel}>{t('bag.quotationEmail')}</Text>
            <Field
              accessibilityLabel={t('bag.quotationEmail')}
              value={email}
              onChangeText={setEmail}
              placeholder={t('bag.quotationEmailPlaceholder')}
              placeholderTextColor={colors.muted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              editable={pending === null}
              inputMode="email"
            />
            <Text style={styles.hint}>{t('bag.quotationEmailHint')}</Text>
            <SecondaryButton
              label={pending === 'download' ? t('bag.quotationPreparing') : t('bag.downloadQuotation')}
              disabled={pending !== null || lines.length === 0}
              onPress={() => void request('download')}
            />
            <PrimaryButton
              label={pending === 'email' ? t('bag.quotationSending') : t('bag.emailQuotation')}
              disabled={pending !== null || lines.length === 0}
              onPress={() => void request('email')}
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = makeStyles(({ colors, displayTitle }) => ({
  flex: { flex: 1 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '88%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: space.screen,
    paddingTop: 10,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.handle, marginBottom: 8 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { ...displayTitle, flex: 1 },
  body: { gap: 12, paddingTop: 12, paddingBottom: 8 },
  intro: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.text },
  note: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.muted },
  number: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  notice: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 20, color: colors.text },
  fieldLabel: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.text },
  hint: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.muted, marginTop: -4 },
}));
