import type { BudgetItem, ReportChartSpec } from '../shared/institutionalReport';
import { formatRupiahCompact } from '../shared/institutionalReport';

/**
 * Renders a crisp 2x DPI grouped bar chart matching RSUD Rengasdengklok's
 * institutional report visual design (rounded top bars, value labels directly
 * above bars, crisp baseline, and bottom square-swatch legend).
 */
export function renderInstitutionalBarChartDataUrl(
  spec: ReportChartSpec,
  width = 960,
  height = 360
): string {
  if (typeof document === 'undefined') return '';
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.scale(scale, scale);

  // Outer white card with subtle rounded border
  const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  };

  drawRoundRect(1, 1, width - 2, height - 2, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#DCE5DF';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Title
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 13.5px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.title, width / 2, 26, width - 48);

  const labels = spec.labels.length > 0 ? spec.labels : ['Periode'];
  const series = spec.series.length > 0 ? spec.series : [{ name: 'Nilai', color: '#15803D', values: [0] }];

  const allVals = series.flatMap((s) => s.values);
  const maxVal = Math.max(1, ...allVals);

  const padLeft = 36;
  const padRight = 36;
  const padTop = 64;
  const padBottom = 74;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const baseY = padTop + plotH;

  // Subtle horizontal guide lines (3 steps)
  ctx.strokeStyle = '#EEF3F0';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const gy = baseY - (plotH * i) / 3;
    ctx.beginPath();
    ctx.moveTo(padLeft, gy);
    ctx.lineTo(width - padRight, gy);
    ctx.stroke();
  }

  // Baseline
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(padLeft, baseY);
  ctx.lineTo(width - padRight, baseY);
  ctx.stroke();

  const groupW = plotW / labels.length;
  const seriesCount = series.length;
  const maxBarW = Math.min(44, (groupW * 0.68) / Math.max(1, seriesCount));
  const barGap = seriesCount > 1 ? Math.min(10, Math.max(4, maxBarW * 0.28)) : 0;
  const totalBarsW = seriesCount * maxBarW + (seriesCount - 1) * barGap;

  labels.forEach((lbl, gIdx) => {
    const groupCenterX = padLeft + groupW * gIdx + groupW / 2;
    const startX = groupCenterX - totalBarsW / 2;

    series.forEach((s, sIdx) => {
      const val = s.values[gIdx] ?? 0;
      const barH = Math.max(val > 0 ? 4 : 2, (val / maxVal) * (plotH - 12));
      const bx = startX + sIdx * (maxBarW + barGap);
      const by = baseY - barH;

      // Top-rounded bar
      const r = Math.min(4, maxBarW / 3, barH / 2);
      ctx.beginPath();
      ctx.moveTo(bx, baseY);
      ctx.lineTo(bx, by + r);
      ctx.arcTo(bx, by, bx + r, by, r);
      ctx.lineTo(bx + maxBarW - r, by);
      ctx.arcTo(bx + maxBarW, by, bx + maxBarW, by + r, r);
      ctx.lineTo(bx + maxBarW, baseY);
      ctx.closePath();
      ctx.fillStyle = s.color;
      ctx.fill();

      // Value label directly above bar
      const formattedVal = spec.formatCurrencyShort
        ? formatRupiahCompact(val)
        : `${val.toLocaleString('id-ID')}${spec.unitSuffix || ''}`;

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 11px "JetBrains Mono", "Plus Jakarta Sans", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(formattedVal, bx + maxBarW / 2, by - 5, maxBarW + 26);
    });

    // Category X label
    ctx.fillStyle = '#334155';
    ctx.font = '600 11.5px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const shortLbl = lbl.length > 16 ? `${lbl.slice(0, 15)}…` : lbl;
    ctx.fillText(shortLbl, groupCenterX, baseY + 10, groupW - 8);
  });

  // Bottom Legend
  ctx.font = '600 11.5px "Plus Jakarta Sans", Arial, sans-serif';
  const swatchSize = 11;
  const itemGap = 20;
  const itemWidths = series.map((s) => swatchSize + 7 + ctx.measureText(s.name).width);
  const totalLegendW = itemWidths.reduce((a, b) => a + b, 0) + Math.max(0, series.length - 1) * itemGap;
  let lx = (width - totalLegendW) / 2;
  const ly = height - 24;

  series.forEach((s, idx) => {
    drawRoundRect(lx, ly - swatchSize / 2, swatchSize, swatchSize, 2.5);
    ctx.fillStyle = s.color;
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.name, lx + swatchSize + 7, ly);
    lx += itemWidths[idx] + itemGap;
  });

  return canvas.toDataURL('image/png');
}

export function buildBudgetChartSpec(budgetList: BudgetItem[], periodLabel: string): ReportChartSpec {
  const opPagu = budgetList.filter((b) => b.kategori === 'Belanja Operasional').reduce((a, b) => a + (b.pagu || 0), 0);
  const opReal = budgetList.filter((b) => b.kategori === 'Belanja Operasional').reduce((a, b) => a + (b.realisasi || 0), 0);
  const modPagu = budgetList.filter((b) => b.kategori === 'Belanja Modal').reduce((a, b) => a + (b.pagu || 0), 0);
  const modReal = budgetList.filter((b) => b.kategori === 'Belanja Modal').reduce((a, b) => a + (b.realisasi || 0), 0);

  return {
    id: 'grafik-anggaran',
    title: `GRAFIK PERBANDINGAN PAGU TARGET VS REALISASI ANGGARAN (${periodLabel.toUpperCase()})`,
    labels: ['Belanja Operasional', 'Belanja Modal', 'Total Anggaran Unit'],
    series: [
      { name: 'Pagu Target (Rp)', color: '#064E3B', values: [opPagu, modPagu, opPagu + modPagu] },
      { name: 'Realisasi Serapan (Rp)', color: '#10B981', values: [opReal, modReal, opReal + modReal] },
      {
        name: 'Sisa Pagu (Rp)',
        color: '#E11D48',
        values: [Math.max(0, opPagu - opReal), Math.max(0, modPagu - modReal), Math.max(0, opPagu + modPagu - opReal - modReal)],
      },
    ],
    formatCurrencyShort: true,
  };
}

/**
 * Loads an image URL (e.g. imported PNG asset) into a Base64 PNG data URL
 * so jsPDF and PptxGenJS can embed it reliably without CORS or path issues.
 */
export function imageUrlToDataUrl(url: string): Promise<string> {
  if (!url) return Promise.resolve('');
  if (url.startsWith('data:image/')) return Promise.resolve(url);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth || 200;
        c.height = img.naturalHeight || 200;
        const ctx = c.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve(c.toDataURL('image/png'));
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = url;
  });
}
