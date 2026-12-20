import { Tabs } from 'expo-router/js-tabs';
import { Platform } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { APP_COLORS } from '@/constants/categories';

/**
 * Konfigurasi Bottom Tabs utama DesaPantau.
 * Nama setiap `Tabs.Screen` wajib sama persis dengan nama file di `src/app/(tabs)/`.
 */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: APP_COLORS.primary,
        tabBarInactiveTintColor: APP_COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: APP_COLORS.card,
          borderTopColor: APP_COLORS.border,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 84 : 64,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        headerStyle: {
          backgroundColor: APP_COLORS.primary,
        },
        headerTintColor: '#ffffff',
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 18,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Beranda',
          tabBarIcon: ({ color, focused }) => (
            <IconSymbol name="home" size={20} color={color} solid={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="lokasi"
        options={{
          title: 'Laporan',
          tabBarIcon: ({ color, focused }) => (
            <IconSymbol name="list" size={20} color={color} solid={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="mapwebview"
        options={{
          title: 'Leaflet',
          tabBarIcon: ({ color, focused }) => (
            <IconSymbol name="map" size={20} color={color} solid={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="gmap"
        options={{
          title: 'Gmap API',
          tabBarIcon: ({ color }) => (
            <IconSymbol name="map-marker" size={22} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
