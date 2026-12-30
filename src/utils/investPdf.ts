import { jsPDF } from 'jspdf';
import {
  computeBankrollSummary,
  computeInvestRowMath,
  computeWeeklyInvestSummary,
  formatMoneyAmount,
  type InvestCurrencyCode,
  type InvestEntry,
  type PeriodInvestReportRow,
} from '../engine/invest';

function fitTextToWidth(doc: jsPDF, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && doc.getTextWidth(`${trimmed}...`) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

export function downloadInvestPdf(
  week: number,
  entries: InvestEntry[],
  currencyCode: InvestCurrencyCode,
  startingBalance = 0,
  allEntriesForBalance?: InvestEntry[]
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const marginX = 12;
  const contentW = pageWidth - marginX * 2; // 273mm

  const summary = computeWeeklyInvestSummary(week, entries);
  const bankroll = computeBankrollSummary(startingBalance, allEntriesForBalance ?? entries);
  const sorted = [...entries].sort(
    (a, b) => a.matchRank - b.matchRank || b.probability - a.probability
  );

  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Header band
  let y = 12;
  doc.setFillColor(17, 26, 43);
  doc.roundedRect(marginX, y, contentW, 18, 2.5, 2.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text(`EPL ANALYSIS — Invest Ledger (Week ${week})`, marginX + 6, y + 8.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(203, 213, 225);
  const balanceHeader = `Main Balance: ${formatMoneyAmount(bankroll.currentBalance, currencyCode, {
    useCode: true,
  })} (Start: ${formatMoneyAmount(bankroll.startingBalance, currencyCode, { useCode: true })})`;
  const generatedLabel = `Date: ${new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })}  |  Currency: ${currencyCode}  |  Active Bets: ${summary.activeBetCount} / ${summary.totalRows}  |  ${balanceHeader}`;
  doc.text(fitTextToWidth(doc, generatedLabel, contentW - 12), marginX + 6, y + 13.8);

  // Summary KPI Cards
  y += 22;
  const kpiGap = 4;
  const kpiW = (contentW - kpiGap * 3) / 4;
  const kpiH = 16;

  const kpis: Array<{
    label: string;
    value: string;
    bg: [number, number, number];
    border: [number, number, number];
    text: [number, number, number];
  }> = [
    {
      label: 'TOTAL INVESTED',
      value: formatMoneyAmount(summary.totalInvested, currencyCode, { useCode: true }),
      bg: [248, 250, 252],
      border: [203, 213, 225],
      text: [15, 23, 42],
    },
    {
      label: 'TOTAL POTENTIAL RETURN',
      value: formatMoneyAmount(summary.totalPotentialReturn, currencyCode, { useCode: true }),
      bg: [240, 249, 255],
      border: [186, 230, 253],
      text: [3, 105, 161],
    },
    {
      label: 'IF ALL WIN (PROFIT)',
      value: formatMoneyAmount(summary.totalPotentialProfit, currencyCode, {
        signed: true,
        useCode: true,
      }),
      bg: [236, 253, 245],
      border: [167, 243, 208],
      text: [21, 128, 61],
    },
    {
      label: 'WEEK SETTLED NET P/L',
      value: formatMoneyAmount(summary.settledNetPL, currencyCode, {
        signed: true,
        useCode: true,
      }),
      bg: summary.settledNetPL >= 0 ? [236, 253, 245] : [254, 242, 242],
      border: summary.settledNetPL >= 0 ? [167, 243, 208] : [254, 202, 202],
      text: summary.settledNetPL >= 0 ? [21, 128, 61] : [185, 28, 28],
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (kpiW + kpiGap);
    doc.setFillColor(kpi.bg[0], kpi.bg[1], kpi.bg[2]);
    doc.setDrawColor(kpi.border[0], kpi.border[1], kpi.border[2]);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, kpiW, kpiH, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 4, y + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(kpi.text[0], kpi.text[1], kpi.text[2]);
    doc.text(fitTextToWidth(doc, kpi.value, kpiW - 8), x + 4, y + 12.2);
  });

  // Table columns geometry (total = 273mm)
  const cols = [
    { key: 'rank', label: '#', width: 10, align: 'center' as const },
    { key: 'match', label: 'MATCH', width: 54, align: 'left' as const },
    { key: 'market', label: 'SUITABLE MARKET', width: 40, align: 'left' as const },
    { key: 'prob', label: 'AI %', width: 15, align: 'right' as const },
    { key: 'stake', label: 'BET AMOUNT', width: 26, align: 'right' as const },
    { key: 'odds', label: 'ODDS / EV', width: 24, align: 'right' as const },
    { key: 'ret', label: 'RETURN', width: 26, align: 'right' as const },
    { key: 'profit', label: 'IF WIN', width: 27, align: 'right' as const },
    { key: 'loss', label: 'IF LOSS', width: 26, align: 'right' as const },
    { key: 'status', label: 'STATUS', width: 25, align: 'center' as const },
  ];

  const drawTableHeader = (headerY: number) => {
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.rect(marginX, headerY, contentW, 8.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(51, 65, 85);

    let cx = marginX;
    for (const col of cols) {
      const tx =
        col.align === 'center'
          ? cx + col.width / 2
          : col.align === 'right'
            ? cx + col.width - 2.5
            : cx + 2.5;
      doc.text(col.label, tx, headerY + 5.5, { align: col.align });
      cx += col.width;
    }
  };

  y += kpiH + 5;
  drawTableHeader(y);
  y += 8.5;

  const rowH = 9;
  const maxY = pageHeight - 20;

  sorted.forEach((row, idx) => {
    if (y + rowH > maxY) {
      doc.addPage();
      y = 14;
      drawTableHeader(y);
      y += 8.5;
    }

    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, y, contentW, rowH, 'F');
    }

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(marginX, y + rowH, marginX + contentW, y + rowH);

    const math = computeInvestRowMath(row);
    const oddsEvText = math.hasValidOdds
      ? `${math.odds!.toFixed(2)} (${math.expectedValuePct! >= 0 ? '+' : ''}${math.expectedValuePct}%)`
      : '—';

    const cells: Array<{ text: string; color: [number, number, number]; bold?: boolean }> = [
      { text: String(row.matchRank), color: [71, 85, 105], bold: true },
      {
        text: `${row.homeTeam} vs ${row.awayTeam}`,
        color: [15, 23, 42],
        bold: true,
      },
      { text: row.marketLabel, color: [30, 41, 59], bold: true },
      { text: `${row.probability.toFixed(1)}%`, color: [3, 105, 161], bold: true },
      {
        text: math.hasStake ? formatMoneyAmount(math.stake, currencyCode, { useCode: true }) : '—',
        color: [15, 23, 42],
        bold: math.hasStake,
      },
      {
        text: oddsEvText,
        color: math.isPositiveEV ? [21, 128, 61] : [100, 116, 139],
      },
      {
        text: formatMoneyAmount(math.potentialReturn, currencyCode, { useCode: true }),
        color: [15, 23, 42],
        bold: math.potentialReturn !== null,
      },
      {
        text: formatMoneyAmount(math.potentialProfit, currencyCode, {
          signed: true,
          useCode: true,
        }),
        color: [21, 128, 61],
        bold: math.potentialProfit !== null,
      },
      {
        text: formatMoneyAmount(math.potentialLoss, currencyCode, { useCode: true }),
        color: [185, 28, 28],
        bold: math.potentialLoss !== null,
      },
      {
        text: row.status.toUpperCase(),
        color:
          row.status === 'won'
            ? [21, 128, 61]
            : row.status === 'lost'
              ? [185, 28, 28]
              : row.status === 'void'
                ? [100, 116, 139]
                : [180, 83, 9],
        bold: true,
      },
    ];

    let cx = marginX;
    cols.forEach((col, cIdx) => {
      const cell = cells[cIdx];
      doc.setFont('helvetica', cell.bold ? 'bold' : 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(cell.color[0], cell.color[1], cell.color[2]);

      const tx =
        col.align === 'center'
          ? cx + col.width / 2
          : col.align === 'right'
            ? cx + col.width - 2.5
            : cx + 2.5;
      doc.text(fitTextToWidth(doc, cell.text, col.width - 4.5), tx, y + 5.7, {
        align: col.align,
      });
      cx += col.width;
    });

    y += rowH;
  });

  // Totals Footer Row
  if (y + 10 > pageHeight - 10) {
    doc.addPage();
    y = 14;
  }
  doc.setFillColor(17, 26, 43);
  doc.rect(marginX, y, contentW, 9.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);

  const labelEnd = cols[0].width + cols[1].width + cols[2].width + cols[3].width;
  doc.text(`WEEK ${week} TOTALS`, marginX + 4, y + 6.1);

  const stakeX = marginX + labelEnd + cols[4].width - 2.5;
  doc.text(
    fitTextToWidth(
      doc,
      formatMoneyAmount(summary.totalInvested, currencyCode, { useCode: true }),
      cols[4].width - 4
    ),
    stakeX,
    y + 6.1,
    { align: 'right' }
  );

  const retX = marginX + labelEnd + cols[4].width + cols[5].width + cols[6].width - 2.5;
  doc.text(
    fitTextToWidth(
      doc,
      formatMoneyAmount(summary.totalPotentialReturn, currencyCode, { useCode: true }),
      cols[6].width - 4
    ),
    retX,
    y + 6.1,
    { align: 'right' }
  );

  const profitX = retX + cols[7].width;
  doc.setTextColor(134, 239, 172);
  doc.text(
    fitTextToWidth(
      doc,
      formatMoneyAmount(summary.totalPotentialProfit, currencyCode, {
        signed: true,
        useCode: true,
      }),
      cols[7].width - 4
    ),
    profitX,
    y + 6.1,
    { align: 'right' }
  );

  const lossX = profitX + cols[8].width;
  doc.setTextColor(252, 165, 165);
  doc.text(
    fitTextToWidth(
      doc,
      formatMoneyAmount(summary.totalPotentialLoss > 0 ? -summary.totalPotentialLoss : 0, currencyCode, {
        useCode: true,
      }),
      cols[8].width - 4
    ),
    lossX,
    y + 6.1,
    { align: 'right' }
  );

  doc.setTextColor(
    summary.settledNetPL >= 0 ? 134 : 252,
    summary.settledNetPL >= 0 ? 239 : 165,
    summary.settledNetPL >= 0 ? 172 : 165
  );
  doc.text(
    fitTextToWidth(
      doc,
      formatMoneyAmount(summary.settledNetPL, currencyCode, { signed: true, useCode: true }),
      cols[9].width - 3
    ),
    lossX + cols[9].width - 0.5,
    y + 6.1,
    { align: 'right' }
  );

  doc.save(`invest-ledger-week-${week}.pdf`);
}

export function downloadPeriodInvestPdf(
  mode: 'monthly' | 'yearly',
  rows: PeriodInvestReportRow[],
  currencyCode: InvestCurrencyCode,
  startingBalance: number,
  allEntries: InvestEntry[]
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 12;
  const contentW = pageWidth - marginX * 2;
  const bankroll = computeBankrollSummary(startingBalance, allEntries);
  const titleLabel = mode === 'monthly' ? 'Monthly P/L Report' : 'Yearly P/L Report';

  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  let y = 12;
  doc.setFillColor(17, 26, 43);
  doc.roundedRect(marginX, y, contentW, 18, 2.5, 2.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text(`EPL ANALYSIS — Invest ${titleLabel}`, marginX + 6, y + 8.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Start Balance: ${formatMoneyAmount(bankroll.startingBalance, currencyCode, {
      useCode: true,
    })}  |  Current Balance: ${formatMoneyAmount(bankroll.currentBalance, currencyCode, {
      useCode: true,
    })}  |  All-Time Net P/L: ${formatMoneyAmount(bankroll.allTimeSettledPL, currencyCode, {
      signed: true,
      useCode: true,
    })}`,
    marginX + 6,
    y + 13.8
  );

  const cols = [
    { label: mode === 'monthly' ? 'MONTH' : 'YEAR', width: 52, align: 'left' as const },
    { label: 'WEEKS', width: 32, align: 'left' as const },
    { label: 'BETS', width: 20, align: 'center' as const },
    { label: 'W / L / P', width: 28, align: 'center' as const },
    { label: 'WIN RATE', width: 26, align: 'right' as const },
    { label: 'INVESTED', width: 38, align: 'right' as const },
    { label: 'NET P/L', width: 42, align: 'right' as const },
    { label: 'ROI %', width: 35, align: 'right' as const },
  ];

  y += 24;
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.rect(marginX, y, contentW, 8.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  let cx = marginX;
  for (const col of cols) {
    const tx =
      col.align === 'center'
        ? cx + col.width / 2
        : col.align === 'right'
          ? cx + col.width - 3
          : cx + 3;
    doc.text(col.label, tx, y + 5.6, { align: col.align });
    cx += col.width;
  }

  y += 8.5;
  const rowH = 9.5;
  rows.forEach((row, idx) => {
    if (y + rowH > pageHeight - 16) {
      doc.addPage();
      y = 14;
    }
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, y, contentW, rowH, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y + rowH, marginX + contentW, y + rowH);

    const cells: Array<{ text: string; color: [number, number, number]; bold?: boolean }> = [
      { text: row.label, color: [15, 23, 42], bold: true },
      { text: row.weeks.map((w) => `W${w}`).join(', '), color: [71, 85, 105] },
      { text: String(row.activeBetCount), color: [15, 23, 42], bold: true },
      { text: `${row.wonCount} / ${row.lostCount} / ${row.pendingCount}`, color: [51, 65, 85] },
      { text: row.winRatePct !== null ? `${row.winRatePct}%` : '—', color: [3, 105, 161] },
      {
        text: formatMoneyAmount(row.totalInvested, currencyCode, { useCode: true }),
        color: [15, 23, 42],
        bold: true,
      },
      {
        text: formatMoneyAmount(row.settledNetPL, currencyCode, { signed: true, useCode: true }),
        color:
          row.settledNetPL > 0
            ? [21, 128, 61]
            : row.settledNetPL < 0
              ? [185, 28, 28]
              : [71, 85, 105],
        bold: true,
      },
      {
        text: row.roiPct !== null ? `${row.roiPct >= 0 ? '+' : ''}${row.roiPct}%` : '—',
        color:
          row.roiPct !== null && row.roiPct > 0
            ? [21, 128, 61]
            : row.roiPct !== null && row.roiPct < 0
              ? [185, 28, 28]
              : [71, 85, 105],
        bold: true,
      },
    ];

    cx = marginX;
    cols.forEach((col, cIdx) => {
      const cell = cells[cIdx];
      doc.setFont('helvetica', cell.bold ? 'bold' : 'normal');
      doc.setFontSize(8);
      doc.setTextColor(cell.color[0], cell.color[1], cell.color[2]);
      const tx =
        col.align === 'center'
          ? cx + col.width / 2
          : col.align === 'right'
            ? cx + col.width - 3
            : cx + 3;
      doc.text(fitTextToWidth(doc, cell.text, col.width - 5), tx, y + 6, { align: col.align });
      cx += col.width;
    });

    y += rowH;
  });

  doc.save(`invest-${mode}-report.pdf`);
}
