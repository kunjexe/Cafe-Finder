import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, ActivityIndicator, Alert, Platform,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { loginWithGoogle, loginWithApple } from '../api/cafes';
import { API_BASE_URL } from '../config';

export default function LoginScreen() {
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      // Dynamic import — only loads the native module when the button is actually tapped,
      // not at screen render time. Prevents the crash when the module isn't configured yet.
      const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
      GoogleSignin.configure({
        webClientId: 'YOUR_GOOGLE_WEB_CLIENT_ID', // TODO: replace with real value
      });
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      const idToken = response.data?.idToken;
      if (!idToken) throw new Error('No ID token returned from Google');
      const result = await loginWithGoogle(idToken);
      await login(result);
    } catch (e: any) {
      if (e.code !== 'SIGN_IN_CANCELLED') {
        Alert.alert('Sign-in not ready', 'Google Sign-In needs OAuth setup first. Use "Continue as guest" for now.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setLoading(true);
    try {
      const { appleAuth } = await import('@invertase/react-native-apple-authentication');
      const credential = await appleAuth.performRequest({
        requestedOperation: appleAuth.Operation.LOGIN,
        requestedScopes: [appleAuth.Scope.FULL_NAME, appleAuth.Scope.EMAIL],
      });
      if (!credential.identityToken) throw new Error('No identity token from Apple');
      const result = await loginWithApple(credential.identityToken);
      await login(result);
    } catch (e: any) {
      if (e.code !== 'ERR_REQUEST_CANCELED') {
        Alert.alert('Sign-in not ready', 'Apple Sign-In needs setup first. Use "Continue as guest" for now.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGuestMode = async () => {
    setLoading(true);
    try {
      // Calls the dev auth endpoint — creates a real user with a real JWT
      // so collections actually work. Remove this path before production.
      const res = await fetch(`${API_BASE_URL}/auth/dev`, { method: 'POST' });
      if (!res.ok) throw new Error('Dev login failed');
      const result = await res.json();
      await login(result);
    } catch (e: any) {
      Alert.alert('Error', 'Could not connect to the backend. Is it running?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.heroSection}>
        <Text style={styles.emoji}>🐸</Text>
        <Text style={styles.title}>Cafe Finder</Text>
        <Text style={styles.subtitle}>Find Berlin's most aesthetic cafes</Text>
      </View>

      <View style={styles.buttonSection}>
        {loading ? (
          <ActivityIndicator size="large" color="#7EC882" />
        ) : (
          <>
            <Pressable style={styles.googleButton} onPress={handleGoogleSignIn}>
              <Text style={styles.googleButtonText}>Continue with Google</Text>
            </Pressable>

            {Platform.OS === 'ios' && (
              <Pressable style={styles.appleButton} onPress={handleAppleSignIn}>
                <Text style={styles.appleButtonText}> Continue with Apple</Text>
              </Pressable>
            )}

            <Pressable style={styles.guestButton} onPress={handleGuestMode}>
              <Text style={styles.guestButtonText}>Continue as guest</Text>
            </Pressable>
          </>
        )}

        <Text style={styles.disclaimer}>
          Sign in to save your favorite cafes into custom collections
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fafaf8',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 100,
  },
  heroSection: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#2d2d2d',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#888',
    textAlign: 'center',
  },
  buttonSection: {
    gap: 12,
  },
  googleButton: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  googleButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  appleButton: {
    backgroundColor: '#000',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  appleButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  guestButton: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#f0f0ee',
    marginTop: 4,
  },
  guestButtonText: {
    fontSize: 15,
    color: '#666',
    fontWeight: '500',
  },
  disclaimer: {
    fontSize: 12,
    color: '#aaa',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
});
