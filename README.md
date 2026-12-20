# DesaPantau

Aplikasi *Mobile GIS* untuk pemantauan kondisi lingkungan dan infrastruktur tingkat desa berbasis **React Native (Expo)**, **Firebase Authentication**, dan **Firebase Realtime Database**.

## Deskripsi Produk

**DesaPantau** dirancang sebagai prototipe alat survei lapangan yang membantu pemerintah desa, kader lingkungan, maupun mahasiswa KKN dalam mendata berbagai persoalan lingkungan seperti drainase tersumbat, sampah liar, jalan rusak, lampu penerangan jalan mati, pohon rawan tumbang, serta sumber air dan sanitasi.

Aplikasi ini menggabungkan pencatatan koordinat GNSS langsung dari perangkat dengan visualisasi peta ganda dan ekspor data spasial standar agar hasil survei di lapangan dapat langsung ditindaklanjuti maupun dianalisis lebih lanjut di perangkat lunak GIS *desktop*.

### Fitur Utama
- **Autentikasi Pengguna (*Firebase Auth*):** Login dan registrasi berbasis *email* dan *password*, dilengkapi *Auth Guard* serta pencatatan identitas pelapor (`reportedBy`).
- **CRUD Laporan Lokasi *Real-Time*:** Tambah, lihat, ubah status/atribut, dan hapus titik laporan yang tersinkronisasi langsung dengan *Firebase Realtime Database*.
- **Indikator Kualitas GNSS Otomatis:** Mengklasifikasikan tingkat akurasi sinyal GPS dari `expo-location` menjadi tiga tingkat (*Tinggi* `<= 10 m`, *Sedang* `10â€“25 m`, dan *Rendah* `> 25 m`).
- **Daftar Terkelompok & Jarak Terdekat:** Menampilkan laporan menggunakan `SectionList` per kategori, dilengkapi pencarian, filter status, *pull-to-refresh*, perhitungan jarak terdekat dengan rumus *Haversine*, serta tombol rute langsung ke *Google Maps*.
- **Visualisasi Peta Ganda:** Mendukung peta **LeafletJS** (*WebView* dengan sinkronisasi data aman melalui `postMessage` / `injectJavaScript`) dan **Google Maps API** (*native* `react-native-maps`) dengan warna *marker* sesuai status penanganan.
- **Dasbor Statistik & Export GeoJSON:** Ringkasan jumlah laporan, prioritas tinggi, rata-rata akurasi GPS, serta fitur ekspor ke format **GeoJSON** (*FeatureCollection*, urutan koordinat `[longitude, latitude]` sesuai RFC 7946) yang siap dibuka di **QGIS** atau **ArcGIS Pro**.

## Komponen Pembangun

- **Framework & Bahasa:** React Native (Expo), TypeScript
- **Navigasi & Routing:** Expo Router (`src/app/` dan `src/app/(tabs)/`, *Bottom Tabs* & *Stack Navigation*)
- **Backend & Keamanan:** Firebase Authentication & Firebase Realtime Database (*Security Rules* `auth != null`)
- **Sensor & Utilitas Geospasial:** `expo-location` (GNSS/GPS), rumus *Haversine*, dan utilitas konversi GeoJSON
- **Pemetaan:** `react-native-webview` (LeafletJS + *basemap* OpenStreetMap) dan `react-native-maps` (Google Maps API)
- **Komponen Antarmuka:** `SectionList`, `RefreshControl`, `ActivityIndicator`, `Alert`, `Linking`, dan `@expo/vector-icons` (`FontAwesome5`)
- **Ekspor Berkas:** `expo-file-system` dan `expo-sharing`
- **Lingkungan Pengembangan:** Antigravity IDE, Visual Studio Code, Android Studio Emulator / Expo Go, Git & GitHub

### Struktur Folder Utama
```text
desapantau/
â”œâ”€â”€ src/
â”‚   â”œâ”€â”€ app/
â”‚   â”‚   â”œâ”€â”€ _layout.tsx             # Root Stack & Auth Guard
â”‚   â”‚   â”œâ”€â”€ login.tsx               # Halaman Login
â”‚   â”‚   â”œâ”€â”€ register.tsx            # Halaman Register
â”‚   â”‚   â”œâ”€â”€ forminputlocation.tsx   # Form tambah laporan + GPS
â”‚   â”‚   â”œâ”€â”€ formeditlocation.tsx    # Form edit laporan
â”‚   â”‚   â””â”€â”€ (tabs)/
â”‚   â”‚       â”œâ”€â”€ _layout.tsx         # Navigasi Bottom Tabs
â”‚   â”‚       â”œâ”€â”€ index.tsx           # Dasbor statistik & Export GeoJSON
â”‚   â”‚       â”œâ”€â”€ lokasi.tsx          # Daftar SectionList, filter, rute, edit/hapus
â”‚   â”‚       â”œâ”€â”€ mapwebview.tsx      # Peta LeafletJS via WebView
â”‚   â”‚       â”œâ”€â”€ mapwebview.web.tsx  # Fallback web LeafletJS
â”‚   â”‚       â”œâ”€â”€ gmap.tsx            # Peta Google Maps native
â”‚   â”‚       â””â”€â”€ gmap.web.tsx        # Fallback web Google Maps
â”‚   â”œâ”€â”€ components/ui/
â”‚   â”‚   â””â”€â”€ icon-symbol.tsx         # Mapping ikon FontAwesome5
â”‚   â”œâ”€â”€ constants/categories.ts     # Definisi kategori, status, prioritas, dan warna
â”‚   â”œâ”€â”€ context/AuthContext.tsx     # State autentikasi global
â”‚   â”œâ”€â”€ lib/
â”‚   â”‚   â”œâ”€â”€ firebase.ts             # Konfigurasi Firebase terpusat
â”‚   â”‚   â””â”€â”€ geo.ts                  # Validasi GNSS, Haversine, dan Export GeoJSON
â”‚   â””â”€â”€ types/location.ts           # Definisi tipe data TypeScript
â”œâ”€â”€ assets/html/map.html            # Antarmuka peta LeafletJS
â””â”€â”€ screenshots/                    # Tangkapan layar aplikasi & QGIS
```

## Sumber Data

- **Data Titik Laporan:** Simulasi 12 data *dummy* pelaporan lingkungan dan infrastruktur desa pada wilayah Kabupaten Banyuwangi (`desapantau-dummy.json`), mencakup 6 kategori, 3 status penanganan, 3 tingkat prioritas, dan 3 tingkat akurasi GNSS (rata-rata akurasi 12,7 m). Data tambahan juga dapat direkam secara langsung melalui sensor GNSS/GPS perangkat pengguna.
- **Peta Dasar (*Basemap*):**
  - [OpenStreetMap](https://www.google.com/search?q=https%3A%2F%2Fwww.openstreetmap.org%2F) melalui pustaka LeafletJS.
  - Google Maps API melalui komponen `react-native-maps`.

## Tangkapan Layar Produk

| Login | Beranda (Statistik) | Beranda (Distribusi & Export) |
| :---: | :---: | :---: |
| ![login.jpeg](screenshots/login.jpeg) | ![beranda1.jpeg](screenshots/beranda1.jpeg) | ![beranda2.jpeg](screenshots/beranda2.jpeg) |

| Daftar Laporan (`SectionList`) | Form Input (Informasi & GPS) | Form Input (Klasifikasi & Simpan) |
| :---: | :---: | :---: |
| ![laporan.jpeg](screenshots/laporan.jpeg) | ![form-input1.jpeg](screenshots/form-input1.jpeg) | ![form-input2.jpeg](screenshots/form-input2.jpeg) |

| Peta LeafletJS (`WebView`) | Peta Google Maps (`Native`) |
| :---: | :---: |
| ![peta-leaflet.jpeg](screenshots/peta-leaflet.jpeg) | ![peta-gmaps.jpeg](screenshots/peta-gmaps.jpeg) |

### Integrasi Export GeoJSON ke QGIS
![qgis.png](screenshots/qgis.png)

## Cara Menjalankan Proyek

1. Pasang seluruh dependensi:
   ```bash
   npm install
   npx expo install expo-location react-native-webview react-native-maps expo-file-system expo-sharing
   ```
2. Pastikan konfigurasi proyek Firebase pribadi Anda telah diatur pada file `src/lib/firebase.ts` dan *Security Rules* *Realtime Database* mengizinkan akses untuk pengguna terautentikasi (`auth != null`).
3. Jalankan server pengembangan:
   ```bash
   npx expo start
   ```
   Tekan **`a`** untuk membuka di emulator Android atau pindai *QR Code* menggunakan aplikasi **Expo Go**.
