# STUDYMATE · Prototipe PKM-K 2026

STUDYMATE membantu mahasiswa UMS mencari mentor dan rekan belajar. Tahap 1.5 menyediakan ruang mahasiswa, mentor, dan admin dengan sesi dan pemeriksaan izin di server.

## Menjalankan dan mencoba akun demo

Gunakan Node.js 22.12+ atau versi aktif yang didukung Vite.

```sh
npm ci
npm run dev
```

Buka URL Local yang dicetak Vite. `npm run dev` menyalakan antarmuka dan API dalam mode development. **AKUN DEMO** masuk langsung tanpa kata sandi dan hanya tersedia dalam mode ini.

| Peran | Halaman masuk | Yang bisa dicoba |
| --- | --- | --- |
| Mahasiswa | `/masuk` | Match AI, cari teman, ajukan sesi, forum, dan paket |
| Mentor | `/mentor/masuk` | Tanggapi pengajuan, atur slot, edit profil, dan lihat ulasan |
| Admin | `/admin/masuk` | Verifikasi, pengguna, moderasi, transaksi, bobot, metrik, dan log |

Untuk mencoba sesi lintas peran, buka dua profil browser terpisah karena setiap profil browser memakai satu cookie pengguna. Masuk sebagai **Mahasiswa Demo** dan ajukan sesi dengan **Alya Putri**. Di profil browser kedua, masuk sebagai **Mentor Demo** untuk menerima, menolak, atau mengusulkan jadwal baru. Setelah selesai, kembali ke **Riwayat** pada akun mahasiswa untuk memberi penilaian. Mentor contoh lain yang tidak memiliki akun menyediakan respons simulasi di layar mahasiswa.

Untuk mencoba verifikasi, daftar di `/mentor/daftar` dengan alamat kampus contoh dan dokumen contoh. Gunakan akun admin di profil browser terpisah untuk membuka antrean dan mengambil keputusan. Kembali ke halaman verifikasi mentor dan pilih **Periksa status**. Mentor yang disetujui dapat mengatur ketersediaan mingguan.

## Seed admin dan mode produksi

1. Salin `.env.example` ke `.env` dan isi `STUDYMATE_ADMIN_EMAIL` serta `STUDYMATE_ADMIN_PASSWORD`. Kata sandi minimal 12 karakter dan maksimal 72 byte.
2. Saat server berhenti, jalankan `npm run seed:admin` untuk membuat admin pada penyimpanan produksi. Gunakan `npm run seed:admin -- --dev` untuk penyimpanan development. Seed tidak menimpa akun yang sudah dibuat.
3. Untuk menjalankan hasil build, jalankan `npm run build` lalu `npm start` dengan `NODE_ENV=production` atau tanpa variabel tersebut. Server mendengarkan di `127.0.0.1:8787` secara default dan menyajikan antarmuka dari `dist`. Untuk akses nonlokal, sajikan lewat HTTPS karena cookie produksi memakai atribut Secure.

`API_PORT` mengatur port server. `STUDYMATE_SESSION_MINUTES` mengatur kedaluwarsa sesi, default 240 menit. Penyimpanan default adalah `.data/development.json` dan `.data/production.json`. Gunakan `STUDYMATE_DB_PATH` bila memerlukan lokasi lain. Simpan berkas data di luar direktori publik.

## Pengujian

```sh
npm test
npm run lint
npm run build
npx playwright install chromium
npm run test:browser
```

Tes browser memakai port 5180 dan API 8790 dengan berkas data sementara. Untuk menggunakan Google Chrome yang sudah terpasang, tetapkan `STUDYMATE_CHROME=1` saat menjalankan tes browser.

## Perilaku dan batas prototipe

- Endpoint di server memeriksa peran dari cookie sesi serta kepemilikan sesi, profil, atau umpan balik yang diminta. Login memakai bcrypt, batas percobaan per IP dan akun, serta penguncian 15 menit. Sesi dan pembatas percobaan tersimpan di memori dan kembali kosong ketika proses dimulai ulang. Penyimpanan berbasis berkas ini ditujukan untuk satu proses server.
- Akun dan hash dari Tahap 1 yang tersimpan di browser tidak dimigrasi. Pendaftaran memeriksa format email kampus. Admin meninjau bukti mentor secara manual. Gunakan alamat dan berkas contoh untuk pengujian.
- Parser kata kunci berjalan lokal tanpa API key. Server menghitung skor dari mentor yang disetujui, jadwal, level, prodi, dan rating, lalu menyimpan jawaban atas rekomendasi. Admin dapat mengubah bobot total 100 poin. Katalog mentor dan rekan contoh bawaan tersedia di development.
- Dashboard admin menghitung aktivitas yang tercatat. Pengguna kembali berarti masuk pada hari WIB berbeda. Metrik sesi, rating, dan relevansi mengecualikan pasangan yang melibatkan akun atau katalog demo. Nilai tanpa data tampil sebagai 0 dengan jumlah respons jika tersedia.
- Kuesioner muncul setelah pendaftaran, pencarian yang menghasilkan rekomendasi, dan pengajuan sesi. Harga Rp20.000 per bulan adalah asumsi uji. Upgrade dicatat sebagai permintaan, dan status pembayaran dikelola manual oleh admin.