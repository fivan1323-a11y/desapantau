# PRD: DesaPantau (Mobile GIS Pemantauan Lingkungan dan Infrastruktur Desa)

## 1. Ringkasan Proyek
- **Nama Aplikasi:** DesaPantau
- **Platform:** Android / iOS / Web (Expo Go dan Emulator Android)
- **Jenis:** Aplikasi *Mobile GIS* berbasis *React Native (Expo)*, *Firebase Authentication*, dan *Firebase Realtime Database*
- **Konteks Akademik:** Proyek Akhir Praktikum Pemrograman Geospasial Perangkat Bergerak Lanjut (PGPBL), cakupan penuh **Acara 7 sampai Acara 12**, diperkuat dengan **Firebase Auth** (mengadopsi konsep Acara 4) dan **Export GeoJSON**
- **Konteks Implementasi Nyata:** Prototipe alat survei lapangan untuk pemerintah desa dan tim KKN (misalnya pendataan lingkungan dan infrastruktur dusun/desa di wilayah Banyuwangi dan daerah binaan lainnya).

### Latar Belakang Masalah
Banyak pemerintah desa menghadapi kendala pencatatan kondisi lingkungan yang masih manual, tidak terstruktur, dan tanpa koordinat geografis yang tervalidasi. Laporan terkait genangan air, tumpukan sampah liar, kerusakan jalan, lampu penerangan mati, atau sanitasi sering tersebar di pesan singkat sehingga sulit dipetakan, diekspor ke perangkat lunak GIS, dan ditentukan prioritas penanganannya.

### Solusi
DesaPantau memungkinkan pengguna terautentikasi (perangkat desa, kader lingkungan, atau mahasiswa KKN) mencatat titik temuan lapangan lengkap dengan koordinat GNSS perangkat, tingkat akurasi sinyal GPS, kategori masalah, dan tingkat prioritas, lalu menyinkronkannya secara *real-time* ke peta interaktif *LeafletJS* dan *Google Maps*, sekaligus menyediakan fitur **Export GeoJSON** agar data langsung siap diolah di **QGIS** atau **ArcGIS Pro**.

---

## 2. Target Penilaian dan Strategi Nilai Maksimal

| Aspek Penilaian | Implementasi pada DesaPantau |
| :--- | :--- |
| **Ide / Kreativitas** | Fokus pada pemantauan lingkungan dan infrastruktur desa yang berdampak nyata bagi pemerintah desa dan relevan untuk kegiatan KKN. |
| **Inovasi** | (1) **Indikator Kualitas GNSS** otomatis dari nilai `accuration`, (2) **Perhitungan Jarak Terdekat (*Haversine*)**, (3) **Dasbor Statistik Kondisi Desa**, (4) **Marker Berwarna** sesuai status/prioritas, dan (5) **Export GeoJSON** siap buka di QGIS/ArcGIS Pro. |
| **Kelengkapan Fitur Praktikum** | Memenuhi 100% komponen Acara 7–12 (*Expo Router bottom tabs*, `expo-location`, *Firebase Realtime Database* CRUD penuh, `SectionList`, `RefreshControl`, `ActivityIndicator`, `Linking` rute *Google Maps*, konfirmasi hapus `Alert.alert`, *LeafletJS WebView*, `react-native-maps` + FAB) ditambah **Firebase Authentication** (Acara 4). |
| **Presentasi** | Alur demo berbentuk skenario survei lapangan dari *Login* → Dasbor → Input GPS → Daftar & Filter → *Edit* Status → Peta Ganda → Rute *Google Maps* → *Export GeoJSON*. |
| **Poster** | Visualisasi kuat menggunakan kode warna prioritas (Merah/Oranye/Hijau), *mockup* 4–5 layar utama, diagram arsitektur, serta *highlight* inovasi geospasial. |

---

## 3. Arsitektur dan Tech Stack (Wajib Dipatuhi AI)

> **Aturan Kunci untuk AI (Antigravity):** Jangan mengganti *stack* di bawah ini tanpa persetujuan eksplisit pengguna.

- **Framework:** React Native dengan Expo (`npx create-expo-app@latest`)
- **Bahasa:** TypeScript (`.ts`, `.tsx`)
- **Routing & Navigasi:** `expo-router` (*file-based routing* di folder `app/` dan `app/(tabs)/`). **Jangan gunakan React Navigation manual.**
- **Autentikasi:** *Firebase Authentication* (`firebase/auth`: `signInWithEmailAndPassword`, `createUserWithEmailAndPassword`, `signOut`, `onAuthStateChanged`)
- **Database:** *Firebase Realtime Database* (`firebase/app`, `firebase/database` dengan `ref`, `push`, `onValue`, `update`, `remove`). **Jangan gunakan Firestore.**
- **Lokasi / GNSS:** `expo-location` (`requestForegroundPermissionsAsync`, `getCurrentPositionAsync`)
- **Peta 1 (LeafletJS):** `react-native-webview` memuat file lokal `assets/html/map.html`
- **Peta 2 (Google Maps):** `react-native-maps` (`MapView`, `Marker`)
- **Export GeoJSON:** `expo-file-system` + `expo-sharing` (dengan *fallback* `Share.share` atau unduh file `.geojson` di web)
- **Ikon:** `@expo/vector-icons` (`FontAwesome5` dan `FontAwesome`), dipetakan melalui `components/ui/icon-symbol.tsx`
- **Navigasi Eksternal:** `Linking` dari `react-native` untuk membuka rute *Google Maps*

### Daftar Dependensi Utama
```bash
npm install firebase
npx expo install expo-location react-native-webview react-native-maps expo-file-system expo-sharing
```

---

## 4. Struktur Folder Proyek

```text
desapantau/
├── app/
│   ├── _layout.tsx             # Root Stack + Auth Guard (redirect login jika belum autentikasi)
│   ├── login.tsx               # Halaman Login (Firebase Auth Email/Password)
│   ├── register.tsx            # Halaman Register (Firebase Auth Email/Password)
│   ├── (tabs)/
│   │   ├── _layout.tsx         # Konfigurasi Bottom Tabs (nama tab harus sama persis dengan nama file)
│   │   ├── index.tsx           # Beranda: Dasbor statistik, tombol Export GeoJSON, profil & Logout
│   │   ├── lokasi.tsx          # Daftar laporan SectionList, pencarian, filter, edit, hapus, rute
│   │   ├── mapwebview.tsx      # Peta LeafletJS via WebView + FAB tambah laporan
│   │   └── gmap.tsx            # Peta Google Maps native + FAB tambah laporan
│   ├── forminputlocation.tsx   # Stack page: Form tambah laporan baru + ambil GPS
│   └── formeditlocation.tsx    # Stack page: Form edit laporan via useLocalSearchParams
├── assets/
│   └── html/
│       └── map.html            # Halaman HTML LeafletJS + Firebase SDK v8 CDN
├── components/
│   └── ui/
│       └── icon-symbol.tsx     # Mapping ikon FontAwesome5
├── constants/
│   └── categories.ts           # Daftar kategori, status, prioritas, dan warna badge/marker
├── context/
│   └── AuthContext.tsx         # Context global status login pengguna (onAuthStateChanged)
├── lib/
│   ├── firebase.ts             # Inisialisasi Firebase terpusat (export app, auth, db)
│   └── geo.ts                  # Utilitas parsing koordinat, validasi GNSS, Haversine, & Export GeoJSON
├── types/
│   └── location.ts             # Interface TypeScript untuk data titik lokasi
└── PRD.md                      # Dokumen acuan utama proyek
```

---

## 5. Skema Data Firebase Realtime Database dan Security Rules

Data disimpan pada path utama: **`points/{id}`**

```json
{
  "points": {
    "-NxxExampleKey01": {
      "name": "Drainase Tersumbat RT 02",
      "coordinates": "-8.219233,114.369227",
      "accuration": "6.4 m",
      "category": "Drainase & Genangan",
      "status": "Perlu Tindak Lanjut",
      "priority": "Tinggi",
      "village": "Dusun Krajan",
      "description": "Saluran tertutup sedimentasi lumpur saat hujan deras.",
      "reportedBy": "kader@desa.id",
      "createdAt": "2026-12-20T10:30:00.000Z",
      "updatedAt": "2026-12-20T10:30:00.000Z"
    }
  }
}
```

### Security Rules Realtime Database
Karena aplikasi memakai *Firebase Authentication*, gunakan aturan akses yang hanya mengizinkan pengguna terautentikasi:

```json
{
  "rules": {
    ".read": "auth != null",
    ".write": "auth != null"
  }
}
```

> **Catatan untuk `assets/html/map.html` (WebView):** Saat menggunakan *rules* `auth != null`, `map.html` di dalam *WebView* tidak otomatis berbagi sesi login dengan SDK React Native. Untuk memastikan peta *Leaflet* tetap menampilkan data dengan aman, **kirim data `points` dari `mapwebview.tsx` ke `map.html` menggunakan `injectJavaScript` / `postMessage`**, bukan membaca langsung dari CDN Firebase tanpa autentikasi.

### Aturan Kompatibilitas Data
- Field wajib modul: `name`, `coordinates` (string `"lat,lng"`), dan `accuration` (string, misalnya `"6.4 m"`).
- Field pengembangan DesaPantau: `category`, `status`, `priority`, `village`, `description`, `reportedBy`, `createdAt`, `updatedAt`.
- Jika ada data lama tanpa field tambahan, gunakan nilai bawaan aman (`category: "Lainnya"`, `status: "Perlu Tindak Lanjut"`, `priority: "Sedang"`, `village: "-"`, `description: ""`, `reportedBy: "-"`).

### Daftar Nilai Tetap (`constants/categories.ts`)
- **Kategori (`category`):**
  1. `Drainase & Genangan`
  2. `Sampah & Limbah`
  3. `Jalan & Jembatan`
  4. `Penerangan Jalan`
  5. `Pohon & Ruang Hijau`
  6. `Sumber Air & Sanitasi`
- **Status (`status`):**
  - `Perlu Tindak Lanjut` (Merah `#dc2626`)
  - `Dalam Proses` (Kuning/Oranye `#d97706`)
  - `Teratasi` (Hijau `#16a34a`)
- **Prioritas (`priority`):**
  - `Tinggi` (Merah `#dc2626`)
  - `Sedang` (Kuning/Oranye `#d97706`)
  - `Rendah` (Biru `#0284c7`)

---

## 6. Fitur Inti (MVP) dan Fitur Inovasi

### A. Fitur Autentikasi (`AuthContext.tsx`, `login.tsx`, `register.tsx`, `app/_layout.tsx`)
1. **Login & Register Email/Password** menggunakan `signInWithEmailAndPassword` dan `createUserWithEmailAndPassword`.
2. **Auth Guard Otomatis:** Menggunakan `onAuthStateChanged` di `AuthContext.tsx`. Jika pengguna belum login, otomatis arahkan ke `/login`. Jika sudah login, langsung arahkan ke `/(tabs)`.
3. **Pencatatan Pelapor:** Setiap laporan baru otomatis menyimpan email pengguna aktif pada field `reportedBy`.
4. **Logout:** Tombol keluar di halaman Beranda (`signOut(auth)`).

### B. Fitur Inti (Wajib Sesuai Modul Acara 7–12)
1. **Navigasi Bottom Tabs (`app/(tabs)/_layout.tsx`)**
   - Tab `index` (*Beranda*), `lokasi` (*Laporan*), `mapwebview` (*Leaflet*), dan `gmap` (*Gmap API*).
   - Nama `Tabs.Screen` wajib sama persis dengan nama file (`mapwebview`, bukan `map_webview`).
2. **Tambah Lokasi (`app/forminputlocation.tsx`)**
   - Input teks untuk nama titik, dusun/desa, deskripsi, koordinat, dan akurasi.
   - Pemilih sederhana (*chip/button group*) untuk `category`, `priority`, dan `status`.
   - Tombol **Get Current Location** via `expo-location` untuk mengisi `coordinates` dan `accuration` otomatis.
   - Simpan data ke `points/` menggunakan `push()`, lalu tampilkan `Alert` sukses dan kembali atau bersihkan form.
3. **Daftar Laporan Real-Time (`app/(tabs)/lokasi.tsx`)**
   - *Listener* `onValue()` dengan pembersihan `unsubscribe()` saat *unmount*.
   - Komponen `SectionList` dikelompokkan berdasarkan `category`.
   - Dilengkapi `ActivityIndicator` dan `RefreshControl`.
   - Setiap item memiliki tombol **Rute** (`Linking.openURL`), **Edit** (`router.push` ke `/formeditlocation`), dan **Hapus** (konfirmasi `Alert.alert` di Android/iOS, `confirm()` di web, lalu `remove()`).
4. **Edit Lokasi (`app/formeditlocation.tsx`)**
   - Menangkap parameter awal via `useLocalSearchParams()`, mengisi state awal via `useState`.
   - Menyimpan perubahan ke `points/${id}` via `update()`, memperbarui `updatedAt`, menampilkan `Alert` sukses, lalu `router.back()`.
5. **Peta LeafletJS WebView (`app/(tabs)/mapwebview.tsx` + `assets/html/map.html`)**
   - Menampilkan *basemap* OpenStreetMap dan seluruh *marker* berwarna sesuai status/prioritas.
   - Sinkronisasi *real-time* dari *listener* `onValue()` di `mapwebview.tsx` yang dikirim ke `map.html` via `postMessage` / `injectJavaScript` (agar tetap kompatibel dengan Firebase Rules `auth != null`).
   - *Popup* menampilkan nama, kategori, status, koordinat, akurasi, dan tombol **Hapus** yang mengirim pesan balik ke React Native (`window.ReactNativeWebView.postMessage`) untuk menampilkan konfirmasi `Alert.alert`.
   - Memiliki *Floating Action Button* (FAB) menuju `/forminputlocation`.
6. **Peta Google Maps Native (`app/(tabs)/gmap.tsx`)**
   - Menggunakan `MapView` dan `Marker` dari `react-native-maps`.
   - Parsing koordinat string ke angka (`Number`), mengabaikan data tidak valid (`isNaN`).
   - *Marker* memakai `pinColor` sesuai status (`red`, `orange`, `green`), dilengkapi FAB menuju `/forminputlocation`.

### C. Fitur Inovasi (Nilai Tambah *Client-Side*, Tanpa Backend Tambahan)
1. **Indikator Kualitas GNSS (`lib/geo.ts`)**
   - `<= 10 m`: **Akurasi Tinggi** (Hijau)
   - `> 10 m` dan `<= 25 m`: **Akurasi Sedang** (Kuning/Oranye)
   - `> 25 m`: **Akurasi Rendah** (Merah + saran pindah ke area terbuka)
2. **Perhitungan Jarak Terdekat (*Haversine Formula*)**
   - Menghitung jarak dari posisi GPS pengguna saat ini ke setiap titik di `lokasi.tsx` (*contoh: `240 m` atau `1,4 km`*) dengan opsi pengurutan terdekat.
3. **Dasbor Statistik Lingkungan Desa (`app/(tabs)/index.tsx`)**
   - Menampilkan total laporan, jumlah **Prioritas Tinggi**, jumlah **Perlu Tindak Lanjut** dan **Teratasi**, rata-rata akurasi GPS, serta distribusi per kategori.
4. **Filter Status dan Pencarian Cepat (`app/(tabs)/lokasi.tsx`)**
   - *Search bar* berdasarkan nama, dusun, atau deskripsi, serta deretan *filter chip* status (`Semua`, `Perlu Tindak Lanjut`, `Dalam Proses`, `Teratasi`).
5. **Export GeoJSON (`lib/geo.ts` + tombol di Beranda)**
   - Mengonversi seluruh data `points/` yang memiliki koordinat valid menjadi standar **GeoJSON `FeatureCollection`** (tipe geometri `Point` dengan urutan koordinat **`[longitude, latitude]`** sesuai standar RFC 7946!).
   - Menyimpan file `desapantau-export.geojson` menggunakan `expo-file-system` lalu membuka dialog bagikan (*share sheet*) menggunakan `expo-sharing` agar bisa langsung dikirim ke WhatsApp/Drive/laptop dan dibuka di **QGIS** atau **ArcGIS Pro**.

---

## 7. Panduan Desain Antarmuka (UI/UX)
- **Palet Warna:** Primer hijau tua / *teal* (`#0f766e`), latar `#f8fafc`, kartu `#ffffff` dengan *border* `#e2e8f0`.
- **Aksen Status:** Merah `#dc2626`, Oranye `#d97706`, Hijau `#16a34a`, Biru `#0284c7`.
- **Prinsip Tata Letak:** `StyleSheet.create`, Flexbox konsisten, `SafeAreaView`, tombol cukup besar untuk penggunaan lapangan, dan dukungan kondisi *loading*, kosong, serta *error*.

---

## 8. Batasan dan Aturan Teknis untuk AI (Guardrails)
1. **Satu sumber konfigurasi Firebase:** Simpan `firebaseConfig` hanya di `lib/firebase.ts`. Ekspor `app`, `auth`, dan `db`.
2. **Standar GeoJSON:** Saat membuat GeoJSON di `lib/geo.ts`, urutan koordinat **wajib `[longitude, latitude]`**, bukan `[latitude, longitude]`.
3. **Komunikasi WebView + Auth Rules:** Karena *rules* memakai `auth != null`, kirim data titik dari React Native ke `map.html` melalui `injectJavaScript`/`postMessage` agar tidak ditolak oleh Firebase.
4. **Jangan merusak kompatibilitas Expo Go:** Hindari *library native* di luar daftar dependensi utama.
5. **Validasi koordinat:** Selalu cek `isNaN()` sebelum merender *marker*, membuka rute, atau mengekspor GeoJSON.
6. **Konfirmasi hapus lintas platform:** Gunakan `Platform.OS === 'web' ? confirm(...) : Alert.alert(...)`.
7. **Kerjakan bertahap:** Sebelum menulis atau mengubah banyak file, sebutkan daftar file yang akan disentuh.

---

## 9. Roadmap Implementasi Bertahap (Acuan Prompt Antigravity)
- [ ] **Fase 1 (Fondasi & Firebase):** `lib/firebase.ts`, `types/location.ts`, `constants/categories.ts`, `lib/geo.ts` (validasi koordinat, GNSS badge, *Haversine*, dan *Export GeoJSON*).
- [ ] **Fase 2 (Auth & Navigasi):** `context/AuthContext.tsx`, `app/login.tsx`, `app/register.tsx`, `app/_layout.tsx` (*Auth Guard*), `components/ui/icon-symbol.tsx`, `app/(tabs)/_layout.tsx`.
- [ ] **Fase 3 (Create & Read):** `app/forminputlocation.tsx` (GPS + indikator GNSS + kategori/status/prioritas + `reportedBy`) dan `app/(tabs)/lokasi.tsx` (`SectionList`, filter, pencarian, jarak *Haversine*, rute *Google Maps*).
- [ ] **Fase 4 (Update & Delete):** Konfirmasi hapus di `lokasi.tsx` dan `app/formeditlocation.tsx` (`useLocalSearchParams` + `update()`).
- [ ] **Fase 5 (Peta Ganda):** `assets/html/map.html`, `app/(tabs)/mapwebview.tsx` (jembatan data `postMessage`/`injectJavaScript`), dan `app/(tabs)/gmap.tsx` lengkap dengan *marker* berwarna dan FAB.
- [ ] **Fase 6 (Dasbor & Export GeoJSON):** `app/(tabs)/index.tsx` dengan statistik *real-time*, tombol **Export GeoJSON**, info akun, dan tombol *Logout*.
- [ ] **Fase 7 (Uji Coba, Demo & Poster):** Uji seluruh alur di emulator/Expo Go, isi 6–10 data sampel lintas kategori, uji buka file `.geojson` di QGIS/ArcGIS Pro, dan ambil *screenshot* untuk presentasi serta poster.

---

## 10. Rencana Presentasi dan Konten Poster

### Alur Demo Presentasi (4 Menit)
1. **Masalah & Tujuan (30 detik):** Urgensi pendataan lingkungan desa dan relevansinya untuk kegiatan KKN di Banyuwangi.
2. **Login & Dasbor (45 detik):** Masuk dengan akun Firebase Auth, tunjukkan ringkasan statistik di Beranda.
3. **Tambah Data GPS (60 detik):** Buka form tambah, tekan *Get Current Location*, sorot indikator kualitas GNSS otomatis, isi atribut, dan simpan.
4. **Daftar, Filter, Edit & Rute (60 detik):** Tunjukkan data masuk *real-time* di `SectionList` lengkap dengan jarak terdekat, ubah status via *Edit*, lalu klik tombol *Rute*.
5. **Peta Ganda & Export GeoJSON (45 detik):** Tunjukkan *marker* berwarna di *Leaflet* dan *Google Maps*, lalu tekan *Export GeoJSON* dan tampilkan hasil file yang siap dibuka di QGIS.

### Struktur Poster Proyek
1. **Judul & Tagline:** *DesaPantau: Mobile GIS Pemantauan Lingkungan dan Infrastruktur Desa*.
2. **Masalah vs Solusi:** Ringkasan kebutuhan perangkat desa dan tim KKN.
3. **Arsitektur Sistem:** `GPS + React Native Expo (Auth) → Firebase Realtime Database → LeafletJS / Google Maps + Export GeoJSON (QGIS)`.
4. **Showcase Layar Utama:** 5 *screenshot* (*Login*, *Beranda Statistik*, *Laporan SectionList*, *Form GPS + GNSS Badge*, *Peta Interaktif*).
5. **Keunggulan Inovasi:** *GNSS Quality Badge*, *Haversine Distance*, *Dual Map Sync*, dan *GeoJSON Export*.
6. **Penutup & Akses:** Identitas mahasiswa, mata kuliah PGPBL, dan *QR Code* repositori/video demo.