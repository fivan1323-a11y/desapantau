import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ref, update } from 'firebase/database';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  CATEGORY_META,
  APP_COLORS,
  DEFAULT_LOCATION_VALUES,
  isValidCategory,
  isValidPriority,
  isValidStatus,
  LOCATION_CATEGORIES,
  LOCATION_PRIORITIES,
  LOCATION_STATUSES,
} from '@/constants/categories';
import { db, POINTS_PATH } from '@/lib/firebase';
import {
  formatAccuracy,
  formatCoordinates,
  getGnssQuality,
  parseCoordinates,
} from '@/lib/geo';
import type {
  LocationCategory,
  LocationPointUpdate,
  LocationPriority,
  LocationStatus,
} from '@/types/location';

function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

function notifyMessage(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

export default function FormEditLocationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id?: string | string[];
    name?: string | string[];
    coordinates?: string | string[];
    accuration?: string | string[];
    category?: string | string[];
    status?: string | string[];
    priority?: string | string[];
    village?: string | string[];
    description?: string | string[];
    reportedBy?: string | string[];
  }>();

  const id = getSingleParam(params.id).trim();
  const reportedBy = getSingleParam(params.reportedBy).trim() || DEFAULT_LOCATION_VALUES.reportedBy;

  const initialCategoryParam = getSingleParam(params.category);
  const initialStatusParam = getSingleParam(params.status);
  const initialPriorityParam = getSingleParam(params.priority);
  const initialVillageParam = getSingleParam(params.village);

  const [name, setName] = useState(() => getSingleParam(params.name));
  const [village, setVillage] = useState(() =>
    initialVillageParam === '-' ? '' : initialVillageParam
  );
  const [description, setDescription] = useState(() =>
    getSingleParam(params.description)
  );
  const [coordinates, setCoordinates] = useState(() =>
    getSingleParam(params.coordinates)
  );
  const [accuration, setAccuration] = useState(() => {
    const raw = getSingleParam(params.accuration);
    return raw === '-' ? '' : raw;
  });
  const [category, setCategory] = useState<LocationCategory>(() =>
    isValidCategory(initialCategoryParam)
      ? initialCategoryParam
      : DEFAULT_LOCATION_VALUES.category
  );
  const [status, setStatus] = useState<LocationStatus>(() =>
    isValidStatus(initialStatusParam)
      ? initialStatusParam
      : DEFAULT_LOCATION_VALUES.status
  );
  const [priority, setPriority] = useState<LocationPriority>(() =>
    isValidPriority(initialPriorityParam)
      ? initialPriorityParam
      : DEFAULT_LOCATION_VALUES.priority
  );

  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const gnssQuality = getGnssQuality(accuration);
  const parsedCoords = parseCoordinates(coordinates);

  const categoryChoices =
    category === 'Lainnya'
      ? [...LOCATION_CATEGORIES, CATEGORY_META.Lainnya]
      : LOCATION_CATEGORIES;

  const handleGetCurrentLocation = async () => {
    setErrorMessage(null);
    setLocating(true);

    try {
      const { status: permissionStatus } =
        await Location.requestForegroundPermissionsAsync();

      if (permissionStatus !== 'granted') {
        const msg =
          'Izin akses lokasi ditolak. Aktifkan izin lokasi di pengaturan perangkat untuk memperbarui koordinat GPS.';
        setErrorMessage(msg);
        notifyMessage('Izin Lokasi Diperlukan', msg);
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      setCoordinates(
        formatCoordinates(position.coords.latitude, position.coords.longitude, 6)
      );
      setAccuration(formatAccuracy(position.coords.accuracy, 1));
    } catch (error) {
      const msg =
        error instanceof Error && error.message
          ? `Gagal mengambil lokasi GPS: ${error.message}`
          : 'Gagal mengambil lokasi GPS. Pastikan layanan lokasi (GPS) aktif.';
      setErrorMessage(msg);
      notifyMessage('Gagal Mengambil GPS', msg);
    } finally {
      setLocating(false);
    }
  };

  const handleUpdate = async () => {
    if (!id) {
      setErrorMessage('ID laporan tidak ditemukan. Silakan kembali ke daftar.');
      return;
    }

    const trimmedName = name.trim();
    const trimmedCoords = coordinates.trim();

    if (!trimmedName) {
      setErrorMessage('Nama titik laporan wajib diisi.');
      return;
    }

    if (!parseCoordinates(trimmedCoords)) {
      setErrorMessage(
        'Koordinat tidak valid. Gunakan format "latitude,longitude", contoh: -8.219233,114.369227.'
      );
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);

    const payload: LocationPointUpdate = {
      name: trimmedName,
      coordinates: trimmedCoords,
      accuration: accuration.trim() || '-',
      category,
      status,
      priority,
      village: village.trim() || '-',
      description: description.trim(),
      updatedAt: new Date().toISOString(),
    };

    try {
      await update(ref(db, `${POINTS_PATH}/${id}`), payload);

      if (Platform.OS === 'web') {
        window.alert('Perubahan laporan berhasil disimpan.');
        router.back();
        return;
      }

      Alert.alert(
        'Berhasil Diperbarui',
        'Perubahan data laporan telah disimpan ke Firebase.',
        [
          {
            text: 'OK',
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      const msg =
        error instanceof Error && error.message
          ? `Gagal memperbarui laporan: ${error.message}`
          : 'Terjadi kesalahan saat memperbarui data di Firebase.';
      setErrorMessage(msg);
      notifyMessage('Gagal Memperbarui', msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!id) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.missingIdContainer}>
          <IconSymbol
            name="exclamation-triangle"
            size={36}
            color={APP_COLORS.danger}
          />
          <Text style={styles.missingTitle}>Data Laporan Tidak Ditemukan</Text>
          <Text style={styles.missingSubtitle}>
            ID laporan tidak tersedia. Kembali ke tab Laporan dan pilih tombol Edit pada item yang diinginkan.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Kembali</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {errorMessage && (
            <View style={styles.errorBanner}>
              <IconSymbol
                name="exclamation-triangle"
                size={16}
                color={APP_COLORS.danger}
              />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}

          {/* Informasi Dasar */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Edit Informasi Temuan</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                Nama Titik Laporan <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Contoh: Drainase Tersumbat RT 02"
                placeholderTextColor={APP_COLORS.textMuted}
                editable={!submitting}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Dusun / Desa</Text>
              <TextInput
                style={styles.input}
                value={village}
                onChangeText={setVillage}
                placeholder="Contoh: Dusun Krajan"
                placeholderTextColor={APP_COLORS.textMuted}
                editable={!submitting}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Deskripsi</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={description}
                onChangeText={setDescription}
                placeholder="Jelaskan kondisi terbaru di lapangan..."
                placeholderTextColor={APP_COLORS.textMuted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                editable={!submitting}
              />
            </View>

            <View style={styles.reporterRow}>
              <IconSymbol
                name="user-circle"
                size={16}
                color={APP_COLORS.primary}
              />
              <Text style={styles.reporterLabel}>Pelapor awal:</Text>
              <Text style={styles.reporterEmail} numberOfLines={1}>
                {reportedBy}
              </Text>
            </View>
          </View>

          {/* Koordinat & GNSS */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Koordinat & Sinyal GNSS</Text>

            <Pressable
              style={({ pressed }) => [
                styles.gpsButton,
                (locating || submitting) && styles.disabledButton,
                pressed && !locating && styles.pressed,
              ]}
              onPress={handleGetCurrentLocation}
              disabled={locating || submitting}>
              {locating ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <IconSymbol name="crosshairs" size={18} color="#ffffff" />
              )}
              <Text style={styles.gpsButtonText}>
                {locating ? 'Mengambil Lokasi GPS...' : 'Perbarui dengan GPS Saat Ini'}
              </Text>
            </Pressable>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                Koordinat (lat,lng) <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={[
                  styles.input,
                  styles.monoInput,
                  coordinates.trim().length > 0 && !parsedCoords && styles.inputError,
                ]}
                value={coordinates}
                onChangeText={setCoordinates}
                placeholder="-8.219233,114.369227"
                placeholderTextColor={APP_COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!submitting}
              />
              {coordinates.trim().length > 0 && !parsedCoords && (
                <Text style={styles.helperError}>
                  Format koordinat belum valid (harus &quot;latitude,longitude&quot;).
                </Text>
              )}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Akurasi GPS</Text>
              <TextInput
                style={[styles.input, styles.monoInput]}
                value={accuration}
                onChangeText={setAccuration}
                placeholder="Contoh: 6.4 m"
                placeholderTextColor={APP_COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!submitting}
              />
            </View>

            <View
              style={[
                styles.gnssBadgeCard,
                {
                  backgroundColor: gnssQuality.backgroundColor,
                  borderColor: gnssQuality.borderColor,
                },
              ]}>
              <IconSymbol
                name="satellite-dish"
                size={18}
                color={gnssQuality.color}
              />
              <View style={styles.gnssTextWrap}>
                <Text style={[styles.gnssLabel, { color: gnssQuality.color }]}>
                  {gnssQuality.label}
                  {gnssQuality.accuracyMeters !== null
                    ? ` (±${gnssQuality.accuracyMeters.toFixed(1)} m)`
                    : ''}
                </Text>
                <Text style={styles.gnssAdvice}>{gnssQuality.advice}</Text>
              </View>
            </View>
          </View>

          {/* Klasifikasi */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Klasifikasi Laporan</Text>

            <Text style={styles.label}>Kategori</Text>
            <View style={styles.chipWrap}>
              {categoryChoices.map((item) => {
                const selected = category === item.value;
                return (
                  <Pressable
                    key={item.value}
                    style={[
                      styles.chip,
                      selected && {
                        backgroundColor: item.backgroundColor,
                        borderColor: item.color,
                      },
                    ]}
                    onPress={() => setCategory(item.value)}
                    disabled={submitting}>
                    <IconSymbol
                      name={item.icon}
                      size={13}
                      color={selected ? item.color : APP_COLORS.textMuted}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        selected && { color: item.color, fontWeight: '700' },
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, styles.groupSpacing]}>Status</Text>
            <View style={styles.chipWrap}>
              {LOCATION_STATUSES.map((item) => {
                const selected = status === item.value;
                return (
                  <Pressable
                    key={item.value}
                    style={[
                      styles.chip,
                      selected && {
                        backgroundColor: item.backgroundColor,
                        borderColor: item.color,
                      },
                    ]}
                    onPress={() => setStatus(item.value)}
                    disabled={submitting}>
                    <View
                      style={[styles.statusDot, { backgroundColor: item.color }]}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        selected && { color: item.color, fontWeight: '700' },
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, styles.groupSpacing]}>Prioritas</Text>
            <View style={styles.chipWrap}>
              {LOCATION_PRIORITIES.map((item) => {
                const selected = priority === item.value;
                return (
                  <Pressable
                    key={item.value}
                    style={[
                      styles.chip,
                      styles.priorityChip,
                      selected && {
                        backgroundColor: item.backgroundColor,
                        borderColor: item.color,
                      },
                    ]}
                    onPress={() => setPriority(item.value)}
                    disabled={submitting}>
                    <Text
                      style={[
                        styles.chipText,
                        selected && { color: item.color, fontWeight: '700' },
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.submitButton,
              submitting && styles.disabledButton,
              pressed && !submitting && styles.pressed,
            ]}
            onPress={handleUpdate}
            disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <IconSymbol name="save" size={18} color="#ffffff" />
                <Text style={styles.submitButtonText}>Simpan Perubahan</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: APP_COLORS.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  missingIdContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  missingTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: APP_COLORS.text,
    textAlign: 'center',
  },
  missingSubtitle: {
    fontSize: 13,
    color: APP_COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 300,
  },
  backButton: {
    marginTop: 6,
    backgroundColor: APP_COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  backButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: APP_COLORS.dangerSoft,
    borderColor: '#fecaca',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: APP_COLORS.danger,
    lineHeight: 18,
  },
  card: {
    backgroundColor: APP_COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: APP_COLORS.text,
    marginBottom: 14,
  },
  fieldGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: APP_COLORS.text,
    marginBottom: 6,
  },
  required: {
    color: APP_COLORS.danger,
  },
  groupSpacing: {
    marginTop: 14,
  },
  input: {
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: APP_COLORS.text,
  },
  monoInput: {
    fontVariant: ['tabular-nums'],
  },
  inputError: {
    borderColor: APP_COLORS.danger,
  },
  helperError: {
    fontSize: 12,
    color: APP_COLORS.danger,
    marginTop: 4,
  },
  textArea: {
    minHeight: 84,
  },
  reporterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: APP_COLORS.border,
  },
  reporterLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: APP_COLORS.textSecondary,
  },
  reporterEmail: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: APP_COLORS.primary,
  },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: APP_COLORS.info,
    borderRadius: 12,
    height: 48,
    marginBottom: 14,
  },
  gpsButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  gnssBadgeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 2,
  },
  gnssTextWrap: {
    flex: 1,
    gap: 2,
  },
  gnssLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  gnssAdvice: {
    fontSize: 12,
    color: APP_COLORS.textSecondary,
    lineHeight: 17,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    backgroundColor: '#f8fafc',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  priorityChip: {
    minWidth: 88,
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13,
    color: APP_COLORS.textSecondary,
    fontWeight: '500',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: APP_COLORS.primary,
    borderRadius: 14,
    height: 52,
    shadowColor: APP_COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.65,
  },
  pressed: {
    opacity: 0.88,
  },
});
