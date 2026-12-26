# Ael

Asisten yang meringkas teks, PDF, DOCX, TXT, artikel, video YouTube, dan rekaman suara, lalu bisa ditanyai tentang isinya. Dibuat dari PRD RingkasAI, tampilannya mengikuti [DESIGN.md](DESIGN.md).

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
2. Dari **Project Settings**, salin alamat proyek ke `NEXT_PUBLIC_SUPABASE_URL` dan publishable key ke `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Jangan pakai secret key: nilai berawalan `NEXT_PUBLIC_` bisa dilihat semua pengunjung.
3. Buka **SQL Editor**, tempel seluruh isi [supabase/migrations/20261226000000_init.sql](supabase/migrations/20261226000000_init.sql), lalu jalankan satu kali. Isinya membuat tabel, aturan akses, kuota, dan tempat penyimpanan file.
4. Di **Authentication**, aktifkan **anonymous sign-ins** (mode tamu) dan **manual linking** (tamu menautkan Google).
5. Di **Authentication > URL Configuration**, isi Site URL `http://localhost:3000` dan tambahkan Redirect URL `http://localhost:3000/auth/callback`.

### 3. Login Google (boleh menyusul, mode tamu sudah cukup untuk mencoba)

1. Di Google Cloud Console, buat **OAuth client ID** jenis Web application.
2. Isi Authorized redirect URI dengan `https://<id-proyek>.supabase.co/auth/v1/callback`.
3. Tempel Client ID dan Client Secret di Supabase, bagian **Authentication > Providers > Google**.

### 4. Gemini

Buat kunci di <https://aistudio.google.com/apikey>, isi ke `GEMINI_API_KEY`, lalu jalankan ulang `npm run dev`.

Model bawaannya `gemini-3.5-flash-lite`, karena `gemini-2.5-flash` yang disebut PRD sudah dihentikan. Model lain bisa dipilih lewat `GEMINI_MODEL`.

## Kalau ada masalah

| Yang terlihat | Penyebab dan solusinya |
| --- | --- |
| Halaman "Ael belum dikonfigurasi" | Nilai Supabase di `.env.local` kosong, atau server belum dijalankan ulang |
| "Mode tamu belum diaktifkan" | Aktifkan anonymous sign-ins (langkah 2.4) |
| "Tabel database belum dibuat" atau "Profil belum terbentuk" | Migrasi SQL belum dijalankan (langkah 2.3). Jalankan, lalu muat ulang halaman |
| "Kunci Gemini ditolak" | `GEMINI_API_KEY` salah |
| "GEMINI_API_KEY belum diisi" | Isi kuncinya, lalu jalankan ulang server |
| "Login Google belum diaktifkan" | Selesaikan langkah 3, atau pakai mode tamu dulu |
| Login Google kembali dengan "Proses masuk tidak selesai" | Alamat callback di langkah 2.5 atau 3.2 belum cocok |

## Paket Free dan Pro

| | Free | Pro |
| --- | --- | --- |
| Ringkasan | 5 per hari, terisi lagi pukul 00.00 WIB | Tanpa batas |
| Ukuran file | 5 MB | 50 MB |
| Rekaman | 10 menit | Tanpa batas durasi, ukuran tetap maksimal 50 MB |

Pembayaran belum ada. Untuk menjadikan seseorang Pro, jalankan ini di SQL Editor dengan email yang sesuai:

```sql
update public.profiles set plan = 'pro'
where id = (select id from auth.users where email = 'email@example.com');
```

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

1. Impor proyeknya, lalu isi tiga variabel yang sama dengan `.env.local`.
2. Tambahkan `https://<domainmu>/auth/callback` ke Redirect URL di Supabase, dan ganti Site URL ke domain itu.
3. Ringkasan panjang memakai fungsi sampai 300 detik. Pastikan paket Vercel-mu mengizinkannya.

## Struktur

```
src/app/(app)        halaman: beranda, percakapan, koleksi, dokumen, action items, folder
src/app/api          extract (baca sumber), generate (jawaban mengalir), todo (daftar tugas)
src/components       tampilan dan logika di browser
src/lib/server       Gemini, pembaca file dan tautan, prompt
supabase/migrations  skema database, aturan akses, kuota
```

## Alasan desain

| Keputusan | Alasan |
| --- | --- |
| Kotak chat di tengah, tanpa split-screen | PRD dan DESIGN.md berbeda di sini. DESIGN.md yang diikuti karena lebih rinci |
| Gelap sebagai bawaan, terang tersedia | Permintaan DESIGN.md. Tema bisa diganti di Pengaturan |
| Logo A putih di lingkaran hitam | Inisial Ael, dengan warna yang diminta pemilik aplikasi |
| Ikon garis untuk setiap mode | Bentuknya menggambarkan hasilnya: daftar, satu paragraf, kotak centang |
| Plus Jakarta Sans | Pilihan yang ditawarkan DESIGN.md, dan huruf ini lahir di Jakarta |
| Biru hanya di tautan, status aktif, dan tombol kirim | Supaya aksi utama langsung terlihat |
| Gerakan hanya saat disentuh atau membuka menu | Aplikasi untuk membaca, jadi isinya tidak boleh terganggu |
