import { AgeCategory, ShiftCode } from './types';

export function calculateAge(dobStr: string, refDateStr: string): {
  thn: number;
  bln: number;
  hari: number;
  kategori: AgeCategory;
} {
  if (!dobStr || !refDateStr) return { thn: 0, bln: 0, hari: 0, kategori: 'Dewasa' };
  const d1 = new Date(`${normalizeIsoDate(dobStr)}T00:00:00`);
  const d2 = new Date(`${normalizeIsoDate(refDateStr)}T00:00:00`);
  if (isNaN(d1.getTime()) || isNaN(d2.getTime()) || d2 < d1) {
    return { thn: 0, bln: 0, hari: 0, kategori: 'Balita' };
  }
  let years = d2.getFullYear() - d1.getFullYear();
  let months = d2.getMonth() - d1.getMonth();
  let days = d2.getDate() - d1.getDate();

  if (days < 0) {
    months--;
    days += new Date(d2.getFullYear(), d2.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years--;
    months += 12;
  }

  let kategori: AgeCategory = 'Dewasa';
  if (years <= 5) kategori = 'Balita';
  else if (years <= 18) kategori = 'Anak';
  else if (years < 60) kategori = 'Dewasa';
  else kategori = 'Lansia';

  return {
    thn: Math.max(0, years),
    bln: Math.max(0, months),
    hari: Math.max(0, days),
    kategori,
  };
}

export function calculateWaitDuration(waktuDaftar: string, waktuSelesai: string): number | null {
  if (!waktuDaftar || !waktuSelesai) return null;
  const p1 = waktuDaftar.split(':');
  const p2 = waktuSelesai.split(':');
  if (p1.length < 2 || p2.length < 2) return null;
  const start = parseInt(p1[0], 10) * 60 + parseInt(p1[1], 10);
  let end = parseInt(p2[0], 10) * 60 + parseInt(p2[1], 10);
  if (isNaN(start) || isNaN(end)) return null;
  if (end < start) {
    // Support SIF 3 midnight crossover
    end += 1440;
  }
  return end - start;
}

export function evaluateWaitStatus(
  unitCode: string,
  isThorax: boolean,
  waktuEkspertise: string,
  durasiMenit: number | null,
  maxMinutes: number
): string {
  if (!waktuEkspertise || durasiMenit === null) {
    return unitCode === 'RAD' ? 'Menunggu Ekspertise' : 'Menunggu Verifikasi';
  }
  if (unitCode === 'RAD' && !isThorax) {
    return 'Selesai (Non-Thorax)';
  }
  return durasiMenit <= maxMinutes ? 'Sesuai Standar' : 'Melebihi Standar';
}

export function normalizeIsoDate(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return new Date().toISOString().slice(0, 10);
  const dmy = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return s.slice(0, 10);
}

export function formatDmy(isoOrDmy: string): string {
  if (!isoOrDmy) return '-';
  const s = String(isoOrDmy).trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}

export function formatIndoDateTime(iso: string): string {
  if (!iso) return '-';
  if (iso.includes('WIB')) return iso;
  const dt = new Date(iso);
  if (isNaN(dt.getTime())) return iso;
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  const hh = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min} WIB`;
}

export function getQuarter(monthNum: number): 'Q1' | 'Q2' | 'Q3' | 'Q4' {
  if (monthNum <= 3) return 'Q1';
  if (monthNum <= 6) return 'Q2';
  if (monthNum <= 9) return 'Q3';
  return 'Q4';
}

export function detectActiveShift(date = new Date()): ShiftCode {
  const h = date.getHours();
  if (h >= 7 && h < 14) return 'SIF 1';
  if (h >= 14 && h < 21) return 'SIF 2';
  return 'SIF 3';
}

export function formatPct(val: number): string {
  return `${Number(val || 0).toFixed(2).replace('.', ',')}%`;
}

export function maskDmyInput(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}
