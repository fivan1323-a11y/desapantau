import { useRouter } from 'expo-router';
import { onValue, ref, remove } from 'firebase/database';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from 'react-native-webview';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { APP_COLORS } from '@/constants/categories';
import { db, isFirebaseConfigured, POINTS_PATH } from '@/lib/firebase';
import {
  buildGoogleMapsRouteUrl,
  getGnssQuality,
  normalizeLocationPoint,
  parseCoordinates,
} from '@/lib/geo';
import type { LocationPoint, RawLocationPoint } from '@/types/location';

const MAP_HTML_SOURCE = require('@/assets/html/map.html');

interface LeafletPointPayload {
  id: string;
  name: string;
  coordinates: string;
  latitude: number;
  longitude: number;
  accuration: string;
  category: string;
  status: string;
  priority: string;
  village: string;
  gnssLabel: string;
  gnssColor: string;
  gnssBg: string;
}

interface WebViewIncomingMessage {
  type?: 'MAP_READY' | 'ROUTE_POINT' | 'EDIT_POINT' | 'DELETE_POINT';
  id?: string;
}

function serializeForInjection(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function notifyMessage(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

export default function MapWebViewScreen() {
  const router = useRouter();
  const webViewRef = useRef<WebView<WebViewProps> | null>(null);

  const [points, setPoints] = useState<LocationPoint[]>([]);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [webViewReady, setWebViewReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(
    isFirebaseConfigured
      ? null
      : 'Konfigurasi Firebase belum diisi di src/lib/firebase.ts.'
  );

  // Listener real-time Firebase Realtime Database (memakai sesi auth React Native)
  useEffect(() => {
    if (!isFirebaseConfigured) {
      return;
    }

    const pointsRef = ref(db, POINTS_PATH);
    const unsubscribe = onValue(
      pointsRef,
      (snapshot) => {
        const value = snapshot.val() as Record<string, RawLocationPoint> | null;
        if (!value) {
          setPoints([]);
        } else {
          const normalized = Object.entries(value).map(([id, raw]) =>
            normalizeLocationPoint(id, raw ?? {})
          );
          setPoints(normalized);
        }
        setDbError(null);
        setLoading(false);
      },
      (error) => {
        setDbError(`Gagal memuat data peta: ${error.message}`);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const toLeafletPayload = useCallback(
    (sourcePoints: LocationPoint[]): LeafletPointPayload[] => {
      const payload: LeafletPointPayload[] = [];
      for (const point of sourcePoints) {
        const parsed = parseCoordinates(point.coordinates);
        if (!parsed) {
          continue;
        }
        const gnss = getGnssQuality(point.accuration);
        payload.push({
          id: point.id,
          name: point.name,
          coordinates: point.coordinates,
          latitude: parsed.latitude,
          longitude: parsed.longitude,
          accuration: point.accuration,
          category: point.category,
          status: point.status,
          priority: point.priority,
          village: point.village,
          gnssLabel: gnss.shortLabel,
          gnssColor: gnss.color,
          gnssBg: gnss.backgroundColor,
        });
      }
      return payload;
    },
    []
  );

  const validPoints = toLeafletPayload(points);

  // Kirim data titik ke map.html via injectJavaScript setiap kali titik berubah atau WebView siap
  const sendPointsToMap = useCallback(
    (sourcePoints: LocationPoint[]) => {
      if (!webViewRef.current) {
        return;
      }
      const payload = toLeafletPayload(sourcePoints);
      const script = `window.updateDesaPantauPoints && window.updateDesaPantauPoints(${serializeForInjection(payload)}); true;`;
      webViewRef.current.injectJavaScript(script);
    },
    [toLeafletPayload]
  );

  useEffect(() => {
    if (Platform.OS === 'web' || !webViewReady) {
      return;
    }
    sendPointsToMap(points);
  }, [points, sendPointsToMap, webViewReady]);

  const handleFitBounds = () => {
    webViewRef.current?.injectJavaScript(
      'window.fitDesaPantauBounds && window.fitDesaPantauBounds(); true;'
    );
  };

  const confirmDeletePoint = (point: LocationPoint) => {
    const message = `Hapus laporan "${point.name}" secara permanen?`;

    const doDelete = async () => {
      try {
        await remove(ref(db, `${POINTS_PATH}/${point.id}`));
      } catch (error) {
        const msg =
          error instanceof Error && error.message
            ? `Gagal menghapus laporan: ${error.message}`
            : 'Terjadi kesalahan saat menghapus data dari Firebase.';
        notifyMessage('Gagal Menghapus', msg);
      }
    };

    if (Platform.OS === 'web') {
      if (confirm(message)) {
        void doDelete();
      }
      return;
    }

    Alert.alert('Konfirmasi Hapus', message, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          void doDelete();
        },
      },
    ]);
  };

  const handleWebViewMessage = (event: WebViewMessageEvent) => {
    let parsed: WebViewIncomingMessage | null = null;
    try {
      parsed = JSON.parse(event.nativeEvent.data) as WebViewIncomingMessage;
    } catch {
      return;
    }

    if (!parsed?.type) {
      return;
    }

    if (parsed.type === 'MAP_READY') {
      setWebViewReady(true);
      sendPointsToMap(points);
      return;
    }

    if (!parsed.id) {
      return;
    }

    const point = points.find((item) => item.id === parsed?.id);
    if (!point) {
      return;
    }

    if (parsed.type === 'ROUTE_POINT') {
      const url = buildGoogleMapsRouteUrl(point.coordinates);
      if (!url) {
        notifyMessage(
          'Koordinat Tidak Valid',
          'Titik ini tidak memiliki koordinat valid untuk rute Google Maps.'
        );
        return;
      }
      void Linking.openURL(url).catch(() => {
        notifyMessage('Gagal Membuka Rute', 'Tidak dapat membuka Google Maps.');
      });
      return;
    }

    if (parsed.type === 'EDIT_POINT') {
      router.push({
        pathname: '/formeditlocation',
        params: {
          id: point.id,
          name: point.name,
          coordinates: point.coordinates,
          accuration: point.accuration,
          category: point.category,
          status: point.status,
          priority: point.priority,
          village: point.village,
          description: point.description,
          reportedBy: point.reportedBy,
        },
      });
      return;
    }

    if (parsed.type === 'DELETE_POINT') {
      confirmDeletePoint(point);
    }
  };

  if (Platform.OS === 'web') {
    return (
      <View style={styles.webFallback}>
        <IconSymbol name="map" size={44} color={APP_COLORS.primary} />
        <Text style={styles.webFallbackTitle}>
          Peta LeafletJS (WebView Mobile)
        </Text>
        <Text style={styles.webFallbackText}>
          Komponen react-native-webview ditujukan untuk Android/iOS (Expo Go atau emulator).
          Saat ini terdapat {validPoints.length} titik koordinat valid tersinkronisasi dari Firebase.
        </Text>
        <Pressable
          style={({ pressed }) => [styles.webButton, pressed && styles.pressed]}
          onPress={() => router.push('/forminputlocation')}>
          <IconSymbol name="plus" size={14} color="#ffffff" />
          <Text style={styles.webButtonText}>Tambah Laporan</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <WebView<WebViewProps>
        ref={webViewRef}
        source={MAP_HTML_SOURCE}
        style={styles.webview}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        allowFileAccess
        allowUniversalAccessFromFileURLs
        mixedContentMode="always"
        onMessage={handleWebViewMessage}
        onLoadEnd={() => sendPointsToMap(points)}
        startInLoadingState
        renderLoading={() => (
          <View style={[StyleSheet.absoluteFill, styles.loadingOverlay]}>
            <ActivityIndicator size="large" color={APP_COLORS.primary} />
            <Text style={styles.loadingText}>Memuat peta LeafletJS...</Text>
          </View>
        )}
      />

      {/* Info sinkronisasi titik di atas */}
      <View style={styles.topBadge}>
        <IconSymbol name="map-marker-alt" size={12} color={APP_COLORS.primary} />
        <Text style={styles.topBadgeText}>
          {loading
            ? 'Menyinkronkan data...'
            : `${validPoints.length} titik aktif di Leaflet`}
        </Text>
      </View>

      {dbError && (
        <View style={styles.errorBanner}>
          <IconSymbol
            name="exclamation-triangle"
            size={14}
            color={APP_COLORS.danger}
          />
          <Text style={styles.errorText}>{dbError}</Text>
        </View>
      )}

      {/* Tombol Fit Semua Marker */}
      {validPoints.length > 0 && (
        <Pressable
          style={({ pressed }) => [styles.fitButton, pressed && styles.fabPressed]}
          onPress={handleFitBounds}
          accessibilityLabel="Pusatkan ke semua marker">
          <IconSymbol name="crosshairs" size={18} color={APP_COLORS.primary} />
        </Pressable>
      )}

      {/* FAB Tambah Laporan */}
      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        onPress={() => router.push('/forminputlocation')}
        accessibilityLabel="Tambah laporan baru">
        <IconSymbol name="plus" size={22} color="#ffffff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: APP_COLORS.background,
  },
  webview: {
    flex: 1,
    backgroundColor: '#e2e8f0',
  },
  loadingOverlay: {
    backgroundColor: APP_COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: APP_COLORS.textSecondary,
  },
  topBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  topBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: APP_COLORS.text,
  },
  errorBanner: {
    position: 'absolute',
    top: 52,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: APP_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: APP_COLORS.danger,
  },
  fitButton: {
    position: 'absolute',
    right: 18,
    bottom: 84,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: APP_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  fabPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  webFallback: {
    flex: 1,
    backgroundColor: APP_COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  webFallbackTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: APP_COLORS.text,
    textAlign: 'center',
  },
  webFallbackText: {
    fontSize: 13,
    color: APP_COLORS.textSecondary,
    textAlign: 'center',
    maxWidth: 360,
    lineHeight: 20,
  },
  webButton: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: APP_COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  webButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  pressed: {
    opacity: 0.85,
  },
});
