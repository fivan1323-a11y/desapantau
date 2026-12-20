import type {
  GnssQualityLevel,
  LocationCategory,
  LocationPriority,
  LocationStatus,
  PrimaryLocationCategory,
} from '@/types/location';

/**
 * Palet warna utama DesaPantau sesuai PRD.
 */
export const APP_COLORS = {
  primary: '#0f766e',
  primaryDark: '#115e59',
  primaryLight: '#ccfbf1',
  background: '#f8fafc',
  card: '#ffffff',
  border: '#e2e8f0',
  text: '#0f172a',
  textSecondary: '#475569',
  textMuted: '#64748b',
  danger: '#dc2626',
  dangerSoft: '#fef2f2',
  warning: '#d97706',
  warningSoft: '#fffbeb',
  success: '#16a34a',
  successSoft: '#f0fdf4',
  info: '#0284c7',
  infoSoft: '#f0f9ff',
} as const;

export const DEFAULT_MAP_CENTER = {
  latitude: -8.219233,
  longitude: 114.369227,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
} as const;

export interface CategoryMeta {
  value: LocationCategory;
  label: string;
  /** Nama ikon FontAwesome5 untuk digunakan pada komponen UI/badge. */
  icon: string;
  color: string;
  backgroundColor: string;
}

export interface StatusMeta {
  value: LocationStatus;
  label: string;
  color: string;
  backgroundColor: string;
  borderColor: string;
  /** Warna pin bawaan untuk `react-native-maps` Marker. */
  pinColor: 'red' | 'orange' | 'green';
}

export interface PriorityMeta {
  value: LocationPriority;
  label: string;
  color: string;
  backgroundColor: string;
  borderColor: string;
}

export const PRIMARY_LOCATION_CATEGORIES: readonly PrimaryLocationCategory[] = [
  'Drainase & Genangan',
  'Sampah & Limbah',
  'Jalan & Jembatan',
  'Penerangan Jalan',
  'Pohon & Ruang Hijau',
  'Sumber Air & Sanitasi',
] as const;

export const LEGACY_LOCATION_CATEGORY: LocationCategory = 'Lainnya';

export const CATEGORY_META: Record<LocationCategory, CategoryMeta> = {
  'Drainase & Genangan': {
    value: 'Drainase & Genangan',
    label: 'Drainase & Genangan',
    icon: 'water',
    color: '#0284c7',
    backgroundColor: '#e0f2fe',
  },
  'Sampah & Limbah': {
    value: 'Sampah & Limbah',
    label: 'Sampah & Limbah',
    icon: 'trash-alt',
    color: '#b45309',
    backgroundColor: '#fef3c7',
  },
  'Jalan & Jembatan': {
    value: 'Jalan & Jembatan',
    label: 'Jalan & Jembatan',
    icon: 'road',
    color: '#475569',
    backgroundColor: '#e2e8f0',
  },
  'Penerangan Jalan': {
    value: 'Penerangan Jalan',
    label: 'Penerangan Jalan',
    icon: 'lightbulb',
    color: '#ca8a04',
    backgroundColor: '#fef9c3',
  },
  'Pohon & Ruang Hijau': {
    value: 'Pohon & Ruang Hijau',
    label: 'Pohon & Ruang Hijau',
    icon: 'tree',
    color: '#15803d',
    backgroundColor: '#dcfce7',
  },
  'Sumber Air & Sanitasi': {
    value: 'Sumber Air & Sanitasi',
    label: 'Sumber Air & Sanitasi',
    icon: 'tint',
    color: '#0f766e',
    backgroundColor: '#ccfbf1',
  },
  Lainnya: {
    value: 'Lainnya',
    label: 'Lainnya',
    icon: 'map-marker-alt',
    color: '#64748b',
    backgroundColor: '#f1f5f9',
  },
};

export const LOCATION_CATEGORIES: readonly CategoryMeta[] =
  PRIMARY_LOCATION_CATEGORIES.map((category) => CATEGORY_META[category]);

export const LOCATION_STATUS_VALUES: readonly LocationStatus[] = [
  'Perlu Tindak Lanjut',
  'Dalam Proses',
  'Teratasi',
] as const;

export const STATUS_META: Record<LocationStatus, StatusMeta> = {
  'Perlu Tindak Lanjut': {
    value: 'Perlu Tindak Lanjut',
    label: 'Perlu Tindak Lanjut',
    color: '#dc2626',
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
    pinColor: 'red',
  },
  'Dalam Proses': {
    value: 'Dalam Proses',
    label: 'Dalam Proses',
    color: '#d97706',
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    pinColor: 'orange',
  },
  Teratasi: {
    value: 'Teratasi',
    label: 'Teratasi',
    color: '#16a34a',
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
    pinColor: 'green',
  },
};

export const LOCATION_STATUSES: readonly StatusMeta[] = LOCATION_STATUS_VALUES.map(
  (status) => STATUS_META[status]
);

export const LOCATION_PRIORITY_VALUES: readonly LocationPriority[] = [
  'Tinggi',
  'Sedang',
  'Rendah',
] as const;

export const PRIORITY_META: Record<LocationPriority, PriorityMeta> = {
  Tinggi: {
    value: 'Tinggi',
    label: 'Tinggi',
    color: '#dc2626',
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  Sedang: {
    value: 'Sedang',
    label: 'Sedang',
    color: '#d97706',
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  Rendah: {
    value: 'Rendah',
    label: 'Rendah',
    color: '#0284c7',
    backgroundColor: '#f0f9ff',
    borderColor: '#bae6fd',
  },
};

export const LOCATION_PRIORITIES: readonly PriorityMeta[] =
  LOCATION_PRIORITY_VALUES.map((priority) => PRIORITY_META[priority]);

/**
 * Nilai bawaan aman untuk kompatibilitas data lama tanpa atribut lengkap.
 */
export const DEFAULT_LOCATION_VALUES = {
  category: LEGACY_LOCATION_CATEGORY,
  status: 'Perlu Tindak Lanjut' as LocationStatus,
  priority: 'Sedang' as LocationPriority,
  village: '-',
  description: '',
  reportedBy: '-',
} as const;

/**
 * Ambang batas kualitas sinyal GNSS dalam meter (sesuai PRD §6C).
 */
export const GNSS_THRESHOLDS = {
  HIGH_MAX_METERS: 10,
  MEDIUM_MAX_METERS: 25,
} as const;

export const GNSS_QUALITY_META: Record<
  GnssQualityLevel,
  {
    label: string;
    shortLabel: string;
    color: string;
    backgroundColor: string;
    borderColor: string;
    advice: string;
  }
> = {
  high: {
    label: 'Akurasi Tinggi',
    shortLabel: 'Tinggi',
    color: '#16a34a',
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
    advice: 'Sinyal GNSS sangat baik dan layak untuk pemetaan detail.',
  },
  medium: {
    label: 'Akurasi Sedang',
    shortLabel: 'Sedang',
    color: '#d97706',
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    advice: 'Sinyal cukup baik. Tunggu beberapa saat jika butuh presisi lebih tinggi.',
  },
  low: {
    label: 'Akurasi Rendah',
    shortLabel: 'Rendah',
    color: '#dc2626',
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
    advice: 'Disarankan pindah ke area terbuka agar sinyal GPS lebih akurat.',
  },
  unknown: {
    label: 'Akurasi Tidak Diketahui',
    shortLabel: 'Tidak diketahui',
    color: '#64748b',
    backgroundColor: '#f1f5f9',
    borderColor: '#cbd5e1',
    advice: 'Nilai akurasi belum tersedia atau tidak valid.',
  },
};

export function isValidCategory(value: unknown): value is LocationCategory {
  return typeof value === 'string' && value in CATEGORY_META;
}

export function isValidStatus(value: unknown): value is LocationStatus {
  return typeof value === 'string' && value in STATUS_META;
}

export function isValidPriority(value: unknown): value is LocationPriority {
  return typeof value === 'string' && value in PRIORITY_META;
}

export function getCategoryMeta(category: string | undefined | null): CategoryMeta {
  if (isValidCategory(category)) {
    return CATEGORY_META[category];
  }
  return CATEGORY_META[DEFAULT_LOCATION_VALUES.category];
}

export function getStatusMeta(status: string | undefined | null): StatusMeta {
  if (isValidStatus(status)) {
    return STATUS_META[status];
  }
  return STATUS_META[DEFAULT_LOCATION_VALUES.status];
}

export function getPriorityMeta(priority: string | undefined | null): PriorityMeta {
  if (isValidPriority(priority)) {
    return PRIORITY_META[priority];
  }
  return PRIORITY_META[DEFAULT_LOCATION_VALUES.priority];
}
