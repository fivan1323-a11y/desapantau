import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { push, ref } from 'firebase/database';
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
  APP_COLORS,
  LOCATION_CATEGORIES,
  LOCATION_PRIORITIES,
  LOCATION_STATUSES,
} from '@/constants/categories';
import { useAuth } from '@/context/AuthContext';
import { db, POINTS_PATH } from '@/lib/firebase';
import {
  formatAccuracy,
  formatCoordinates,
  getGnssQuality,
  parseCoordinates,
} from '@/lib/geo';
import type {
  LocationPointInput,
  LocationPriority,
  LocationStatus,
  PrimaryLocationCategory,
} from '@/types/location';

function notifyMessage(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

export default function FormInputLocationScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [name, setName] = useState('');
  const [village, setVillage] = useState('');
  const [description, setDescription] = useState('');
  const [coordinates, setCoordinates] = useState('');
  const [accuration, setAccuration] = useState('');
  const [category, setCategory] =
    useState<PrimaryLocationCategory>('Drainase & Genangan');
  const [status, setStatus] = useState<LocationStatus>('Perlu Tindak Lanjut');
  const [priority, setPriority] = useState<LocationPriority>('Sedang');

  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const gnssQuality = getGnssQuality(accuration);
  const parsedCoords = parseCoordinates(coordinates);

  const resetForm = () => {
    setName('');
    setVillage('');
    setDescription('');
    setCoordinates('');
    setAccuration('');
    setCategory('Drainase & Genangan');
    setStatus('Perlu Tindak Lanjut');
    setPriority('Sedang');
    setErrorMessage(null);
  };

  const handleGetCurrentLocation = async () => {
    setErrorMessage(null);
    setLocating(true);

    try {
      const { status: permissionStatus } =
        await Location.requestForegroundPermissionsAsync();

      if (permissionStatus !== 'granted') {
        const msg =
          'Izin akses lokasi ditolak. Aktifkan izin lokasi di pengaturan perangkat untuk mengambil koordinat GPS.';
        setErrorMessage(msg);
        notifyMessage('Izin Lokasi Diperlukan', msg);
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const formattedCoords = formatCoordinates(
        position.coords.latitude,
        position.coords.longitude,
        6
      );
      const formattedAcc = formatAccuracy(position.coords.accuracy, 1);

      setCoordinates(formattedCoords);
      setAccuration(formattedAcc);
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

  const handleSubmit = async () => {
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

    const now = new Date().toISOString();
    const payload: LocationPointInput = {
      name: trimmedName,
      coordinates: trimmedCoords,
      accuration: accuration.trim() || '-',
      category,
      status,
      priority,
      village: village.trim() || '-',
      description: description.trim(),
      reportedBy: user?.email ?? '-',
      createdAt: now,
      updatedAt: now,
    };

    try {
      await push(ref(db, POINTS_PATH), payload);

      if (Platform.OS === 'web') {
        window.alert('Laporan berhasil disimpan ke Firebase Realtime Database.');
        resetForm();
        router.back();
        return;
      }

      Alert.alert(
        'Laporan Tersimpan',
        'Data temuan lapangan berhasil ditambahkan ke database.',
        [
          {
            text: 'Tambah Lagi',
            style: 'cancel',
            onPress: resetForm,
          },
          {
            text: 'Lihat Daftar',
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      const msg =
        error instanceof Error && error.message
          ? `Gagal menyimpan laporan: ${error.message}`
          : 'Terjadi kesalahan saat menyimpan data ke Firebase.';
      setErrorMessage(msg);
      notifyMessage('Gagal Menyimpan', msg);
    } finally {
      setSubmitting(false);
    }
  };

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
            <Text style={styles.sectionTitle}>Informasi Temuan</Text>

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
                placeholder="Jelaskan kondisi lapangan atau dampak lingkungan..."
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
              <Text style={styles.reporterLabel}>Pelapor:</Text>
              <Text style={styles.reporterEmail} numberOfLines={1}>
                {user?.email ?? '-'}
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
                {locating ? 'Mengambil Lokasi GPS...' : 'Get Current Location'}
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

          {/* Kategori, Status, Prioritas */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Klasifikasi Laporan</Text>

            <Text style={styles.label}>Kategori</Text>
            <View style={styles.chipWrap}>
              {LOCATION_CATEGORIES.map((item) => {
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
                    onPress={() =>
                      setCategory(item.value as PrimaryLocationCategory)
                    }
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
                      style={[
                        styles.statusDot,
                        { backgroundColor: item.color },
                      ]}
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
            onPress={handleSubmit}
            disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <IconSymbol name="save" size={18} color="#ffffff" />
                <Text style={styles.submitButtonText}>Simpan Laporan</Text>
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
