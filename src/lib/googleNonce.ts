import * as Crypto from 'expo-crypto';

/**
 * Supabase hashes the nonce passed to signInWithIdToken and compares it with
 * the nonce claim in the Google ID token. Send the hash to Google and the raw
 * value to Supabase.
 */
export async function createGoogleNonce(): Promise<{ nonce: string; hashedNonce: string }> {
  const nonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  return { nonce, hashedNonce };
}
