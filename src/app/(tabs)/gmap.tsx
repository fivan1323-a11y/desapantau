import { useRouter } from 'expo-router';
import { onValue, ref } from 'firebase/database';
import { useEffect, useRef, useState } from 'react';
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
import MapView, { Marker } from 'react-native-maps';

import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  APP_COLORS,
  DEFAULT_MAP_CENTER,
  getPriorityMeta,
  getStatusMeta,
} from '@/constants/categories';
import { db, isFirebaseConfigured, POINTS_PATH } from '@/lib/firebase';
import {
  buildGoogleMapsRouteUrl,
  getGnssQuality,
  normalizeLocationPoint,
  parseCoordinates,
} from '@/lib/geo';
import type {
  LocationPoint,
  ParsedCoordinates,
  RawLocationPoint,
} from '@/types/location';

interface MappedLocationPoint extends LocationPoint {
  parsedCoords: ParsedCoordinates;
}

export default function GmapScreen() {
  const router = useRouter();
  const mapRef = useRef<MapView | null>(null);

  const [points, setPoints] = useState<LocationPoint[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [dbError, setDbError] = useState<string | null>(
    isFirebaseConfigured
      ? null
      : 'Konfigurasi Firebase belum diisi di src/lib/firebase.ts.'
  );

  // Listener real-time Firebase Realtime Database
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

  // Abaikan data dengan koordinat tidak valid (NaN / di luar rentang)
  const validMarkers: MappedLocationPoint[] = [];
  for (const point of points) {
    const parsedCoords = parseCoordinates(point.coordinates);
    if (!parsedCoords) {
      continue;
    }
    validMarkers.push({ ...point, parsedCoords });
  }

  const selectedPoint =
    validMarkers.find((item) => item.id === selectedId) ?? null;

  const statusCounts = {
    pending: 0,
    process: 0,
    done: 0,
  };
  for (const item of validMarkers) {
    if (item.status === 'Teratasi') {
      statusCounts.done += 1;
    } else if (item.status === 'Dalam Proses') {
      statusCounts.process += 1;
    } else {
      statusCounts.pending += 1;
    }
  }

  const handleFitAllMarkers = () => {
    if (!mapRef.current || validMarkers.length === 0) {
      return;
    }

    if (validMarkers.length === 1) {
      const only = validMarkers[0].parsedCoords;
      mapRef.current.animateToRegion(
        {
          latitude: only.latitude,
          longitude: only.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        },
        450
      );
      return;
    }

    mapRef.current.fitToCoordinates(
      validMarkers.map((item) => item.parsedCoords),
      {
        edgePadding: { top: 80, right: 60, bottom: 180, left: 60 },
        animated: true,
      }
    );
  };

  const handleOpenRoute = (point: LocationPoint) => {
    const url = buildGoogleMapsRouteUrl(point.coordinates);
    if (!url) {
      Alert.alert(
        'Koordinat Tidak Valid',
        'Titik ini tidak memiliki koordinat valid untuk rute Google Maps.'
      );
      return;
    }
    void Linking.openURL(url).catch(() => {
      Alert.alert('Gagal Membuka Rute', 'Tidak dapat membuka Google Maps.');
    });
  };

  const handleEditPoint = (point: LocationPoint) => {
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
  };

  if (Platform.OS === 'web') {
    return (
      <View style={styles.webFallback}>
        <IconSymbol name="map-marker" size={44} color={APP_COLORS.primary} />
        <Text style={styles.webFallbackTitle}>
          Peta Google Maps Native (Android/iOS)
        </Text>
        <Text style={styles.webFallbackText}>
          Komponen react-native-maps hanya tersedia pada perangkat Android dan iOS
          (Expo Go atau emulator). Saat ini terdapat {validMarkers.length} titik koordinat
          valid yang siap ditampilkan di peta native.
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
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={DEFAULT_MAP_CENTER}
        showsUserLocation
        showsMyLocationButton={false}
        onPress={() => setSelectedId(null)}>
        {validMarkers.map((item) => {
          const statusMeta = getStatusMeta(item.status);
          return (
            <Marker
              key={item.id}
              coordinate={item.parsedCoords}
              title={item.name}
              description={`${item.category} • ${item.status}`}
              pinColor={statusMeta.pinColor}
              onPress={() => setSelectedId(item.id)}
            />
          );
        })}
      </MapView>

      {/* Bar legenda ringkas */}
      <View style={styles.legendBar}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: APP_COLORS.danger }]} />
          <Text style={styles.legendText}>{statusCounts.pending}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: APP_COLORS.warning }]} />
          <Text style={styles.legendText}>{statusCounts.process}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: APP_COLORS.success }]} />
          <Text style={styles.legendText}>{statusCounts.done}</Text>
        </View>
        <View style={styles.legendDivider} />
        <Text style={styles.legendTotal}>
          {loading ? '...' : `${validMarkers.length} titik`}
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

      {loading && (
        <View style={styles.loadingPill}>
          <ActivityIndicator size="small" color={APP_COLORS.primary} />
          <Text style={styles.loadingText}>Memuat marker...</Text>
        </View>
      )}

      {/* Tombol Fit Semua Marker */}
      {validMarkers.length > 0 && (
        <Pressable
          style={({ pressed }) => [
            styles.fitButton,
            selectedPoint && styles.fitButtonShifted,
            pressed && styles.fabPressed,
          ]}
          onPress={handleFitAllMarkers}
          accessibilityLabel="Pusatkan ke semua marker">
          <IconSymbol name="crosshairs" size={18} color={APP_COLORS.primary} />
        </Pressable>
      )}

      {/* FAB Tambah Laporan */}
      <Pressable
        style={({ pressed }) => [
          styles.fab,
          selectedPoint && styles.fabShifted,
          pressed && styles.fabPressed,
        ]}
        onPress={() => router.push('/forminputlocation')}
        accessibilityLabel="Tambah laporan baru">
        <IconSymbol name="plus" size={22} color="#ffffff" />
      </Pressable>

      {/* Kartu detail marker terpilih */}
      {selectedPoint && (
        <View style={styles.detailCard}>
          <View style={styles.detailHeader}>
            <Text style={styles.detailTitle} numberOfLines={1}>
              {selectedPoint.name}
            </Text>
            <Pressable
              onPress={() => setSelectedId(null)}
              hitSlop={8}
              accessibilityLabel="Tutup detail marker">
              <IconSymbol name="times" size={16} color={APP_COLORS.textMuted} />
            </Pressable>
          </View>

          <Text style={styles.detailMeta} numberOfLines={1}>
            {selectedPoint.category} • {selectedPoint.village}
          </Text>
          <Text style={styles.detailCoords}>{selectedPoint.coordinates}</Text>

          <View style={styles.detailBadgeRow}>
            {(() => {
              const statusMeta = getStatusMeta(selectedPoint.status);
              const priorityMeta = getPriorityMeta(selectedPoint.priority);
              const gnss = getGnssQuality(selectedPoint.accuration);

              return (
                <>
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: statusMeta.backgroundColor,
                        borderColor: statusMeta.borderColor,
                      },
                    ]}>
                    <Text style={[styles.badgeText, { color: statusMeta.color }]}>
                      {statusMeta.label}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: priorityMeta.backgroundColor,
                        borderColor: priorityMeta.borderColor,
                      },
                    ]}>
                    <Text style={[styles.badgeText, { color: priorityMeta.color }]}>
                      {priorityMeta.label}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: gnss.backgroundColor,
                        borderColor: gnss.borderColor,
                      },
                    ]}>
                    <Text style={[styles.badgeText, { color: gnss.color }]}>
                      {selectedPoint.accuration !== '-'
                        ? selectedPoint.accuration
                        : gnss.shortLabel}
                    </Text>
                  </View>
                </>
              );
            })()}
          </View>

          <View style={styles.detailActions}>
            <Pressable
              style={({ pressed }) => [
                styles.detailBtn,
                styles.routeBtn,
                pressed && styles.pressed,
              ]}
              onPress={() => handleOpenRoute(selectedPoint)}>
              <IconSymbol name="route" size={12} color="#ffffff" />
              <Text style={styles.routeBtnText}>Rute</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.detailBtn,
                styles.editBtn,
                pressed && styles.pressed,
              ]}
              onPress={() => handleEditPoint(selectedPoint)}>
              <IconSymbol name="edit" size={12} color={APP_COLORS.warning} />
              <Text style={styles.editBtnText}>Edit</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: APP_COLORS.background,
  },
  map: {
    flex: 1,
  },
  legendBar: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '700',
    color: APP_COLORS.text,
  },
  legendDivider: {
    width: 1,
    height: 14,
    backgroundColor: APP_COLORS.border,
  },
  legendTotal: {
    fontSize: 12,
    fontWeight: '700',
    color: APP_COLORS.primary,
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
  loadingPill: {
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
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  loadingText: {
    fontSize: 11,
    fontWeight: '600',
    color: APP_COLORS.textSecondary,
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
  fitButtonShifted: {
    bottom: 244,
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
  fabShifted: {
    bottom: 178,
  },
  fabPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  detailCard: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    backgroundColor: APP_COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 6,
    gap: 6,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: APP_COLORS.text,
  },
  detailMeta: {
    fontSize: 12,
    color: APP_COLORS.textSecondary,
    fontWeight: '500',
  },
  detailCoords: {
    fontSize: 12,
    color: APP_COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  detailBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  detailActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  detailBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 9,
    paddingVertical: 9,
  },
  routeBtn: {
    backgroundColor: APP_COLORS.info,
  },
  editBtn: {
    backgroundColor: APP_COLORS.warningSoft,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  routeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: APP_COLORS.warning,
  },
  pressed: {
    opacity: 0.85,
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
});
