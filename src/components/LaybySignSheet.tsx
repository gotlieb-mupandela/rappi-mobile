import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePromos } from '@/src/api/promos';
import type { LaybyPlan, LaybySignature } from '@/src/api/types';
import { SignaturePad } from '@/src/components/SignaturePad';
import { Field, PrimaryButton } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { validSignatureName } from '@/src/lib/layby';
import { inkLength, strokesToPngDataUrl, type Stroke } from '@/src/lib/signaturePng';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { fonts, radius, space } from '@/src/theme';

export type LaybySigned = LaybySignature & { total: number };

/** The Layby Agreement: plan, full terms, typed name, finger signature and consent, as on the website. */
export function LaybySignSheet({
  visible,
  plan,
  email,
  namePlaceholder,
  onClose,
  onSigned,
}: {
  visible: boolean;
  plan: LaybyPlan;
  email: string;
  namePlaceholder: string;
  onClose: () => void;
  onSigned: (signed: LaybySigned) => void;
}) {
  const { t, formatMoney, intlLocale } = useLocale();
  const { colors, sectionLabel } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const promos = usePromos();
  const terms = promos.data?.layby;
  // Empty on purpose: typing the name is part of signing (Layby Agreement 8.1).
  const [name, setName] = useState('');
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [agree, setAgree] = useState(false);
  const [tried, setTried] = useState(false);
  const [drawing, setDrawing] = useState(false);

  const nameOk = validSignatureName(name);
  const inked = inkLength(strokes) > 80;
  const ready = nameOk && inked && agree && !!terms;
  const due = new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(plan.finalDue));

  const sign = () => {
    setTried(true);
    if (!ready || !terms) return;
    const image = strokesToPngDataUrl(strokes);
    if (!image) return;
    onSigned({ name: name.replace(/\s+/g, ' ').trim(), image, termsVersion: terms.termsVersion, total: plan.total });
  };

  const row = (label: string, value: string, strong = false) => (
    <View style={styles.row} key={label}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, strong && styles.strong]}>{value}</Text>
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? insets.top + 12 : 16 }]}>
          <View style={styles.flex}>
            <Text style={styles.title}>{t('layby.agreementTitle')}</Text>
            {terms ? <Text style={styles.meta}>{t('layby.version', { version: terms.termsVersion })}</Text> : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>
        </View>
        <ScrollView scrollEnabled={!drawing} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text style={sectionLabel}>{t('layby.planTitle')}</Text>
          <View style={styles.card}>
            {row(t('layby.total'), formatMoney(plan.total))}
            {row(t('layby.today'), formatMoney(plan.deposit), true)}
            {row(t('layby.balance'), formatMoney(plan.balance))}
            {row(t('layby.monthly'), `${formatMoney(plan.monthly)} × 3`)}
            {row(t('layby.payBy'), due)}
            {row(t('layby.cancelFee'), t('layby.cancelFeeValue'))}
          </View>

          <Text style={[sectionLabel, styles.block]}>{t('layby.agreementLink')}</Text>
          <View style={styles.card}>
            {!terms ? (
              <Text style={styles.body}>{promos.isError ? "Can't load the agreement. Check your connection." : '…'}</Text>
            ) : (
              <>
                {terms.intro.map((p) => (
                  <Text key={p} style={styles.body}>
                    {p}
                  </Text>
                ))}
                {terms.sections.map((s) => (
                  <View key={s.number} style={styles.section}>
                    <Text style={styles.sectionTitle}>
                      {s.number}. {s.title}
                    </Text>
                    {s.items.map((item, i) => (
                      <Text key={item} style={styles.body}>
                        <Text style={styles.clause}>
                          {s.number}.{i + 1}{' '}
                        </Text>
                        {item}
                      </Text>
                    ))}
                  </View>
                ))}
              </>
            )}
          </View>

          <Text style={[sectionLabel, styles.block]}>{t('layby.sign')}</Text>
          <Text style={styles.body}>{t('layby.signIntro')}</Text>
          <Text style={styles.fieldLabel}>{t('layby.signName')}</Text>
          <Field
            value={name}
            onChangeText={setName}
            autoComplete="off"
            autoCorrect={false}
            autoCapitalize="words"
            placeholder={namePlaceholder.trim() || 'First and last name'}
            accessibilityLabel={t('layby.signName')}
          />
          {tried && !nameOk ? <Text style={styles.error}>{t('layby.nameInvalid')}</Text> : null}
          <SignaturePad strokes={strokes} onChange={setStrokes} onDrawing={setDrawing} />
          {tried && !inked ? <Text style={styles.error}>{t('layby.drawFirst')}</Text> : null}
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agree }}
            onPress={() => setAgree((v) => !v)}
            style={styles.check}>
            <Ionicons name={agree ? 'checkbox' : 'square-outline'} size={24} color={agree ? colors.accent : colors.muted} />
            <Text style={[styles.body, styles.flex]}>{t('layby.signAccept')}</Text>
          </Pressable>
          {tried && !agree ? <Text style={styles.error}>{t('layby.agreeFirst')}</Text> : null}
          <Text style={styles.meta}>{t('layby.signProof', { email: email || '—' })}</Text>
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          <PrimaryButton label={t('layby.signDone')} onPress={sign} disabled={!terms} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: space.screen,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.bg,
  },
  title: { fontFamily: fonts.displayBold, fontSize: 22, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.muted },
  content: { padding: space.screen, gap: 10, paddingBottom: 32, backgroundColor: colors.bg },
  block: { marginTop: 14 },
  card: {
    gap: 8,
    padding: 14,
    borderRadius: radius.card,
    backgroundColor: colors.elevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rowLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.muted, flexShrink: 0, maxWidth: '45%' },
  rowValue: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text, textAlign: 'right', flex: 1 },
  strong: { color: colors.accentText, fontFamily: fonts.bodyBold },
  section: { gap: 6, marginTop: 6 },
  sectionTitle: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  clause: { fontFamily: fonts.bodySemi, color: colors.muted },
  body: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.text },
  fieldLabel: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.text, marginTop: 6 },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.danger },
  check: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 6 },
  footer: {
    paddingHorizontal: space.screen,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
}));
