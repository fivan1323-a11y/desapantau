import { useRouter } from 'expo-router';
import { onValue, ref, remove } from 'firebase/database';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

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

interface IframeIncomingMessage {
  source?: string;
  type?: 'MAP_READY' | 'ROUTE_POINT' | 'EDIT_POINT' | 'DELETE_POINT';
  id?: string;
}

/**
 * Dokumen HTML LeafletJS mandiri untuk `<iframe>` pada versi web
 * (tanpa mengimpor `react-native-webview`).
 */
const LEAFLET_IFRAME_HTML = `<!DOCTYPE html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>DesaPantau Leaflet Web</title>
    <link
      rel="stylesheet"
      href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
      crossorigin=""
    />
    <script
      src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
      integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
      crossorigin=""
    ></script>
    <style>
      * { box-sizing: border-box; }
      html, body, #map {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        background: #e2e8f0;
      }
      .custom-pin {
        width: 22px;
        height: 22px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        border: 2.5px solid #ffffff;
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.35);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .custom-pin::after {
        content: '';
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #ffffff;
      }
      .leaflet-popup-content-wrapper {
        border-radius: 12px;
        box-shadow: 0 8px 24px rgba(15, 23, 42, 0.16);
      }
      .leaflet-popup-content {
        margin: 12px 14px;
        min-width: 215px;
      }
      .popup-title {
        font-size: 14px;
        font-weight: 700;
        color: #0f172a;
        margin: 0 0 6px;
        line-height: 1.3;
      }
      .popup-meta {
        font-size: 12px;
        color: #475569;
        margin: 3px 0;
        line-height: 1.4;
      }
      .popup-badges {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin: 7px 0;
      }
      .badge {
        display: inline-block;
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        border: 1px solid transparent;
      }
      .popup-actions {
        display: flex;
        gap: 6px;
        margin-top: 10px;
        padding-top: 8px;
        border-top: 1px solid #e2e8f0;
      }
      .btn {
        flex: 1;
        border: none;
        border-radius: 7px;
        padding: 6px 8px;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
      .btn-route { background: #0284c7; color: #ffffff; }
      .btn-edit { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
      .btn-delete { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
      .legend {
        position: fixed;
        left: 10px;
        bottom: 18px;
        z-index: 1000;
        background: rgba(255, 255, 255, 0.94);
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 8px 10px;
        font-size: 11px;
        color: #0f172a;
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.12);
      }
      .legend-row { display: flex; align-items: center; gap: 6px; margin: 2px 0; }
      .legend-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        border: 1.5px solid #ffffff;
        box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.15);
      }
      .empty-pill {
        position: fixed;
        top: 12px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 1000;
        background: rgba(15, 23, 42, 0.8);
        color: #ffffff;
        padding: 6px 14px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 600;
        display: none;
        white-space: nowrap;
      }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <div id="emptyPill" class="empty-pill">Belum ada titik koordinat valid</div>
    <div class="legend">
      <div class="legend-row">
        <span class="legend-dot" style="background: #dc2626"></span>
        <span>Perlu Tindak Lanjut</span>
      </div>
      <div class="legend-row">
        <span class="legend-dot" style="background: #d97706"></span>
        <span>Dalam Proses</span>
      </div>
      <div class="legend-row">
        <span class="legend-dot" style="background: #16a34a"></span>
        <span>Teratasi</span>
      </div>
    </div>
    <script>
      (function () {
        var DEFAULT_CENTER = [-8.219233, 114.369227];
        var map = L.map('map', { zoomControl: true }).setView(DEFAULT_CENTER, 13);

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap',
        }).addTo(map);

        var markersLayer = L.layerGroup().addTo(map);
        var hasFittedOnce = false;
        var lastPoints = [];

        function escapeHtml(text) {
          return String(text == null ? '' : text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
        }

        function postToParent(payload) {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage(
              Object.assign({ source: 'desapantau-leaflet' }, payload),
              '*'
            );
          }
        }

        function getStatusStyle(status) {
          if (status === 'Teratasi') {
            return { color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' };
          }
          if (status === 'Dalam Proses') {
            return { color: '#d97706', bg: '#fffbeb', border: '#fde68a' };
          }
          return { color: '#dc2626', bg: '#fef2f2', border: '#fecaca' };
        }

        function createPinIcon(color) {
          return L.divIcon({
            className: 'desapantau-marker-wrapper',
            html: '<div class="custom-pin" style="background:' + color + ';"></div>',
            iconSize: [24, 24],
            iconAnchor: [12, 24],
            popupAnchor: [0, -22],
          });
        }

        function buildPopupHtml(point) {
          var statusStyle = getStatusStyle(point.status);
          var safeId = escapeHtml(point.id);
          var gnssColor = escapeHtml(point.gnssColor || '#64748b');
          var gnssBg = escapeHtml(point.gnssBg || '#f1f5f9');
          var gnssLabel = escapeHtml(point.gnssLabel || point.accuration || '-');

          return (
            '<div class="popup-card">' +
            '<p class="popup-title">' + escapeHtml(point.name) + '</p>' +
            '<div class="popup-badges">' +
            '<span class="badge" style="color:' + statusStyle.color + ';background:' + statusStyle.bg + ';border-color:' + statusStyle.border + '">' + escapeHtml(point.status) + '</span>' +
            '<span class="badge" style="color:' + gnssColor + ';background:' + gnssBg + ';border-color:' + gnssColor + '33">' + escapeHtml(point.accuration || '-') + ' (' + gnssLabel + ')</span>' +
            '</div>' +
            '<p class="popup-meta"><strong>Kategori:</strong> ' + escapeHtml(point.category) + '</p>' +
            '<p class="popup-meta"><strong>Prioritas:</strong> ' + escapeHtml(point.priority) + '</p>' +
            '<p class="popup-meta"><strong>Dusun:</strong> ' + escapeHtml(point.village || '-') + '</p>' +
            '<p class="popup-meta"><strong>Koordinat:</strong> ' + escapeHtml(point.coordinates) + '</p>' +
            '<div class="popup-actions">' +
            '<button class="btn btn-route" data-action="route" data-id="' + safeId + '">Rute</button>' +
            '<button class="btn btn-edit" data-action="edit" data-id="' + safeId + '">Edit</button>' +
            '<button class="btn btn-delete" data-action="delete" data-id="' + safeId + '">Hapus</button>' +
            '</div>' +
            '</div>'
          );
        }

        function fitAllMarkers() {
          var bounds = [];
          for (var i = 0; i < lastPoints.length; i++) {
            var p = lastPoints[i];
            if (typeof p.latitude === 'number' && typeof p.longitude === 'number') {
              bounds.push([p.latitude, p.longitude]);
            }
          }
          if (bounds.length === 1) {
            map.setView(bounds[0], 16);
          } else if (bounds.length > 1) {
            map.fitBounds(bounds, { padding: [48, 48], maxZoom: 17 });
          } else {
            map.setView(DEFAULT_CENTER, 13);
          }
        }

        function updatePoints(points) {
          markersLayer.clearLayers();
          lastPoints = Array.isArray(points) ? points : [];

          var validCount = 0;
          for (var i = 0; i < lastPoints.length; i++) {
            var point = lastPoints[i];
            var lat = Number(point.latitude);
            var lng = Number(point.longitude);
            if (!isFinite(lat) || !isFinite(lng)) continue;

            var statusStyle = getStatusStyle(point.status);
            var marker = L.marker([lat, lng], { icon: createPinIcon(statusStyle.color) });
            marker.bindPopup(buildPopupHtml(point));
            marker.addTo(markersLayer);
            validCount += 1;
          }

          var emptyPill = document.getElementById('emptyPill');
          if (emptyPill) {
            emptyPill.style.display = validCount === 0 ? 'block' : 'none';
          }

          if (!hasFittedOnce && validCount > 0) {
            hasFittedOnce = true;
            fitAllMarkers();
          }
        }

        document.addEventListener('click', function (event) {
          var target = event.target;
          if (!target || !target.getAttribute) return;
          var action = target.getAttribute('data-action');
          var id = target.getAttribute('data-id');
          if (!action || !id) return;

          if (action === 'route') {
            postToParent({ type: 'ROUTE_POINT', id: id });
          } else if (action === 'edit') {
            postToParent({ type: 'EDIT_POINT', id: id });
          } else if (action === 'delete') {
            postToParent({ type: 'DELETE_POINT', id: id });
          }
        });

        window.addEventListener('message', function (event) {
          var data = event.data;
          if (!data || typeof data !== 'object') return;
          if (data.type === 'SET_POINTS') {
            updatePoints(data.points);
          } else if (data.type === 'FIT_BOUNDS') {
            fitAllMarkers();
          }
        });

        postToParent({ type: 'MAP_READY' });
      })();
    </script>
  </body>
</html>`;

export default function MapWebViewScreen() {
  const router = useRouter();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [points, setPoints] = useState<LocationPoint[]>([]);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [iframeReady, setIframeReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(
    isFirebaseConfigured
      ? null
      : 'Konfigurasi Firebase belum diisi di src/lib/firebase.ts.'
  );

  // Listener real-time Firebase Realtime Database (memakai sesi auth web app)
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

  const sendPointsToIframe = useCallback(
    (sourcePoints: LocationPoint[]) => {
      const targetWindow = iframeRef.current?.contentWindow;
      if (!targetWindow) {
        return;
      }
      targetWindow.postMessage(
        {
          type: 'SET_POINTS',
          points: toLeafletPayload(sourcePoints),
        },
        '*'
      );
    },
    [toLeafletPayload]
  );

  useEffect(() => {
    if (!iframeReady) {
      return;
    }
    sendPointsToIframe(points);
  }, [iframeReady, points, sendPointsToIframe]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data as IframeIncomingMessage | null;
      if (!data || data.source !== 'desapantau-leaflet' || !data.type) {
        return;
      }

      if (data.type === 'MAP_READY') {
        setIframeReady(true);
        sendPointsToIframe(points);
        return;
      }

      if (!data.id) {
        return;
      }

      const point = points.find((item) => item.id === data.id);
      if (!point) {
        return;
      }

      if (data.type === 'ROUTE_POINT') {
        const url = buildGoogleMapsRouteUrl(point.coordinates);
        if (!url) {
          window.alert('Titik ini belum memiliki koordinat valid.');
          return;
        }
        void Linking.openURL(url).catch(() => {
          window.alert('Gagal membuka Google Maps.');
        });
        return;
      }

      if (data.type === 'EDIT_POINT') {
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

      if (data.type === 'DELETE_POINT') {
        if (confirm(`Hapus laporan "${point.name}" secara permanen?`)) {
          void remove(ref(db, `${POINTS_PATH}/${point.id}`)).catch((error) => {
            const msg =
              error instanceof Error && error.message
                ? `Gagal menghapus laporan: ${error.message}`
                : 'Terjadi kesalahan saat menghapus data.';
            window.alert(msg);
          });
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [points, router, sendPointsToIframe]);

  const handleFitBounds = () => {
    iframeRef.current?.contentWindow?.postMessage({ type: 'FIT_BOUNDS' }, '*');
  };

  return (
    <View style={styles.container}>
      <iframe
        ref={iframeRef}
        title="Peta LeafletJS DesaPantau"
        srcDoc={LEAFLET_IFRAME_HTML}
        style={{
          border: 'none',
          width: '100%',
          height: '100%',
          flex: 1,
          backgroundColor: '#e2e8f0',
        }}
        onLoad={() => sendPointsToIframe(points)}
      />

      {!iframeReady && (
        <View style={styles.loadingPill}>
          <ActivityIndicator size="small" color={APP_COLORS.primary} />
          <Text style={styles.loadingText}>Memuat peta LeafletJS...</Text>
        </View>
      )}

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

      {validPoints.length > 0 && (
        <Pressable
          style={({ pressed }) => [styles.fitButton, pressed && styles.fabPressed]}
          onPress={handleFitBounds}
          accessibilityLabel="Pusatkan ke semua marker">
          <IconSymbol name="crosshairs" size={18} color={APP_COLORS.primary} />
        </Pressable>
      )}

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
  loadingPill: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  loadingText: {
    fontSize: 12,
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
});
