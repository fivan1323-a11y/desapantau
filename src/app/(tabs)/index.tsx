import { useRouter } from 'expo-router';
import { onValue, ref } from 'firebase/database';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  APP_COLORS,
  CATEGORY_META,
  LOCATION_CATEGORIES,
} from '@/constants/categories';
import { useAuth } from '@/context/AuthContext';
import { db, isFirebaseConfigured, POINTS_PATH } from '@/lib/firebase';
import {
  exportGeoJsonFile,
  getGnssQuality,
  normalizeLocationPoint,
  parseAccuracyMeters,
  parseCoordinates,
} from '@/lib/geo';
import type {
  LocationCategory,
  LocationPoint,
  RawLocationPoint,
} from '@/types/location';

function notifyMessage(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

export default function HomeScreen() {
  const router = useRouter();
  const { user, logOut } = useAuth();

  const [points, setPoints] = useState<LocationPoint[]>([]);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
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
        setRefreshing(false);
      },
      (error) => {
        setDbError(`Gagal memuat statistik: ${error.message}`);
        setLoading(false);
        setRefreshing(false);
      }
    );

    return unsubscribe;
  }, []);

  // Kalkulasi statistik real-time
  const totalPoints = points.length;
  let highPriorityCount = 0;
  let pendingCount = 0;
  let inProgressCount = 0;
  let resolvedCount = 0;
  let validCoordCount = 0;
  let accuracySum = 0;
  let accuracyCount = 0;

  const categoryCounts: Record<LocationCategory, number> = {
    'Drainase & Genangan': 0,
    'Sampah & Limbah': 0,
    'Jalan & Jembatan': 0,
    'Penerangan Jalan': 0,
    'Pohon & Ruang Hijau': 0,
    'Sumber Air & Sanitasi': 0,
    Lainnya: 0,
  };

  for (const point of points) {
    if (point.priority === 'Tinggi') {
      highPriorityCount += 1;
    }

    if (point.status === 'Teratasi') {
      resolvedCount += 1;
    } else if (point.status === 'Dalam Proses') {
      inProgressCount += 1;
    } else {
      pendingCount += 1;
    }

    if (parseCoordinates(point.coordinates)) {
      validCoordCount += 1;
    }

    const acc = parseAccuracyMeters(point.accuration);
    if (acc !== null) {
      accuracySum += acc;
      accuracyCount += 1;
    }

    categoryCounts[point.category] += 1;
  }

  const avgAccuracy = accuracyCount > 0 ? accuracySum / accuracyCount : null;
  const avgGnssQuality = getGnssQuality(avgAccuracy);

  const displayedCategories =
    categoryCounts.Lainnya > 0
      ? [...LOCATION_CATEGORIES, CATEGORY_META.Lainnya]
      : LOCATION_CATEGORIES;

  const handleRefresh = () => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
    }, 350);
  };

  const handleExportGeoJson = async () => {
    setExporting(true);
    try {
      const result = await exportGeoJsonFile(points);
      if (!result.success) {
        notifyMessage('Export GeoJSON', result.message);
        return;
      }

      const skippedNote =
        result.skippedCount > 0
          ? `\n\nCatatan: ${result.skippedCount} titik dilewati karena koordinat tidak valid.`
          : '';

      notifyMessage(
        'Export GeoJSON Berhasil',
        `${result.message}\n\nFormat RFC 7946 [lon, lat] siap dibuka di QGIS atau ArcGIS Pro.${skippedNote}`
      );
    } catch (error) {
      const msg =
        error instanceof Error && error.message
          ? `Gagal mengekspor GeoJSON: ${error.message}`
          : 'Terjadi kesalahan saat membuat file GeoJSON.';
      notifyMessage('Export Gagal', msg);
    } finally {
      setExporting(false);
    }
  };

  const executeLogout = async () => {
    setLoggingOut(true);
    try {
      await logOut();
    } catch (error) {
      const msg =
        error instanceof Error && error.message
          ? `Gagal keluar: ${error.message}`
          : 'Terjadi kesalahan saat keluar dari akun.';
      notifyMessage('Logout Gagal', msg);
    } finally {
      setLoggingOut(false);
    }
  };

  const handleLogout = () => {
    const message = 'Apakah Anda yakin ingin keluar dari akun DesaPantau?';
    if (Platform.OS === 'web') {
      if (confirm(message)) {
        void executeLogout();
      }
      return;
    }

    Alert.alert('Konfirmasi Keluar', message, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: () => {
          void executeLogout();
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={[APP_COLORS.primary]}
          tintColor={APP_COLORS.primary}
        />
      }>
      {/* Kartu Profil & Akun */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={styles.avatarCircle}>
            <IconSymbol name="user-circle" size={28} color="#ffffff" />
          </View>
          <View style={styles.heroTextWrap}>
            <Text style={styles.heroGreeting}>Surveyor Aktif</Text>
            <Text style={styles.heroEmail} numberOfLines={1}>
              {user?.email ?? '-'}
            </Text>
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.logoutBtn,
              loggingOut && styles.disabled,
              pressed && !loggingOut && styles.pressed,
            ]}
            onPress={handleLogout}
            disabled={loggingOut}
            accessibilityLabel="Keluar dari akun">
            {loggingOut ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <IconSymbol name="sign-out" size={14} color="#ffffff" />
                <Text style={styles.logoutBtnText}>Keluar</Text>
              </>
            )}
          </Pressable>
        </View>
        <Text style={styles.heroTagline}>
          Pantau lingkungan & infrastruktur desa secara real-time, lalu ekspor ke QGIS/ArcGIS Pro.
        </Text>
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

      {/* Aksi Cepat */}
      <View style={styles.quickActionRow}>
        <Pressable
          style={({ pressed }) => [styles.quickBtn, styles.quickBtnPrimary, pressed && styles.pressed]}
          onPress={() => router.push('/forminputlocation')}>
          <IconSymbol name="plus" size={15} color="#ffffff" />
          <Text style={styles.quickBtnPrimaryText}>Tambah Titik</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.quickBtn, styles.quickBtnSecondary, pressed && styles.pressed]}
          onPress={() => router.push('/(tabs)/lokasi')}>
          <IconSymbol name="list" size={14} color={APP_COLORS.primary} />
          <Text style={styles.quickBtnSecondaryText}>Laporan</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.quickBtn, styles.quickBtnSecondary, pressed && styles.pressed]}
          onPress={() => router.push('/(tabs)/mapwebview')}>
          <IconSymbol name="map" size={14} color={APP_COLORS.primary} />
          <Text style={styles.quickBtnSecondaryText}>Peta</Text>
        </Pressable>
      </View>

      {/* Statistik Utama */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Ringkasan Kondisi Desa</Text>
        {loading && <ActivityIndicator size="small" color={APP_COLORS.primary} />}
      </View>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalPoints}</Text>
          <Text style={styles.statLabel}>Total Laporan</Text>
          <Text style={styles.statSub}>{validCoordCount} koordinat valid</Text>
        </View>

        <View style={[styles.statCard, styles.statCardDanger]}>
          <Text style={[styles.statValue, { color: APP_COLORS.danger }]}>
            {highPriorityCount}
          </Text>
          <Text style={styles.statLabel}>Prioritas Tinggi</Text>
          <Text style={styles.statSub}>Perlu perhatian segera</Text>
        </View>

        <View style={[styles.statCard, styles.statCardDanger]}>
          <Text style={[styles.statValue, { color: APP_COLORS.danger }]}>
            {pendingCount}
          </Text>
          <Text style={styles.statLabel}>Perlu Tindak Lanjut</Text>
          <Text style={styles.statSub}>Belum ditangani</Text>
        </View>

        <View style={[styles.statCard, styles.statCardSuccess]}>
          <Text style={[styles.statValue, { color: APP_COLORS.success }]}>
            {resolvedCount}
          </Text>
          <Text style={styles.statLabel}>Teratasi</Text>
          <Text style={styles.statSub}>{inProgressCount} dalam proses</Text>
        </View>
      </View>

      {/* Rata-rata Akurasi GPS / GNSS */}
      <View
        style={[
          styles.gnssCard,
          {
            backgroundColor: avgGnssQuality.backgroundColor,
            borderColor: avgGnssQuality.borderColor,
          },
        ]}>
        <View style={styles.gnssIconWrap}>
          <IconSymbol
            name="satellite-dish"
            size={20}
            color={avgGnssQuality.color}
          />
        </View>
        <View style={styles.gnssTextWrap}>
          <Text style={styles.gnssTitle}>Rata-rata Akurasi GNSS</Text>
          <Text style={[styles.gnssValue, { color: avgGnssQuality.color }]}>
            {avgAccuracy !== null
              ? `${avgAccuracy.toFixed(1)} m — ${avgGnssQuality.label}`
              : 'Belum ada data akurasi'}
          </Text>
          <Text style={styles.gnssMeta}>
            Dihitung dari {accuracyCount} dari {totalPoints} laporan dengan nilai akurasi valid.
          </Text>
        </View>
      </View>

      {/* Export GeoJSON */}
      <View style={styles.card}>
        <View style={styles.exportHeader}>
          <View style={styles.exportIconBadge}>
            <IconSymbol name="download" size={18} color={APP_COLORS.primary} />
          </View>
          <View style={styles.exportTitleWrap}>
            <Text style={styles.cardTitle}>Export GeoJSON (QGIS / ArcGIS)</Text>
            <Text style={styles.cardSubtitle}>
              Standar RFC 7946 FeatureCollection dengan urutan koordinat [longitude, latitude].
            </Text>
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.exportButton,
            (exporting || validCoordCount === 0) && styles.disabled,
            pressed && !exporting && validCoordCount > 0 && styles.pressed,
          ]}
          onPress={handleExportGeoJson}
          disabled={exporting || validCoordCount === 0}>
          {exporting ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <IconSymbol name="download" size={16} color="#ffffff" />
          )}
          <Text style={styles.exportButtonText}>
            {exporting
              ? 'Menyiapkan File GeoJSON...'
              : validCoordCount > 0
                ? `Export GeoJSON (${validCoordCount} Titik Valid)`
                : 'Export GeoJSON (Belum Ada Data Valid)'}
          </Text>
        </Pressable>
      </View>

      {/* Distribusi per Kategori */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Distribusi per Kategori</Text>
        <Text style={styles.cardSubtitle}>
          Proporsi laporan lingkungan dan infrastruktur desa saat ini.
        </Text>

        <View style={styles.categoryList}>
          {displayedCategories.map((cat) => {
            const count = categoryCounts[cat.value];
            const ratio = totalPoints > 0 ? count / totalPoints : 0;
            const percent = Math.round(ratio * 100);

            return (
              <View key={cat.value} style={styles.categoryRow}>
                <View style={styles.categoryLabelRow}>
                  <View
                    style={[
                      styles.categoryIconBox,
                      { backgroundColor: cat.backgroundColor },
                    ]}>
                    <IconSymbol name={cat.icon} size={12} color={cat.color} />
                  </View>
                  <Text style={styles.categoryName} numberOfLines={1}>
                    {cat.label}
                  </Text>
                  <Text style={styles.categoryCount}>
                    {count} ({percent}%)
                  </Text>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${percent}%`,
                        backgroundColor: cat.color,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: APP_COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  heroCard: {
    backgroundColor: APP_COLORS.primary,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    shadowColor: APP_COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTextWrap: {
    flex: 1,
  },
  heroGreeting: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '500',
  },
  heroEmail: {
    fontSize: 15,
    color: '#ffffff',
    fontWeight: '700',
    marginTop: 1,
  },
  heroTagline: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 18,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.26)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  logoutBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: APP_COLORS.dangerSoft,
    borderColor: '#fecaca',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: APP_COLORS.danger,
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 8,
  },
  quickBtnPrimary: {
    flex: 1.3,
    backgroundColor: APP_COLORS.primaryDark,
  },
  quickBtnSecondary: {
    backgroundColor: APP_COLORS.card,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
  },
  quickBtnPrimaryText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  quickBtnSecondaryText: {
    color: APP_COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: APP_COLORS.text,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48.4%',
    backgroundColor: APP_COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    gap: 2,
  },
  statCardDanger: {
    borderColor: '#fecaca',
  },
  statCardSuccess: {
    borderColor: '#bbf7d0',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800',
    color: APP_COLORS.primary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: APP_COLORS.text,
    marginTop: 2,
  },
  statSub: {
    fontSize: 11,
    color: APP_COLORS.textMuted,
  },
  gnssCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  gnssIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gnssTextWrap: {
    flex: 1,
    gap: 2,
  },
  gnssTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: APP_COLORS.textSecondary,
  },
  gnssValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  gnssMeta: {
    fontSize: 11,
    color: APP_COLORS.textMuted,
  },
  card: {
    backgroundColor: APP_COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    gap: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: APP_COLORS.text,
  },
  cardSubtitle: {
    fontSize: 12,
    color: APP_COLORS.textMuted,
    lineHeight: 17,
    marginTop: -6,
  },
  exportHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  exportIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: APP_COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportTitleWrap: {
    flex: 1,
    gap: 8,
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: APP_COLORS.primary,
    borderRadius: 12,
    height: 48,
  },
  exportButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  categoryList: {
    gap: 12,
    marginTop: 2,
  },
  categoryRow: {
    gap: 6,
  },
  categoryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  categoryIconBox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: APP_COLORS.text,
  },
  categoryCount: {
    fontSize: 12,
    fontWeight: '700',
    color: APP_COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.86,
  },
});
