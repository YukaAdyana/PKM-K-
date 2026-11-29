# STUDYMATE · Prototipe PKM-K 2026

STUDYMATE membantu mahasiswa Universitas Muhammadiyah Surakarta mencari mentor dan rekan belajar. Prototipe Tahap 1 memakai React, Vite, TypeScript, Tailwind CSS, React Router, dan ikon Lucide.

## Menjalankan di komputer

1. Gunakan Node.js 22.12+ atau versi aktif yang didukung oleh Vite.
2. Di folder proyek, jalankan `npm ci` lalu `npm run dev`.
3. Buka alamat Local yang tercetak di terminal. Pilih **Coba demo** untuk masuk dengan profil contoh. Untuk mencoba pendaftaran, gunakan alamat contoh seperti `tester@student.ums.ac.id` dan kata sandi khusus demo.

```sh
npm test
npm run lint
npm run build
```

## Alur demo

1. Daftar, setujui penggunaan data, lalu isi tiga langkah profil. Akses demo menyediakan profil yang sudah terisi.
2. Buka dasbor, pilih **Pakai contoh**, lalu **Pahami kebutuhan**. Periksa kriteria dan pilih **Cari rekomendasi**. Beri umpan balik Ya atau Tidak pada salah satu kartu.
3. Buka **Cari teman belajar** untuk mencoba filter mata kuliah, jadwal, serta lintas program studi bagi mentor atau rekan belajar.
4. Buka profil seseorang dan ajukan sesi pada tanggal dan jam yang akan datang. Di **Sesi saya**, coba simulasi terima atau tolak. Setelah diterima, tandai selesai dan beri penilaian.

## Cara pencocokan bekerja

- `src/domain.ts` memuat katalog contoh dan parser kata kunci. `src/service.ts` menyediakan antarmuka `NeedParser` untuk adapter endpoint server di tahap berikutnya. Mock dan fallback berjalan di browser tanpa API key atau pengiriman teks kebutuhan ke penyedia AI.
- `src/matching.ts` menyaring mentor terverifikasi serta mata kuliah dan format yang diminta. Fungsi murni menghitung skor dari mata kuliah (35), jadwal (25), tingkat kemampuan (15), prodi (10), dan rating (15). Nilai dinormalisasi berdasarkan kriteria yang tersedia. Jika skor sama, ID mentor menentukan urutan. Bobot ini sementara dan dapat diedit di konstanta `weights`.
- Topik dan urgensi ditampilkan untuk diperiksa pengguna. Skor memakai lima komponen berbobot di atas. Jumlah hasil dapat kurang dari tiga bila katalog memiliki sedikit kandidat yang memenuhi kriteria.
- Setiap rekomendasi yang ditampilkan dicatat dengan ID mentor dan skor. Jawaban Ya/Tidak memperbarui catatan tersebut. Profil, sesi, dan catatan dipisahkan per akun lokal.

## Batas prototipe

Email divalidasi berdasarkan format. Verifikasi kepemilikan email dan status mahasiswa membutuhkan integrasi kampus. Data dan hash PBKDF2 dengan salt tersimpan di browser, sedangkan status masuk tersimpan di tab. Pembatasan rute dan pemisahan data lokal mendukung simulasi. Penggunaan produksi membutuhkan backend dan penegakan akses di server.

Respons mentor, rating katalog, dan identitas mentor/rekan adalah contoh. Harga Premium Rp20.000 per bulan adalah asumsi uji harga. Tahap 2 mencakup forum, alur mentor, halaman paket dan pengajuan Premium, panel admin beserta metrik, kuesioner, transaksi manual, pengaturan bobot, serta endpoint LLM.