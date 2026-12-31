import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { GoogleButton, OrDivider } from '@/src/components/GoogleButton';
import { BrandMark, Field, FormScroll, Screen } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { authErrorMessage, finishAuth } from '@/src/lib/navigation';
import { supabase } from '@/src/lib/supabase';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { fonts, radius } from '@/src/theme';

export default function SignupScreen() {
  const { t } = useLocale();
  const { colors } = useTheme();
  const styles = useStyles();
  const { returnTo, email: emailParam } = useLocalSearchParams<{ returnTo?: string; email?: string }>();
  const queryClient = useQueryClient();
  const [emailOpen, setEmailOpen] = useState(emailParam === '1');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: name.trim() } },
      });
      if (authError) {
        setError(authErrorMessage(authError));
        return;
      }
      if (!data.session) {
        setInfo(t('auth.confirmEmail'));
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      finishAuth(returnTo);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const canSubmit = !busy && !!email.trim() && !!password && !!name.trim();

  return (
    <Screen title={t('auth.createAccount')} back>
      <FormScroll gap={14}>
        <View style={styles.hero}>
          <BrandMark height={86} />
          <Text style={styles.heading}>{t('auth.join')}</Text>
          <Text style={styles.hint}>{t('auth.signupHint')}</Text>
        </View>

        <GoogleButton returnTo={returnTo} primary />

        {!emailOpen ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setEmailOpen(true)}
            style={({ pressed }) => [styles.emailToggle, pressed && styles.pressed]}>
            <Ionicons name="mail-outline" size={17} color={colors.text} />
            <Text style={styles.emailToggleLabel}>{t('auth.signUpWithEmail')}</Text>
          </Pressable>
        ) : (
          <View style={styles.emailBlock}>
            <OrDivider />
            <Field placeholder={t('auth.fullName')} autoComplete="name" textContentType="name" value={name} onChangeText={setName} />
            <Field
              placeholder={t('auth.email')}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              value={email}
              onChangeText={setEmail}
            />
            <Field
              placeholder={t('auth.password')}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              value={password}
              onChangeText={setPassword}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {info ? <Text style={styles.info}>{info}</Text> : null}
            <Pressable
              accessibilityRole="button"
              disabled={!canSubmit}
              onPress={() => void submit()}
              style={({ pressed }) => [styles.submitBtn, !canSubmit && styles.disabled, pressed && styles.pressed]}>
              <Text style={styles.submitLabel}>{busy ? t('auth.pleaseWait') : t('auth.createAccount')}</Text>
            </Pressable>
          </View>
        )}
      </FormScroll>
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, displayTitle }) => ({
  hero: { alignItems: 'center', marginTop: 18, marginBottom: 14, gap: 6 },
  heading: { ...displayTitle, textAlign: 'center', marginTop: 12 },
  hint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted, textAlign: 'center', maxWidth: 280 },
  emailToggle: {
    height: 50,
    borderRadius: radius.chip,
    backgroundColor: '#F5F5F7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emailToggleLabel: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  emailBlock: { gap: 12 },
  submitBtn: {
    height: 52,
    borderRadius: radius.chip,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  submitLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.onAccent },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.danger },
  info: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.accentText },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
}));
