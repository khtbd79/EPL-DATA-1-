import { jsPDF } from 'jspdf';

export interface AiTeamPdfMarket {
  label: string;
  probability: number;
}

export interface AiTeamPdfRow {
  rank: number;
  matchTitle: string;
  kickoffLabel: string;
  hasBothFormations: boolean;
  formationHint: string;
  markets: AiTeamPdfMarket[];
}

function getMarketPalette(prob: number): {
  bg: [number, number, number];
  border: [number, number, number];
  text: [number, number, number];
} {
  if (prob >= 72) {
    return {
      bg: [220, 252, 231],
      border: [134, 239, 172],
      text: [21, 128, 61],
    };
  }
  if (prob >= 62) {
    return {
      bg: [224, 242, 254],
      border: [186, 230, 253],
      text: [3, 105, 161],
    };
  }
  return {
    bg: [254, 243, 199],
    border: [253, 230, 138],
    text: [180, 83, 9],
  };
}

function fitTextToWidth(doc: jsPDF, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && doc.getTextWidth(`${trimmed}...`) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

export function downloadAiTeamPdf(targetWeek: number, rows: AiTeamPdfRow[]): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const marginX = 14;
  const marginY = 16;
  const cardWidth = pageWidth - marginX * 2; // 269mm

  const titleHeaderH = 15;
  const tableHeaderH = 10;
  const rowH = 24;
  const totalCardH = titleHeaderH + tableHeaderH + rows.length * rowH;

  // Clean white sheet background for crisp printing
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, doc.internal.pageSize.getHeight(), 'F');

  // Outer card background (white body so bottom rounded corners stay pure white)
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(marginX, marginY, cardWidth, totalCardH, 3.5, 3.5, 'F');

  // Cream top header (#FBF2E6) with rounded top corners and flat bottom edge
  doc.setFillColor(251, 242, 230);
  doc.roundedRect(marginX, marginY, cardWidth, titleHeaderH, 3.5, 3.5, 'F');
  doc.rect(marginX, marginY + titleHeaderH - 4, cardWidth, 4, 'F');

  // Title text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(24, 26, 31); // #181A1F
  doc.text(`AI Team — Week ${targetWeek} (Top 5)`, marginX + 6, marginY + 9.8);

  // Table header band (#F3E5D3) & crisp dividers
  const tableHeaderY = marginY + titleHeaderH;
  doc.setFillColor(243, 229, 211);
  doc.rect(marginX, tableHeaderY, cardWidth, tableHeaderH, 'F');

  doc.setDrawColor(226, 208, 186); // #E2D0BA
  doc.setLineWidth(0.35);
  doc.line(marginX, tableHeaderY, marginX + cardWidth, tableHeaderY);
  doc.line(marginX, tableHeaderY + tableHeaderH, marginX + cardWidth, tableHeaderY + tableHeaderH);

  // Column geometry
  const colRankX = marginX;
  const colRankW = 16;
  const colMatchX = colRankX + colRankW;
  const colMatchW = 78;
  const colMarketsX = colMatchX + colMatchW;
  const colMarketsW = cardWidth - colRankW - colMatchW;

  // Table header labels
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(94, 86, 77); // #5E564D
  doc.text('#', colRankX + colRankW / 2, tableHeaderY + 6.4, { align: 'center' });
  doc.text('TEAM / MATCH', colMatchX + 4, tableHeaderY + 6.4);
  doc.text('SUITABLE MARKETS', colMarketsX + colMarketsW / 2, tableHeaderY + 6.4, {
    align: 'center',
  });

  const bodyY = tableHeaderY + tableHeaderH;

  rows.forEach((row, index) => {
    const rowTop = bodyY + index * rowH;
    const rowMidY = rowTop + rowH / 2;

    if (index > 0) {
      doc.setDrawColor(239, 226, 208); // #EFE2D0
      doc.setLineWidth(0.3);
      doc.line(marginX + 0.3, rowTop, marginX + cardWidth - 0.3, rowTop);
    }

    // 1. Rank badge
    const badgeSize = 8;
    const badgeX = colRankX + (colRankW - badgeSize) / 2;
    const badgeY = rowMidY - badgeSize / 2;
    doc.setFillColor(24, 26, 31); // #181A1F
    doc.roundedRect(badgeX, badgeY, badgeSize, badgeSize, 1.8, 1.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(246, 201, 69); // #F6C945
    doc.text(String(row.rank), badgeX + badgeSize / 2, rowMidY + 1.2, { align: 'center' });

    // 2. Match title & kickoff date/time
    const matchTextMaxW = colMatchW - 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.2);
    doc.setTextColor(24, 26, 31);
    const wrappedTitle = doc.splitTextToSize(row.matchTitle, matchTextMaxW) as string[];
    const titleLines = wrappedTitle.slice(0, 2);

    if (titleLines.length === 1) {
      doc.text(titleLines[0], colMatchX + 4, rowTop + 10.2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(94, 86, 77);
      doc.text(
        fitTextToWidth(doc, row.kickoffLabel, matchTextMaxW),
        colMatchX + 4,
        rowTop + 15.6
      );
    } else {
      doc.text(titleLines[0], colMatchX + 4, rowTop + 7.8);
      doc.text(titleLines[1], colMatchX + 4, rowTop + 12.2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(94, 86, 77);
      doc.text(
        fitTextToWidth(doc, row.kickoffLabel, matchTextMaxW),
        colMatchX + 4,
        rowTop + 17.6
      );
    }

    // 3. Suitable Markets (up to 3 side-by-side chips)
    const padRight = 5;
    const padLeft = 3;
    const areaX = colMarketsX + padLeft;
    const areaW = colMarketsW - padLeft - padRight;
    const chipH = 10;
    const chipY = rowMidY - chipH / 2;

    if (!row.hasBothFormations) {
      doc.setFillColor(255, 251, 235); // #FFFBEB
      doc.setDrawColor(217, 164, 24); // #D9A418
      doc.setLineWidth(0.35);
      doc.roundedRect(areaX, chipY, areaW, chipH, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(146, 64, 14); // #92400E
      doc.text(row.formationHint, areaX + areaW / 2, chipY + 6.2, { align: 'center' });
    } else {
      const gap = 3.2;
      const chipW = (areaW - gap * 2) / 3;
      row.markets.slice(0, 3).forEach((m, mIdx) => {
        const cx = areaX + mIdx * (chipW + gap);
        const palette = getMarketPalette(m.probability);
        doc.setFillColor(palette.bg[0], palette.bg[1], palette.bg[2]);
        doc.setDrawColor(palette.border[0], palette.border[1], palette.border[2]);
        doc.setLineWidth(0.35);
        doc.roundedRect(cx, chipY, chipW, chipH, 2, 2, 'FD');

        const pctStr = `${m.probability.toFixed(1)}%`;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.4);
        doc.setTextColor(palette.text[0], palette.text[1], palette.text[2]);
        const pctW = doc.getTextWidth(pctStr);
        const labelMaxW = Math.max(10, chipW - pctW - 7.5);

        doc.text(fitTextToWidth(doc, m.label, labelMaxW), cx + 3, chipY + 6.2);
        doc.text(pctStr, cx + chipW - 3, chipY + 6.2, { align: 'right' });
      });
    }
  });

  // Stroke outer rounded card border cleanly over all inner bands & dividers
  doc.setDrawColor(230, 213, 192);
  doc.setLineWidth(0.45);
  doc.roundedRect(marginX, marginY, cardWidth, totalCardH, 3.5, 3.5, 'S');

  doc.save(`ai-team-week-${targetWeek}-top5.pdf`);
}
