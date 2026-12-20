import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { onValue, ref, remove } from 'firebase/database';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  APP_COLORS,
  getCategoryMeta,
  getPriorityMeta,
  getStatusMeta,
  LOCATION_STATUS_VALUES,
} from '@/constants/categories';
import { db, isFirebaseConfigured, POINTS_PATH } from '@/lib/firebase';
import {
  buildGoogleMapsRouteUrl,
  formatDistance,
  getDistanceToCoordinates,
  getGnssQuality,
  normalizeLocationPoint,
} from '@/lib/geo';
import type {
  LocationPoint,
  LocationStatus,
  ParsedCoordinates,
  RawLocationPoint,
} from '@/types/location';

type StatusFilter = 'Semua' | LocationStatus;

interface LocationListItem extends LocationPoint {
  distanceMeters: number | null;
}

interface LocationSection {
  title: string;
  data: LocationListItem[];
}

const FILTER_OPTIONS: readonly StatusFilter[] = [
  'Semua',
  ...LOCATION_STATUS_VALUES,
];

function notifyMessage(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

export default function LokasiScreen() {
  const router = useRouter();

  const [points, setPoints] = useState<LocationPoint[]>([]);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [refreshing, setRefreshing] = useState(false);
  const [dbError, setDbError] = useState<string | null>(
    isFirebaseConfigured
      ? null
      : 'Konfigurasi Firebase belum diisi di src/lib/firebase.ts.'
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Semua');

  const [userLocation, setUserLocation] = useState<ParsedCoordinates | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [sortByNearest, setSortByNearest] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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
        setRefreshing(false);
      },
      (error) => {
        setDbError(`Gagal memuat data: ${error.message}`);
        setLoading(false);
        setRefreshing(false);
      }
    );

    return unsubscribe;
  }, []);

  // Ambil lokasi pengguna secara diam-diam jika izin lokasi sudah diberikan
  useEffect(() => {
    let active = true;

    async function loadInitialLocation() {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== 'granted' || !active) {
          return;
        }

        const lastKnown = await Location.getLastKnownPositionAsync();
        if (lastKnown && active) {
          setUserLocation({
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
          });
        }

        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (active) {
          setUserLocation({
            latitude: current.coords.latitude,
            longitude: current.coords.longitude,
          });
        }
      } catch {
        // Biarkan userLocation bernilai null tanpa mengganggu daftar laporan
      }
    }

    loadInitialLocation();

    return () => {
      active = false;
    };
  }, []);

  const fetchUserLocation = async (requestPermission: boolean) => {
    setLocatingUser(true);
    try {
      const perm = requestPermission
        ? await Location.requestForegroundPermissionsAsync()
        : await Location.getForegroundPermissionsAsync();

      if (perm.status !== 'granted') {
        if (requestPermission) {
          notifyMessage(
            'Izin Lokasi Diperlukan',
            'Aktifkan izin lokasi untuk menghitung jarak terdekat (Haversine).'
          );
        }
        return null;
      }

      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const coords: ParsedCoordinates = {
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
      };
      setUserLocation(coords);
      return coords;
    } catch {
      if (requestPermission) {
        notifyMessage(
          'Lokasi Tidak Tersedia',
          'Tidak dapat memperoleh posisi GPS saat ini.'
        );
      }
      return null;
    } finally {
      setLocatingUser(false);
    }
  };

  const handleToggleSortNearest = async () => {
    if (sortByNearest) {
      setSortByNearest(false);
      return;
    }

    if (userLocation) {
      setSortByNearest(true);
      return;
    }

    const coords = await fetchUserLocation(true);
    if (coords) {
      setSortByNearest(true);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchUserLocation(false);
    setRefreshing(false);
  };

  const handleOpenRoute = async (point: LocationPoint) => {
    const url = buildGoogleMapsRouteUrl(point.coordinates);
    if (!url) {
      notifyMessage(
        'Koordinat Tidak Valid',
        'Titik ini belum memiliki koordinat yang valid untuk membuka rute Google Maps.'
      );
      return;
    }

    try {
      await Linking.openURL(url);
    } catch {
      notifyMessage(
        'Gagal Membuka Rute',
        'Tidak dapat membuka aplikasi Google Maps atau browser di perangkat ini.'
      );
    }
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

  const executeDelete = async (point: LocationPoint) => {
    setDeletingId(point.id);
    try {
      await remove(ref(db, `${POINTS_PATH}/${point.id}`));
    } catch (error) {
      const msg =
        error instanceof Error && error.message
          ? `Gagal menghapus laporan: ${error.message}`
          : 'Terjadi kesalahan saat menghapus data dari Firebase.';
      notifyMessage('Gagal Menghapus', msg);
    } finally {
      setDeletingId((current) => (current === point.id ? null : current));
    }
  };

  const handleDelete = (point: LocationPoint) => {
    const message = `Hapus laporan "${point.name}" secara permanen?`;

    if (Platform.OS === 'web') {
      if (confirm(message)) {
        void executeDelete(point);
      }
      return;
    }

    Alert.alert('Konfirmasi Hapus', message, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          void executeDelete(point);
        },
      },
    ]);
  };

  // Hitung jumlah per status untuk badge filter chip
  const statusCounts: Record<StatusFilter, number> = {
    Semua: points.length,
    'Perlu Tindak Lanjut': 0,
    'Dalam Proses': 0,
    Teratasi: 0,
  };
  for (const point of points) {
    statusCounts[point.status] += 1;
  }

  // Filter, hitung jarak Haversine, dan kelompokkan per kategori
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredItems: LocationListItem[] = points
    .filter((point) => {
      if (statusFilter !== 'Semua' && point.status !== statusFilter) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const searchable = [
        point.name,
        point.village,
        point.description,
        point.category,
        point.reportedBy,
      ]
        .join(' ')
        .toLowerCase();

      return searchable.includes(normalizedQuery);
    })
    .map((point) => ({
      ...point,
      distanceMeters: getDistanceToCoordinates(userLocation, point.coordinates),
    }));

  const groupedMap = new Map<string, LocationListItem[]>();
  for (const item of filteredItems) {
    const list = groupedMap.get(item.category);
    if (list) {
      list.push(item);
    } else {
      groupedMap.set(item.category, [item]);
    }
  }

  const sections: LocationSection[] = Array.from(groupedMap.entries()).map(
    ([title, data]) => {
      const sorted = [...data].sort((a, b) => {
        if (sortByNearest && userLocation) {
          const distA = a.distanceMeters ?? Number.POSITIVE_INFINITY;
          const distB = b.distanceMeters ?? Number.POSITIVE_INFINITY;
          return distA - distB;
        }
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
      return { title, data: sorted };
    }
  );

  const renderItem = ({ item }: { item: LocationListItem }) => {
    const statusMeta = getStatusMeta(item.status);
    const priorityMeta = getPriorityMeta(item.priority);
    const gnss = getGnssQuality(item.accuration);
    const hasValidRoute = buildGoogleMapsRouteUrl(item.coordinates) !== null;

    return (
      <View style={styles.itemCard}>
        <View style={styles.itemHeader}>
          <Text style={styles.itemTitle} numberOfLines={2}>
            {item.name}
          </Text>
          {item.distanceMeters !== null && (
            <View style={styles.distanceBadge}>
              <IconSymbol
                name="compass"
                size={12}
                color={APP_COLORS.primary}
              />
              <Text style={styles.distanceText}>
                {formatDistance(item.distanceMeters)}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.metaRow}>
          <IconSymbol
            name="map-pin"
            size={12}
            color={APP_COLORS.textMuted}
          />
          <Text style={styles.villageText} numberOfLines={1}>
            {item.village}
          </Text>
          <Text style={styles.metaDot}>•</Text>
          <Text style={styles.coordsText} numberOfLines={1}>
            {item.coordinates || 'Koordinat kosong'}
          </Text>
        </View>

        {item.description.length > 0 && (
          <Text style={styles.descriptionText} numberOfLines={2}>
            {item.description}
          </Text>
        )}

        <View style={styles.badgeRow}>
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
            <IconSymbol name="satellite-dish" size={10} color={gnss.color} />
            <Text style={[styles.badgeText, { color: gnss.color }]}>
              {item.accuration !== '-' ? item.accuration : gnss.shortLabel}
            </Text>
          </View>
        </View>

        <View style={styles.itemFooter}>
          <View style={styles.reporterWrap}>
            <IconSymbol
              name="user-circle"
              size={12}
              color={APP_COLORS.textMuted}
            />
            <Text style={styles.reporterText} numberOfLines={1}>
              {item.reportedBy}
            </Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <Pressable
            style={({ pressed }) => [
              styles.actionButton,
              styles.routeButton,
              !hasValidRoute && styles.routeButtonDisabled,
              pressed && hasValidRoute && styles.pressed,
            ]}
            onPress={() => handleOpenRoute(item)}
            disabled={!hasValidRoute}>
            <IconSymbol name="route" size={12} color="#ffffff" />
            <Text style={styles.routeButtonText}>Rute</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.actionButton,
              styles.editButton,
              deletingId === item.id && styles.routeButtonDisabled,
              pressed && deletingId !== item.id && styles.pressed,
            ]}
            onPress={() => handleEdit(item)}
            disabled={deletingId === item.id}>
            <IconSymbol name="edit" size={12} color={APP_COLORS.warning} />
            <Text style={styles.editButtonText}>Edit</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.actionButton,
              styles.deleteButton,
              deletingId === item.id && styles.routeButtonDisabled,
              pressed && deletingId !== item.id && styles.pressed,
            ]}
            onPress={() => handleDelete(item)}
            disabled={deletingId === item.id}>
            {deletingId === item.id ? (
              <ActivityIndicator size="small" color={APP_COLORS.danger} />
            ) : (
              <IconSymbol name="trash" size={12} color={APP_COLORS.danger} />
            )}
            <Text style={styles.deleteButtonText}>Hapus</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  const renderSectionHeader = ({ section }: { section: LocationSection }) => {
    const categoryMeta = getCategoryMeta(section.title);
    return (
      <View style={styles.sectionHeader}>
        <View
          style={[
            styles.sectionIconBadge,
            { backgroundColor: categoryMeta.backgroundColor },
          ]}>
          <IconSymbol
            name={categoryMeta.icon}
            size={13}
            color={categoryMeta.color}
          />
        </View>
        <Text style={styles.sectionTitle}>{section.title}</Text>
        <View style={styles.sectionCountBadge}>
          <Text style={styles.sectionCountText}>{section.data.length}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Bar Pencarian & Filter */}
      <View style={styles.controlsContainer}>
        <View style={styles.searchBar}>
          <IconSymbol name="search" size={15} color={APP_COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Cari nama, dusun, deskripsi..."
            placeholderTextColor={APP_COLORS.textMuted}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <Pressable
              onPress={() => setSearchQuery('')}
              hitSlop={8}
              accessibilityLabel="Hapus pencarian">
              <IconSymbol name="times" size={15} color={APP_COLORS.textMuted} />
            </Pressable>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {FILTER_OPTIONS.map((option) => {
            const active = statusFilter === option;
            const meta = option === 'Semua' ? null : getStatusMeta(option);
            const activeColor = meta?.color ?? APP_COLORS.primary;
            const activeBg = meta?.backgroundColor ?? APP_COLORS.primaryLight;

            return (
              <Pressable
                key={option}
                style={[
                  styles.filterChip,
                  active && {
                    backgroundColor: activeBg,
                    borderColor: activeColor,
                  },
                ]}
                onPress={() => setStatusFilter(option)}>
                <Text
                  style={[
                    styles.filterChipText,
                    active && { color: activeColor, fontWeight: '700' },
                  ]}>
                  {option} ({statusCounts[option]})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.gpsToolbar}>
          <View style={styles.gpsInfo}>
            <IconSymbol
              name="crosshairs"
              size={13}
              color={userLocation ? APP_COLORS.success : APP_COLORS.textMuted}
            />
            <Text style={styles.gpsInfoText} numberOfLines={1}>
              {userLocation
                ? 'Jarak Haversine aktif dari posisi Anda'
                : 'Aktifkan GPS untuk menghitung jarak terdekat'}
            </Text>
          </View>

          <Pressable
            style={[
              styles.sortButton,
              sortByNearest && styles.sortButtonActive,
            ]}
            onPress={handleToggleSortNearest}
            disabled={locatingUser}>
            {locatingUser ? (
              <ActivityIndicator
                size="small"
                color={sortByNearest ? '#ffffff' : APP_COLORS.primary}
              />
            ) : (
              <IconSymbol
                name="sort"
                size={12}
                color={sortByNearest ? '#ffffff' : APP_COLORS.primary}
              />
            )}
            <Text
              style={[
                styles.sortButtonText,
                sortByNearest && styles.sortButtonTextActive,
              ]}>
              {sortByNearest ? 'Terdekat' : userLocation ? 'Urut Jarak' : 'Hitung Jarak'}
            </Text>
          </Pressable>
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

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={APP_COLORS.primary} />
          <Text style={styles.stateText}>Memuat daftar laporan real-time...</Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={[
            styles.listContent,
            sections.length === 0 && styles.emptyListContent,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[APP_COLORS.primary]}
              tintColor={APP_COLORS.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.centerState}>
              <IconSymbol
                name="info-circle"
                size={36}
                color={APP_COLORS.textMuted}
              />
              <Text style={styles.emptyTitle}>
                {points.length === 0
                  ? 'Belum Ada Laporan'
                  : 'Tidak Ada Hasil yang Cocok'}
              </Text>
              <Text style={styles.stateText}>
                {points.length === 0
                  ? 'Tekan tombol + di kanan bawah untuk menambahkan titik temuan lapangan pertama.'
                  : 'Coba ubah kata kunci pencarian atau filter status.'}
              </Text>
            </View>
          }
        />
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
  controlsContainer: {
    backgroundColor: APP_COLORS.card,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: APP_COLORS.border,
    gap: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: APP_COLORS.background,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: APP_COLORS.text,
    height: '100%',
  },
  filterRow: {
    gap: 8,
    paddingRight: 8,
  },
  filterChip: {
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    backgroundColor: '#f8fafc',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterChipText: {
    fontSize: 12,
    color: APP_COLORS.textSecondary,
    fontWeight: '500',
  },
  gpsToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  gpsInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gpsInfoText: {
    flex: 1,
    fontSize: 12,
    color: APP_COLORS.textMuted,
  },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: APP_COLORS.primary,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#ffffff',
  },
  sortButtonActive: {
    backgroundColor: APP_COLORS.primary,
  },
  sortButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: APP_COLORS.primary,
  },
  sortButtonTextActive: {
    color: '#ffffff',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: APP_COLORS.dangerSoft,
    borderBottomWidth: 1,
    borderBottomColor: '#fecaca',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: APP_COLORS.danger,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 92,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 8,
  },
  sectionIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: APP_COLORS.text,
  },
  sectionCountBadge: {
    backgroundColor: '#e2e8f0',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  sectionCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: APP_COLORS.textSecondary,
  },
  itemCard: {
    backgroundColor: APP_COLORS.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    gap: 8,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: APP_COLORS.text,
    lineHeight: 20,
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: APP_COLORS.primaryLight,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  distanceText: {
    fontSize: 11,
    fontWeight: '700',
    color: APP_COLORS.primaryDark,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  villageText: {
    fontSize: 12,
    fontWeight: '600',
    color: APP_COLORS.textSecondary,
    maxWidth: '45%',
  },
  metaDot: {
    fontSize: 12,
    color: APP_COLORS.textMuted,
  },
  coordsText: {
    flex: 1,
    fontSize: 12,
    color: APP_COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  descriptionText: {
    fontSize: 13,
    color: APP_COLORS.textSecondary,
    lineHeight: 18,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: APP_COLORS.border,
  },
  reporterWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  reporterText: {
    flex: 1,
    fontSize: 12,
    color: APP_COLORS.textMuted,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 9,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  routeButton: {
    backgroundColor: APP_COLORS.info,
  },
  editButton: {
    backgroundColor: APP_COLORS.warningSoft,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  deleteButton: {
    backgroundColor: APP_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  routeButtonDisabled: {
    opacity: 0.45,
  },
  routeButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  editButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: APP_COLORS.warning,
  },
  deleteButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: APP_COLORS.danger,
  },
  pressed: {
    opacity: 0.85,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: APP_COLORS.text,
  },
  stateText: {
    fontSize: 13,
    color: APP_COLORS.textMuted,
    textAlign: 'center',
    maxWidth: 290,
    lineHeight: 19,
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
