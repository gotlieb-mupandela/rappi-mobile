import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { authErrorMessage, finishAuth } from '@/src/lib/navigation';
import { signInWithGoogle } from '@/src/lib/oauth';
import { makeStyles, useTheme } from '@/src/lib/theme';
import { fonts, radius } from '@/src/theme';

export function GoogleButton({ returnTo, primary = false }: { returnTo?: string; primary?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const press = async () => {
    setBusy(true);
    setError(null);
    try {
      if (await signInWithGoogle()) {
        void queryClient.invalidateQueries({ queryKey: ['profile'] });
        void queryClient.invalidateQueries({ queryKey: ['creator-dashboard'] });
        finishAuth(returnTo);
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={press}
        style={({ pressed }) => [
          styles.button,
          primary && styles.buttonPrimary,
          pressed && styles.pressed,
          busy && styles.busy,
        ]}>
        {busy ? (
          <ActivityIndicator color={primary ? '#FFFFFF' : colors.text} />
        ) : (
          <>
            <Ionicons name="logo-google" size={19} color={primary ? '#FFFFFF' : colors.text} />
            <Text style={[styles.label, primary && styles.labelPrimary]}>Continue with Google</Text>
          </>
        )}
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function OrDivider() {
  const styles = useStyles();
  return (
    <View style={styles.divider}>
      <View style={styles.line} />
      <Text style={styles.or}>or</Text>
      <View style={styles.line} />
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadow }) => ({
  wrap: { gap: 8 },
  button: {
    height: 54,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    ...shadow.card,
  },
  buttonPrimary: {
    backgroundColor: '#111111',
    borderColor: '#111111',
  },
  pressed: { opacity: 0.8 },
  busy: { opacity: 0.6 },
  label: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.text },
  labelPrimary: { color: '#FFFFFF' },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.danger, textAlign: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 4 },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  or: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
}));
