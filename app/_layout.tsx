import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useColorScheme } from 'react-native';
import { AuthProvider } from '../contexts/AuthContext';
import { StoreContextProvider } from '../contexts/StoreContext';
import { useAuth } from '../hooks/useAuth';
import { colors } from '../constants/theme';

function RootLayoutNav() {
  const { user, loading, mfaRequired, mfaVerified } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? colors.dark : colors.light;

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === 'auth';
    const inMFAScreens = segments[0] === 'auth' && (
      segments[1] === 'mfa-setup' ||
      segments[1] === 'mfa-verification' ||
      segments[1] === 'mfa-recovery' ||
      segments[1] === 'mfa-status' ||
      segments[1] === 'mfa-security-keys'
    );

    // Gestion de l'authentification
    if (!user && !inAuthGroup) {
      router.replace('/auth/login');
      return;
    }

    if (user && inAuthGroup && !inMFAScreens) {
      // Vérifier si le MFA est requis
      if (mfaRequired && !mfaVerified) {
        router.replace('/auth/mfa-verification');
        return;
      }
      
      router.replace('/(tabs)');
      return;
    }

    // Gestion des redirections MFA
    if (user && mfaRequired && !mfaVerified && !inMFAScreens) {
      router.replace('/auth/mfa-verification');
      return;
    }

    if (user && !mfaRequired && inMFAScreens && segments[1] === 'mfa-verification') {
      router.replace('/(tabs)');
      return;
    }
  }, [user, loading, segments, mfaRequired, mfaVerified]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="auth/login" options={{ headerShown: false }} />
      <Stack.Screen name="auth/signup" options={{ headerShown: false }} />
      <Stack.Screen name="auth/mfa-setup" options={{ headerShown: false }} />
      <Stack.Screen name="auth/mfa-verification" options={{ headerShown: false }} />
      <Stack.Screen name="auth/mfa-recovery" options={{ headerShown: false }} />
      <Stack.Screen name="auth/mfa-status" options={{ headerShown: false }} />
      <Stack.Screen name="auth/mfa-security-keys" options={{ headerShown: false }} />
      <Stack.Screen name="admin/roles" options={{ headerShown: false }} />
      <Stack.Screen name="stores/select-store" options={{ headerShown: false }} />
      <Stack.Screen 
        name="scanner" 
        options={{
          presentation: 'fullScreenModal',
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StoreContextProvider>
        <RootLayoutNav />
      </StoreContextProvider>
    </AuthProvider>
  );
}
