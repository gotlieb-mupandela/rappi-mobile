import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { GoogleButton, OrDivider } from '@/src/components/GoogleButton';
import { BrandMark, Field, FormScroll, Screen, TextButton } from '@/src/components/ui';
import { useLocale } from '@/src/i18n/LocaleProvider';
import { authErrorMessage, finishAuth } from '@/src/lib/navigation';
import { supabase } from '@/src/lib/supabase';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { fonts, radius } from '@/src/theme';

export default function LoginScreen() {
  const { t } = useLocale();
  const { colors } = useTheme();
  const styles = useStyles();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [emailOpen, setEmailOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) {
        setError(authErrorMessage(authError));
        return;
      }
      finishAuth(returnTo);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const canSubmit = !busy && !!email.trim() && !!password;

  return (
    <Screen title={t('auth.signIn')} back>
      <FormScroll gap={14}>
        <View style={styles.hero}>
          <BrandMark height={86} />
          <Text style={styles.heading}>{t('auth.welcomeBack')}</Text>
          <Text style={styles.hint}>{t('auth.loginHint')}</Text>
        </View>

        <GoogleButton returnTo={returnTo} primary />

        {!emailOpen ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setEmailOpen(true)}
            style={({ pressed }) => [styles.emailToggle, pressed && styles.pressed]}>
            <Ionicons name="mail-outline" size={17} color={colors.text} />
            <Text style={styles.emailToggleLabel}>{t('auth.continueWithEmail')}</Text>
          </Pressable>
        ) : (
          <View style={styles.emailBlock}>
            <OrDivider />
            <Field
              placeholder={t('auth.email')}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                setError(null);
              }}
            />
            <Field
              placeholder={t('auth.password')}
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                setError(null);
              }}
              onSubmitEditing={() => {
                if (canSubmit) void submit();
              }}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable
              accessibilityRole="button"
              disabled={!canSubmit}
              onPress={() => void submit()}
              style={({ pressed }) => [styles.submitBtn, !canSubmit && styles.disabled, pressed && styles.pressed]}>
              <Text style={styles.submitLabel}>{busy ? t('auth.pleaseWait') : t('auth.signIn')}</Text>
            </Pressable>
            <View style={styles.links}>
              <TextButton
                label={t('auth.createAccount')}
                onPress={() =>
                  router.push(
                    returnTo
                      ? { pathname: '/auth/signup', params: { returnTo, email: '1' } }
                      : { pathname: '/auth/signup', params: { email: '1' } },
                  )
                }
              />
              <TextButton label={t('auth.forgotPassword')} muted onPress={() => router.push('/auth/forgot')} />
            </View>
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
  links: { alignItems: 'center', marginTop: 4 },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.danger },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
}));
