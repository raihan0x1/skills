# Panduan Lengkap Hanster Suite (14 Skill)

[← Kembali ke README (English)](../README.md) · [Cara Install](../README.md#install) · [Opsi Install](./installation.md)

Hanster Suite adalah kumpulan 14 **skill** (paket instruksi kerja untuk agen AI) supaya proses ngoding dengan AI tetap rapi, terukur, dan aman. Alurnya dibagi menjadi 6 tahap kerja: **Plan → Design → Build → Test → Deploy → Maintain**, ditambah 2 skill yang bisa dipakai kapan saja.

Panduan ini ditulis dengan bahasa santai tapi rapi, tanpa tumpukan istilah rumit. Setiap istilah teknis dijelaskan singkat saat pertama kali muncul.

## Alur Kerja 14 Skill

```mermaid
flowchart TB
    subgraph ANY["Kapan Saja — meja depan & setup repo"]
        ask(["/ask-hanster<br/>pemandu & jalankan alur"])
        setup(["/setup-hanster<br/>setup sekali per repo"])
    end

    subgraph S1["1. Plan (Rencana)"]
        xray["xray<br/>baca kode & riwayat"]
        compass(["/compass<br/>wawancara keputusan"])
        slice(["/slice<br/>spec & potongan tugas"])
    end

    subgraph S2["2. Design (Rancang)"]
        blueprint["blueprint<br/>bentuk kode & modul"]
        recast["recast<br/>tampilan UI & mockup"]
    end

    subgraph S3["3. Build (Bangun)"]
        forge["forge<br/>tulis fitur bertahap"]
        repro["repro<br/>cari bug & ukur cepat"]
    end

    subgraph S4["4. Test (Uji)"]
        prove["prove<br/>buktikan di app asli"]
        verdict["verdict<br/>review kode independen"]
    end

    subgraph S5["5. Deploy (Rilis)"]
        launch(["/launch<br/>PR, rilis & rollback"])
    end

    subgraph S6["6. Maintain (Rawat)"]
        checkup(["/checkup<br/>cek kesehatan repo"])
        evolve(["/evolve<br/>ubah salah jadi aturan"])
    end

    ask -. "arahkan tahap mana saja" .-> xray
    xray --> compass --> slice
    xray -. "bug atau lambat" .-> repro
    slice --> blueprint & recast
    blueprint & recast --> forge
    forge & repro --> prove & verdict
    prove & verdict --> launch
    launch --> checkup & evolve
    checkup -. "temuan terpilih balik ke Plan" .-> compass

    classDef userTyped fill:#1d4ed8,stroke:#60a5fa,stroke-width:2px,color:#ffffff
    classDef agentAuto fill:#0f766e,stroke:#5eead4,stroke-width:1.5px,color:#ffffff
    classDef stageBox fill:transparent,stroke:#8b949e,stroke-width:1.2px,stroke-dasharray:4 3

    class ask,setup,compass,slice,launch,checkup,evolve userTyped
    class xray,blueprint,recast,forge,repro,prove,verdict agentAuto
    class ANY,S1,S2,S3,S4,S5,S6 stageBox
```

### Cara membaca tanda `/`

- **Kapsul biru dengan `/` (7 skill manual):** Harus kamu ketik sendiri supaya jalan (`/nama` di Claude Code dan Antigravity, `$nama` di Codex, atau panggil lewat tool `skill` di OpenCode). Sebelum dipanggil, skill ini tidak memakan kuota konteks obrolan (`disable-model-invocation: true`).
- **Kotak hijau toska tanpa `/` (7 skill pekerja):** Bisa kamu panggil langsung, dan agen juga boleh memakainya sendiri saat tugasmu cocok.

| Tahap | Skill | Cara jalan |
| --- | --- | --- |
| **Kapan Saja** | [`/ask-hanster`](#ask-hanster), [`/setup-hanster`](#setup-hanster) | Kamu ketik sendiri |
| **1. Plan** | [`xray`](#xray), [`/compass`](#compass), [`/slice`](#slice) | `xray` otomatis/manual; 2 lainnya kamu ketik |
| **2. Design** | [`blueprint`](#blueprint) *(kode)*, [`recast`](#recast) *(UI)* | Bisa otomatis atau kamu panggil |
| **3. Build** | [`forge`](#forge), [`repro`](#repro) | Bisa otomatis atau kamu panggil |
| **4. Test** | [`prove`](#prove), [`verdict`](#verdict) | Bisa otomatis atau kamu panggil |
| **5. Deploy** | [`/launch`](#launch) | Kamu ketik sendiri |
| **6. Maintain** | [`/checkup`](#checkup), [`/evolve`](#evolve) | Kamu ketik sendiri |

---

## Penjelasan Semua 14 Skill

### Kapan Saja

#### `/ask-hanster`

**Buat apa:** Meja depan sekaligus mentor yang memandu semua tahap kerja. Bisa dipakai untuk tanya saran, menjalankan tugas campur-campur secara berurutan, atau menilai tautan skill dari luar.

**Kapan dipakai:** Pakai saat kamu bingung harus mulai dari mana, punya beberapa permintaan sekaligus, atau mau cek apakah skill dari GitHub lain layak dipakai. Kalau kamu sudah hafal skill yang dituju (atau cuma ubah 1 baris kode), langsung saja tanpa `/ask-hanster`.

**Hasil akhirnya:** Saran tahap + 1 contoh prompt siap salin (tanpa mengubah file), atau eksekusi bertahap yang berhenti hanya di 3 **Stop Point** (titik berhenti wajib untuk minta izin kamu: setelah rencana disepakati, sebelum push/rilis, dan sebelum aksi yang tidak bisa dibatalkan), atau vonis `Skip`, `Absorb idea`, atau `Keep as Tool Skill`.

> **Contoh prompt:** `/ask-hanster Benerin bug kupon checkout, tambah ekspor faktur CSV, lalu cek apa yang bermasalah di repo ini.`
> **Yang terjadi selanjutnya:** Agen memecah ketiga tugas jadi daftar berurutan, menjelaskan singkat kenapa mulai dari situ, langsung mengerjakan langkah pertama, dan hanya berhenti di Stop Point.

[Instruksi skill](../skills/ask-hanster/SKILL.md)

#### `/setup-hanster`

**Buat apa:** Setup sekali per **repo** (folder proyek kode) untuk mendeteksi bahasa/framework (TypeScript/React, Python, Postgres/Supabase, Rust), mengecek apakah ada tampilan antarmuka (UI), mencatat perintah tes, dan merapikan file setup agen pihak ketiga yang lama. Pengaturan global di komputermu tidak disentuh.

**Kapan dipakai:** Jalankan sekali di dalam proyek baru atau proyek yang sudah penuh file aturan lama (`.impeccable/`, `skills-lock.json`, `.agents/skills/*` pihak ketiga lokal — sambil menjaga harness `verify-*` milik Hanster — `docs/agents/*` lama, atau `CLAUDE.md` yang dobel). Untuk memperbaiki aturan setelah proyek berjalan, pakai `/evolve`.

**Hasil akhirnya:** Satu daftar persetujuan dulu sebelum apa pun diubah. Setelah kamu setuju, file lama di-backup di luar repo lalu dibuatkan **Project Blueprint** (peta proyek rapi: `AGENTS.md`, `CODING_STANDARDS.md`, dan bila cocok `CONSTRAINTS.md`, `DESIGN.md`, serta `docs/agents/tracker.md`).

> **Contoh prompt:** `/setup-hanster Setup repo toko buku ini, tapi pertahankan CODING_STANDARDS.md yang sudah ada.`
> **Yang terjadi selanjutnya:** Agen mengecek isi repo diam-diam, lalu menampilkan checklist persetujuan lengkap sebelum mem-backup atau menulis file apa pun.

[Instruksi skill](../skills/setup-hanster/SKILL.md)

---

### 1. Plan (Rencana)

#### `xray`

**Buat apa:** Membaca dan menjelaskan cara kerja kode, melacak sejarah alasan di balik suatu perubahan lewat catatan Git, mengecek dokumentasi resmi pustaka kode, serta menjelaskan sistem rumit dengan bahasa sederhana dan diagram bertahap. Sifatnya murni baca saja (tidak mengubah file).

**Kapan dipakai:** Pakai sebelum menyentuh kode yang belum kamu kenal, saat tanya "bagian ini kerjanya gimana?", "kenapa dulu dibikin begini?", atau "kode baru cocoknya ditaruh di mana?". Kalau ingin audit bug seisi repo, pakai `/checkup`; kalau ingin melacak bug yang sedang terjadi, pakai `repro`.

**Hasil akhirnya:** Jawaban langsung 1–3 kalimat disertai lokasi baris kode (`file:line`), pemisahan jelas antara fakta tercatat, dugaan, dan hal yang tidak tertulis, plus daftar bagian kode yang perlu hati-hati kalau mau diubah.

> **Contoh prompt:** `Pakai xray untuk jelaskan cara hitung pajak faktur dan kenapa tarif pajak disimpan per item.`
> **Yang terjadi selanjutnya:** Agen melacak alur pemanggilan kode, membuka riwayat `git log` dan catatan keputusan, lalu merangkum aturan penting yang tidak boleh rusak saat diedit.

[Instruksi skill](../skills/xray/SKILL.md)

#### `/compass`

**Buat apa:** Mengubah ide yang masih kabur menjadi keputusan yang sama-sama jelas sebelum menulis kode. Kekuatan utamanya adalah wawancara keputusan tanpa kompromi: agen membaca repo dulu, lalu memberondong pertanyaan bernomor (masing-masing disertai saran jawaban) sebanyak ronde yang dibutuhkan sampai semua keputusan dan kasus pinggiran beres.

**Kapan dipakai:** Pakai sebelum membuat fitur baru atau perubahan besar yang detailnya belum matang. Kalau semua keputusan sudah sepakat dan tinggal ditulis jadi daftar tugas, langsung ke `/slice`. Kalau hanya poles tampilan, pakai `recast`.

**Hasil akhirnya:** Ringkasan lengkap semua keputusan yang disepakati beserta batasan yang tidak dikerjakan (plus daftar **What I need from you** lengkap dengan opsi gratis/lokal jika ada prasyarat eksternal seperti API key, akun, layanan, atau keputusan manual), istilah proyek yang dicatat langsung ke `GLOSSARY.md` (kamus istilah proyek), **ADR** (*Architecture Decision Record*, catatan alasan keputusan teknis besar yang sulit dibalik), atau **Decision Map** (peta keputusan lintas sesi untuk proyek sangat besar) — tanpa mengedit kode aplikasi.

> **Contoh prompt:** `/compass Kita mau tambah langganan per kursi tim di aplikasi faktur, belum yakin aturan upgrade di tengah bulan.`
> **Yang terjadi selanjutnya:** Agen membaca kode tagihan yang ada dulu, lalu menguji semua keputusan lewat pertanyaan bernomor ronde demi ronde hingga tidak ada cabang keputusan yang tersisa.

[Instruksi skill](../skills/compass/SKILL.md)

#### `/slice`

**Buat apa:** Mengubah hasil keputusan yang sudah sepakat menjadi **spec** (dokumen spesifikasi ringkas) dan **vertical slice** (potongan tugas tipis yang sudah jalan utuh dari ujung ke ujung, seukuran satu sesi obrolan baru).

**Kapan dipakai:** Jalankan tepat setelah `/compass` (sebaiknya di obrolan yang sama agar konteksnya utuh) untuk fitur bertahap atau migrasi yang berisiko. Kalau keputusan belum bulat, balik ke `/compass`. Kalau masih bingung memilih bentuk modul kode, pakai `blueprint`.

**Hasil akhirnya:** Kesepakatan **seam** (titik sambungan kode tempat tes dijalankan), spec ringkas lengkap dengan 5 contoh input gagal yang sering terjadi, lalu setelah kamu setuju, daftar tiket berurutan lengkap dengan penanda `Blocked by:` dan prasyarat pengguna per slice di tracker proyek atau folder lokal `.scratch/<fitur>/`.

> **Contoh prompt:** `/slice Ubah keputusan langganan tim tadi jadi spec dan potongan tugas di .scratch/seat-billing.`
> **Yang terjadi selanjutnya:** Agen mengusulkan 1–2 titik tes, menyusun spec serta urutan potongan tugas (risiko terbesar ditaruh pertama), lalu menunggu persetujuanmu sebelum menulis file.

[Instruksi skill](../skills/slice/SKILL.md)

---

### 2. Design (Rancang)

#### `blueprint`

**Buat apa:** Merancang struktur kode sebelum masuk ke implementasi: menentukan bentuk data dulu agar kondisi tidak valid mustahil terjadi, membuat modul dengan antarmuka kecil yang rapi, membandingkan 2–3 rancangan berbeda saat keputusan mahal untuk diubah, serta membuat prototipe logika buangan bila mencoba langsung lebih jelas daripada berdebat.

**Kapan dipakai:** Pakai saat kode baru menyentuh banyak modul, memakai data bersama, atau berisiko sulit dibongkar nanti. Untuk urusan tampilan antarmuka (UI/UX) dan mockup halaman, pakai `recast`. Untuk edit kecil di satu file, lewati saja.

**Hasil akhirnya:** Bentuk data inti, kerangka antarmuka (tipe dan aturan), perbandingan opsi yang ditolak, kandidat ADR bila perlu, dan opsional prototipe terpisah di cabang `prototype/<nama>` — lalu berhenti menunggu izinmu sebelum lanjut ke `/slice` atau `forge`.

> **Contoh prompt:** `Pakai blueprint untuk rancang modul antrean notifikasi yang mendukung email dan webhook.`
> **Yang terjadi selanjutnya:** Agen memeriksa pemanggil kode yang ada, membandingkan 2–3 desain antarmuka berbeda, merekomendasikan satu bentuk paling bersih, lalu menunggu persetujuanmu.

[Instruksi skill](../skills/blueprint/SKILL.md)

#### `recast`

**Buat apa:** Mengurus kualitas UI dan tampilan dari awal sampai akhir: audit langsung di browser, arah visual orisinal (kalau kamu kasih URL/HTML referensi, agen membukanya langsung di browser), wawancara satu keputusan per giliran, rencana poles, implementasi sekali jalan, dan **QA** (*Quality Assurance*, pengecekan kualitas langsung).

**Kapan dipakai:** Pakai untuk audit tampilan, poles antarmuka, desain ulang halaman, landing page, perbaikan mode gelap/aksesibilitas, atau prototipe HTML interaktif. Untuk arsitektur kode belakang layar pakai `blueprint`, dan untuk uji endpoint non-UI pakai `prove`.

**Hasil akhirnya:** Temuan berbasis bukti, lalu kamu memilih **Polish only** (poles tanpa ubah tata letak), **Design First** (mockup HTML offline di `.recast/mockups/` lengkap dengan font lokal untuk kamu coba dan revisi dulu), atau **Direct Code** (langsung ke kode asli). Setiap jalur ditutup dengan QA langsung berisi vonis `PASS`, `FAIL`, `BLOCKED`, atau `UNVERIFIED`.

> **Contoh prompt:** `Pakai recast untuk audit halaman Pesanan di mode gelap, tes tombol Escape dan Enter pada menu jumlah baris, laporkan temuan saja.`
> **Yang terjadi selanjutnya:** Agen menjalankan pengecekan DOM dan keyboard langsung, merangkum bug beserta bukti dan cara tesnya, lalu berhenti tanpa mengedit kode aplikasi.

[Instruksi skill](../skills/recast/SKILL.md)

---

### 3. Build (Bangun)

#### `forge`

**Buat apa:** Membangun fitur, potongan tugas, atau perbaikan struktur kode dengan prinsip perubahan paling kecil yang tuntas (pakai ulang fungsi yang sudah ada di repo dulu), ditambah **TDD** (*Test-Driven Development*: bikin tes gagal dulu, baru tulis kode seminimal mungkin sampai tes lolos). Untuk spec banyak tiket, bisa menjalankan beberapa tugas sejajar di **worktree** (folder cabang Git terpisah).

**Kapan dipakai:** Pakai saat arah dan spesifikasi sudah jelas dan waktunya menulis kode produksi. Kalau sedang melacak bug atau membenahi performa lambat, pakai `repro`. Kalau fokusnya desain dan poles UI, pakai `recast`.

**Hasil akhirnya:** Kode seminimal mungkin dengan semua pemanggil dan tes ikut diperbarui, tes perilaku yang sudah terbukti gagal lalu lolos, pembersihan sisa file template bila ada, hasil penuh lint/typecheck/tes, serta ringkasan status `proven` dan catatan `shortcut:` (jalan pintas sementara yang sengaja dicatat) bila ada.

> **Contoh prompt:** `Pakai forge untuk kerjakan potongan tugas 01 langganan tim dengan tes di seam layanan tagihan.`
> **Yang terjadi selanjutnya:** Agen mengecek fungsi yang sudah ada, menulis satu tes gagal dulu, membangun kode paling ringkas sampai lolos, menjalankan semua cek proyek, lalu mengarahkan ke `prove` dan `verdict`.

[Instruksi skill](../skills/forge/SKILL.md)

#### `repro`

**Buat apa:** Mencari bug dan menganalisis masalah kecepatan berbasis bukti nyata, bukan tebak-tebakan. Agen wajib membuat perintah reproduksi yang cepat dan jelas gagal dulu sebelum menebak penyebab, berhenti untuk menguji ulang asumsi setelah 2 perbaikan gagal, membenahi akar masalah di semua tempat serupa, dan mengukur optimasi kecepatan lewat **benchmark** (uji ukur berulang minimal 5 putaran A/B dengan nilai tengah dan rentang).

**Kapan dipakai:** Pakai untuk bug apa saja, tes yang kadang lolos kadang gagal, fitur yang tadinya jalan lalu rusak, atau proses yang terasa lambat. Untuk fitur baru pakai `forge`; untuk sekadar membaca kode pakai `xray`.

**Hasil akhirnya:** Perintah reproduksi paling ringkas (data rahasia otomatis disensor), perbaikan di akar masalah beserta pemanggil sejenis, tes regresi yang terbukti gagal tanpa perbaikan (atau angka benchmark tervalidasi), log `[DEBUG-` bersih total, dan bukti sebelum/sesudah.

> **Contoh prompt:** `Pakai repro untuk cari kenapa ekspor faktur CSV menghilangkan baris kalau nama pelanggan punya koma.`
> **Yang terjadi selanjutnya:** Agen membuat tes kecil yang langsung gagal, menemukan titik awal error, membenahi semua jalur CSV serupa, membuktikan tes menangkap bug-nya, lalu melaporkan hasil sebelum dan sesudah.

[Instruksi skill](../skills/repro/SKILL.md)

---

### 4. Test (Uji)

#### `prove`

**Buat apa:** Membuktikan perubahan benar-benar jalan di aplikasi asli (CLI, server API/database lokal, atau browser) sebelum bilang selesai. Juga mengecek **diff** (daftar baris yang berubah) untuk menambal celah tes kasus batas, memastikan tes baru benar-benar bisa gagal kalau kode rusak, dan bisa membuatkan skrip pengecekan lokal `verify-<app>` bila repo belum punya.

**Kapan dipakai:** Jalankan setelah selesai ngoding atau memperbaiki bug, sebelum buka PR. Pasangkan dengan `verdict` untuk review kode, dan serahkan pemeriksaan visual/aksesibilitas UI mendalam ke `recast`.

**Hasil akhirnya:** Output segar setelah edit terakhir yang dipetakan ke setiap syarat tugas — masing-masing diberi label jujur `proven` (terbukti), `failed` (gagal), `blocked` (terhambat prasyarat), atau `unverified` (belum dijalankan) — plus perbaikan celah tes atau skrip `.agents/skills/verify-<app>/SKILL.md` yang sudah dites jalan.

> **Contoh prompt:** `Pakai prove untuk buktikan endpoint ekspor CSV di server lokal yang menyala dan cek apakah tes baru masih bolong.`
> **Yang terjadi selanjutnya:** Agen menyalakan server sementara dengan pembersihan otomatis, mengetes input batas dan status error HTTP, menguji ketajaman tes baru, lalu melaporkan status `proven`.

[Instruksi skill](../skills/prove/SKILL.md)

#### `verdict`

**Buat apa:** Review kode independen yang murni baca saja terhadap satu diff, cabang, atau **PR** (*Pull Request*, pengajuan penggabungan kode). Menilai dua jalur terpisah: **Axis A** (kualitas 6 dimensi: bug, keamanan, skala/konkurensi, tes hilang, kecepatan, keringkasan) lengkap dengan dampak ke kode di luar diff, dan **Axis B** (kesesuaian dengan spec/tiket). Untuk perubahan berisiko tinggi, bisa memakai beberapa model sekaligus untuk saling menguji.

**Kapan dipakai:** Pakai sebelum menggabungkan PR atau merilis perubahan penting. Untuk audit kesehatan seluruh isi repo, pakai `/checkup`; untuk menjalankan aplikasi dan membuktikan fitur bekerja, pakai `prove`.

**Hasil akhirnya:** Daftar temuan bernomor dengan bahasa sederhana (**Must fix**, **Should fix**, **Nice to have**, dan **Spec**) lengkap dengan contoh kasus gagal dan cara perbaikannya, ditutup vonis jelas `Ship.` atau `Fix <nomor> first.` tanpa mengubah kode.

> **Contoh prompt:** `Pakai verdict untuk review cabang seat-billing terhadap main dan spec di .scratch/seat-billing/spec.md.`
> **Yang terjadi selanjutnya:** Agen membaca diff mentah dan spec dulu tanpa bias ringkasan, melacak pemanggil di luar diff, lalu memberi daftar temuan bernomor beserta vonis.

[Instruksi skill](../skills/verdict/SKILL.md)

---

### 5. Deploy (Rilis)

#### `/launch`

**Buat apa:** Mengawal cabang yang sudah teruji dari penulisan PR sampai aman dirilis. Bisa menulis isi PR yang padat bukti, merawat PR terbuka (membereskan konflik → **CI** atau pengecekan otomatis → komentar review), membuat skrip bash interaktif (`wizard`) untuk langkah manual manusia seperti mengisi secret/dashboard, serta menyiapkan rencana rilis dan **rollback** (cara membalikkan rilis kalau terjadi masalah).

**Kapan dipakai:** Pakai setelah `prove` dan `verdict` lolos dan kamu siap buka PR, bereskan komentar review, atau deploy ke produksi. Jangan pakai untuk melompati tahap uji.

**Hasil akhirnya:** Deskripsi PR berisi visual ringkas, bukti Sebelum/Sesudah, penilaian risiko (**two-way door** yang gampang dibalik vs **one-way door** yang sulit dibalik), daftar cek rollback dan tes singkat pasca-rilis, serta Stop Point wajib sebelum push, merge, atau deploy.

> **Contoh prompt:** `/launch Siapkan deskripsi PR, checklist rilis, dan langkah rollback untuk cabang seat-billing.`
> **Yang terjadi selanjutnya:** Agen mengecek apakah hasil `prove` dan `verdict` masih segar di commit terbaru, menyusun isi PR beserta rencana rollback, lalu berhenti menunggu izinmu sebelum push.

[Instruksi skill](../skills/launch/SKILL.md)

---

### 6. Maintain (Rawat)

#### `/checkup`

**Buat apa:** Audit kesehatan seluruh isi repo secara baca-saja untuk menjawab pertanyaan "apa yang salah di repo ini?". Menjalankan hingga empat pemindaian: audit kualitas dan risiko 6 dimensi, daftar utang `shortcut:` (menandai jalan pintas yang lupa diberi syarat kapan harus dibenahi), survei bagian kode yang sering berubah dan bisa dirapikan, serta cek pemantauan error dan penyaringan laporan bug terhadap kode asli.

**Kapan dipakai:** Pakai secara berkala, saat baru memegang repo lama, atau saat menyaring laporan bug/issue sebelum masuk perencanaan. Untuk review satu PR saja pakai `verdict`; untuk sekadar belajar isi kode pakai `xray`; untuk membenahi kesalahan kerja yang berulang pakai `/evolve`.

**Hasil akhirnya:** Laporan bahasa sederhana (maksimal 20 temuan bernomor), ringkasan utang `shortcut:` dan arsitektur, serta pilihan untuk membawa temuan yang kamu pilih ke **Plan** (`/compass`) atau **Build** (`repro`) (atau vonis `Healthy. Nothing to fix.`).

> **Contoh prompt:** `/checkup Audit repo API toko buku ini dan daftarkan catatan shortcut yang belum punya syarat upgrade.`
> **Yang terjadi selanjutnya:** Agen memetakan titik masuk kode tanpa mengedit file, menjalankan pemindaian, mencetak temuan bernomor, lalu menanyakan temuan mana yang mau dibawa kembali ke Plan.

[Instruksi skill](../skills/checkup/SKILL.md)

#### `/evolve`

**Buat apa:** Retrospektif untuk memperkuat sistem kerja supaya kesalahan yang sama tidak terulang lagi. Agen menggali sesi obrolan saat ini maupun lintas proyek/agen, commit, atau komentar PR untuk mencari pola kesalahan berulang (minimal 2 kejadian atau 1 nyaris fatal), lalu mengubahnya menjadi pagar paling kuat: arsitektur/tipe data → linter/hook otomatis → tes perilaku → `CODING_STANDARDS.md` → baru terakhir aturan teks. Sekaligus memangkas instruksi usang yang cuma bikin penuh.

**Kapan dipakai:** Pakai setelah sesi kerja yang berantakan atau saat kesalahan yang sama muncul berkali-kali. Untuk audit bug kode produk pakai `/checkup`, dan untuk setup awal repo pakai `/setup-hanster`.

**Hasil akhirnya:** Daftar usulan berurutan dari paling penting berisi bukti kejadian berulang, level pagar yang dituju, perubahan persisnya, dan cara membuktikan pagar itu menangkap kesalahan lama — lalu berhenti di Stop Point sebelum mengedit aturan, hook, atau skill mana pun.

> **Contoh prompt:** `/evolve Tiga PR bulan ini lupa filter tenant di query baru; ubah jadi pagar otomatis dan pangkas baris basi di AGENTS.md.`
> **Yang terjadi selanjutnya:** Agen melacak bukti berulangnya, mengusulkan pagar kode/tes yang otomatis menangkap kesalahan itu beserta pemangkasan dokumen, lalu menunggu persetujuanmu.

[Instruksi skill](../skills/evolve/SKILL.md)

---

[← Kembali ke README (English)](../README.md) · [Cara Install](../README.md#install) · [Opsi Install](./installation.md)
