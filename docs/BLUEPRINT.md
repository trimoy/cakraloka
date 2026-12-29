# Master Blueprint: Cakraloka (v2.0)

*Dokumen Rancangan Induk — Kosmologi 3 Lapis Dunia, Pulau Langit Orbit Cakra, Arsitektur Teknis, dan Peta Jalan Pengembangan*

- **Status:** Rilis V1.0 Selesai (Fase 0–5 Rampung — Siap Evaluasi & Pendalaman Fitur)
- **Repositori:** https://github.com/trimoy/cakraloka
- **Target Live URL:** https://trimoy.github.io/cakraloka/
- **Google Drive:** https://drive.google.com/drive/folders/1Ua7ar9xrduB5XNAH5PiqmfdkOe2qJF6Z

---

## 1. Visi, Identitas & Kosmologi 3 Lapis Dunia

**Cakraloka** (*Cakra* = pusat orbit, roda waktu, pusaran dimensi · *Loka* = dunia, tempat bernaung) adalah **Dunia Utama** pribadi dalam bentuk ruang **3D bergaya 2D anime (*cel-shading* hangat ala Ghibli / anime modern)** yang menyatukan ketenangan, produktivitas harian, portofolio publik, dan gerbang menuju dunia-dunia lainnya.

Cakraloka dibangun dengan **arsitektur kosmologi 3 lapis dunia (mode Hybrid)**:

1. **Lapis 1 — Cakraloka (Dunia Utama / Pusat Orbit):**
   Pulau langit melingkar tempat tinggal digital utama. Menampung suaka tenang, **Ruang Belajar**, jurnal harian, pelacak kebiasaan & tugas, etalase **Portofolio Publik**, serta gerbang utama menuju dunia lain.
2. **Lapis 2 — Dunia Cabang (*Branch Worlds*):**
   Dunia-dunia tersendiri yang dicapai lewat **Portal** dari Cakraloka. Mendukung mode **Hybrid**: dapat berupa ruang 3D/halaman internal di dalam ekosistem Cakraloka maupun tautan ke web/proyek eksternal, dihubungkan oleh transisi portal sinematik dan **Peta Hierarki Cakra**.
3. **Lapis 3 — Dunia Mini / Ruang Mikro (*Pocket Realms* via Retakan Portal):**
   Di dalam sebuah **Dunia Cabang**, terdapat **Retakan Portal** (*Dimensional Rift*) yang membuka celah menuju dunia yang lebih kecil lagi — misalnya karya spesifik, eksperimen interaktif, ruang catatan mendalam, atau proyek mikro.

---

## 2. Tata Ruang Dunia Utama: Pulau Langit Melingkar (*Orbit Cakra*)

Daratan utama Cakraloka berbentuk **Pulau Langit Melingkar (Orbit Cakra)**: satu **Pulau Inti** di pusat yang terhubung melalui empat **Jembatan Cahaya** ke empat **Pulau Satelit** di sekelilingnya.

| Pulau / Landmark | Peran Visual 3D | Fitur Nyata Terhubung | Akses |
| :--- | :--- | :--- | :--- |
| **Pulau Tengah — Inti Cakra** *(Pusat)* | Pelataran kompas batu-emas melingkar dengan **Inti Portal** bercahaya lembut di tengah, titik kedatangan utama. | Navigasi cepat antar pulau satelit, indikator waktu nyata & fase bulan, akses **Peta Hierarki 3 Lapis**, & kontrol Cakra Dimensi. | Publik & Pemilik |
| **Satelit 1 — Pulau Belajar** *(Utara)* | Paviliun kayu-kaca tenang menghadap cakrawala pegunungan & lautan awan, meja fokus, rak buku. | **Ruang Belajar:** timer Pomodoro/Deep Work, catatan materi per topik, daftar bacaan, statistik fokus, & audio belajar. | Privat *(Login)* |
| **Satelit 2 — Pulau Santai, Jurnal & Cermin** *(Timur)* | Taman langit hangat, sudut istirahat/teh, papan kebiasaan, dan **Cermin Kustomisasi** penuh. | **Jurnal harian** (Privat/Publik), pelacak kebiasaan & tugas (**Habit & To-do**), kontrol suara alam/musik, serta kustomisasi avatar & tema. | Privat *(jurnal publik opsional)* |
| **Satelit 3 — Pulau Galeri Karya** *(Selatan)* | Anjungan pameran langit terbuka dengan bingkai karya & podium proyek interaktif. | **Portofolio Publik:** etalase proyek, profil diri, galeri visual, dan tulisan publik *(editor khusus pemilik)*. | **Publik** *(Edit: Pemilik)* |
| **Satelit 4 — Dermaga Portal** *(Barat)* | Dermaga awan dengan gerbang-gerbang bercahaya yang mengarah ke luar orbit. | **Hub Dunia Cabang:** akses langsung ke portal Dunia Cabang, penjelajah **Peta Hierarki 3 Lapis** (Cakraloka → Dunia Cabang → Retakan Portal), & panel kelola portal. | Publik *(Kelola: Pemilik)* |

---

## 3. Estetika 2D Anime, Atmosfer & Dual-Mode UX

- **Tema Alam Utama (Cakra Dimensi Awal):** **Lautan Awan & Pegunungan** hangat bergaya ilustrasi anime / Ghibli — menampilkan lautan awan berlapis di bawah pulau, siluet pegunungan jauh, siklus waktu nyata (**Fajar, Siang, Senja, Malam**), fase bulan asli (~29,53 hari), bintang malam, serta arsitektur **Cakra Dimensi** modular agar tema pemandangan baru dapat ditambahkan kapan saja.
- **Pipeline Cel-Shading / NPR:** `MeshToonMaterial` dengan *gradient map* tegas 3–4 jenjang, warna bayangan hangat/nila (bukan hitam kusam), garis tepi anime selektif (*inverted-hull outline*), serta *rim lighting* saat senja dan malam.
- **Karakter 3D Anime (`VRM` + Avatar Bawaan):** Mulai dengan karakter stylized bawaan yang ekspresif dan ringan, lalu mendukung unggah model VRoid `.vrm` pribadi melalui `@pixiv/three-vrm` (`MToon`, kedip mata, *LookAt*, animasi idle/jalan melintasi Jembatan Cahaya/duduk belajar) yang diatur lewat **Cermin Kustomisasi**.
- **Seimbang di HP & PC (Dual-Mode UX + Adaptive Quality):**
  - **World Mode:** Kamera orbit 360°, *tap-to-move* (HP) & klik/WASD (PC), melintasi Jembatan Cahaya, serta interaksi *3D hotspot* & portal.
  - **Workspace Overlay:** Dock kaca ringkas 1-klik untuk langsung membuka Ruang Belajar, Jurnal, Habit/To-do, Galeri Karya, Peta 3 Lapis Portal, Cermin, & Audio Mixer tanpa terhambat navigasi 3D.
  - **Adaptive Quality:** Preset grafis *Otomatis / Hemat / Seimbang / Tinggi* yang menyesuaikan DPR, bayangan, jumlah awan/partikel, agar tetap lancar di HP dan tajam di PC.

---

## 4. Arsitektur Teknis, Hosting & Cloud Sync

- **Front-End:** `Vite + TypeScript + Three.js` (+ `@pixiv/three-vrm` di Fase 3 & Web Audio API).
- **Struktur Kode (`src/`):**
  - `src/engine/` — Mesin 3D anime, shader cel-shading, siklus waktu/bulan, Cakra Dimensi, & Adaptive Quality.
  - `src/world/` — Geometri Pulau Tengah + 4 Pulau Satelit + Jembatan Cahaya, serta model data **3 Lapis Dunia** (Portal Dunia Cabang & Retakan Portal).
  - `src/character/` — Avatar 3D stylized bawaan, pemuat `@pixiv/three-vrm`, pose/animasi, & Cermin Kustomisasi.
  - `src/features/` — Ruang Belajar, Jurnal, Habit/To-do, Galeri Karya Publik, Hub Portal 3 Lapis, & Audio Mixer.
  - `src/services/` — Cache lokal browser, ekspor/impor backup JSON, serta Firebase Auth & Firestore (Fase 4).
  - `src/ui/` — Dual-Mode HUD, Peta Hierarki Cakra, & Workspace Overlay responsif.
- **Hosting & CI/CD:** GitHub Pages (`https://trimoy.github.io/cakraloka/`) via GitHub Actions otomatis dari branch `main`.
- **Login & Cloud Sync (Fase 4):** Firebase Auth (Google Sign-In) + Cloud Firestore + `firestore.rules`:
  - **Koleksi publik** (`public_profile/*`, `public_projects/*`, `public_notes/*`, `public_worlds/*` untuk Dunia Cabang & Retakan Portal publik): baca bebas untuk pengunjung tanpa login, tulis khusus UID pemilik.
  - **Koleksi privat** (`users/{uid}/study_topics/*`, `study_sessions/*`, `journals/*`, `habits/*`, `todos/*`, `private_worlds/*`, `preferences/main`): baca/tulis ketat hanya `request.auth.uid == uid`.
- **Tata Kelola Google Drive:** Folder `Cakraloka` menyimpan file mentah berukuran besar dalam 3 folder utama (`01_Dokumen_Blueprint`, `02_Aset_3D_dan_VRM`, `03_Audio_dan_Visual`), sementara hanya aset final terkompresi yang masuk ke `public/assets/` di repositori GitHub.

---

## 5. Peta Jalan Pengembangan

1. **Fase 0 (Fase Awal) — Identitas, Kosmologi 3 Lapis, Orbit Cakra, Repo, Drive & Blueprint v2.0** *(Selesai)*
2. **Fase 1 — Panggung Pulau Langit Orbit Cakra & Mesin 3D Anime** *(Selesai)*: Pulau Tengah Inti Cakra + 4 Pulau Satelit & Jembatan Cahaya, latar **Lautan Awan & Pegunungan** ala Ghibli, shader *cel-shading*, siklus waktu & fase bulan nyata, Adaptive Quality, HUD navigasi dasar, & live GitHub Pages.
3. **Fase 2 — Detail 4 Pulau Satelit, Sistem Portal 3 Lapis & Audio Adaptif** *(Selesai)*: Arsitektur detail tiap pulau satelit, **Peta Hierarki Cakra** (Cakraloka → Dunia Cabang → Retakan Portal), transisi portal sinematik, prototipe 1 Dunia Cabang (`Lembah Lentera`) + Retakan Portal internal (`Ruang Bintang Mini`), & Web Audio adaptif.
4. **Fase 3 — Karakter 3D Anime (`VRM` + Avatar Bawaan) & Cermin Kustomisasi** *(Selesai)*: Integrasi `@pixiv/three-vrm` (*lazy-loaded* + penyimpanan IndexedDB), avatar stylized bawaan siap pakai, navigasi karakter melintasi Jembatan Cahaya, pose duduk/santai/melambai, & Cermin Kustomisasi.
5. **Fase 4 — Login Google, Cloud Sync & Semua Fitur Harian All-in-One** *(Selesai)*: Firebase Auth + Cloud Firestore + `firestore.rules` teraudit + `firebase-blueprint.json`; Ruang Kerja Dual-Mode penuh (Ruang Belajar + Pomodoro, Jurnal Privat/Publik, Habit & Tugas, Editor Galeri Karya Publik, & Backup JSON).
6. **Fase 5 — Optimasi HP/PC, PWA, Ekspansi Tema & Rilis V1.0** *(Selesai)*: 4 tema **Cakra Dimensi** (*Lautan Awan & Pegunungan*, *Cakrawala Samudra*, *Kota Malam Lentera*, *Nebula Kosmik*), PWA (*manifest*, ikon, & Service Worker offline), & Rilis V1.0 siap evaluasi mendalam.
