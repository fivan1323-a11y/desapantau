import { useRouter } from 'expo-router';
import { onValue, ref } from 'firebase/database';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  APP_COLORS,
  DEFAULT_MAP_CENTER,
  getCategoryMeta,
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

  const [points, setPoints] = useState<LocationPoint[]>([]);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [dbError, setDbError] = useState<string | null>(
    isFirebaseConfigured
      ? null
      : 'Konfigurasi Firebase belum diisi di src/lib/firebase.ts.'
  );

  // Listener real-time Firebase Realtime Database (tanpa react-native-maps di web)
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
        setDbError(`Gagal memuat data titik: ${error.message}`);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const validMarkers: MappedLocationPoint[] = [];
  for (const point of points) {
    const parsedCoords = parseCoordinates(point.coordinates);
    if (!parsedCoords) {
      continue;
    }
    validMarkers.push({ ...point, parsedCoords });
  }

  let pendingCount = 0;
  let processCount = 0;
  let doneCount = 0;
  for (const item of validMarkers) {
    if (item.status === 'Teratasi') {
      doneCount += 1;
    } else if (item.status === 'Dalam Proses') {
      processCount += 1;
    } else {
      pendingCount += 1;
    }
  }

  const handleOpenGoogleMapsOverview = () => {
    const center =
      validMarkers.length > 0 ? validMarkers[0].parsedCoords : DEFAULT_MAP_CENTER;
    const url = `https://www.google.com/maps/@${center.latitude},${center.longitude},14z`;
    void Linking.openURL(url).catch(() => {
      window.alert('Gagal membuka Google Maps di browser.');
    });
  };

  const handleOpenRoute = (point: LocationPoint) => {
    const url = buildGoogleMapsRouteUrl(point.coordinates);
    if (!url) {
      window.alert('Titik ini belum memiliki koordinat valid.');
      return;
    }
    void Linking.openURL(url).catch(() => {
      window.alert('Gagal membuka rute Google Maps.');
    });
  };

  const handleEdit = (point: LocationPoint) => {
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

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Info kompatibilitas web */}
        <View style={styles.noticeCard}>
          <View style={styles.noticeHeader}>
            <View style={styles.noticeIconWrap}>
              <IconSymbol name="map-marker" size={22} color={APP_COLORS.primary} />
            </View>
            <View style={styles.noticeTextWrap}>
              <Text style={styles.noticeTitle}>
                Peta Native Google Maps (Android / iOS)
              </Text>
              <Text style={styles.noticeSubtitle}>
                Tampilan peta native berjalan langsung di perangkat Android dan iOS (Expo Go atau emulator). Di versi web, Anda tetap dapat membuka setiap titik di Google Maps melalui daftar di bawah ini.
              </Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.openMapsButton,
              pressed && styles.pressed,
            ]}
            onPress={handleOpenGoogleMapsOverview}>
            <IconSymbol name="map" size={14} color="#ffffff" />
            <Text style={styles.openMapsButtonText}>Buka di Google Maps</Text>
          </Pressable>
        </View>

        {/* Ringkasan marker per status */}
        <View style={styles.legendRow}>
          <View style={styles.legendChip}>
            <View
              style={[styles.legendDot, { backgroundColor: APP_COLORS.danger }]}
            />
            <Text style={styles.legendText}>
              Perlu Tindak Lanjut ({pendingCount})
            </Text>
          </View>
          <View style={styles.legendChip}>
            <View
              style={[styles.legendDot, { backgroundColor: APP_COLORS.warning }]}
            />
            <Text style={styles.legendText}>Dalam Proses ({processCount})</Text>
          </View>
          <View style={styles.legendChip}>
            <View
              style={[styles.legendDot, { backgroundColor: APP_COLORS.success }]}
            />
            <Text style={styles.legendText}>Teratasi ({doneCount})</Text>
          </View>
        </View>

        {dbError && (
          <View style={styles.errorBanner}>
            <IconSymbol
              name="exclamation-triangle"
              size={15}
              color={APP_COLORS.danger}
            />
            <Text style={styles.errorText}>{dbError}</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>
          Daftar Marker Valid ({validMarkers.length})
        </Text>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={APP_COLORS.primary} />
            <Text style={styles.stateText}>Memuat marker dari Firebase...</Text>
          </View>
        ) : validMarkers.length === 0 ? (
          <View style={styles.emptyCard}>
            <IconSymbol
              name="info-circle"
              size={30}
              color={APP_COLORS.textMuted}
            />
            <Text style={styles.emptyTitle}>Belum Ada Marker Valid</Text>
            <Text style={styles.stateText}>
              Tekan tombol + di kanan bawah untuk menambahkan laporan lapangan dengan koordinat GPS.
            </Text>
          </View>
        ) : (
          <View style={styles.markerList}>
            {validMarkers.map((item) => {
              const statusMeta = getStatusMeta(item.status);
              const priorityMeta = getPriorityMeta(item.priority);
              const categoryMeta = getCategoryMeta(item.category);
              const gnss = getGnssQuality(item.accuration);

              return (
                <View key={item.id} style={styles.markerCard}>
                  <View style={styles.markerHeader}>
                    <View
                      style={[
                        styles.pinBadge,
                        { backgroundColor: statusMeta.color },
                      ]}>
                      <IconSymbol name="map-marker" size={14} color="#ffffff" />
                    </View>
                    <View style={styles.markerTitleWrap}>
                      <Text style={styles.markerTitle} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.markerMeta} numberOfLines={1}>
                        {categoryMeta.label} • {item.village}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.coordsText}>{item.coordinates}</Text>

                  <View style={styles.badgeRow}>
                    <View
                      style={[
                        styles.badge,
                        {
                          backgroundColor: statusMeta.backgroundColor,
                          borderColor: statusMeta.borderColor,
                        },
                      ]}>
                      <Text
                        style={[styles.badgeText, { color: statusMeta.color }]}>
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
                      <Text
                        style={[styles.badgeText, { color: priorityMeta.color }]}>
                        Prioritas {priorityMeta.label}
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
                        {item.accuration !== '-'
                          ? item.accuration
                          : gnss.shortLabel}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.actionRow}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.actionBtn,
                        styles.routeBtn,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => handleOpenRoute(item)}>
                      <IconSymbol name="route" size={12} color="#ffffff" />
                      <Text style={styles.routeBtnText}>
                        Buka di Google Maps
                      </Text>
                    </Pressable>

                    <Pressable
                      style={({ pressed }) => [
                        styles.actionBtn,
                        styles.editBtn,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => handleEdit(item)}>
                      <IconSymbol
                        name="edit"
                        size={12}
                        color={APP_COLORS.warning}
                      />
                      <Text style={styles.editBtnText}>Edit</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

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
  scrollContent: {
    padding: 16,
    paddingBottom: 92,
    gap: 14,
  },
  noticeCard: {
    backgroundColor: APP_COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    gap: 14,
  },
  noticeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  noticeIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: APP_COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeTextWrap: {
    flex: 1,
    gap: 4,
  },
  noticeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: APP_COLORS.text,
  },
  noticeSubtitle: {
    fontSize: 13,
    color: APP_COLORS.textSecondary,
    lineHeight: 19,
  },
  openMapsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: APP_COLORS.info,
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 16,
  },
  openMapsButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  legendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: APP_COLORS.card,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
    color: APP_COLORS.textSecondary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: APP_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: APP_COLORS.danger,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: APP_COLORS.text,
  },
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  emptyCard: {
    backgroundColor: APP_COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: APP_COLORS.text,
  },
  stateText: {
    fontSize: 13,
    color: APP_COLORS.textMuted,
    textAlign: 'center',
    maxWidth: 320,
    lineHeight: 19,
  },
  markerList: {
    gap: 10,
  },
  markerCard: {
    backgroundColor: APP_COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    gap: 8,
  },
  markerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pinBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerTitleWrap: {
    flex: 1,
    gap: 2,
  },
  markerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: APP_COLORS.text,
  },
  markerMeta: {
    fontSize: 12,
    color: APP_COLORS.textSecondary,
  },
  coordsText: {
    fontSize: 12,
    color: APP_COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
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
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: APP_COLORS.border,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 9,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  routeBtn: {
    flex: 1,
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
    opacity: 0.86,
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
});
