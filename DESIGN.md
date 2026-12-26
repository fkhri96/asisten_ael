# DESIGN.md — Sistem Desain & Konsep UI/UX RingkasAI

Dokumen ini menjadi panduan visual, komponen antarmuka, dan konsep interaksi untuk aplikasi **RingkasAI**. Gaya desain mengadaptasi antarmuka *conversational AI* modern ala **Gemini (Dark Mode First)** yang bersih, fokus pada konten, dan nyaman digunakan berlama-lama di desktop maupun mobile.

---

## 1. Filosofi Desain

* **Content-First & Minimalis:** Menghilangkan elemen dekoratif yang tidak perlu agar pengguna fokus pada materi yang diringkas dan percakapan dengan AI.
* **Dark Mode Native:** Menggunakan gradasi abu-abu arang (*charcoal*) yang lembut di mata, bukan hitam pekat (`#000000`), untuk menciptakan kedalaman (*depth*) antar panel.
* **Satu Input untuk Semua (Unified Prompt Bar):** Pengguna tidak perlu berpindah halaman untuk meringkas teks, mengunggah PDF, merekam suara, atau bertanya ke AI—semuanya terpusat di satu bilah input melayang di bagian bawah layar.

---

## 2. Sistem Warna (Color Palette)

Gunakan token warna berikut pada konfigurasi CSS atau `tailwind.config.ts`:

| Peran (Token) | Hex Code | Penggunaan |
| :--- | :--- | :--- |
| **Canvas / Background Utama** | `#131314` | Latar belakang area chat dan workspace utama |
| **Surface / Sidebar & Input** | `#1E1F20` | Latar belakang sidebar kiri dan kotak prompt melayang |
| **Surface Hover / Active Pill** | `#282A2C` | State *hover* pada menu sidebar atau item riwayat aktif |
| **Border Halus** | `#333537` | Garis pemisah tipis pada kartu, tabel, atau batas modal |
| **Teks Utama (Primary)** | `#E3E3E3` | Teks pesan, judul, dan isi ringkasan |
| **Teks Sekunder (Muted)** | `#9AA0A6` | Label kategori, placeholder input, dan teks disclaimer |
| **Aksen Utama (Brand Blue)** | `#3B82F6` / `#4285F4` | Tombol kirim (`↑`), tautan aktif, dan indikator status |
| **Aksen Hover** | `#60A5FA` | State *hover* pada tombol aksi utama |

---

## 3. Tipografi & Spasi

* **Font Utama (UI & Chat):** `Inter`, `Plus Jakarta Sans`, atau sistem sans-serif (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto`).
* **Font Kode (Code Block):** `JetBrains Mono` atau `Fira Code`.
* **Skala Teks:**
  * Judul Sapaan / Hero: `28px–32px` (SemiBold)
  * Judul Bagian Ringkasan (`H2`): `18px–20px` (Bold)
  * Teks Chat & Paragraf: `15px–16px` (`line-height: 1.65`) agar nyaman dibaca.
  * Label Sidebar & Meta: `13px–14px`
  * Disclaimer Bawah: `11px–12px`
* **Radius Sudut (Border Radius):**
  * Floating Prompt Bar: `24px` (`rounded-3xl`)
  * Sidebar Active Item / Pill: `9999px` (`rounded-full`)
  * Kartu Ringkasan / Preview Dokumen: `16px` (`rounded-2xl`)

---

## 4. Struktur Layout (Desktop & Mobile)

### A. Tampilan Desktop (2 Kolom Utama)

1. **Sidebar Kiri (Lebar `260px`, bisa di-collapse ke `68px`):**

   * **Header Sidebar:** Logo **RingkasAI** (dengan ikon *sparkle*), tombol *Search* riwayat, dan tombol *Collapse Sidebar*.
   * **Aksi Utama:** Tombol `+ Ringkasan Baru` (memulai sesi baru).
   * **Menu Navigasi:** `Koleksi`, `Dokumen`, `Action Items`, `Folder / Notebook`.
   * **Daftar Riwayat (`Semua`):** Daftar percakapan/ringkasan terbaru. Item yang sedang dibuka ditandai dengan background *pill* (`#282A2C`) dan teks putih terang.
   * **Footer Sidebar:** Profil pengguna (Avatar inisial, Nama, badge `Free`/`Pro`) dan ikon Pengaturan (`⚙`).

2. **Area Kerja Utama (Main Stage — Fleksibel):**

   * **Top Bar Minimalis:** Judul sesi aktif di kiri (opsional) dan tombol aksi cepat di kanan (Ekspor PDF/Markdown, Hapus, Menu Titik Tiga).
   * **Scrollable Feed (Lebar maks `768px–840px`, rata tengah):** Menampilkan sumber yang diunggah, hasil ringkasan terstruktur, dan alur percakapan *Tanya AI*.
   * **Floating Prompt Bar (Sticky di bawah):** Melayang dengan gradasi halus di belakangnya agar teks yang di-scroll tidak bertabrakan secara kasar.

### B. Tampilan Mobile (`< 768px`)

* Sidebar kiri berubah menjadi **Slide-over Drawer** yang dibuka lewat ikon hamburger di pojok kiri atas.
* Area chat memenuhi 100% lebar layar dengan padding horizontal `16px`.
* Floating Prompt Bar tetap menempel rapi di bagian bawah layar dengan jarak aman (*safe-area*).

---

## 5. Spesifikasi Komponen "Floating Prompt Bar" (Ala Gemini)

Ini adalah komponen inti yang membuat pengalaman pengguna terasa identik dengan Gemini:

```text
+-----------------------------------------------------------------------+
|  Tanya apa saja atau tempel teks/link untuk diringkas...              |
|                                                                       |
|                                                                       |
|  (+)                           [ Mode: Poin Penting v ]   (🎤)  ( ↑ ) |
+-----------------------------------------------------------------------+
             RingkasAI adalah AI dan bisa melakukan kesalahan.
```

* **Area Input Teks:** `textarea` auto-resize (maksimal 5–6 baris sebelum muncul scroll internal).
* **Tombol `+` (Kiri Bawah):** Membuka menu *popover* untuk:
  * Upload File (`PDF`, `DOCX`, `TXT`)
  * Tempel Link Artikel / YouTube
  * Ambil dari Folder/Notebook
* **Chip Lampiran (Muncul di atas textarea jika ada file):** Menampilkan nama file (misal: `Materi_Kuliah.pdf`) dengan tombol `x` untuk menghapus sebelum dikirim.
* **Dropdown Mode (Kanan Bawah):** Menggantikan *model selector* agar pengguna bisa memilih gaya output secara instan:
  * `Poin Penting` (Default)
  * `TL;DR Singkat`
  * `Action Items`
  * `Mode Tanya Bebas`
* **Ikon Mikrofon (`🎤`):** Memulai fitur *Voice-to-Summary* atau dikte pertanyaan.
* **Tombol Kirim (`↑`):** Lingkaran berdiameter `36px` berwarna biru (`#3B82F6`) saat input terisi, dan berubah menjadi abu-abu redup saat input kosong. Saat AI sedang mengetik (*streaming*), tombol ini berubah menjadi ikon **Stop (`■`)**.

---

## 6. Konsep Interaksi "Tanya AI" (Contextual Chat)

Agar pengalaman bertanya terasa cerdas dan mulus seperti Gemini:

### A. Empty State (Saat Membuka Sesi Baru)

Sebelum pengguna mengetik apa pun, tampilkan sapaan personal di tengah layar beserta **Quick Action Chips** di bawah prompt bar:

* *"Halo, \[Nama\]. Apa yang mau diringkas hari ini?"*
* **Chips:** `[ 📄 Ringkas PDF ]` `[ 🔗 Ringkas Link/YouTube ]` `[ ✅ Buat Action Items ]` `[ 🎙️ Rekam Rapat ]`

### B. Alur Percakapan & Konteks Dokumen

1. **Pesan Pengguna:** Ditampilkan dalam gelembung (*bubble*) gelap halus (`#282A2C`) di sisi kanan, atau dengan kartu lampiran file jika pengguna mengunggah dokumen.
2. **Respons AI:** Ditampilkan **tanpa bubble** (langsung di atas canvas `#131314`) dengan ikon *sparkle* kecil di sebelah kiri, menggunakan format Markdown yang rapi (heading, bullet points, bold, tabel).
3. **Streaming Real-Time:** Teks muncul kata demi kata agar pengguna merasa aplikasi sangat responsif.
4. **Action Bar di Bawah Setiap Jawaban AI:**
   * `Salin (Copy)`
   * `Ubah jadi To-Do List`
   * `Ringkas Lebih Pendek`
   * `Ekspor ke PDF`
5. **Tanya Lanjutan (Follow-up):** Pengguna bisa langsung mengetik pertanyaan lanjutan di prompt bar (contoh: *"Buatkan 5 soal kuis dari poin nomor 2"* atau *"Jelaskan istilah teknis di paragraf pertama"*). Backend akan menyertakan konteks dokumen/ringkasan sebelumnya ke dalam riwayat pesan API.

---

## 7. Contoh Snippet Tailwind CSS (Floating Prompt Bar)

Referensi cepat untuk implementasi langsung di Next.js (`page.tsx`):

```tsx
<div className="w-full max-w-3xl mx-auto px-4 pb-4">
  <div className="bg-[#1E1F20] border border-[#333537] rounded-3xl p-3 shadow-lg focus-within:border-[#4285F4]/60 transition-colors">
    <textarea
      rows={2}
      placeholder="Tanya RingkasAI atau tempel teks/link di sini..."
      className="w-full bg-transparent text-[#E3E3E3] placeholder-[#9AA0A6] resize-none outline-none px-2 py-1 text-[15px]"
    />
    <div className="flex items-center justify-between mt-2 pt-1">
      {/* Kiri: Tombol Tambah Lampiran */}
      <button
        type="button"
        title="Unggah PDF, Dokumen, atau Link"
        className="w-9 h-9 rounded-full flex items-center justify-center text-[#E3E3E3] hover:bg-[#282A2C] transition"
      >
        +
      </button>

      {/* Kanan: Mode Selector, Mic, dan Tombol Kirim */}
      <div className="flex items-center gap-2">
        <select className="bg-transparent text-sm text-[#E3E3E3] hover:bg-[#282A2C] px-3 py-1.5 rounded-full outline-none cursor-pointer">
          <option className="bg-[#1E1F20]" value="bullets">Poin Penting</option>
          <option className="bg-[#1E1F20]" value="tldr">TL;DR</option>
          <option className="bg-[#1E1F20]" value="actions">Action Items</option>
          <option className="bg-[#1E1F20]" value="chat">Tanya Bebas</option>
        </select>

        <button
          type="button"
          title="Rekam Suara"
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#E3E3E3] hover:bg-[#282A2C] transition"
        >
          🎤
        </button>

        <button
          type="submit"
          title="Kirim"
          className="w-9 h-9 rounded-full bg-[#3B82F6] hover:bg-[#60A5FA] text-white flex items-center justify-center transition"
        >
          ↑
        </button>
      </div>
    </div>
  </div>
  <p className="text-center text-xs text-[#9AA0A6] mt-2">
    RingkasAI adalah AI dan bisa melakukan kesalahan. Periksa kembali informasi penting.
  </p>
</div>
```