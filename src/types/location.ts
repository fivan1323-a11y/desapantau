export type PrimaryLocationCategory =
  | 'Drainase & Genangan'
  | 'Sampah & Limbah'
  | 'Jalan & Jembatan'
  | 'Penerangan Jalan'
  | 'Pohon & Ruang Hijau'
  | 'Sumber Air & Sanitasi';

export type LocationCategory = PrimaryLocationCategory | 'Lainnya';

export type LocationStatus =
  | 'Perlu Tindak Lanjut'
  | 'Dalam Proses'
  | 'Teratasi';

export type LocationPriority = 'Tinggi' | 'Sedang' | 'Rendah';

/**
 * Struktur mentah data yang tersimpan di Firebase Realtime Database pada path `points/{id}`.
 * Field tambahan bersifat opsional untuk menjaga kompatibilitas dengan data lama.
 */
export interface RawLocationPoint {
  name?: string;
  coordinates?: string;
  accuration?: string | number;
  category?: string;
  status?: string;
  priority?: string;
  village?: string;
  description?: string;
  reportedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Data titik lokasi yang sudah dinormalisasi dengan nilai bawaan aman.
 */
export interface LocationPoint {
  id: string;
  name: string;
  /** Format string `"latitude,longitude"`, contoh: `"-8.219233,114.369227"`. */
  coordinates: string;
  /** Format string akurasi GPS, contoh: `"6.4 m"`. */
  accuration: string;
  category: LocationCategory;
  status: LocationStatus;
  priority: LocationPriority;
  village: string;
  description: string;
  reportedBy: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Payload saat menambahkan laporan baru ke Firebase Realtime Database (`push()`).
 */
export type LocationPointInput = Omit<LocationPoint, 'id'>;

/**
 * Payload saat memperbarui sebagian field laporan (`update()`).
 */
export type LocationPointUpdate = Partial<
  Omit<LocationPoint, 'id' | 'createdAt' | 'reportedBy'>
> & {
  updatedAt: string;
};

export interface ParsedCoordinates {
  latitude: number;
  longitude: number;
}

export type GnssQualityLevel = 'high' | 'medium' | 'low' | 'unknown';

export interface GnssQualityInfo {
  level: GnssQualityLevel;
  label: string;
  shortLabel: string;
  color: string;
  backgroundColor: string;
  borderColor: string;
  advice: string;
  accuracyMeters: number | null;
}

/**
 * Koordinat GeoJSON sesuai standar RFC 7946: wajib `[longitude, latitude]`.
 */
export type GeoJsonPosition = [longitude: number, latitude: number];

export interface GeoJsonPointGeometry {
  type: 'Point';
  coordinates: GeoJsonPosition;
}

export interface GeoJsonLocationProperties {
  id: string;
  name: string;
  category: LocationCategory;
  status: LocationStatus;
  priority: LocationPriority;
  village: string;
  description: string;
  accuration: string;
  accuracyMeters: number | null;
  gnssQuality: string;
  reportedBy: string;
  createdAt: string;
  updatedAt: string;
  latitude: number;
  longitude: number;
}

export interface GeoJsonPointFeature {
  type: 'Feature';
  geometry: GeoJsonPointGeometry;
  properties: GeoJsonLocationProperties;
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  name: string;
  features: GeoJsonPointFeature[];
}

export type ExportGeoJsonMethod = 'share' | 'native-share' | 'web-download' | 'none';

export interface ExportGeoJsonResult {
  success: boolean;
  method: ExportGeoJsonMethod;
  fileUri?: string;
  filename: string;
  exportedCount: number;
  skippedCount: number;
  message: string;
}
