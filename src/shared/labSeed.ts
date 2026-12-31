import {
  getLabWibToday,
  type LabNuhaArchiveBundle,
  type LabRefItem,
  type LabStateBundle,
  type LabTestMaster,
} from './lab';
import { LAB_MASTER_PERDA_253, LAB_MASTER_PERDA_VERSION } from './labMasterPerda253';

export { LAB_MASTER_PERDA_253, LAB_MASTER_PERDA_VERSION };

export const LAB_MASTER_85_TESTS: LabTestMaster[] = [
  // 1. HEMATOLOGI (12)
  { kodeTest: 'HEM001', namaPemeriksaan: 'Hematologi Rutin (Paket)', kategoriUtilitas: 'Hematologi', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 60000, statusAktif: true },
  { kodeTest: 'HEM002', namaPemeriksaan: 'Hematologi Lengkap (Paket)', kategoriUtilitas: 'Hematologi', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 95000, statusAktif: true },
  { kodeTest: 'HEM003', namaPemeriksaan: 'Golongan Darah A,B,O,Rh', kategoriUtilitas: 'Hematologi', standarTatRegulerMnt: 30, standarTatCitoMnt: 20, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 35000, statusAktif: true },
  { kodeTest: 'HEM004', namaPemeriksaan: 'Waktu Pembekuan (CT)', kategoriUtilitas: 'Hematologi', standarTatRegulerMnt: 45, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 25000, statusAktif: true },
  { kodeTest: 'HEM005', namaPemeriksaan: 'Waktu Pendarahan (BT)', kategoriUtilitas: 'Hematologi', standarTatRegulerMnt: 45, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 25000, statusAktif: true },
  { kodeTest: 'HEM006', namaPemeriksaan: 'LED (Laju Endap Darah)', kategoriUtilitas: 'Hematologi', standarTatRegulerMnt: 90, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 25000, statusAktif: true },
  { kodeTest: 'HEM007', namaPemeriksaan: 'Morfologi Darah Tepi (MDT)', kategoriUtilitas: 'Hematologi', standarTatRegulerMnt: 180, standarTatCitoMnt: 120, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 120000, statusAktif: true },
  { kodeTest: 'HEM008', namaPemeriksaan: 'Retikulosit', kategoriUtilitas: 'Hematologi', standarTatRegulerMnt: 90, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 45000, statusAktif: true },
  { kodeTest: 'HEM009', namaPemeriksaan: 'Prothrombin Time (PT)-[H]', kategoriUtilitas: 'Hematologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 240, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (H)', tarifRikjangRp: 115000, statusAktif: true },
  { kodeTest: 'HEM010', namaPemeriksaan: 'aPTT-[H]', kategoriUtilitas: 'Hematologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 240, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (H)', tarifRikjangRp: 115000, statusAktif: true },
  { kodeTest: 'HEM011', namaPemeriksaan: 'INR-(H)', kategoriUtilitas: 'Hematologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 240, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (H)', tarifRikjangRp: 115000, statusAktif: true },
  { kodeTest: 'HEM012', namaPemeriksaan: 'D-Dimer-(H)', kategoriUtilitas: 'Hematologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 240, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (H)', tarifRikjangRp: 385000, statusAktif: true },

  // 2. KIMIA KLINIK (33)
  { kodeTest: 'KIM001', namaPemeriksaan: 'Glukosa darah Sewaktu', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 35000, statusAktif: true },
  { kodeTest: 'KIM002', namaPemeriksaan: 'Glukosa darah sewaktu POCT', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 30, standarTatCitoMnt: 15, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 30000, statusAktif: true },
  { kodeTest: 'KIM003', namaPemeriksaan: 'Glukosa Darah Puasa', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 35000, statusAktif: true },
  { kodeTest: 'KIM004', namaPemeriksaan: 'Glukosa darah Puasa POCT', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 30, standarTatCitoMnt: 15, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 30000, statusAktif: true },
  { kodeTest: 'KIM005', namaPemeriksaan: 'Glukosa darah 2 jam PP', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 35000, statusAktif: true },
  { kodeTest: 'KIM006', namaPemeriksaan: 'Ureum', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 45, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 40000, statusAktif: true },
  { kodeTest: 'KIM007', namaPemeriksaan: 'Creatinin', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 45, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 40000, statusAktif: true },
  { kodeTest: 'KIM008', namaPemeriksaan: 'SGOT (AST)', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 45, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 45000, statusAktif: true },
  { kodeTest: 'KIM009', namaPemeriksaan: 'SGPT (ALT)', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 45, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 45000, statusAktif: true },
  { kodeTest: 'KIM010', namaPemeriksaan: 'Asam Urat', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 45, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 45000, statusAktif: true },
  { kodeTest: 'KIM011', namaPemeriksaan: 'Cholesterol Total', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 50000, statusAktif: true },
  { kodeTest: 'KIM012', namaPemeriksaan: 'Cholesterol HDL', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 55000, statusAktif: true },
  { kodeTest: 'KIM013', namaPemeriksaan: 'Cholesterol LDL', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 55000, statusAktif: true },
  { kodeTest: 'KIM014', namaPemeriksaan: 'Trigliserida', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 50000, statusAktif: true },
  { kodeTest: 'KIM015', namaPemeriksaan: 'ELEKTROLIT (Na, K, Cl)', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 210000, statusAktif: true },
  { kodeTest: 'KIM016', namaPemeriksaan: 'Elektrolit + Ca Ion', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 260000, statusAktif: true },
  { kodeTest: 'KIM017', namaPemeriksaan: 'Analisa Gas Darah (AGD)', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 45, standarTatCitoMnt: 20, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 275000, statusAktif: true },
  { kodeTest: 'KIM018', namaPemeriksaan: 'Hba1c', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 180000, statusAktif: true },
  { kodeTest: 'KIM019', namaPemeriksaan: 'Albumin', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 45000, statusAktif: true },
  { kodeTest: 'KIM020', namaPemeriksaan: 'Bilirubin Total', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 45, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 45000, statusAktif: true },
  { kodeTest: 'KIM021', namaPemeriksaan: 'Bilirubin Direk', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 45, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 45000, statusAktif: true },
  { kodeTest: 'KIM022', namaPemeriksaan: 'Bilirubin Indirek', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 45, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 45000, statusAktif: true },
  { kodeTest: 'KIM023', namaPemeriksaan: 'Protein Total', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 45000, statusAktif: true },
  { kodeTest: 'KIM024', namaPemeriksaan: 'Alkali Fosfatase (ALP)', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 50000, statusAktif: true },
  { kodeTest: 'KIM025', namaPemeriksaan: 'Gamma GT', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 55000, statusAktif: true },
  { kodeTest: 'KIM026', namaPemeriksaan: 'Kalsium Total', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 55000, statusAktif: true },
  { kodeTest: 'KIM027', namaPemeriksaan: 'Troponin I-(H)', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 1440, standarTatCitoMnt: 120, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (H)', tarifRikjangRp: 325000, statusAktif: true },
  { kodeTest: 'KIM028', namaPemeriksaan: 'FT3-(P)', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 1440, standarTatCitoMnt: 360, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (P)', tarifRikjangRp: 285000, statusAktif: true },
  { kodeTest: 'KIM029', namaPemeriksaan: 'FT4-(P)', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 1440, standarTatCitoMnt: 360, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (P)', tarifRikjangRp: 285000, statusAktif: true },
  { kodeTest: 'KIM030', namaPemeriksaan: 'TSHs-(P)', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 1440, standarTatCitoMnt: 360, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (P)', tarifRikjangRp: 265000, statusAktif: true },
  { kodeTest: 'KIM031', namaPemeriksaan: 'Magnesium-(W)', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 1440, standarTatCitoMnt: 360, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (W)', tarifRikjangRp: 110000, statusAktif: true },
  { kodeTest: 'KIM032', namaPemeriksaan: 'C Peptide-(P)', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 1440, standarTatCitoMnt: 360, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (P)', tarifRikjangRp: 420000, statusAktif: true },
  { kodeTest: 'KIM033', namaPemeriksaan: 'CKMB-(H)', kategoriUtilitas: 'Kimia Klinik', standarTatRegulerMnt: 1440, standarTatCitoMnt: 180, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (H)', tarifRikjangRp: 240000, statusAktif: true },

  // 3. IMUNOSEROLOGI (16)
  { kodeTest: 'IMU001', namaPemeriksaan: 'Anti Salmonella IgM (Tubex)', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 180, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 175000, statusAktif: true },
  { kodeTest: 'IMU002', namaPemeriksaan: 'Anti HIV Kualitatif', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 180, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 90000, statusAktif: true },
  { kodeTest: 'IMU003', namaPemeriksaan: 'HbsAg Kualitatif', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 180, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 75000, statusAktif: true },
  { kodeTest: 'IMU004', namaPemeriksaan: 'Triple eliminasi (HIV, HBsAg, Sifilis)', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 180, standarTatCitoMnt: 90, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 180000, statusAktif: true },
  { kodeTest: 'IMU005', namaPemeriksaan: 'Anti Dengue IgG/IgM', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 180, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 160000, statusAktif: true },
  { kodeTest: 'IMU006', namaPemeriksaan: 'Dengue Ns1 Antigen', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 180, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 165000, statusAktif: true },
  { kodeTest: 'IMU007', namaPemeriksaan: 'Anti Hcv Rapid', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 180, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 90000, statusAktif: true },
  { kodeTest: 'IMU008', namaPemeriksaan: 'Widal', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 65000, statusAktif: true },
  { kodeTest: 'IMU009', namaPemeriksaan: 'Syphilis / TPPA Rapid', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 180, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 75000, statusAktif: true },
  { kodeTest: 'IMU010', namaPemeriksaan: 'CRP Kualitatif / Kuantitatif', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 110000, statusAktif: true },
  { kodeTest: 'IMU011', namaPemeriksaan: 'SHK-(D)', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 720, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (D)', tarifRikjangRp: 125000, statusAktif: true },
  { kodeTest: 'IMU012', namaPemeriksaan: 'HIV 3 Metode-(D)', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 360, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (D)', tarifRikjangRp: 225000, statusAktif: true },
  { kodeTest: 'IMU013', namaPemeriksaan: 'ASTO-(P)', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 360, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (P)', tarifRikjangRp: 135000, statusAktif: true },
  { kodeTest: 'IMU014', namaPemeriksaan: 'Rheumatoid Factor / RF-(W)', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 360, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (W)', tarifRikjangRp: 130000, statusAktif: true },
  { kodeTest: 'IMU015', namaPemeriksaan: 'Leptospira IgM-(D)', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 360, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (D)', tarifRikjangRp: 245000, statusAktif: true },
  { kodeTest: 'IMU016', namaPemeriksaan: 'Anti HBs Kuantitatif-(P)', kategoriUtilitas: 'Imunoserologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 360, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (P)', tarifRikjangRp: 210000, statusAktif: true },

  // 4. URINALISIS (4)
  { kodeTest: 'URI001', namaPemeriksaan: 'URINE LENGKAP', kategoriUtilitas: 'Urinalisis', standarTatRegulerMnt: 30, standarTatCitoMnt: 20, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 45000, statusAktif: true },
  { kodeTest: 'URI002', namaPemeriksaan: 'Urin Rutin', kategoriUtilitas: 'Urinalisis', standarTatRegulerMnt: 30, standarTatCitoMnt: 20, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 35000, statusAktif: true },
  { kodeTest: 'URI003', namaPemeriksaan: 'Tes Kehamilan (Rapid)', kategoriUtilitas: 'Urinalisis', standarTatRegulerMnt: 30, standarTatCitoMnt: 15, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 35000, statusAktif: true },
  { kodeTest: 'URI004', namaPemeriksaan: 'Creatinin Urin', kategoriUtilitas: 'Urinalisis', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 45000, statusAktif: true },

  // 5. FESES (3)
  { kodeTest: 'FES001', namaPemeriksaan: 'Feses Lengkap', kategoriUtilitas: 'Feses', standarTatRegulerMnt: 30, standarTatCitoMnt: 20, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 50000, statusAktif: true },
  { kodeTest: 'FES002', namaPemeriksaan: 'Faeces Rutin', kategoriUtilitas: 'Feses', standarTatRegulerMnt: 30, standarTatCitoMnt: 20, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 35000, statusAktif: true },
  { kodeTest: 'FES003', namaPemeriksaan: 'Darah Samar Feses (FOB)', kategoriUtilitas: 'Feses', standarTatRegulerMnt: 45, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 75000, statusAktif: true },

  // 6. MIKROBIOLOGI (7)
  { kodeTest: 'MIK001', namaPemeriksaan: 'TCM TB (GenXpert)', kategoriUtilitas: 'Mikrobiologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 360, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 250000, statusAktif: true },
  { kodeTest: 'MIK002', namaPemeriksaan: 'TCM MDR/XDR', kategoriUtilitas: 'Mikrobiologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 480, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 350000, statusAktif: true },
  { kodeTest: 'MIK003', namaPemeriksaan: 'Pewarnaan Gram', kategoriUtilitas: 'Mikrobiologi', standarTatRegulerMnt: 120, standarTatCitoMnt: 60, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 60000, statusAktif: true },
  { kodeTest: 'MIK004', namaPemeriksaan: 'BTA Slide (Sputum)', kategoriUtilitas: 'Mikrobiologi', standarTatRegulerMnt: 180, standarTatCitoMnt: 90, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 45000, statusAktif: true },
  { kodeTest: 'MIK005', namaPemeriksaan: 'Pewarnaan Gram-(W)', kategoriUtilitas: 'Mikrobiologi', standarTatRegulerMnt: 1440, standarTatCitoMnt: 360, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (W)', tarifRikjangRp: 95000, statusAktif: true },
  { kodeTest: 'MIK006', namaPemeriksaan: 'Kultur & Resistensi Darah-(P)', kategoriUtilitas: 'Mikrobiologi', standarTatRegulerMnt: 4320, standarTatCitoMnt: 2880, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (P)', tarifRikjangRp: 550000, statusAktif: true },
  { kodeTest: 'MIK007', namaPemeriksaan: 'Kultur & Resistensi Sputum-(K)', kategoriUtilitas: 'Mikrobiologi', standarTatRegulerMnt: 4320, standarTatCitoMnt: 2880, isRujukanLuar: true, kodeLabRujukan: 'Lab Rujukan (K)', tarifRikjangRp: 520000, statusAktif: true },

  // 7. NAPZA (2)
  { kodeTest: 'NAP001', namaPemeriksaan: 'Narkoba 6 Parameter', kategoriUtilitas: 'Napza', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 250000, statusAktif: true },
  { kodeTest: 'NAP002', namaPemeriksaan: 'Narkoba 3 Parameter', kategoriUtilitas: 'Napza', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 150000, statusAktif: true },

  // 8. BANK DARAH / PRODUK DARAH (5)
  { kodeTest: 'BDR001', namaPemeriksaan: 'Packed Red Cells (PRC)', kategoriUtilitas: 'Bank Darah / Produk Darah', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 360000, statusAktif: true },
  { kodeTest: 'BDR002', namaPemeriksaan: 'Fresh Frozen Plasma (FFP)', kategoriUtilitas: 'Bank Darah / Produk Darah', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 360000, statusAktif: true },
  { kodeTest: 'BDR003', namaPemeriksaan: 'Thrombocyte Concentrate (TC)', kategoriUtilitas: 'Bank Darah / Produk Darah', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 360000, statusAktif: true },
  { kodeTest: 'BDR004', namaPemeriksaan: 'Whole Blood (WB)', kategoriUtilitas: 'Bank Darah / Produk Darah', standarTatRegulerMnt: 60, standarTatCitoMnt: 30, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 360000, statusAktif: true },
  { kodeTest: 'BDR005', namaPemeriksaan: 'Pemeriksaan Coombs Test', kategoriUtilitas: 'Bank Darah / Produk Darah', standarTatRegulerMnt: 90, standarTatCitoMnt: 45, isRujukanLuar: false, kodeLabRujukan: 'Internal RSUD', tarifRikjangRp: 120000, statusAktif: true },

  // 9. PATOLOGI ANATOMI & RUJUKAN KHUSUS (3)
  { kodeTest: 'PA001', namaPemeriksaan: 'Biopsi Jaringan Kecil (1 s.d. 10 cm) - WAS', kategoriUtilitas: 'Patologi Anatomi & Rujukan Khusus', standarTatRegulerMnt: 4320, standarTatCitoMnt: 2880, isRujukanLuar: true, kodeLabRujukan: 'Lab Patologi Anatomi (WAS)', tarifRikjangRp: 650000, statusAktif: true },
  { kodeTest: 'PA002', namaPemeriksaan: 'Biopsi Jaringan Besar (>10 cm) - WAS', kategoriUtilitas: 'Patologi Anatomi & Rujukan Khusus', standarTatRegulerMnt: 4320, standarTatCitoMnt: 2880, isRujukanLuar: true, kodeLabRujukan: 'Lab Patologi Anatomi (WAS)', tarifRikjangRp: 950000, statusAktif: true },
  { kodeTest: 'PA003', namaPemeriksaan: 'Sitologi / FNAB - WAS', kategoriUtilitas: 'Patologi Anatomi & Rujukan Khusus', standarTatRegulerMnt: 4320, standarTatCitoMnt: 2880, isRujukanLuar: true, kodeLabRujukan: 'Lab Patologi Anatomi (WAS)', tarifRikjangRp: 525000, statusAktif: true },
];

export const LAB_DEFAULT_REFERENSI: LabRefItem[] = [
  { id: 'ref-dpjp-1', kategori: 'DPJP_LAB', kode: 'DPJP1', nilai: 'dr. Nurlisha Ardhilla, Sp.PK', subInfo: 'Kepala Instalasi Laboratorium' },
  { id: 'ref-atlm-1', kategori: 'ANALIS_ATLM', kode: 'ATLM1', nilai: 'LUTHFIYAH', subInfo: 'Analis Kesehatan / ATLM' },
  { id: 'ref-atlm-2', kategori: 'ANALIS_ATLM', kode: 'ATLM2', nilai: 'MILLENIA', subInfo: 'Analis Kesehatan / ATLM' },
  { id: 'ref-atlm-3', kategori: 'ANALIS_ATLM', kode: 'ATLM3', nilai: 'IZMY', subInfo: 'Analis Kesehatan / ATLM' },
  { id: 'ref-atlm-4', kategori: 'ANALIS_ATLM', kode: 'ATLM4', nilai: 'DINDA', subInfo: 'Analis Kesehatan / ATLM' },
  { id: 'ref-atlm-5', kategori: 'ANALIS_ATLM', kode: 'ATLM5', nilai: 'ANALIS_5', subInfo: 'Analis Kesehatan / ATLM' },
  { id: 'ref-atlm-6', kategori: 'ANALIS_ATLM', kode: 'ATLM6', nilai: 'ANALIS_6', subInfo: 'Analis Kesehatan / ATLM' },
  { id: 'ref-ins-1', kategori: 'INSTALASI_ASAL', kode: 'INS1', nilai: 'IGD', subInfo: 'Instalasi Gawat Darurat' },
  { id: 'ref-ins-2', kategori: 'INSTALASI_ASAL', kode: 'INS2', nilai: 'RAWAT INAP', subInfo: 'Instalasi Rawat Inap' },
  { id: 'ref-ins-3', kategori: 'INSTALASI_ASAL', kode: 'INS3', nilai: 'RAWAT JALAN', subInfo: 'Poliklinik Rawat Jalan' },
  { id: 'ref-ins-4', kategori: 'INSTALASI_ASAL', kode: 'INS4', nilai: 'ICU / PICU / NICU', subInfo: 'Perawatan Intensif' },
  { id: 'ref-ins-5', kategori: 'INSTALASI_ASAL', kode: 'INS5', nilai: 'PONEK / VK', subInfo: 'Kamar Bersalin & PONEK' },
  { id: 'ref-ins-6', kategori: 'INSTALASI_ASAL', kode: 'INS6', nilai: 'MCU', subInfo: 'Medical Check Up' },
  { id: 'ref-ins-7', kategori: 'INSTALASI_ASAL', kode: 'INS7', nilai: 'RUJUKAN LUAR', subInfo: 'Pasien Rujukan Eksternal' },
  { id: 'ref-asr-1', kategori: 'ASURANSI', kode: 'ASR1', nilai: 'BPJS', subInfo: 'JKN / BPJS Kesehatan' },
  { id: 'ref-asr-2', kategori: 'ASURANSI', kode: 'ASR2', nilai: 'UMUM', subInfo: 'Pembayaran Mandiri' },
  { id: 'ref-asr-3', kategori: 'ASURANSI', kode: 'ASR3', nilai: 'UHC / Karawang Sehat', subInfo: 'Jaminan Daerah Karawang' },
  { id: 'ref-asr-4', kategori: 'ASURANSI', kode: 'ASR4', nilai: 'Jasa Raharja', subInfo: 'Kecelakaan Lalu Lintas' },
  { id: 'ref-asr-5', kategori: 'ASURANSI', kode: 'ASR5', nilai: 'Asuransi Swasta', subInfo: 'Penjamin Swasta' },
  { id: 'ref-asr-6', kategori: 'ASURANSI', kode: 'ASR6', nilai: 'Perusahaan', subInfo: 'Kerjasama Perusahaan' },
  { id: 'ref-asr-7', kategori: 'ASURANSI', kode: 'ASR7', nilai: 'Kemenkes RI', subInfo: 'Program Pemerintah / TB / HIV' },
  { id: 'ref-nk-1', kategori: 'NILAI_KRITIS', kode: 'NK01', nilai: 'Hemoglobin (<7 atau >20 g/dL)', subInfo: 'Hematologi' },
  { id: 'ref-nk-2', kategori: 'NILAI_KRITIS', kode: 'NK02', nilai: 'Trombosit (<50.000 atau >1.000.000 /uL)', subInfo: 'Hematologi' },
  { id: 'ref-nk-3', kategori: 'NILAI_KRITIS', kode: 'NK03', nilai: 'Leukosit (<2.000 atau >30.000 /uL)', subInfo: 'Hematologi' },
  { id: 'ref-nk-4', kategori: 'NILAI_KRITIS', kode: 'NK04', nilai: 'Glukosa Darah (<50 atau >400 mg/dL)', subInfo: 'Kimia Klinik' },
  { id: 'ref-nk-5', kategori: 'NILAI_KRITIS', kode: 'NK05', nilai: 'Kalium (<2.5 atau >6.0 mEq/L)', subInfo: 'Elektrolit' },
  { id: 'ref-nk-6', kategori: 'NILAI_KRITIS', kode: 'NK06', nilai: 'Natrium (<120 atau >160 mEq/L)', subInfo: 'Elektrolit' },
  { id: 'ref-nk-7', kategori: 'NILAI_KRITIS', kode: 'NK07', nilai: 'Creatinin (>5.0 mg/dL)', subInfo: 'Fungsi Ginjal' },
  { id: 'ref-nk-8', kategori: 'NILAI_KRITIS', kode: 'NK08', nilai: 'pH AGD (<7.2 atau >7.6)', subInfo: 'Analisa Gas Darah' },
  { id: 'ref-nk-9', kategori: 'NILAI_KRITIS', kode: 'NK09', nilai: 'Bilirubin Total Neonatus (>15 mg/dL)', subInfo: 'Perinatologi' },
  { id: 'ref-nk-10', kategori: 'NILAI_KRITIS', kode: 'NK10', nilai: 'Troponin I (Positif / Reaktif)', subInfo: 'Jantung Akut' },
  { id: 'ref-tm-1', kategori: 'TARGET_MUTU', kode: 'Target_NilaiKritis_Menit', nilai: '30', subInfo: 'Menit (INM 1)' },
  { id: 'ref-tm-2', kategori: 'TARGET_MUTU', kode: 'Target_NilaiKritis_Persen', nilai: '100', subInfo: 'Persen (INM 1)' },
  { id: 'ref-tm-3', kategori: 'TARGET_MUTU', kode: 'Target_ZeroNSI_Persen', nilai: '100', subInfo: 'Persen / 0 Kasus (IMU 2)' },
  { id: 'ref-tm-4', kategori: 'TARGET_MUTU', kode: 'Target_TAT_Persen', nilai: '80', subInfo: 'Persen (SPM/IMU 3)' },
  { id: 'ref-tm-5', kategori: 'TARGET_MUTU', kode: 'Target_ZeroSalahSerah_Persen', nilai: '100', subInfo: 'Persen (SPM/IMU 4)' },
  { id: 'ref-tm-6', kategori: 'TARGET_MUTU', kode: 'Target_RejectSampel_Max', nilai: '2', subInfo: 'Maksimal Persen (IMU 5)' },
  { id: 'ref-tm-7', kategori: 'TARGET_MUTU', kode: 'Target_PMI_QC_Persen', nilai: '100', subInfo: 'Persen (IMU 6)' },
  { id: 'ref-tm-8', kategori: 'TARGET_MUTU', kode: 'Suhu_Kulkas_Min', nilai: '2', subInfo: 'Derajat Celcius' },
  { id: 'ref-tm-9', kategori: 'TARGET_MUTU', kode: 'Suhu_Kulkas_Max', nilai: '8', subInfo: 'Derajat Celcius' },
];

export function createInitialLabSeed(): LabStateBundle {
  const today = getLabWibToday();
  return {
    transactions: [],
    kritisLogs: [],
    rujukanKeluar: [],
    auditSkp: [],
    pmiQcLogs: [],
    sdmKendala: [],
    masterTests: structuredClone(LAB_MASTER_PERDA_253),
    masterVersion: LAB_MASTER_PERDA_VERSION,
    referensi: structuredClone(LAB_DEFAULT_REFERENSI),
    signatories: {
      kotaTanggal: `Rengasdengklok, ${today}`,
      pembuatLabel: 'Penanggung Jawab Mutu Lab',
      pembuatNama: 'LUTHFIYAH, A.Md.Kes',
      pembuatNip: 'NIP. -',
      pengetahuiLabel: 'Kepala Instalasi Laboratorium',
      pengetahuiNama: 'dr. Nurlisha Ardhilla, Sp.PK',
      pengetahuiNip: 'NIP. -',
      pejabatMengetahuiLabel: 'Kepala Bidang Pelayanan Medik & Penunjang',
      pejabatMengetahuiNama: '',
      pejabatMengetahuiNip: 'NIP. -',
      narasiPdsaPlan: '',
      narasiPdsaDo: '',
      narasiPdsaStudy: '',
      narasiPdsaAct: '',
    },
    reportLogs: [],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Auto-sync idempoten katalog lama (85+ item) ke 253 pemeriksaan resmi Perda Kab. Karawang No. 6/2025
 * tanpa menghapus transaksi, log TBAK, shift, PMI/QC, maupun data historis lainnya.
 */
export function ensureLabStateUpgraded(bundle: LabStateBundle): { state: LabStateBundle; changed: boolean } {
  let changed = false;
  let next: LabStateBundle = bundle;

  if (next.masterVersion !== LAB_MASTER_PERDA_VERSION || !Array.isArray(next.masterTests) || next.masterTests.length < 253) {
    next = {
      ...next,
      masterTests: structuredClone(LAB_MASTER_PERDA_253),
      masterVersion: LAB_MASTER_PERDA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    changed = true;
  }

  if (!Array.isArray(next.rujukanKeluar)) {
    next = { ...next, rujukanKeluar: [] };
    changed = true;
  }

  if (!Array.isArray(next.auditSkp)) {
    next = { ...next, auditSkp: [] };
    changed = true;
  }

  if (!Array.isArray(next.sensusShift)) {
    next = { ...next, sensusShift: [] };
    changed = true;
  }

  if (next.signatories && next.signatories.pejabatMengetahuiLabel === undefined) {
    next = {
      ...next,
      signatories: {
        ...next.signatories,
        pejabatMengetahuiLabel: 'Kepala Bidang Pelayanan Medik & Penunjang',
        pejabatMengetahuiNama: next.signatories.pejabatMengetahuiNama || '',
        pejabatMengetahuiNip: next.signatories.pejabatMengetahuiNip || 'NIP. -',
      },
    };
    changed = true;
  }

  return { state: next, changed };
}

export function createInitialLabNuhaSeed(): LabNuhaArchiveBundle {
  return {
    masterRows: [],
    rikjangRows: [],
    batches: [],
    updatedAt: new Date().toISOString(),
  };
}
