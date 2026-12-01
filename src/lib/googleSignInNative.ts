import { Platform } from 'react-native';
import {
  GoogleOneTapSignIn,
  isCancelledResponse,
  isErrorWithCode,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
  statusCodes,
  type OneTapResponse,
} from 'react-native-nitro-google-signin';

import { createGoogleNonce } from '@/src/lib/googleNonce';
import { supabase } from '@/src/lib/supabase';

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? '';
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? '';

/**
 * Phone Google sign-in. The account picker runs in the app, then the ID token
 * is sent to Supabase. This does not open the Supabase OAuth page.
 *
 * Android also needs an OAuth client whose package is com.rappisportshub.app
 * and whose SHA-1 matches this build. iPhone needs EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID.
 */
export async function signInWithGoogleNative(): Promise<boolean> {
  if (!webClientId) {
    throw new Error('Google sign-in is not configured.');
  }
  if (Platform.OS === 'ios' && !iosClientId) {
    throw new Error('Google sign-in on iPhone is not set up yet. Use email for now.');
  }

  const { nonce, hashedNonce } = await createGoogleNonce();
  let response: OneTapResponse;
  try {
    GoogleOneTapSignIn.configure({
      webClientId,
      nonce: hashedNonce,
      ...(iosClientId ? { iosClientId } : {}),
    });
    await GoogleOneTapSignIn.checkPlayServices(true);
    response = await GoogleOneTapSignIn.presentExplicitSignIn();
    if (isNoSavedCredentialFoundResponse(response)) {
      response = await GoogleOneTapSignIn.createAccount();
    }
  } catch (error) {
    if (
      isErrorWithCode(error) &&
      (error.code === statusCodes.SIGN_IN_CANCELLED || error.code === statusCodes.IN_PROGRESS)
    ) {
      return false;
    }
    if (isErrorWithCode(error) && error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new Error('Update Google Play services, then try again.');
    }
    if (isErrorWithCode(error) && error.code === statusCodes.DEVELOPER_ERROR) {
      throw new Error('Google sign-in is not registered for this app build yet. Use email for now.');
    }
    throw error;
  }

  if (isCancelledResponse(response) || isNoSavedCredentialFoundResponse(response)) return false;
  if (!isSuccessResponse(response) || response.data.idToken.length === 0) {
    throw new Error('Google sign-in did not finish. Try again.');
  }

  const { error } = await supabase.auth.signInWithIdToken({
    provider: 'google',
    token: response.data.idToken,
    nonce,
  });
  if (error) throw error;
  return true;
}
