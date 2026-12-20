import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { APP_COLORS } from '@/constants/categories';
import { AuthProvider, useAuth } from '@/context/AuthContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loading]);

  useEffect(() => {
    if (loading) {
      return;
    }

    const firstSegment = segments[0];
    const inAuthRoute = firstSegment === 'login' || firstSegment === 'register';

    if (!user && !inAuthRoute) {
      router.replace('/login');
    } else if (user && inAuthRoute) {
      router.replace('/(tabs)');
    }
  }, [loading, router, segments, user]);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="forminputlocation"
          options={{
            headerShown: true,
            title: 'Tambah Laporan',
            headerStyle: { backgroundColor: APP_COLORS.primary },
            headerTintColor: '#ffffff',
            headerTitleStyle: { fontWeight: '700' },
            headerBackTitle: 'Kembali',
          }}
        />
        <Stack.Screen
          name="formeditlocation"
          options={{
            headerShown: true,
            title: 'Edit Laporan',
            headerStyle: { backgroundColor: APP_COLORS.primary },
            headerTintColor: '#ffffff',
            headerTitleStyle: { fontWeight: '700' },
            headerBackTitle: 'Kembali',
          }}
        />
      </Stack>

      {loading && (
        <View style={[StyleSheet.absoluteFill, styles.loadingOverlay]}>
          <ActivityIndicator size="large" color={APP_COLORS.primary} />
          <Text style={styles.loadingText}>Memuat DesaPantau...</Text>
        </View>
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: APP_COLORS.background,
  },
  loadingOverlay: {
    backgroundColor: APP_COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '600',
    color: APP_COLORS.textSecondary,
  },
});
