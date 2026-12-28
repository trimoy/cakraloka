# Master Blueprint: Cakraloka

*Dokumen Rancangan Induk — Konsep Dunia, Arsitektur Teknis, dan Peta Jalan Pengembangan*

- **Status:** Fase 0 — Penguncian Konsep & Rencana Induk
- **Repositori:** https://github.com/trimoy/cakraloka
- **Target Live URL:** https://trimoy.github.io/cakraloka/
- **Google Drive:** https://drive.google.com/drive/folders/1Ua7ar9xrduB5XNAH5PiqmfdkOe2qJF6Z

---

## 1. Visi & Identitas

**Cakraloka** (*Cakra* = roda waktu, pusat orbit, perputaran dimensi · *Loka* = dunia, tempat bernaung) adalah ruang personal digital all-in-one yang memadukan estetika **dunia 3D bergaya 2D anime (*cel-shading / NPR*)** dengan alat produktivitas, pembelajaran, refleksi, dan portofolio publik.

- **Prinsip Pengalaman:** Indah dan hidup seperti game anime modern, namun dirancang sebagai rumah digital fungsional sehari-hari — cepat diakses dari HP maupun PC.
- **Konsep "Campur Semua Hal":** Sebagai persimpangan dunia, Cakraloka menyatukan nuansa alam, arsitektur kayu modern–Nusantara–Timur, studio kerja/belajar, galeri karya, hingga gerbang kosmik lewat mekanisme **Cakra Dimensi**.
- **Publik & Privat:** Pengunjung tanpa login dapat menjelajahi dunia 3D dan melihat etalase portofolio publik; pemilik yang masuk dengan Google Sign-In mendapatkan seluruh ruang pribadi tersinkron antar HP dan Laptop.

---

## 2. Tata Ruang Dunia 3D (5 Zona + Cakra Dimensi)

| Zona | Peran Visual 3D | Fitur Fungsional | Akses |
| :--- | :--- | :--- | :--- |
| **Pelataran Cakra** *(Pusat)* | Halaman kompas batu hangat, pohon teduh, panorama 360°. | Navigasi zona, indikator waktu/bulan/dimensi, maskot UI. | Publik & Pemilik |
| **1. Paviliun Ruang Belajar** | Studio belajar kayu-kaca menghadap cakrawala, meja fokus, rak buku. | Timer Pomodoro/Deep Work, catatan materi per topik, daftar bacaan, statistik belajar, mode audio fokus. | Privat *(Login)* |
| **2. Sudut Santai, Jurnal & Cermin** | Area istirahat terbuka, meja teh, papan kebiasaan, cermin karakter. | Jurnal harian (Privat/Publik), pelacak kebiasaan & tugas (Habit/To-do), Cermin Kustomisasi karakter & tema. | Privat *(jurnal publik tampil di Galeri)* |
| **3. Teras & Taman Alam** | Taman anime, kolam cermin pemantul langit, bangku, lentera, partikel. | Mode santai, kontrol langit/cuaca, mixer audio adaptif. | Publik & Pemilik |
| **4. Galeri Karya** | Paviliun pameran dengan bingkai/podium karya interaktif. | Etalase portofolio proyek, profil diri, galeri visual, tulisan publik + editor pemilik. | **Publik** *(Edit: Pemilik)* |
| **5. Gerbang Cakra** | Gerbang melingkar bercahaya lembut di tepi cakrawala. | Hub portal ke proyek/dunia cabang + pengubah 4 **Cakra Dimensi** (Pegunungan, Samudra, Kota Malam, Kosmik). | Publik *(Kelola: Pemilik)* |

---

## 3. Pipeline Visual 3D → 2D Anime & Dual-Mode UX

- **Shader NPR / Cel-Shading:** `MeshToonMaterial` dengan *gradient map* tegas 3–4 jenjang, warna bayangan indigo/hangat, garis tepi anime (*inverted-hull outline* selektif), serta *rim lighting* saat senja & malam.
- **Atmosfer Real-Time:** Siklus waktu nyata (Fajar, Siang, Senja, Malam), fase bulan asli (~29,53 hari), bintang & bintang jatuh, awan bergaya lukisan, dan pergantian latar **Cakra Dimensi**.
- **Karakter 3D Anime:** Dukungan `@pixiv/three-vrm` (`MToon` shader bawaan) dengan karakter *stylized* default siap pakai sebelum model VRoid `.vrm` pribadi diunggah.
- **Adaptive Quality (HP & PC):** Preset grafis *Otomatis / Hemat / Seimbang / Tinggi* yang mengatur DPR, bayangan, partikel, dan *post-processing*.
- **Dual-Mode UX:**
  - **World Mode:** Kamera orbit 360°, *tap-to-move* (HP) & klik/WASD (PC), interaksi *3D hotspot*.
  - **Workspace Overlay:** Dock kaca bergaya anime modern (dapat dilipat) untuk akses 1 klik ke Ruang Belajar, Jurnal, Habit, Portofolio, Portal, Cermin, & Audio Mixer.

---

## 4. Arsitektur Teknis, Hosting & Cloud Sync

- **Front-End:** Vite + TypeScript + Three.js + `@pixiv/three-vrm` + Web Audio API.
- **Hosting & CI/CD:** GitHub Pages (`https://trimoy.github.io/cakraloka/`) via GitHub Actions otomatis dari branch `main`.
- **Login & Database:** Firebase Auth (Google Sign-In) + Cloud Firestore + `firestore.rules`:
  - Koleksi publik (`public/*`, `public_projects/*`, `public_notes/*`, `public_portals/*`): baca bebas untuk pengunjung, tulis khusus UID pemilik.
  - Koleksi privat (`users/{uid}/study_topics/*`, `study_sessions/*`, `journals/*`, `habits/*`, `todos/*`, `preferences/main`): baca/tulis ketat hanya `request.auth.uid == uid`.
- **Ketahanan Data:** Cache lokal browser + fitur ekspor/impor backup JSON.

---

## 5. Peta Jalan Pengembangan

1. **Fase 0 — Identitas, Repo, Drive & Blueprint** *(Selesai)*
2. **Fase 1 — Fondasi Mesin 3D Anime, Siklus Langit/Dimensi, HUD Dasar & Auto-Deploy GitHub Pages**
3. **Fase 2 — Dunia 3D 5 Zona (termasuk Paviliun Ruang Belajar) & Lanskap Audio Adaptif**
4. **Fase 3 — Karakter 3D Anime (`VRM` + Default Stylized) & Cermin Kustomisasi**
5. **Fase 4 — Login Google, Cloud Sync (Firestore + Security Rules) & Semua Fitur All-in-One**
6. **Fase 5 — Optimasi Performa HP/PC, PWA & Rilis V1.0**
