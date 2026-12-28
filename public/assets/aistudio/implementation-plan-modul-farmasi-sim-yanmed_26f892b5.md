# Implementation Plan: Modul Pelaporan Instalasi Farmasi (SIM-YANMED RSUD Rengasdengklok)

Dokumen ini merupakan rencana implementasi pengembangan modul pelaporan Instalasi Farmasi pada portal **SIM-YANMED RSUD Rengasdengklok**. Pengembangan dirancang dalam **4 fase selama 12 minggu (1 triwulan)** dengan pendekatan *Minimum Viable Product* (MVP), memprioritaskan pemenuhan standar **Pedoman PMKP RSUD Rengasdengklok Tahun 2025** sebelum dilanjutkan ke modul operasional kefarmasian.

---

## 1. Ruang Lingkup Modul Farmasi

### A. Modul Inti PMKP (Prioritas Utama / MVP)

1. **Kepatuhan Penggunaan Formularium Nasional (Fornas)** *(IMN – Target $\ge 80\%$)*
   * Input Numerator (jumlah item $R/$ sesuai Fornas) dan Denominator (total item $R/$ diobservasi).
   * Fitur *flag* eksklusi otomatis untuk obat non-Fornas yang disetujui Komite Medik & Direktur, serta obat non-Fornas akibat stok e-Katalog nasional kosong.
2. **Kepatuhan *Double Check* Penyerahan Obat *High Alert*** *(IMP-RS SKP 3 & IMP-Unit – Target $100\%$)*
   * Input Numerator (resep *High Alert* dengan 2 paraf lengkap) dan Denominator (total resep *High Alert* dilayani).
   * Cakupan: elektrolit konsentrat, NORUM/LASA, insulin, heparin, narkotika, sitostatika. Eksklusi: resep batal/stok kosong.
3. ***Zero Dispensing Error*** *(IMP-Unit – Target $100\%$ / $0$ kasus)*
   * Input Numerator (resep dilayani tanpa kesalahan) dan Denominator (seluruh resep RJ, RI, IGD).
   * Klasifikasi jenis kesalahan: salah obat, salah dosis/kekuatan, salah jumlah, salah pasien, atau salah etiket.
   * Pengalihan otomatis *prescribing error* yang berhasil dicegah apoteker ke log KNC (tidak mengurangi capaian *Zero Dispensing Error*).
4. **Pelaporan IKP & *Medication Error***
   * Formulir non-punitif (*Just Culture*) dengan batas pelaporan $\le 2\times 24$ jam (KTD, KTC, KPC, KNC, dan Sentinel).
   * Kalkulator *Risk Grading Matrix* otomatis (Dampak 1–5 $\times$ Probabilitas 1–5) beserta pengingat tenggat investigasi (Biru: 7 hari, Hijau: 14 hari, Kuning/Merah RCA: 45 hari).

### B. Modul Lintas Unit & Operasional Farmasi (Tahap Lanjutan)

* **Kontribusi Indikator Lintas Unit:** Observasi Identifikasi Pasien (SKP 1), *Hand Hygiene* 5 momen (SKP 5), Kepatuhan APD, serta Log Komplain & Retur Obat.
* **Manajemen Risiko Proaktif:** Audit penyimpanan & pelabelan *High Alert*/LASA, *Risk Register* & progres *Action Plan* FMEA Farmasi, serta Evaluasi Kinerja Vendor Obat/Alkes.
* **Operasional & SPM Kefarmasian:** Waktu tunggu pelayanan resep (obat jadi $\le 30$ menit, racikan $\le 60$ menit), rekapitulasi Farmasi Klinis (telaah resep, rekonsiliasi, PIO, konseling, visite, PTO/MESO), monitoring *Stock-Out* & obat *Near-ED*, serta log suhu *Cold Chain* ($2^{\circ}\text{C} - 8^{\circ}\text{C}$).

---

## 2. Tata Kelola & Matriks RACI

| Pihak / Unit Terkait | Peran Utama | RACI |
| :--- | :--- | :---: |
| **Tim Pengembang SIM-YANMED & Bidang Pelayanan** | Perancangan antarmuka, pembangunan modul, integrasi alur pelaporan, pengelolaan hak akses, dan pendampingan teknis *go-live*. | **R / A** |
| **Kepala Instalasi Farmasi & PIC Mutu Farmasi** | Penyediaan kamus data operasional, daftar obat Fornas dan *High Alert*/LASA terbaru, pengujian lapangan (*UAT*), serta input data rutin. | **R** |
| **Komite Mutu (Ketua, Wakil, Sekretaris)** | Pengesahan format laporan bulanan/triwulanan, penetapan standar de-identifikasi data, dan evaluasi pada Rapat Tinjauan Manajemen (RTM). | **A / C** |
| **Subkomite Peningkatan Mutu** | Verifikasi rumus indikator (Fornas, *Double Check*, *Zero Dispensing Error*, Slovin) serta validasi sampel $5\% - 10\%$ data perdana. | **C** |
| **Subkomite Keselamatan Pasien & Manajemen Risiko** | Validasi form IKP/*medication error*, kalibrasi *Risk Grading Matrix*, integrasi alur RCA/FMEA, dan *Risk Register* farmasi. | **C** |
| **Komite PPI & Instalasi IT** | Penyelarasan form observasi *Hand Hygiene* & APD (PPI) serta dukungan keamanan akses, *backup* data, dan sinkronisasi data SIMRS (IT). | **C / I** |
| **Direktur RSUD Rengasdengklok** | Penerima laporan eksekutif triwulanan dan penerbit dukungan kebijakan/surat edaran kewajiban pelaporan melalui SIM-YANMED. | **I** |

*(Keterangan: **R** = Responsible, **A** = Accountable, **C** = Consulted, **I** = Informed)*

---

## 3. Roadmap & Linimasa Implementasi (12 Minggu)

| Fase & Durasi | Fokus Utama | Aktivitas Kunci | Luaran (*Deliverables*) |
| :--- | :--- | :--- | :--- |
| **Fase 1**<br>Minggu 1–2 | **Analisis Kebutuhan & Desain Sistem** | 1\. Rapat *kick-off* dengan Instalasi Farmasi & Komite Mutu.<br>2. Finalisasi kamus data 3 indikator wajib farmasi beserta kriteria inklusi/eksklusi dan daftar obat *High Alert*/LASA.<br>3. Penyelarasan struktur menu SIM-YANMED, desain form input, dan skema database.<br>4. Penyusunan skema hak akses (*RBAC*) dan aturan de-identifikasi pasien. | Dokumen Spesifikasi Modul, *Wireframe* UI/UX, Kamus Data & Skema Database final. |
| **Fase 2**<br>Minggu 3–6 | **Pengembangan Modul Inti PMKP (MVP)** | 1\. Pembangunan form input & kalkulasi otomatis Fornas (dengan kalkulator Slovin), *Double Check High Alert*, dan *Zero Dispensing Error*.<br>2. Pembangunan modul Pelaporan IKP / *Medication Error* lengkap dengan *Risk Grading Matrix* & pengingat tenggat investigasi.<br>3. Pembangunan *Dashboard Run Chart / Control Chart* dan fitur Validasi Komite PMKP (uji petik sampel $5\% - 10\%$ & kunci data).<br>4. Pembuatan fitur ekspor laporan bulanan (Komite Mutu & Kemenkes) dan triwulanan (Direktur) ter-deidentifikasi. | Modul PMKP Farmasi versi *beta* aktif di lingkungan *staging*. |
| **Fase 3**<br>Minggu 7–9 | **Modul Pelengkap, UAT & Pelatihan** | 1\. Pembangunan sub-modul lintas unit dan modul operasional farmasi (Waktu Tunggu, Farmasi Klinis, *Stock-Out*/*Near-ED*, *Cold Chain*, Audit *High Alert*/LASA, *Risk Register*/FMEA, Evaluasi Vendor).<br>2. Pelaksanaan *User Acceptance Testing* (UAT) dengan simulasi input paralel bersama pencatatan manual selama 1–2 minggu.<br>3. Perbaikan *bug* dan optimasi kecepatan input harian.<br>4. Pelatihan penggunaan aplikasi untuk Kepala Instalasi, Apoteker, TTK, dan PIC Mutu Farmasi. | Berita Acara UAT, Modul Farmasi versi final, Panduan/SOP Penggunaan, daftar hadir pelatihan. |
| **Fase 4**<br>Minggu 10–12 | ***Go-Live*****, Validasi Perdana & Evaluasi** | 1\. Peluncuran resmi (*Go-Live*) input rutin harian/bulanan di Instalasi Farmasi.<br>2. Pendampingan intensif (*hypercare*) minggu pertama pasca-*go-live*.<br>3. Validasi data bulan pertama oleh Komite Mutu (cek silang $5\% - 10\%$ sampel resep/logbook).<br>4. Uji coba penerbitan Laporan Bulanan ke Komite Mutu/Kemenkes dan bahan Laporan Triwulanan ke Direktur.<br>5. Evaluasi performa modul untuk penyempurnaan tahap berikutnya. | Laporan Mutu Farmasi perdana dari SIM-YANMED, Berita Acara Validasi Data, Laporan Evaluasi Implementasi. |

---

## 4. Spesifikasi Teknis & Alur Kerja Sistem

### A. Pemisahan Hak Akses (*Role-Based Access Control* / RBAC)

* **Staf Farmasi (*Inputer*):** Input sensus harian, log *cold chain*, dan pembuatan laporan IKP (tanpa hak hapus log yang sudah terkirim).
* **Kepala Instalasi / PIC Mutu Farmasi:** Melihat rekap unit, menginput eksklusi beserta bukti dukung, menindaklanjuti investigasi sederhana (Grade Biru/Hijau), dan mengirim (*submit*) laporan bulanan.
* **Komite Mutu / Subkomite PMKP & KP:** Melakukan validasi sampel $5\% - 10\%$, *regrading* IKP, pemantauan progres RCA/FMEA, serta mengunci (*lock*) data periode berjalan.
* **Direksi / Manajemen:** Akses *read-only* pada *dashboard* eksekutif dan grafik tren (*Run Chart*).

### B. Logika Otomatisasi & Validasi

* **Kalkulator Besar Sampel (Slovin):** Jika populasi $N \le 30$, sistem otomatis menetapkan *Total Sampling*. Jika $N > 30$, sistem menghitung sampel minimal menggunakan rumus:

  $$
  n = \frac{N}{1 + N e^2}
  $$
* **Deteksi *Outlier* & Pengingat Tenggat:** Capaian yang berada di bawah target atau melampaui ambang wajar otomatis ditandai untuk validasi. Laporan IKP menampilkan *countdown* batas lapor ($2\times 24$ jam) dan batas investigasi ($7$, $14$, atau $45$ hari).
* **Kerahasiaan & De-identifikasi Data:** Fitur ekspor laporan ke pihak eksternal (Kemenkes/Dinas Kesehatan) secara otomatis menyamarkan identitas pasien menjadi **Inisial atau Nomor Rekam Medis** saja, serta dilindungi autentikasi *password* resmi.

---

## 5. Strategi Mitigasi Risiko Implementasi

| Potensi Risiko | Dampak | Strategi Mitigasi |
| :--- | :---: | :--- |
| **Beban Input Ganda (*Double Entry*)** antara SIMRS dan SIM-YANMED | Tinggi | Sediakan fitur impor cepat (*upload* CSV/Excel hasil ekspor data resep SIMRS) untuk penyebut (denominator) bulanan, sehingga staf cukup menginput data audit/sampel dan insiden secara manual. |
| **Keengganan Melapor IKP / *Dispensing Error*** karena takut disalahkan | Tinggi | Terapkan antarmuka berprinsip *Just Culture* (opsi identitas pelapor dirahasiakan/terenkripsi khusus untuk TKPRS) disertai sosialisasi bersama Komite Mutu bahwa laporan bertujuan untuk perbaikan sistem. |
| **Perbedaan Tafsir Kriteria Inklusi/Eksklusi** antar shift | Sedang | Sematkan *tooltip* Definisi Operasional singkat langsung di sebelah setiap kolom input (misal: kriteria eksklusi Fornas dan daftar obat *High Alert*). |
| **Keterlambatan Tutup Buku Bulanan** | Sedang | Tetapkan tanggal potong (*cut-off*) otomatis di sistem (misal: tanggal 5 bulan berikutnya) dengan notifikasi pengingat kepada PIC Farmasi dan tahapan validasi $5\% - 10\%$ oleh Komite PMKP. |

---

## 6. Kriteria Keberhasilan (*Key Performance Indicators*)

Implementasi dinyatakan berhasil pada akhir Minggu ke-12 apabila memenuhi kriteria berikut:

1. **Adopsi Sistem ($100\%$):** Seluruh indikator mutu wajib Farmasi (Fornas, *Double Check High Alert*, *Zero Dispensing Error*) dan pelaporan IKP farmasi tercatat penuh di SIM-YANMED tanpa rekapitulasi manual terpisah.
2. **Ketepatan Waktu Pelaporan:** Laporan bulanan masuk ke Komite Mutu sebelum batas *cut-off*, dan seluruh insiden keselamatan pasien terkait obat terlapor dalam $\le 2\times 24$ jam.
3. **Akurasi & Validitas Data ($\ge 90\%$):** Hasil uji petik validasi $5\% - 10\%$ sampel oleh Komite Mutu sesuai dengan berkas resep/logbook sumber.
4. **Kesiapan Ekspor & Manajemen:** Fitur ekspor laporan ter-deidentifikasi (format Kemenkes/Dinkes) dan grafik *Run Chart* triwulanan untuk Direktur berjalan tanpa kendala teknis.