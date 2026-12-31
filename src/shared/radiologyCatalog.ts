// 260 Tindakan & Tarif Resmi Radiologi — Perda Kab. Karawang No. 6 Tahun 2025
export type RadiologyExamTuple = [string, string, boolean, number, string];

export const RADIOLOGY_TARIF_GROUPS: string[] = [
  "Konvensional Kontras",
  "Konvensional Non Kontras",
  "CT Scan Non Kontras",
  "CT Scan Kontras",
  "USG (Ultrasonography)",
  "Expertise Foto Dari Luar",
];

export const LEGACY_EXAM_TARIF_ALIASES: Record<string, string> = {
  "thorax pa": "thorax ap/pa",
  "thorax ap": "thorax ap/pa",
  "foto thorax": "thorax ap/pa",
  "foto thorax pa": "thorax ap/pa",
  "foto thorax ap": "thorax ap/pa",
  "foto thorax ap/pa": "thorax ap/pa",
  "thorax pa + lateral": "thorax ap dan lateral",
  "thorax ap supine": "thorax ap/pa",
  "thorax top lordotik": "top lordotik",
  "thorax anak ap": "thorax ap/pa",
  "thorax mcu": "thorax ap/pa",
  "thorax neonatus / babygram": "baby gram / thoracoabdominal neonatus",
  "portable thorax igd": "thorax cito bed",
  "portable thorax icu / hcu": "thorax cito bed",
  "portable thorax rawat inap": "thorax cito bed",
  "portable thorax nicu / picu / perina": "thorax cito bed",
  "abdomen polos / bno 1 posisi": "bno/abdomen",
  "abdomen 2 posisi (supine + lld)": "abdomen 2 posisi",
  "abdomen 3 posisi (supine + erect + lld)": "abdomen 3 posisi",
  "bno - ivp": "bno-ivp",
  "cranium / kepala ap + lateral": "cranium ap lateral",
  "waters / sinus paranasal (spn)": "waters",
  "orbita ap / rhese": "orbita ap/lateral",
  "vertebra lumbosacral ap + lateral": "vert lumbosacral ap lateral",
  "cruris dextra ap + lateral": "cruris",
  "cruris sinistra ap + lateral": "cruris",
  "ct-scan kepala polos (non kontras)": "ct scan brain",
  "ct-scan kepala + kontras": "ct scan brain kontras",
  "usg whole abdomen": "usg abdomen lengkap",
  "usg abdomen atas (hepar, gb, lien, pankreas)": "usg abdomen atas",
  "usg abdomen bawah / pelvis (ginekologi)": "usg abdomen bawah",
  "usg 3d/4d kehamilan trimester ii": "usg abdomen bawah",
  "usg 3d/4d kehamilan trimester iii": "usg abdomen bawah",
};

export const RADIOLOGY_PERDA_2025_EXAMS: RadiologyExamTuple[] = [
  ["APG (Anterograde Pielography)", "Digital Radiografi X-Ray", false, 450000, "Konvensional Kontras"],
  ["Appendicogram", "Digital Radiografi X-Ray", false, 330000, "Konvensional Kontras"],
  ["BNO-IVP", "Digital Radiografi X-Ray", false, 830000, "Konvensional Kontras"],
  ["Cholongiografi", "Digital Radiografi X-Ray", false, 1260000, "Konvensional Kontras"],
  ["Colon In Loop", "Digital Radiografi X-Ray", false, 620000, "Konvensional Kontras"],
  ["Cystografi", "Digital Radiografi X-Ray", false, 470000, "Konvensional Kontras"],
  ["Fistulografi", "Digital Radiografi X-Ray", false, 720000, "Konvensional Kontras"],
  ["Floroskopy", "Digital Radiografi X-Ray", false, 320000, "Konvensional Kontras"],
  ["Follow Through", "Digital Radiografi X-Ray", false, 420000, "Konvensional Kontras"],
  ["HSG (Histerosalfigografi)", "Digital Radiografi X-Ray", false, 830000, "Konvensional Kontras"],
  ["Loopografi", "Digital Radiografi X-Ray", false, 380000, "Konvensional Kontras"],
  ["MD (Maag Duodenum)", "Digital Radiografi X-Ray", false, 520000, "Konvensional Kontras"],
  ["Oesofagografi", "Digital Radiografi X-Ray", false, 410000, "Konvensional Kontras"],
  ["OMD (Oesomaagduodenografi)", "Digital Radiografi X-Ray", false, 520000, "Konvensional Kontras"],
  ["RPG (Retrograde Pielography)", "Digital Radiografi X-Ray", false, 450000, "Konvensional Kontras"],
  ["Uretrocystografi", "Digital Radiografi X-Ray", false, 520000, "Konvensional Kontras"],
  ["Uretrocystografi Bipolar", "Digital Radiografi X-Ray", false, 850000, "Konvensional Kontras"],
  ["Uretrografi", "Digital Radiografi X-Ray", false, 410000, "Konvensional Kontras"],
  ["Sialografi", "Digital Radiografi X-Ray", false, 1260000, "Konvensional Kontras"],
  ["Ductulography", "Digital Radiografi X-Ray", false, 1350000, "Konvensional Kontras"],
  ["VCUG (Voiding Cysto Uretrografi)", "Digital Radiografi X-Ray", false, 780000, "Konvensional Kontras"],
  ["Myelografi", "Digital Radiografi X-Ray", false, 450000, "Konvensional Kontras"],
  ["Abdomen 2 Posisi", "Digital Radiografi X-Ray", false, 310000, "Konvensional Non Kontras"],
  ["Abdomen 3 Posisi", "Digital Radiografi X-Ray", false, 380000, "Konvensional Non Kontras"],
  ["Abdomen Lateral", "Digital Radiografi X-Ray", false, 160000, "Konvensional Non Kontras"],
  ["Ankle Joint", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Ankle Joint Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Antebrachi", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Antebrachi Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Artic Cubiti", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Artic Cubiti Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Artic Genu", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Artic Genu Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Artic Humeri", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Artic Humeri Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Baby Gram / Thoracoabdominal Neonatus", "Digital Radiografi X-Ray", false, 160000, "Konvensional Non Kontras"],
  ["BNO/Abdomen", "Digital Radiografi X-Ray", false, 160000, "Konvensional Non Kontras"],
  ["Bone Age", "Digital Radiografi X-Ray", false, 230000, "Konvensional Non Kontras"],
  ["Calcaneus", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Calcaneus Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Clavicula", "Digital Radiografi X-Ray", false, 130000, "Konvensional Non Kontras"],
  ["Clavicula Bilateral", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Cranium AP Lateral", "Digital Radiografi X-Ray", false, 230000, "Konvensional Non Kontras"],
  ["Cruris", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Cruris Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Dental / Gigi Geligi", "Digital Radiografi X-Ray", false, 130000, "Konvensional Non Kontras"],
  ["Femur", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Femur Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Hip Joint", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Hip Joint Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Humerus", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Humerus Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Mammografi 2 Posisi", "Digital Radiografi X-Ray", false, 430000, "Konvensional Non Kontras"],
  ["Mandibula (Eisler)", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Manus", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Manus Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Mastoid Air Cell", "Digital Radiografi X-Ray", false, 250000, "Konvensional Non Kontras"],
  ["Nasal Bone", "Digital Radiografi X-Ray", false, 130000, "Konvensional Non Kontras"],
  ["Panoramic", "Digital Radiografi X-Ray", false, 160000, "Konvensional Non Kontras"],
  ["Pedis", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Pedis Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Pelvis AP", "Digital Radiografi X-Ray", false, 130000, "Konvensional Non Kontras"],
  ["Pelvis Lateral", "Digital Radiografi X-Ray", false, 130000, "Konvensional Non Kontras"],
  ["Penambahan Film Kecil / Sedang", "Digital Radiografi X-Ray", false, 80000, "Konvensional Non Kontras"],
  ["Scapula Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Scoliosis Program", "Digital Radiografi X-Ray", false, 670000, "Konvensional Non Kontras"],
  ["Sinus Paranasal 2 Posisi", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Sinus Paranasal 3 Posisi", "Digital Radiografi X-Ray", false, 270000, "Konvensional Non Kontras"],
  ["Thorax AP Dan Lateral", "Digital Radiografi X-Ray", true, 190000, "Konvensional Non Kontras"],
  ["Thorax AP/PA", "Digital Radiografi X-Ray", true, 130000, "Konvensional Non Kontras"],
  ["Thorax Lateral", "Digital Radiografi X-Ray", true, 130000, "Konvensional Non Kontras"],
  ["TMJ 2 Posisi", "Digital Radiografi X-Ray", false, 150000, "Konvensional Non Kontras"],
  ["TMJ 4 Posisi", "Digital Radiografi X-Ray", false, 330000, "Konvensional Non Kontras"],
  ["Top Lordotik", "Digital Radiografi X-Ray", true, 100000, "Konvensional Non Kontras"],
  ["Vert Cervicalis AP Lateral", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Vert Cervicalis AP Lateral Oblique", "Digital Radiografi X-Ray", false, 378000, "Konvensional Non Kontras"],
  ["Vert Lumbal AP Lateral", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Vert Lumbosacral AP Lateral", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Vert Lumbosacral AP Lateral Oblique", "Digital Radiografi X-Ray", false, 380000, "Konvensional Non Kontras"],
  ["Vert Sacral, Coccyx", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Vert Thoracalis AP Lateral", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Vert Thoracalis AP Lateral Oblique", "Digital Radiografi X-Ray", false, 380000, "Konvensional Non Kontras"],
  ["Vert Thoracolumbal AP Lateral", "Digital Radiografi X-Ray", false, 380000, "Konvensional Non Kontras"],
  ["Waters", "Digital Radiografi X-Ray", false, 130000, "Konvensional Non Kontras"],
  ["Wrist Joint", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Wrist Joint Bilateral", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Invertogram", "Digital Radiografi X-Ray", false, 140000, "Konvensional Non Kontras"],
  ["Mastoid Bilateral", "Digital Radiografi X-Ray", false, 220000, "Konvensional Non Kontras"],
  ["Orbita AP/Lateral", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Scapula", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Shoulder AP Neutral", "Digital Radiografi X-Ray", false, 130000, "Konvensional Non Kontras"],
  ["Shoulder AP Exo Dan Endorotasi", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Shoulder Impingement Series", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Shoulder Instability Series", "Digital Radiografi X-Ray", false, 290000, "Konvensional Non Kontras"],
  ["Soft Tissue Leher", "Digital Radiografi X-Ray", false, 190000, "Konvensional Non Kontras"],
  ["Thoracoabdominal AP Dewasa", "Digital Radiografi X-Ray", false, 310000, "Konvensional Non Kontras"],
  ["Vertebra Lumbal Dinamik", "Digital Radiografi X-Ray", false, 360000, "Konvensional Non Kontras"],
  ["Whole Spine AP Dan Lateral", "Digital Radiografi X-Ray", false, 400000, "Konvensional Non Kontras"],
  ["Thorax Cito Bed", "Portable X-Ray", true, 160000, "Konvensional Non Kontras"],
  ["Bone Survey", "Digital Radiografi X-Ray", false, 300000, "Konvensional Non Kontras"],
  ["Cetak Ulang Foto Non Kontras", "Digital Radiografi X-Ray", false, 80000, "Konvensional Non Kontras"],
  ["CT Scan 3D Cervical", "CT-Scan (Somato)", false, 2100000, "CT Scan Non Kontras"],
  ["CT Scan 3D Ektremitas", "CT-Scan (Somato)", false, 2100000, "CT Scan Non Kontras"],
  ["CT Scan 3D Head", "CT-Scan (Somato)", false, 2100000, "CT Scan Non Kontras"],
  ["CT Scan 3D Lumbal", "CT-Scan (Somato)", false, 2100000, "CT Scan Non Kontras"],
  ["CT Scan 3D Pelvis", "CT-Scan (Somato)", false, 2100000, "CT Scan Non Kontras"],
  ["CT Scan 3D Thoracal", "CT-Scan (Somato)", false, 2100000, "CT Scan Non Kontras"],
  ["CT Scan Brain", "CT-Scan (Somato)", false, 1100000, "CT Scan Non Kontras"],
  ["CT Scan Brain Trauma Series", "CT-Scan (Somato)", false, 1250000, "CT Scan Non Kontras"],
  ["CT Scan Cervical", "CT-Scan (Somato)", false, 1250000, "CT Scan Non Kontras"],
  ["CT Scan Ektremitas", "CT-Scan (Somato)", false, 1250000, "CT Scan Non Kontras"],
  ["CT Scan Leher", "CT-Scan (Somato)", false, 1250000, "CT Scan Non Kontras"],
  ["CT Scan Lower Abdomen", "CT-Scan (Somato)", false, 1440000, "CT Scan Non Kontras"],
  ["CT Scan Lumbal", "CT-Scan (Somato)", false, 1250000, "CT Scan Non Kontras"],
  ["CT Scan Mastoid", "CT-Scan (Somato)", false, 1250000, "CT Scan Non Kontras"],
  ["CT Scan Nasopharing", "CT-Scan (Somato)", false, 1250000, "CT Scan Non Kontras"],
  ["CT Scan Orbita", "CT-Scan (Somato)", false, 1120000, "CT Scan Non Kontras"],
  ["CT Scan Pelvis", "CT-Scan (Somato)", false, 1250000, "CT Scan Non Kontras"],
  ["CT Scan SPN", "CT-Scan (Somato)", false, 1250000, "CT Scan Non Kontras"],
  ["CT Scan Thorakal", "CT-Scan (Somato)", false, 1250000, "CT Scan Non Kontras"],
  ["CT Scan Thorax", "CT-Scan (Somato)", false, 1440000, "CT Scan Non Kontras"],
  ["CT Guiding Biopsi / FNAB", "CT-Scan (Somato)", false, 1360000, "CT Scan Non Kontras"],
  ["CT Scan Upper Abdomen", "CT-Scan (Somato)", false, 1440000, "CT Scan Non Kontras"],
  ["CT Scan Whole Abdomen", "CT-Scan (Somato)", false, 1820000, "CT Scan Non Kontras"],
  ["CT Urography", "CT-Scan (Somato)", false, 1790000, "CT Scan Non Kontras"],
  ["CT Calcium Score", "CT-Scan (Somato)", false, 1378000, "CT Scan Non Kontras"],
  ["Cetak Ulang CT Scan Non Kontras", "CT-Scan (Somato)", false, 300000, "CT Scan Non Kontras"],
  ["Extra CD", "CT-Scan (Somato)", false, 30000, "CT Scan Non Kontras"],
  ["Ct Angiography Abdominal", "CT-Scan (Somato)", false, 3850000, "CT Scan Kontras"],
  ["Ct Angiography Cardiac", "CT-Scan (Somato)", false, 4115000, "CT Scan Kontras"],
  ["Ct Angiography Carotis", "CT-Scan (Somato)", false, 3850000, "CT Scan Kontras"],
  ["Ct Angiography Kepala", "CT-Scan (Somato)", false, 3692000, "CT Scan Kontras"],
  ["Ct Angiography Thorakal Abdominal", "CT-Scan (Somato)", false, 4115000, "CT Scan Kontras"],
  ["Ct Angiography Thorax", "CT-Scan (Somato)", false, 3850000, "CT Scan Kontras"],
  ["Ct Angiography Ektremitas 1 Sisi", "CT-Scan (Somato)", false, 3850000, "CT Scan Kontras"],
  ["Ct Pulmonary Angiography", "CT-Scan (Somato)", false, 3850000, "CT Scan Kontras"],
  ["Ct Scan Brain Kontras", "CT-Scan (Somato)", false, 2000000, "CT Scan Kontras"],
  ["Ct Scan Brain Kontras Trauma Series", "CT-Scan (Somato)", false, 2170000, "CT Scan Kontras"],
  ["Ct Scan Cervical Kontras", "CT-Scan (Somato)", false, 2470000, "CT Scan Kontras"],
  ["Ct Scan Ektremitas Kontras 1 Sisi", "CT-Scan (Somato)", false, 2000000, "CT Scan Kontras"],
  ["Ct Scan Leher Kontras", "CT-Scan (Somato)", false, 2170000, "CT Scan Kontras"],
  ["Ct Scan Lower Abdomen Kontras", "CT-Scan (Somato)", false, 2170000, "CT Scan Kontras"],
  ["Ct Scan Lumbal Kontras", "CT-Scan (Somato)", false, 2470000, "CT Scan Kontras"],
  ["Ct Scan Mastoid Kontras", "CT-Scan (Somato)", false, 2000000, "CT Scan Kontras"],
  ["Ct Scan Nasopharing Kontras", "CT-Scan (Somato)", false, 2470000, "CT Scan Kontras"],
  ["Ct Scan Orbita Kontras", "CT-Scan (Somato)", false, 2470000, "CT Scan Kontras"],
  ["Ct Scan Paranasal Kontras", "CT-Scan (Somato)", false, 2470000, "CT Scan Kontras"],
  ["Ct Scan Pelvis Kontras", "CT-Scan (Somato)", false, 2000000, "CT Scan Kontras"],
  ["Ct Scan Thorakal Kontras", "CT-Scan (Somato)", false, 2340000, "CT Scan Kontras"],
  ["Ct Scan Thorax Kontras", "CT-Scan (Somato)", false, 3114000, "CT Scan Kontras"],
  ["Ct Scan Upper Abdomen Kontras", "CT-Scan (Somato)", false, 2238000, "CT Scan Kontras"],
  ["Ct Scan Whole Abdomen Kontras", "CT-Scan (Somato)", false, 3000000, "CT Scan Kontras"],
  ["Ct Urography Kontras", "CT-Scan (Somato)", false, 3000000, "CT Scan Kontras"],
  ["Ct Scan Upper Abdomen Kontras Multifase", "CT-Scan (Somato)", false, 2865000, "CT Scan Kontras"],
  ["CT Scan Angiography Extremitas Atas", "CT-Scan (Somato)", false, 3114000, "CT Scan Kontras"],
  ["CT Scan Angiography Extremitas Bawah", "CT-Scan (Somato)", false, 3330000, "CT Scan Kontras"],
  ["CT Scan Angiography Aorta", "CT-Scan (Somato)", false, 3668000, "CT Scan Kontras"],
  ["CT Scan Angiografi Cerebral (Carotis dan Vertebrobasiler)", "CT-Scan (Somato)", false, 3460000, "CT Scan Kontras"],
  ["CT Scan Angiografi Arteri Pulmonalis", "CT-Scan (Somato)", false, 3668000, "CT Scan Kontras"],
  ["CT Scan Angiografi Aorta Thoracalis", "CT-Scan (Somato)", false, 3668000, "CT Scan Kontras"],
  ["CT Scan Angiografi Aorta Abdominalis", "CT-Scan (Somato)", false, 3668000, "CT Scan Kontras"],
  ["CT-Scan Venografi Vena Porta", "CT-Scan (Somato)", false, 3668000, "CT Scan Kontras"],
  ["CT-Scan Vena Lienalis", "CT-Scan (Somato)", false, 3668000, "CT Scan Kontras"],
  ["CT-Scan Enteroclysis Dengan Kontras", "CT-Scan (Somato)", false, 3980000, "CT Scan Kontras"],
  ["USG Abdomen Atas", "USG 2D", false, 780000, "USG (Ultrasonography)"],
  ["USG Abdomen Bawah", "USG 2D", false, 700000, "USG (Ultrasonography)"],
  ["USG Abdomen Lengkap", "USG 2D", false, 1470000, "USG (Ultrasonography)"],
  ["USG Ankle", "USG 2D", false, 940000, "USG (Ultrasonography)"],
  ["USG Ankle Bilateral", "USG 2D", false, 1600000, "USG (Ultrasonography)"],
  ["USG Bahu", "USG 2D", false, 580000, "USG (Ultrasonography)"],
  ["USG Bahu Bilateral", "USG 2D", false, 1130000, "USG (Ultrasonography)"],
  ["USG Bayi", "USG 2D", false, 1380000, "USG (Ultrasonography)"],
  ["USG Doppler Vaskular Abdomen", "USG 2D", false, 840000, "USG (Ultrasonography)"],
  ["USG Doppler Vaskular Carotis", "USG 2D", false, 850000, "USG (Ultrasonography)"],
  ["USG Doppler Vaskular Extremitas Arteri", "USG 2D", false, 1070000, "USG (Ultrasonography)"],
  ["USG Doppler Vaskular Extremitas Arteri Bilateral", "USG 2D", false, 1935000, "USG (Ultrasonography)"],
  ["USG Doppler Vaskular Extremitas Vena", "USG 2D", false, 1930000, "USG (Ultrasonography)"],
  ["USG Doppler Vaskular Extremitas Vena Bilateral", "USG 2D", false, 1490000, "USG (Ultrasonography)"],
  ["USG Doppler Vaskular testis", "USG 2D", false, 1050000, "USG (Ultrasonography)"],
  ["USG Elbow", "USG 2D", false, 680000, "USG (Ultrasonography)"],
  ["USG Elbow Bilateral", "USG 2D", false, 1140000, "USG (Ultrasonography)"],
  ["USG Genu", "USG 2D", false, 660000, "USG (Ultrasonography)"],
  ["USG Genu Bilateral", "USG 2D", false, 1230000, "USG (Ultrasonography)"],
  ["USG Guide / Operasi", "USG 2D", false, 840000, "USG (Ultrasonography)"],
  ["USG Leher Lengkap", "USG 2D", false, 600000, "USG (Ultrasonography)"],
  ["USG Mammae", "USG 2D", false, 580000, "USG (Ultrasonography)"],
  ["USG Muskulosckletal/Superfisial", "USG 2D", false, 530000, "USG (Ultrasonography)"],
  ["USG Sendi Kecil", "USG 2D", false, 770000, "USG (Ultrasonography)"],
  ["USG Testis", "USG 2D", false, 580000, "USG (Ultrasonography)"],
  ["USG Thorax", "USG 2D", false, 660000, "USG (Ultrasonography)"],
  ["USG Thyroid", "USG 2D", false, 540000, "USG (Ultrasonography)"],
  ["USG Traktus Urinarius", "USG 2D", false, 420000, "USG (Ultrasonography)"],
  ["USG Transrectal (Prostat)", "USG 2D", false, 580000, "USG (Ultrasonography)"],
  ["USG Wrist", "USG 2D", false, 890000, "USG (Ultrasonography)"],
  ["USG Wrist Bilateral", "USG 2D", false, 1560000, "USG (Ultrasonography)"],
  ["Expertise Thorax", "Digital Radiografi X-Ray", true, 30000, "Expertise Foto Dari Luar"],
  ["Expertise Thorax AP+LAT", "Digital Radiografi X-Ray", true, 30000, "Expertise Foto Dari Luar"],
  ["Expertise Thorax CITO BED", "Portable X-Ray", true, 45000, "Expertise Foto Dari Luar"],
  ["Expertise ABDOMEN/BNO", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise PELVIS/COXAE", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise PELVIS/COXAE AP + OBLIQUE", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise ABDOMEN 3 POSISI", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise SCHEDEL (AP + LATERAL)", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise SPN (WATER'S + LAT)", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise MANDIBULA (AP + LATERAL)", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise ORBITA (CADWEL)", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise MASTOID SATU SISI (ki atau ka)", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise MASTOID DUA SISI (ki atau ka) (perbandingan)", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise V.CERVICALIS AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise V.CERVICALIS AP+LAT + OBLIQUE", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise TMJ (KI+KA) (SELALU DIAMBIL PERBANDINGAN)", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise WATER'S", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise BASIS KRANII", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise NASAL BONE", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise SCAPULA", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise CLAVICULA", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise V.THORACAL AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise V.THORACOLUMBAL AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise V.LUMBOSACRAL AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise FEMUR AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise OS SACRUM AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise OS COCCYGEUS AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise V.THORACAL AP+LAT+OBLIQUE", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise V.LUMBOSACRAL AP+LAT+OBLIQUE", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise SHOULDER AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise HUMERUS AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise ANTEBRACHI AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise CUBITI/ELBOW AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise WRIST JOINT AP+ LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise MANUS AP+ LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise GENU/PATELLA AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise CRURIS AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise ANKLE JOINT AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise PEDIS AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise DENTAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise BABYGRAM", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise SOFT TISSUE AP+LATERAL", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise BONE SURVEY", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise SCOLIOSIS PROGRAM", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise COR ANALISA", "Digital Radiografi X-Ray", false, 30000, "Expertise Foto Dari Luar"],
  ["Expertise BNO-IVP", "Digital Radiografi X-Ray", false, 50000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Kepala Tanpa Kontras", "CT-Scan (Somato)", false, 60000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Kepala Dengan Kontras", "CT-Scan (Somato)", false, 75000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Whole Abdomen Non Kontras", "CT-Scan (Somato)", false, 60000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Whole Abdomen Dengan Kontras", "CT-Scan (Somato)", false, 75000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Naso Pharing (SPN) Non Kontras", "CT-Scan (Somato)", false, 60000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Naso Pharing (SPN) Dengan Kontras", "CT-Scan (Somato)", false, 75000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Mata (Orbita) Non Kontras", "CT-Scan (Somato)", false, 60000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Mata (Orbita) Dengan Kontras", "CT-Scan (Somato)", false, 75000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Leher (Thyroid) Non Kontras", "CT-Scan (Somato)", false, 60000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Leher (Thyroid) Dengan Kontras", "CT-Scan (Somato)", false, 75000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Thorax Non Kontras", "CT-Scan (Somato)", false, 60000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Thorax Dengan Kontras", "CT-Scan (Somato)", false, 75000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Pelvis Non Kontras", "CT-Scan (Somato)", false, 60000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Pelvis Dengan Kontras", "CT-Scan (Somato)", false, 75000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Ekstremitas Atas/Bawah Non Kontras", "CT-Scan (Somato)", false, 60000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Ekstremitas Atas/Bawah Dengan kontras", "CT-Scan (Somato)", false, 75000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Vertebrae Non kontras", "CT-Scan (Somato)", false, 60000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Vertebrae dengan Kontras", "CT-Scan (Somato)", false, 75000, "Expertise Foto Dari Luar"],
  ["Expertise CT-SCAN Angiografi Dengan Kontras", "CT-Scan (Somato)", false, 75000, "Expertise Foto Dari Luar"],
];

// Alias kompatibilitas mundur
export const RADIOLOGY_146_EXAMS = RADIOLOGY_PERDA_2025_EXAMS;

function normExamKey(s: string): string {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export interface ExamTarifLookupItem {
  nama: string;
  tarifRp?: number;
  kelompokTarif?: string;
}

export function buildRadiologyTarifLookup(examList?: ExamTarifLookupItem[]) {
  const exactMap: Record<string, number> = {};
  const normMap: Record<string, number> = {};
  const groupMap: Record<string, string> = {};

  // 1. Seed resmi Perda 2025 sebagai fallback agar pendapatan selalu akurat
  for (const row of RADIOLOGY_PERDA_2025_EXAMS) {
    const key = row[0].trim().toLowerCase();
    const tarif = Number(row[3] || 0);
    if (key && tarif > 0) {
      exactMap[key] = tarif;
      normMap[normExamKey(key)] = tarif;
      groupMap[key] = row[4];
    }
  }

  // 2. Timpa dengan tarif aktif dari Master Data (menghormati penyesuaian admin)
  for (const item of examList || []) {
    const key = String(item.nama || "").trim().toLowerCase();
    const tarif = Number(item.tarifRp || 0);
    if (key && tarif > 0) {
      exactMap[key] = tarif;
      normMap[normExamKey(key)] = tarif;
    }
    if (key && item.kelompokTarif) {
      groupMap[key] = item.kelompokTarif;
    }
  }

  const getTarif = (examName: string): number => {
    const clean = String(examName || "").trim().toLowerCase();
    if (!clean) return 0;
    if (exactMap[clean]) return exactMap[clean];
    const alias = LEGACY_EXAM_TARIF_ALIASES[clean];
    if (alias && exactMap[alias]) return exactMap[alias];
    const nk = normExamKey(clean);
    if (normMap[nk]) return normMap[nk];
    return 0;
  };

  const getKelompok = (examName: string): string => {
    const clean = String(examName || "").trim().toLowerCase();
    if (!clean) return "";
    if (groupMap[clean]) return groupMap[clean];
    const alias = LEGACY_EXAM_TARIF_ALIASES[clean];
    if (alias && groupMap[alias]) return groupMap[alias];
    return "";
  };

  return { getTarif, getKelompok };
}

export function mergePerda2025ExamsIntoList<T extends { kode: string; nama: string; modalitas: string; isThorax: boolean; tarifRp?: number; kelompokTarif?: string; unitCode: string; statusAktif: boolean }>(
  existing: T[],
  makeCode: (index: number) => string,
  replaceLegacy = false
): {
  nextList: T[];
  mode: "upsert" | "replace";
  added: number;
  updated: number;
  aliasBackfilled: number;
  removed: number;
} {
  if (replaceLegacy) {
    const keptOther = existing.filter((item) => item.unitCode !== "RAD").map((item) => ({ ...item }));
    const removed = existing.length - keptOther.length;
    const cleanRad: T[] = RADIOLOGY_PERDA_2025_EXAMS.map(
      ([nama, modalitas, isThorax, tarifRp, kelompokTarif], idx) =>
        ({
          kode: `RAD-${String(idx + 1).padStart(3, "0")}`,
          nama,
          modalitas,
          isThorax,
          tarifRp,
          kelompokTarif,
          unitCode: "RAD",
          statusAktif: true,
        }) as T
    );
    return {
      nextList: [...cleanRad, ...keptOther],
      mode: "replace",
      added: cleanRad.length,
      updated: 0,
      aliasBackfilled: 0,
      removed,
    };
  }

  const nextList = existing.map((item) => ({ ...item }));
  const radIndexByName = new Map<string, number>();
  const officialMap = new Map<string, RadiologyExamTuple>();
  nextList.forEach((item, idx) => {
    if (item.unitCode === "RAD") {
      radIndexByName.set(item.nama.trim().toLowerCase(), idx);
    }
  });

  let added = 0;
  let updated = 0;
  let seq = nextList.filter((i) => i.unitCode === "RAD").length;

  for (const row of RADIOLOGY_PERDA_2025_EXAMS) {
    const [nama, modalitas, isThorax, tarifRp, kelompokTarif] = row;
    const key = nama.trim().toLowerCase();
    officialMap.set(key, row);
    const foundIdx = radIndexByName.get(key);
    if (foundIdx !== undefined) {
      const cur = nextList[foundIdx];
      if (Number(cur.tarifRp || 0) !== tarifRp || (cur.kelompokTarif || "") !== kelompokTarif) {
        nextList[foundIdx] = {
          ...cur,
          modalitas: cur.modalitas || modalitas,
          isThorax: cur.isThorax || isThorax,
          tarifRp,
          kelompokTarif,
          statusAktif: true,
        };
        updated++;
      }
    } else {
      seq++;
      const created = {
        kode: makeCode(seq),
        nama,
        modalitas,
        isThorax,
        tarifRp,
        kelompokTarif,
        unitCode: "RAD",
        statusAktif: true,
      } as T;
      radIndexByName.set(key, nextList.length);
      nextList.push(created);
      added++;
    }
  }

  // Backfill tarif & kelompok pada baris lama (nama alias) yang masih Rp 0 agar tidak kosong
  let aliasBackfilled = 0;
  for (let i = 0; i < nextList.length; i++) {
    const cur = nextList[i];
    if (cur.unitCode !== "RAD") continue;
    if (Number(cur.tarifRp || 0) > 0) continue;
    const jName = cur.nama.trim().toLowerCase();
    const aliasTarget = LEGACY_EXAM_TARIF_ALIASES[jName];
    const matched = aliasTarget ? officialMap.get(aliasTarget) : undefined;
    if (matched) {
      nextList[i] = {
        ...cur,
        tarifRp: matched[3],
        kelompokTarif: cur.kelompokTarif || matched[4],
      };
      aliasBackfilled++;
    }
  }

  return {
    nextList,
    mode: "upsert",
    added,
    updated: updated + aliasBackfilled,
    aliasBackfilled,
    removed: 0,
  };
}
