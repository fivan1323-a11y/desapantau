import FontAwesome from '@expo/vector-icons/FontAwesome';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import type { ColorValue, StyleProp, TextStyle } from 'react-native';

type IconEntry =
  | { family: 'FontAwesome5'; name: string }
  | { family: 'FontAwesome'; name: string };

/**
 * Pemetaan nama ikon terpusat untuk DesaPantau menggunakan `@expo/vector-icons`
 * (`FontAwesome5` dan `FontAwesome`) sesuai PRD.
 */
const ICON_MAP: Record<string, IconEntry> = {
  // Tab navigasi utama
  home: { family: 'FontAwesome5', name: 'home' },
  list: { family: 'FontAwesome5', name: 'clipboard-list' },
  map: { family: 'FontAwesome5', name: 'map-marked-alt' },
  'map-marker': { family: 'FontAwesome', name: 'map-marker' },

  // Autentikasi & form
  envelope: { family: 'FontAwesome5', name: 'envelope' },
  lock: { family: 'FontAwesome5', name: 'lock' },
  eye: { family: 'FontAwesome5', name: 'eye' },
  'eye-slash': { family: 'FontAwesome5', name: 'eye-slash' },
  'user-circle': { family: 'FontAwesome5', name: 'user-circle' },
  'sign-out': { family: 'FontAwesome5', name: 'sign-out-alt' },
  'shield-check': { family: 'FontAwesome5', name: 'shield-alt' },
  'leaf-logo': { family: 'FontAwesome5', name: 'map-marked-alt' },

  // Aksi umum & kategori laporan (Fase 3–6)
  plus: { family: 'FontAwesome5', name: 'plus' },
  edit: { family: 'FontAwesome5', name: 'edit' },
  trash: { family: 'FontAwesome5', name: 'trash-alt' },
  route: { family: 'FontAwesome5', name: 'route' },
  search: { family: 'FontAwesome5', name: 'search' },
  crosshairs: { family: 'FontAwesome5', name: 'crosshairs' },
  download: { family: 'FontAwesome5', name: 'file-export' },
  'exclamation-triangle': { family: 'FontAwesome5', name: 'exclamation-triangle' },
  'check-circle': { family: 'FontAwesome5', name: 'check-circle' },
  clock: { family: 'FontAwesome5', name: 'clock' },
  water: { family: 'FontAwesome5', name: 'water' },
  'trash-alt': { family: 'FontAwesome5', name: 'trash-alt' },
  road: { family: 'FontAwesome5', name: 'road' },
  lightbulb: { family: 'FontAwesome5', name: 'lightbulb' },
  tree: { family: 'FontAwesome5', name: 'tree' },
  tint: { family: 'FontAwesome5', name: 'tint' },
  'map-marker-alt': { family: 'FontAwesome5', name: 'map-marker-alt' },
  times: { family: 'FontAwesome5', name: 'times' },
  save: { family: 'FontAwesome5', name: 'save' },
  sort: { family: 'FontAwesome5', name: 'sort-amount-down-alt' },
  'satellite-dish': { family: 'FontAwesome5', name: 'satellite-dish' },
  'info-circle': { family: 'FontAwesome5', name: 'info-circle' },
  compass: { family: 'FontAwesome5', name: 'compass' },
  'map-pin': { family: 'FontAwesome5', name: 'map-pin' },
};

export type IconSymbolName = keyof typeof ICON_MAP | (string & {});

export interface IconSymbolProps {
  name: IconSymbolName;
  size?: number;
  color: ColorValue;
  solid?: boolean;
  style?: StyleProp<TextStyle>;
}

/**
 * Komponen ikon lintas platform berbasis `@expo/vector-icons` (`FontAwesome5` / `FontAwesome`).
 * Mendukung nama terpetakan dari `ICON_MAP` maupun nama ikon FontAwesome5 langsung.
 */
export function IconSymbol({
  name,
  size = 22,
  color,
  solid = true,
  style,
}: IconSymbolProps) {
  const entry = ICON_MAP[name];
  const resolvedColor =
    color === null || typeof color === 'number' ? undefined : color;

  if (entry?.family === 'FontAwesome') {
    return (
      <FontAwesome
        name={entry.name as keyof typeof FontAwesome.glyphMap}
        size={size}
        color={resolvedColor}
        style={style}
      />
    );
  }

  const fa5Name = entry?.name ?? name;
  return (
    <FontAwesome5
      name={fa5Name}
      size={size}
      color={resolvedColor}
      solid={solid}
      style={style}
    />
  );
}
