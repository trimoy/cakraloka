# Cakraloka

**Dunia Utama di Pusat Orbit** — Pulau langit 3D bergaya 2D anime (*cel-shading* hangat ala Ghibli / anime modern) yang menyatukan suaka tenang, **Ruang Belajar**, jurnal harian, pelacak kebiasaan, portofolio publik, serta gerbang lintas dunia berarsitektur **3 lapis**.

- **Live Web (GitHub Pages):** https://trimoy.github.io/cakraloka/
- **Master Blueprint (v2.0):** [docs/BLUEPRINT.md](docs/BLUEPRINT.md)
- **Gudang Aset (Google Drive):** [Folder Cakraloka](https://drive.google.com/drive/folders/1Ua7ar9xrduB5XNAH5PiqmfdkOe2qJF6Z)

## Kosmologi 3 Lapis Dunia (Mode Hybrid)

1. **Cakraloka (Dunia Utama):** Pulau Langit Melingkar (*Orbit Cakra*) sebagai pusat aktivitas harian & portofolio.
2. **Dunia Cabang:** Dimasuki lewat **Portal** dari Cakraloka — bisa berupa ruang internal Cakraloka maupun web/proyek eksternal.
3. **Dunia Mini / Ruang Mikro:** Dimasuki lewat **Retakan Portal** (*Dimensional Rift*) yang muncul di dalam Dunia Cabang menuju dunia yang lebih kecil lagi.

## Tata Ruang Pulau Langit (*Orbit Cakra*)

- **Pulau Tengah — Inti Cakra:** Pelataran kompas melingkar, Monumen Inti Portal, siklus waktu & fase bulan nyata, serta pusat navigasi.
- **4 Pulau Satelit** *(terhubung lewat Jembatan Cahaya)*:
  1. **Pulau Belajar** *(Utara)* — Timer Pomodoro/Deep Work, catatan materi, daftar bacaan, & statistik fokus *(Privat)*.
  2. **Pulau Santai, Jurnal & Cermin** *(Timur)* — Taman langit, jurnal harian, pelacak kebiasaan/tugas, & Cermin Kustomisasi avatar *(Privat / publik opsional)*.
  3. **Pulau Galeri Karya** *(Selatan)* — Etalase portofolio proyek, profil diri, & galeri publik *(Publik, edit oleh pemilik)*.
  4. **Dermaga Portal** *(Barat)* — Gerbang menuju Dunia Cabang & **Peta Hierarki 3 Lapis** *(Publik, kelola oleh pemilik)*.

## Pilar Teknis

- **3D Berwajah 2D Anime:** `Vite + TypeScript + Three.js` dengan *cel-shading* hangat dan **4 tema Cakra Dimensi** (*Lautan Awan & Pegunungan*, *Cakrawala Samudra*, *Kota Malam Lentera*, *Nebula Kosmik*), plus **Adaptive Quality** agar seimbang di HP maupun PC.
- **Dual-Mode UX:** Jelajah 3D melintasi Jembatan Cahaya (*World Mode*) sekaligus tombol akses cepat 1-klik (*Ruang Kerja Overlay*: Ruang Belajar, Jurnal, Habit/To-do, Galeri Karya, & Cloud/Backup).
- **Karakter 3D Anime:** Avatar bawaan siap pakai dan dukungan model VRoid `.vrm` pribadi (`@pixiv/three-vrm`).
- **Gratis, Offline-Ready & Tersinkron:** Hosting statis GitHub Pages + **PWA** (*Add to Home Screen* & cache offline) + **Ekspor/Impor Backup JSON** + integrasi **Firebase Auth (Google Sign-In)** & **Cloud Firestore** (dengan `firestore.rules` teraudit).

## Struktur Repositori

```text
cakraloka/
├── .github/workflows/deploy.yml   # Auto-deploy GitHub Pages via GitHub Actions
├── docs/BLUEPRINT.md              # Master Blueprint v2.0
├── firebase-blueprint.json        # Skema koleksi publik & privat Cloud Firestore
├── firestore.rules                # Aturan keamanan Firestore teraudit
├── public/                        # Manifest PWA, Service Worker, & aset produksi
└── src/
    ├── engine/                    # Mesin 3D anime (Three.js, cel-shading, 4 Cakra Dimensi, siklus langit, Adaptive Quality, Web Audio)
    ├── world/                     # Pulau Langit Orbit Cakra & arsitektur 3 Lapis Dunia (Portal & Retakan)
    ├── character/                 # Karakter 3D anime (avatar bawaan + @pixiv/three-vrm)
    ├── features/                  # Ruang Kerja Dual-Mode (Ruang Belajar, Jurnal, Habit/To-do, Galeri Karya)
    ├── services/                  # Cache lokal, backup JSON, & lazy Firebase Auth/Firestore
    ├── styles/                    # Stylesheet modern responsif & adaptif tema terang/gelap
    └── ui/                        # Dual-Mode HUD, Peta Hierarki Cakra, & Cermin Kustomisasi
```

## Menjalankan Secara Lokal

```bash
npm install
npm run dev      # Server pengembangan Vite
npm run build    # Cek TypeScript & build produksi (dist/)
npm run preview  # Pratinjau hasil build produksi
```

## Status Pengembangan (Rilis V1.0 — Siap Evaluasi)

- [x] **Fase 0 (Fase Awal):** Identitas, Kosmologi 3 Lapis, tata ruang *Orbit Cakra*, repositori, struktur Google Drive, Master Blueprint v2.0, fondasi `Vite + TypeScript + Three.js`, & workflow GitHub Pages.
- [x] **Fase 1:** Panggung Pulau Langit *Orbit Cakra* (Pulau Tengah + 4 Satelit + Jembatan Cahaya), Lautan Awan & Pegunungan ala Ghibli, siklus langit/bulan, Adaptive Quality, & HUD dasar.
- [x] **Fase 2:** Detail 4 Pulau Satelit, Sistem Portal 3 Lapis (*Peta Hierarki Cakra* + Dunia Cabang & Retakan Portal), & Audio Adaptif.
- [x] **Fase 3:** Karakter 3D Anime (`VRM` + Avatar Bawaan) & Cermin Kustomisasi.
- [x] **Fase 4:** Ruang Kerja Dual-Mode All-in-One (Ruang Belajar + Pomodoro, Jurnal Privat/Publik, Habit & Tugas, Galeri Karya), Backup JSON, serta integrasi Firebase Auth + Cloud Firestore + `firestore.rules` teraudit.
- [x] **Fase 5:** 4 Tema **Cakra Dimensi** (*Awan & Gunung*, *Samudra*, *Kota Lentera*, *Nebula*), PWA (*manifest*, ikon, & Service Worker offline), & Rilis V1.0.
