# Cakraloka

**Persimpangan Segala Dunia** — Dunia pribadi 3D bergaya 2D anime (*cel-shaded / NPR*) yang menyatukan suaka tenang, **Ruang Belajar**, jurnal harian, pelacak kebiasaan, etalase portofolio publik, dan gerbang menuju proyek-proyek cabang.

- **Live Web (GitHub Pages):** https://trimoy.github.io/cakraloka/
- **Cetak Biru Lengkap:** [docs/BLUEPRINT.md](docs/BLUEPRINT.md)
- **Gudang Aset (Google Drive):** [Folder Cakraloka](https://drive.google.com/drive/folders/1Ua7ar9xrduB5XNAH5PiqmfdkOe2qJF6Z)

## Pilar Utama

- **3D Berwajah 2D Anime:** Dibangun dengan Three.js + shader *cel-shading / NPR* + `@pixiv/three-vrm`, lengkap dengan **Adaptive Quality** agar mulus di HP maupun tajam di PC.
- **Bukan Hanya Game (Dual-Mode):** Eksplorasi dunia 3D bebas (*World Mode*) sekaligus akses cepat 1 klik (*Workspace Overlay*) untuk produktivitas harian.
- **Semua Ruang dalam Satu Harmoni:**
  1. **Pelataran Cakra** — Pusat navigasi 360° & siklus waktu/bulan nyata.
  2. **Paviliun Ruang Belajar** — Timer Pomodoro/Deep Work, catatan materi per topik, daftar bacaan, & statistik belajar.
  3. **Sudut Santai, Jurnal & Cermin** — Jurnal harian (Privat/Publik), pelacak kebiasaan & tugas, serta kustomisasi karakter & tema.
  4. **Teras & Taman Alam** — Kolam cermin, suasana langit/cuaca, & audio adaptif.
  5. **Galeri Karya** — Etalase portofolio publik (dapat dilihat pengunjung tanpa login).
  6. **Gerbang Cakra** — Hub portal proyek & pengubah **Cakra Dimensi** (Pegunungan, Samudra, Kota Malam, Kosmik).
- **Gratis, Responsif & Tersinkron:** Hosting statis di GitHub Pages + **Firebase Auth (Google Sign-In)** & **Cloud Firestore** untuk sinkronisasi data pribadi HP ↔ PC.

## Struktur Repositori

```text
cakraloka/
├── .github/workflows/deploy.yml   # Auto-deploy GitHub Pages via GitHub Actions
├── docs/BLUEPRINT.md              # Master Blueprint pengembangan
├── public/assets/                 # Aset produksi terkompresi (vrm, models, textures, audio, icons, images)
└── src/
    ├── engine/                    # Mesin 3D anime (Three.js, NPR/toon, Adaptive Quality, siklus langit)
    ├── world/                     # Tata ruang Pelataran Cakra + 5 zona & 4 Cakra Dimensi
    ├── character/                 # Karakter 3D anime (avatar default + @pixiv/three-vrm)
    ├── features/                  # Ruang Belajar, Jurnal, Habit/To-do, Galeri Karya, & Gerbang Portal
    ├── services/                  # Cache lokal, backup JSON, & Firebase Auth/Firestore (Fase 4)
    ├── styles/                    # Stylesheet modern responsif & adaptif tema terang/gelap
    └── ui/                        # Dual-Mode HUD & Workspace Overlay
```

## Menjalankan Secara Lokal

```bash
npm install
npm run dev      # Server pengembangan Vite
npm run build    # Cek TypeScript & build produksi (dist/)
npm run preview  # Pratinjau hasil build produksi
```

## Status Pengembangan

- [x] **Fase 0:** Penetapan identitas, repositori, struktur Google Drive, Master Blueprint, fondasi `Vite + TypeScript + Three.js`, & workflow GitHub Pages.
- [ ] **Fase 1:** Fondasi Mesin 3D Anime, Siklus Langit & Cakra Dimensi, HUD Dasar, & Rilis Panggung Pertama.
- [ ] **Fase 2:** Pembangunan Dunia 3D 5 Zona & Lanskap Audio Adaptif.
- [ ] **Fase 3:** Karakter 3D Anime (`VRM` + Avatar Default) & Cermin Kustomisasi.
- [ ] **Fase 4:** Login Google, Cloud Sync (Firestore + Security Rules), & Semua Fitur All-in-One (termasuk Ruang Belajar).
- [ ] **Fase 5:** Optimasi Performa HP/PC, PWA, & Rilis V1.0.
