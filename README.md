# DesaPantau

Aplikasi *Mobile GIS* untuk pemantauan kondisi lingkungan dan infrastruktur tingkat desa berbasis **React Native (Expo)**, **Firebase Authentication**, dan **Firebase Realtime Database**.

## Deskripsi Produk

**DesaPantau** dirancang sebagai prototipe alat survei lapangan yang membantu pemerintah desa, kader lingkungan, maupun mahasiswa KKN dalam mendata berbagai persoalan lingkungan seperti drainase tersumbat, sampah liar, jalan rusak, lampu penerangan jalan mati, pohon rawan tumbang, serta sumber air dan sanitasi.

Aplikasi ini menggabungkan pencatatan koordinat GNSS langsung dari perangkat dengan visualisasi peta ganda dan ekspor data spasial standar agar hasil survei di lapangan dapat langsung ditindaklanjuti maupun dianalisis lebih lanjut di perangkat lunak GIS *desktop*.

### Fitur Utama
- **Autentikasi Pengguna (*Firebase Auth*):** Login dan registrasi berbasis *email* dan *password*, dilengkapi *Auth Guard* serta pencatatan identitas pelapor (`reportedBy`).
- **CRUD Laporan Lokasi *Real-Time*:** Tambah, lihat, ubah status/atribut, dan hapus titik laporan yang tersinkronisasi langsung dengan *Firebase Realtime Database*.
- **Indikator Kualitas GNSS Otomatis:** Mengklasifikasikan tingkat akurasi sinyal GPS dari `expo-location` menjadi tiga tingkat (*Tinggi* `<= 10 m`, *Sedang* `10–25 m`, dan *Rendah* `> 25 m`).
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
├── src/
│   ├── app/
│   │   ├── _layout.tsx             # Root Stack & Auth Guard
│   │   ├── login.tsx               # Halaman Login
│   │   ├── register.tsx            # Halaman Register
│   │   ├── forminputlocation.tsx   # Form tambah laporan + GPS
│   │   ├── formeditlocation.tsx    # Form edit laporan
│   │   └── (tabs)/
│   │       ├── _layout.tsx         # Navigasi Bottom Tabs
│   │       ├── index.tsx           # Dasbor statistik & Export GeoJSON
│   │       ├── lokasi.tsx          # Daftar SectionList, filter, rute, edit/hapus
│   │       ├── mapwebview.tsx      # Peta LeafletJS via WebView
│   │       ├── mapwebview.web.tsx  # Fallback web LeafletJS
│   │       ├── gmap.tsx            # Peta Google Maps native
│   │       └── gmap.web.tsx        # Fallback web Google Maps
│   ├── components/ui/
│   │   └── icon-symbol.tsx         # Mapping ikon FontAwesome5
│   ├── constants/categories.ts     # Definisi kategori, status, prioritas, dan warna
│   ├── context/AuthContext.tsx     # State autentikasi global
│   ├── lib/
│   │   ├── firebase.ts             # Konfigurasi Firebase terpusat
│   │   └── geo.ts                  # Validasi GNSS, Haversine, dan Export GeoJSON
│   └── types/location.ts           # Definisi tipe data TypeScript
├── assets/html/map.html            # Antarmuka peta LeafletJS
└── screenshots/                    # Tangkapan layar aplikasi & QGIS
```

## Sumber Data

- **Data Titik Laporan:** Simulasi 12 data *dummy* pelaporan lingkungan dan infrastruktur desa pada wilayah Kabupaten Banyuwangi (`desapantau-dummy.json`), mencakup 6 kategori, 3 status penanganan, 3 tingkat prioritas, dan 3 tingkat akurasi GNSS (rata-rata akurasi 12,7 m). Data tambahan juga dapat direkam secara langsung melalui sensor GNSS/GPS perangkat pengguna.
- **Peta Dasar (*Basemap*):**
  - [OpenStreetMap](https://www.google.com/search?q=https%3A%2F%2Fwww.openstreetmap.org%2F) melalui pustaka LeafletJS.
  - Google Maps API melalui komponen `react-native-maps`.

## Tangkapan Layar Produk

| Login | Beranda (Statistik) | Beranda (Distribusi & Export) |
| :---: | :---: | :---: |
| &lt;img src=&quot;./screenshots/login.jpeg&quot; alt=&quot;Login&quot; width=&quot;220&quot; /&gt; | &lt;img src=&quot;./screenshots/beranda1.jpeg&quot; alt=&quot;Beranda Statistik&quot; width=&quot;220&quot; /&gt; | &lt;img src=&quot;./screenshots/beranda2.jpeg&quot; alt=&quot;Beranda Distribusi&quot; width=&quot;220&quot; /&gt; |

| Daftar Laporan (`SectionList`) | Form Input (Informasi & GPS) | Form Input (Klasifikasi & Simpan) |
| :---: | :---: | :---: |
| &lt;img src=&quot;./screenshots/laporan.jpeg&quot; alt=&quot;Daftar Laporan&quot; width=&quot;220&quot; /&gt; | &lt;img src=&quot;./screenshots/form-input1.jpeg&quot; alt=&quot;Form Input 1&quot; width=&quot;220&quot; /&gt; | &lt;img src=&quot;./screenshots/form-input2.jpeg&quot; alt=&quot;Form Input 2&quot; width=&quot;220&quot; /&gt; |

| Peta LeafletJS (`WebView`) | Peta Google Maps (`Native`) |
| :---: | :---: |
| &lt;img src=&quot;./screenshots/peta-leaflet.jpeg&quot; alt=&quot;Peta LeafletJS&quot; width=&quot;220&quot; /&gt; | &lt;img src=&quot;./screenshots/peta-gmaps.jpeg&quot; alt=&quot;Peta Google Maps&quot; width=&quot;220&quot; /&gt; |

### Integrasi Export GeoJSON ke QGIS
&lt;p align=&quot;center&quot;&gt;
  &lt;img src=&quot;./screenshots/qgis.png&quot; alt=&quot;Hasil Export GeoJSON di QGIS&quot; width=&quot;760&quot; /&gt;
&lt;/p&gt;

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