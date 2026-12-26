# Ael

Asisten yang meringkas teks, PDF, DOCX, TXT, artikel, video YouTube, dan rekaman suara, lalu bisa ditanyai tentang isinya.

## Membuka aplikasinya

Setelah persiapan di bawah selesai sekali, cukup ini setiap kali mau dipakai:

```powershell
npm run dev
```

Buka <http://localhost:3000>. Untuk mematikannya, tekan `Ctrl+C` di terminal.

## Persiapan pertama

### 1. Pasang paket dan buat file kunci

```powershell
npm install
```

Salin `.env.example` menjadi `.env.local` jika belum ada.

### 2. Supabase

1. Buat proyek di <https://supabase.com/dashboard>.
2. Dari **Project Settings**, salin alamat proyek ke `NEXT_PUBLIC_SUPABASE_URL` dan publishable key ke `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Jangan isi secret key di sini: nilai berawalan `NEXT_PUBLIC_` bisa dilihat semua pengunjung.
3. Buka **SQL Editor**, tempel seluruh isi [supabase/migrations/20261226000000_init.sql](supabase/migrations/20261226000000_init.sql), lalu jalankan satu kali. Isinya membuat tabel, aturan akses, kuota, dan tempat penyimpanan file.
4. Di **Authentication**, aktifkan **anonymous sign-ins** (mode tamu) dan **manual linking** (tamu menautkan Google).
5. Di **Authentication > URL Configuration**, isi Site URL `http://localhost:3000` dan tambahkan Redirect URL `http://localhost:3000/auth/callback`.

### 3. Login Google (boleh menyusul, mode tamu sudah cukup untuk mencoba)

1. Di Google Cloud Console, buat **OAuth client ID** jenis Web application.
2. Isi Authorized redirect URI dengan `https://<id-proyek>.supabase.co/auth/v1/callback`.
3. Tempel Client ID dan Client Secret di Supabase, bagian **Authentication > Providers > Google**.

### 4. Email kode OTP

Daftar akun, masuk dengan kode, lupa kata sandi, dan menyimpan riwayat tamu mengirim kode lewat email. Supabase hanya membuat kodenya. Yang mengirim adalah server Ael lewat Gmail, jadi batas email Supabase tidak berlaku dan SMTP di Supabase tidak perlu diisi.

Isi tiga baris ini di `.env.local`:

| Baris | Isi |
| --- | --- |
| `SMTP_USER` | alamat Gmail pengirim |
| `SMTP_PASSWORD` | sandi aplikasi 16 huruf dari <https://myaccount.google.com/apppasswords>, setelah **Verifikasi 2 Langkah** aktif. Kata sandi Gmail biasa tidak akan diterima |
| `SUPABASE_SECRET_KEY` | secret key (`sb_secret_...`) dari Supabase, **Project Settings > API Keys**. Salin lewat ikon **Copy API key**, karena teks yang terlihat disamarkan |

Secret key bisa membuka seluruh database. Simpan hanya di `.env.local`, jangan beri awalan `NEXT_PUBLIC_`, dan jangan dibagikan.

Batas kirimnya: jeda 60 detik dan 5 kode per jam untuk tiap email, 20 kode per jam untuk tiap jaringan, 400 email per hari. Gmail biasa sendiri berhenti di sekitar 500 per hari.

Untuk memakai layanan selain Gmail, isi juga `SMTP_HOST` dan `SMTP_PORT`.

### 5. Gemini

Buat kunci di <https://aistudio.google.com/apikey>, isi ke `GEMINI_API_KEY`, lalu jalankan ulang `npm run dev`.

Model bawaannya `gemini-3.5-flash-lite`. Model lain bisa dipilih lewat `GEMINI_MODEL`.

### 6. Panel admin

Panel ini memberi dan mencabut paket Pro. Pasang sekali:

1. Isi `ADMIN_EMAILS` di `.env.local` dengan email akun Ael-mu. Beberapa email dipisah koma.
2. Buka **SQL Editor** di Supabase, lalu jalankan isi [supabase/migrations/20261226010000_panel_admin.sql](supabase/migrations/20261226010000_panel_admin.sql). Isinya mengizinkan server Ael membaca nama dan paket, dan mengubah paket.

Setelah itu, masuk dengan email tadi dan buka **Pengaturan > Panel admin**, atau langsung ke `/cihuycicakdidinding`. Akun lain tidak melihat tombolnya, dan `/cihuycicakdidinding` bagi mereka adalah halaman yang tidak ada. Yang diperiksa server adalah email akunnya, bukan tombolnya.

Panel ini memakai `SUPABASE_SECRET_KEY` dari langkah 4.

## Kalau ada masalah

| Yang terlihat | Penyebab dan solusinya |
| --- | --- |
| Halaman "Ael belum dikonfigurasi" | Nilai Supabase di `.env.local` kosong, atau server belum dijalankan ulang |
| "Mode tamu belum diaktifkan" | Aktifkan anonymous sign-ins (langkah 2.4) |
| "Tabel database belum dibuat" atau "Profil belum terbentuk" | Migrasi SQL belum dijalankan (langkah 2.3). Jalankan, lalu muat ulang halaman |
| "Kunci Gemini ditolak" | `GEMINI_API_KEY` salah |
| "GEMINI_API_KEY belum diisi" | Isi kuncinya, lalu jalankan ulang server |
| "Pengirim email belum diisi" atau "SUPABASE_SECRET_KEY belum diisi" | Lengkapi tiga baris di langkah 4 |
| "Supabase menolak SUPABASE_SECRET_KEY" | Kuncinya tersalin sebagian, atau tertukar dengan publishable key. Salin ulang lewat ikon **Copy API key** |
| "Gmail menolak sandi aplikasinya" | `SMTP_PASSWORD` salah atau sudah dihapus di Google. Buat sandi aplikasi baru |
| "Login Google belum diaktifkan" | Selesaikan langkah 3, atau pakai mode tamu dulu |
| Login Google kembali dengan "Proses masuk tidak selesai" | Alamat callback di langkah 2.5 atau 3.2 belum cocok |

## Paket Free dan Pro

| | Free | Pro |
| --- | --- | --- |
| Ringkasan | 5 per hari, terisi lagi pukul 00.00 WIB | Tanpa batas |
| Ukuran file | 5 MB | 50 MB |
| Rekaman | 10 menit | Tanpa batas durasi, ukuran tetap maksimal 50 MB |

Pembayaran belum ada. Pro diberikan lewat [panel admin](#6-panel-admin). Penggunanya melihat perubahan setelah memuat ulang halaman.

Yang perlu diketahui:

- Tanya Bebas dan "Ringkas Lebih Pendek" tidak memotong jatah dan belum dibatasi, padahal tetap memakai kuota Gemini milikmu.
- Jatah terpotong saat Gemini mulai menjawab. Jawaban yang putus di tengah tetap dihitung satu.
- Setiap tamu baru mendapat jatah baru. Sebelum dibuka untuk umum, aktifkan CAPTCHA di Supabase dan pasang batas biaya di Google.
- Akun tamu menumpuk di database. Untuk menghapus yang lebih tua dari 30 hari beserta riwayatnya:

  ```sql
  delete from auth.users
  where is_anonymous is true and created_at < now() - interval '30 days';
  ```

  File unggahan mereka tetap tersimpan dan perlu dihapus dari bucket `sources` di dashboard.

## Memasang di Vercel

1. Impor proyeknya, lalu isi semua variabel yang ada di `.env.local`.
2. Tambahkan `https://<domainmu>/auth/callback` ke Redirect URL di Supabase, dan ganti Site URL ke domain itu.
3. Batas kirim email dan kode "simpan riwayat tamu" dicatat di memori server. Di Vercel tiap instans mencatat sendiri, jadi pindahkan catatannya ke database sebelum dibuka untuk umum.
4. Ringkasan panjang memakai fungsi sampai 300 detik. Pastikan paket Vercel-mu mengizinkannya.

## Struktur

```
src/app/selamat-datang   halaman sambutan untuk yang belum masuk
src/app/(akun)           masuk, masuk dengan kode, daftar, lupa kata sandi, kata sandi baru
src/app/(app)            halaman: beranda, percakapan, koleksi, dokumen, action items, folder, panel admin
src/app/api              extract (baca sumber), generate (jawaban mengalir), todo (daftar tugas), otp (kode email), admin (paket Pro)
src/components           tampilan dan logika di browser
src/lib/server           Gemini, pembaca file dan tautan, prompt, pengirim email
supabase/migrations      skema database, aturan akses, kuota
```
