import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

import {
  DEFAULT_LOCATION_VALUES,
  GNSS_QUALITY_META,
  GNSS_THRESHOLDS,
  isValidCategory,
  isValidPriority,
  isValidStatus,
} from '@/constants/categories';
import type {
  ExportGeoJsonResult,
  GeoJsonFeatureCollection,
  GeoJsonPointFeature,
  GnssQualityInfo,
  LocationPoint,
  ParsedCoordinates,
  RawLocationPoint,
} from '@/types/location';

const EARTH_RADIUS_METERS = 6_371_000;

export const DEFAULT_GEOJSON_FILENAME = 'desapantau-export.geojson';

/**
 * Mem-parsing string koordinat `"latitude,longitude"` menjadi angka tervalidasi.
 * Mengembalikan `null` jika format tidak valid, mengandung `NaN`, atau di luar rentang geografis.
 */
export function parseCoordinates(
  coordinates: string | null | undefined
): ParsedCoordinates | null {
  if (typeof coordinates !== 'string') {
    return null;
  }

  const trimmed = coordinates.trim();
  if (!trimmed) {
    return null;
  }

  const parts = trimmed.split(',');
  if (parts.length !== 2) {
    return null;
  }

  const latitude = Number(parts[0].trim());
  const longitude = Number(parts[1].trim());

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return null;
  }

  return { latitude, longitude };
}

/**
 * Memeriksa apakah string koordinat valid dan berada dalam rentang lintang/bujur bumi.
 */
export function isValidCoordinates(coordinates: string | null | undefined): boolean {
  return parseCoordinates(coordinates) !== null;
}

/**
 * Memformat pasangan koordinat angka menjadi string `"latitude,longitude"` sesuai skema database.
 */
export function formatCoordinates(
  latitude: number,
  longitude: number,
  decimals = 6
): string {
  return `${latitude.toFixed(decimals)},${longitude.toFixed(decimals)}`;
}

/**
 * Membuat URL rute Google Maps dari koordinat tervalidasi.
 */
export function buildGoogleMapsRouteUrl(
  coordinates: string | ParsedCoordinates
): string | null {
  const parsed =
    typeof coordinates === 'string' ? parseCoordinates(coordinates) : coordinates;

  if (!parsed || !Number.isFinite(parsed.latitude) || !Number.isFinite(parsed.longitude)) {
    return null;
  }

  return `https://www.google.com/maps/dir/?api=1&destination=${parsed.latitude},${parsed.longitude}`;
}

/**
 * Menormalisasi record mentah dari Firebase Realtime Database agar aman digunakan
 * meskipun terdapat data lama tanpa field tambahan.
 */
export function normalizeLocationPoint(
  id: string,
  raw: RawLocationPoint
): LocationPoint {
  const accurationValue =
    typeof raw.accuration === 'number'
      ? formatAccuracy(raw.accuration)
      : typeof raw.accuration === 'string' && raw.accuration.trim()
        ? raw.accuration.trim()
        : '-';

  return {
    id,
    name: raw.name?.trim() || 'Tanpa Nama',
    coordinates: raw.coordinates?.trim() || '',
    accuration: accurationValue,
    category: isValidCategory(raw.category)
      ? raw.category
      : DEFAULT_LOCATION_VALUES.category,
    status: isValidStatus(raw.status) ? raw.status : DEFAULT_LOCATION_VALUES.status,
    priority: isValidPriority(raw.priority)
      ? raw.priority
      : DEFAULT_LOCATION_VALUES.priority,
    village: raw.village?.trim() || DEFAULT_LOCATION_VALUES.village,
    description: raw.description?.trim() ?? DEFAULT_LOCATION_VALUES.description,
    reportedBy: raw.reportedBy?.trim() || DEFAULT_LOCATION_VALUES.reportedBy,
    createdAt: raw.createdAt?.trim() || '',
    updatedAt: raw.updatedAt?.trim() || raw.createdAt?.trim() || '',
  };
}

/**
 * Mengambil nilai numerik akurasi GPS dalam meter dari string seperti `"6.4 m"` atau `"6,4 m"`.
 */
export function parseAccuracyMeters(
  accuration: string | number | null | undefined
): number | null {
  if (typeof accuration === 'number') {
    return Number.isFinite(accuration) && accuration >= 0 ? accuration : null;
  }

  if (typeof accuration !== 'string') {
    return null;
  }

  const trimmed = accuration.trim();
  if (!trimmed) {
    return null;
  }

  const match = trimmed.replace(',', '.').match(/-?\d+(\.\d+)?/);
  if (!match) {
    return null;
  }

  const value = Number(match[0]);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }

  return value;
}

/**
 * Memformat angka akurasi meter ke format string penyimpanan `"6.4 m"`.
 */
export function formatAccuracy(
  meters: number | null | undefined,
  decimals = 1
): string {
  if (typeof meters !== 'number' || !Number.isFinite(meters) || meters < 0) {
    return '-';
  }
  return `${meters.toFixed(decimals)} m`;
}

/**
 * Mengevaluasi kualitas sinyal GNSS berdasarkan nilai akurasi:
 * - <= 10 m: Akurasi Tinggi (Hijau)
 * - > 10 m dan <= 25 m: Akurasi Sedang (Oranye)
 * - > 25 m: Akurasi Rendah (Merah)
 */
export function getGnssQuality(
  accuration: string | number | null | undefined
): GnssQualityInfo {
  const accuracyMeters = parseAccuracyMeters(accuration);

  if (accuracyMeters === null) {
    return {
      level: 'unknown',
      ...GNSS_QUALITY_META.unknown,
      accuracyMeters: null,
    };
  }

  if (accuracyMeters <= GNSS_THRESHOLDS.HIGH_MAX_METERS) {
    return {
      level: 'high',
      ...GNSS_QUALITY_META.high,
      accuracyMeters,
    };
  }

  if (accuracyMeters <= GNSS_THRESHOLDS.MEDIUM_MAX_METERS) {
    return {
      level: 'medium',
      ...GNSS_QUALITY_META.medium,
      accuracyMeters,
    };
  }

  return {
    level: 'low',
    ...GNSS_QUALITY_META.low,
    accuracyMeters,
  };
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Menghitung jarak permukaan bumi (great-circle) antar dua koordinat dalam meter
 * menggunakan rumus Haversine.
 */
export function calculateHaversineDistanceMeters(
  from: ParsedCoordinates,
  to: ParsedCoordinates
): number {
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLon = Math.sin(dLon / 2);

  const a =
    sinHalfLat * sinHalfLat +
    Math.cos(lat1) * Math.cos(lat2) * sinHalfLon * sinHalfLon;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));

  return EARTH_RADIUS_METERS * c;
}

/**
 * Menghitung jarak Haversine dari posisi pengguna ke string koordinat `"lat,lng"`.
 */
export function getDistanceToCoordinates(
  from: ParsedCoordinates | null | undefined,
  coordinates: string | null | undefined
): number | null {
  if (!from) {
    return null;
  }

  const target = parseCoordinates(coordinates);
  if (!target) {
    return null;
  }

  return calculateHaversineDistanceMeters(from, target);
}

/**
 * Memformat jarak dalam meter menjadi teks ringkas Bahasa Indonesia (contoh: `"240 m"`, `"1,4 km"`).
 */
export function formatDistance(meters: number | null | undefined): string {
  if (typeof meters !== 'number' || !Number.isFinite(meters) || meters < 0) {
    return '-';
  }

  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }

  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

/**
 * Mengonversi daftar titik lokasi menjadi GeoJSON FeatureCollection (RFC 7946).
 *
 * CATATAN PENTING: urutan koordinat GeoJSON WAJIB `[longitude, latitude]`.
 * Titik dengan koordinat tidak valid dilewati dan dihitung pada `skippedCount`.
 */
export function buildGeoJsonFeatureCollection(points: LocationPoint[]): {
  featureCollection: GeoJsonFeatureCollection;
  exportedCount: number;
  skippedCount: number;
} {
  const features: GeoJsonPointFeature[] = [];
  let skippedCount = 0;

  for (const point of points) {
    const parsed = parseCoordinates(point.coordinates);
    if (!parsed) {
      skippedCount += 1;
      continue;
    }

    const gnssQuality = getGnssQuality(point.accuration);

    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        // RFC 7946: [longitude, latitude]
        coordinates: [parsed.longitude, parsed.latitude],
      },
      properties: {
        id: point.id,
        name: point.name,
        category: point.category,
        status: point.status,
        priority: point.priority,
        village: point.village,
        description: point.description,
        accuration: point.accuration,
        accuracyMeters: gnssQuality.accuracyMeters,
        gnssQuality: gnssQuality.label,
        reportedBy: point.reportedBy,
        createdAt: point.createdAt,
        updatedAt: point.updatedAt,
        latitude: parsed.latitude,
        longitude: parsed.longitude,
      },
    });
  }

  return {
    featureCollection: {
      type: 'FeatureCollection',
      name: 'desapantau_points',
      features,
    },
    exportedCount: features.length,
    skippedCount,
  };
}

/**
 * Mengubah daftar titik lokasi menjadi string JSON GeoJSON siap simpan/unduh.
 */
export function serializeGeoJson(
  points: LocationPoint[],
  pretty = true
): {
  json: string;
  exportedCount: number;
  skippedCount: number;
} {
  const { featureCollection, exportedCount, skippedCount } =
    buildGeoJsonFeatureCollection(points);

  return {
    json: JSON.stringify(featureCollection, null, pretty ? 2 : 0),
    exportedCount,
    skippedCount,
  };
}

/**
 * Mengekspor daftar titik lokasi menjadi file `.geojson`:
 * - Android/iOS: menyimpan ke `Paths.cache` via `expo-file-system` lalu membuka share sheet via `expo-sharing`
 *   (dengan fallback ke `Share.share` jika sharing file tidak tersedia).
 * - Web: mengunduh file `.geojson` langsung melalui browser.
 */
export async function exportGeoJsonFile(
  points: LocationPoint[],
  filename = DEFAULT_GEOJSON_FILENAME
): Promise<ExportGeoJsonResult> {
  const { json, exportedCount, skippedCount } = serializeGeoJson(points, true);

  if (exportedCount === 0) {
    return {
      success: false,
      method: 'none',
      filename,
      exportedCount: 0,
      skippedCount,
      message: 'Tidak ada titik dengan koordinat valid untuk diekspor ke GeoJSON.',
    };
  }

  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([json], { type: 'application/geo+json;charset=utf-8' });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(objectUrl);

      return {
        success: true,
        method: 'web-download',
        filename,
        exportedCount,
        skippedCount,
        message: `Berhasil mengunduh ${exportedCount} titik ke ${filename}.`,
      };
    }

    return {
      success: false,
      method: 'none',
      filename,
      exportedCount,
      skippedCount,
      message: 'Fitur unduh file tidak tersedia di lingkungan web ini.',
    };
  }

  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  await file.write(json, { encoding: 'utf8' });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/geo+json',
      dialogTitle: 'Export GeoJSON DesaPantau',
      UTI: 'public.json',
    });

    return {
      success: true,
      method: 'share',
      fileUri: file.uri,
      filename,
      exportedCount,
      skippedCount,
      message: `Berhasil mengekspor ${exportedCount} titik ke ${filename}.`,
    };
  }

  await Share.share({
    title: filename,
    message: json,
  });

  return {
    success: true,
    method: 'native-share',
    fileUri: file.uri,
    filename,
    exportedCount,
    skippedCount,
    message: `Data GeoJSON (${exportedCount} titik) siap dibagikan.`,
  };
}
