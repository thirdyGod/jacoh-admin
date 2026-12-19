import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  ConsolidatedReportData,
  DashboardKPIs,
  ExecutiveDashboardInsights,
  InventoryWithProduct,
  Organization,
} from '@/types';

interface PdfReportInput {
  kpis: DashboardKPIs;
  consolidatedReport: ConsolidatedReportData;
  insights: ExecutiveDashboardInsights;
  orgs: Organization[];
  lowStockItems: InventoryWithProduct[];
}

const BURGUNDY: [number, number, number] = [90, 26, 46]; // #5A1A2E
const BURGUNDY_DARK: [number, number, number] = [66, 17, 33]; // #421121
const TERRACOTTA: [number, number, number] = [212, 98, 43]; // #D4622B
const WARM_CREAM: [number, number, number] = [251, 248, 243]; // #FBF8F3
const WARM_TINT: [number, number, number] = [244, 237, 228]; // #F4EDE4
const BORDER_TAN: [number, number, number] = [226, 214, 200]; // #E2D6C8
const DARK_TEXT: [number, number, number] = [43, 26, 31]; // #2B1A1F
const MUTED_TEXT: [number, number, number] = [107, 90, 95]; // #6B5A5F
const EMERALD: [number, number, number] = [22, 128, 75]; // #16804B
const AMBER: [number, number, number] = [180, 105, 14]; // #B4690E
const CRIMSON: [number, number, number] = [185, 45, 45]; // #B92D2D

function fmtPHP(amount: number): string {
  return `PHP ${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

function getScoreColor(score: number): [number, number, number] {
  if (score >= 75) return EMERALD;
  if (score >= 55) return AMBER;
  return CRIMSON;
}

async function loadFontAsBase64(src: string): Promise<string | null> {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  } catch {
    return null;
  }
}

async function registerMontserratFont(doc: jsPDF): Promise<string> {
  const [regularB64, boldB64] = await Promise.all([
    loadFontAsBase64('/fonts/Montserrat-Regular.ttf'),
    loadFontAsBase64('/fonts/Montserrat-Bold.ttf'),
  ]);
  if (!regularB64 || !boldB64) {
    return 'helvetica';
  }
  doc.addFileToVFS('Montserrat-Regular.ttf', regularB64);
  doc.addFont('Montserrat-Regular.ttf', 'Montserrat', 'normal');
  doc.addFileToVFS('Montserrat-Bold.ttf', boldB64);
  doc.addFont('Montserrat-Bold.ttf', 'Montserrat', 'bold');
  return 'Montserrat';
}

async function loadImageAsDataUrl(src: string): Promise<string | null> {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  const docWithTable = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return docWithTable.lastAutoTable?.finalY ?? fallback;
}

function ensureSpace(doc: jsPDF, currentY: number, neededHeight: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + neededHeight > pageHeight - 20) {
    doc.addPage();
    return 24;
  }
  return currentY;
}

function drawSectionHeading(
  doc: jsPDF,
  fontFamily: string,
  title: string,
  subtitle: string,
  y: number,
  minFollowingHeight = 28
): number {
  const nextY = ensureSpace(doc, y, 16 + minFollowingHeight);
  doc.setFillColor(...TERRACOTTA);
  doc.roundedRect(14, nextY + 0.5, 2.5, 10, 1, 1, 'F');

  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...BURGUNDY);
  doc.text(title, 19.5, nextY + 4.5);

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED_TEXT);
  doc.text(subtitle, 19.5, nextY + 9.5);

  doc.setDrawColor(...BORDER_TAN);
  doc.setLineWidth(0.25);
  doc.line(14, nextY + 12.5, doc.internal.pageSize.getWidth() - 14, nextY + 12.5);

  return nextY + 16;
}

export async function generateConsolidatedExecutivePDF(input: PdfReportInput): Promise<void> {
  const { kpis, consolidatedReport, insights, orgs, lowStockItems } = input;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - 28; // 182mm

  // Load Montserrat font (matching system UI), JACOH emblem, and division logos
  const [fontFamily, emblemDataUrl, strandLogoUrl, stepLogoUrl, apparelLogoUrl] = await Promise.all([
    registerMontserratFont(doc),
    loadImageAsDataUrl('/jacoh-emblem-transparent.png'),
    loadImageAsDataUrl('/logos/strand-logo.png'),
    loadImageAsDataUrl('/logos/step-logo.png'),
    loadImageAsDataUrl('/logos/apparel-logo.png'),
  ]);
  const orgLogoMap: Record<string, string | null> = {
    HAIR: strandLogoUrl,
    SHOE: stepLogoUrl,
    CLOTHING: apparelLogoUrl,
  };
  doc.setFont(fontFamily, 'normal');

  // --- Branded Executive Header Banner ---
  doc.setFillColor(...BURGUNDY);
  doc.rect(0, 0, pageWidth, 38, 'F');

  // Subtle darker right-side decorative band
  doc.setFillColor(...BURGUNDY_DARK);
  doc.rect(pageWidth - 56, 0, 56, 38, 'F');

  // Terracotta accent stripe
  doc.setFillColor(...TERRACOTTA);
  doc.rect(0, 38, pageWidth, 1.8, 'F');

  // Rounded white badge for transparent emblem (442x532 aspect ratio)
  if (emblemDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14, 8, 22, 22, 5, 5, 'F');
    const emblemH = 16;
    const emblemW = emblemH * (442 / 532);
    doc.addImage(
      emblemDataUrl,
      'PNG',
      14 + (22 - emblemW) / 2,
      8 + (22 - emblemH) / 2,
      emblemW,
      emblemH
    );
  }

  const titleX = emblemDataUrl ? 41 : 14;
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(15.5);
  doc.setTextColor(255, 255, 255);
  doc.text('JACOH CORPORATION', titleX, 15.5);

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(9);
  doc.setTextColor(245, 235, 224);
  doc.text('Consolidated Enterprise Performance & Division Report', titleX, 21.5);

  doc.setFontSize(7.5);
  doc.setTextColor(225, 205, 198);
  const generatedStr = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  doc.text(`Generated: ${generatedStr}`, titleX, 28.5);

  // Right-side executive metadata block
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(7);
  doc.setTextColor(245, 185, 150);
  doc.text('EXECUTIVE BRIEF', pageWidth - 14, 13, { align: 'right' });

  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(`FY ${consolidatedReport.selected_year}`, pageWidth - 14, 19.5, { align: 'right' });

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(225, 205, 198);
  doc.text(`${orgs.length} Active Divisions`, pageWidth - 14, 25, { align: 'right' });
  doc.text('CONFIDENTIAL', pageWidth - 14, 30.5, { align: 'right' });

  let y = 47;

  // --- 1. Executive Summary KPI Cards ---
  y = drawSectionHeading(
    doc,
    fontFamily,
    '1. Executive Summary & Organization Health',
    'Consolidated financial, operational, and inventory health indicators across JACOH Corp',
    y,
    26
  );

  const overall = insights.overall_scorecard;
  const momPositive = kpis.revenue_change_pct >= 0;
  const kpiBoxes: Array<{
    label: string;
    value: string;
    sub: string;
    accent: [number, number, number];
    subColor: [number, number, number];
  }> = [
    {
      label: 'TOTAL NET REVENUE',
      value: fmtPHP(overall.net_revenue),
      sub: `${momPositive ? '+' : ''}${kpis.revenue_change_pct}% MoM`,
      accent: BURGUNDY,
      subColor: momPositive ? EMERALD : CRIMSON,
    },
    {
      label: 'GROSS PROFIT & MARGIN',
      value: fmtPHP(overall.gross_profit),
      sub: `${overall.gross_margin_pct}% Gross Margin`,
      accent: TERRACOTTA,
      subColor: MUTED_TEXT,
    },
    {
      label: 'ORG HEALTH SCORE',
      value: `${overall.health_score} / 100`,
      sub: `Rating: ${overall.grade}`,
      accent: getScoreColor(overall.health_score),
      subColor: getScoreColor(overall.health_score),
    },
    {
      label: 'ORDERS & AVG VALUE',
      value: `${overall.total_orders.toLocaleString('en-US')} Orders`,
      sub: `AOV: ${fmtPHP(overall.aov)}`,
      accent: BURGUNDY,
      subColor: MUTED_TEXT,
    },
  ];

  const cardGap = 4;
  const cardWidth = (contentWidth - cardGap * 3) / 4;
  kpiBoxes.forEach((box, idx) => {
    const x = 14 + idx * (cardWidth + cardGap);
    doc.setFillColor(...WARM_CREAM);
    doc.setDrawColor(...BORDER_TAN);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, cardWidth, 23, 2, 2, 'FD');

    // Top accent bar
    doc.setFillColor(...box.accent);
    doc.rect(x, y, cardWidth, 1.6, 'F');

    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(6);
    doc.setTextColor(...MUTED_TEXT);
    doc.text(box.label, x + 3.2, y + 6.5);

    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...DARK_TEXT);
    doc.text(box.value, x + 3.2, y + 13.5);

    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...box.subColor);
    doc.text(box.sub, x + 3.2, y + 19.5);
  });

  y += 30;

  // --- 2. Division Breakdown, Market Share & Scorecard ---
  y = drawSectionHeading(
    doc,
    fontFamily,
    '2. Division Breakdown, Market Share & Performance Scorecard',
    'Comparative profitability, fulfillment, stock health, and weighted score per subsidiary',
    y,
    38
  );

  const scorecardBody = [
    ...insights.company_scorecards.map((sc) => [
      `${sc.org_name} (${sc.org_code})`,
      fmtPHP(sc.net_revenue),
      fmtPHP(sc.gross_profit),
      `${sc.gross_margin_pct}%`,
      `${sc.market_share_pct}%`,
      `${sc.completion_rate_pct}%`,
      `${sc.refund_rate_pct}%`,
      `${sc.stock_health_pct}%`,
      `${sc.health_score}/100 (${sc.grade})`,
    ]),
    [
      'JACOH CORP (TOTAL)',
      fmtPHP(overall.net_revenue),
      fmtPHP(overall.gross_profit),
      `${overall.gross_margin_pct}%`,
      '100.0%',
      `${overall.completion_rate_pct}%`,
      `${overall.refund_rate_pct}%`,
      `${overall.stock_health_pct}%`,
      `${overall.health_score}/100 (${overall.grade})`,
    ],
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    styles: {
      font: fontFamily,
      cellPadding: { top: 2.4, right: 1.8, bottom: 2.4, left: 1.8 },
      lineColor: BORDER_TAN,
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: BURGUNDY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 6.5,
    },
    bodyStyles: {
      textColor: DARK_TEXT,
      fontSize: 6.5,
    },
    alternateRowStyles: {
      fillColor: WARM_CREAM,
    },
    columnStyles: {
      0: { cellWidth: 33, halign: 'left' },
      1: { cellWidth: 27, halign: 'right' },
      2: { cellWidth: 26, halign: 'right' },
      3: { cellWidth: 13, halign: 'right' },
      4: { cellWidth: 12, halign: 'right' },
      5: { cellWidth: 17, halign: 'right' },
      6: { cellWidth: 14, halign: 'right' },
      7: { cellWidth: 17, halign: 'right' },
      8: { cellWidth: 23, halign: 'left' },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index >= 1 && data.column.index <= 7) {
        data.cell.styles.halign = 'right';
      }
      if (data.section === 'body') {
        const isTotalRow = data.row.index === scorecardBody.length - 1;
        if (isTotalRow) {
          data.cell.styles.fillColor = WARM_TINT;
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = BURGUNDY;
        }
        if (data.column.index === 8) {
          const scoreVal = isTotalRow
            ? overall.health_score
            : insights.company_scorecards[data.row.index]?.health_score ?? 0;
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = getScoreColor(scoreVal);
        }
      }
    },
    head: [[
      'Division',
      'Net Revenue',
      'Gross Profit',
      'Margin',
      'Share',
      'Completion',
      'Refunds',
      'Stock Health',
      'Score',
    ]],
    body: scorecardBody,
  });

  y = getLastTableY(doc, y + 30) + 9;

  // --- 3. Monthly Revenue Trend for Selected Year ---
  y = drawSectionHeading(
    doc,
    fontFamily,
    `3. Monthly Revenue Breakdown (${consolidatedReport.selected_year})`,
    'Net revenue trajectory across all divisions by calendar month',
    y,
    40
  );

  const annualHair = consolidatedReport.monthly_sales.reduce((s, m) => s + m.hair_revenue, 0);
  const annualShoe = consolidatedReport.monthly_sales.reduce((s, m) => s + m.shoe_revenue, 0);
  const annualCloth = consolidatedReport.monthly_sales.reduce((s, m) => s + m.clothing_revenue, 0);
  const annualTotal = consolidatedReport.monthly_sales.reduce((s, m) => s + m.total, 0);

  const monthlyBody = [
    ...consolidatedReport.monthly_sales.map((m) => [
      m.month,
      fmtPHP(m.hair_revenue),
      fmtPHP(m.shoe_revenue),
      fmtPHP(m.clothing_revenue),
      fmtPHP(m.total),
    ]),
    [
      `FY ${consolidatedReport.selected_year} TOTAL`,
      fmtPHP(annualHair),
      fmtPHP(annualShoe),
      fmtPHP(annualCloth),
      fmtPHP(annualTotal),
    ],
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    styles: {
      font: fontFamily,
      cellPadding: { top: 2.2, right: 2.5, bottom: 2.2, left: 2.5 },
      lineColor: BORDER_TAN,
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: BURGUNDY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7,
    },
    bodyStyles: {
      textColor: DARK_TEXT,
      fontSize: 7,
    },
    alternateRowStyles: {
      fillColor: WARM_CREAM,
    },
    columnStyles: {
      0: { cellWidth: 30, halign: 'left' },
      1: { cellWidth: 38, halign: 'right' },
      2: { cellWidth: 38, halign: 'right' },
      3: { cellWidth: 38, halign: 'right' },
      4: { cellWidth: 38, halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index >= 1) {
        data.cell.styles.halign = 'right';
      }
      if (data.section === 'body' && data.row.index === monthlyBody.length - 1) {
        data.cell.styles.fillColor = WARM_TINT;
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.textColor = BURGUNDY;
      }
    },
    head: [['Month', 'Strand & Co. (HAIR)', 'JACOH Step (SHOE)', 'JACOH Apparel (CLOTHING)', 'Consolidated Total']],
    body: monthlyBody,
  });

  y = getLastTableY(doc, y + 40) + 9;

  // --- 4. Top Products & Top Customers per Company ---
  y = drawSectionHeading(
    doc,
    fontFamily,
    '4. Top Products & Top Customers by Company',
    'Top 5 revenue-generating products and highest-value customers per division',
    y,
    45
  );

  for (const org of orgs) {
    const topProds = insights.top_products_by_org[org.organization_id] ?? [];
    const topCusts = insights.top_customers_by_org[org.organization_id] ?? [];

    y = ensureSpace(doc, y, 42);

    // Division sub-header pill bar
    const orgLogoData = orgLogoMap[(org.org_code || '').toUpperCase()] ?? null;
    doc.setFillColor(...WARM_TINT);
    doc.setDrawColor(...BORDER_TAN);
    doc.setLineWidth(0.25);
    doc.roundedRect(14, y, contentWidth, 9, 1.5, 1.5, 'FD');

    doc.setFillColor(...BURGUNDY);
    doc.roundedRect(14, y, 2.5, 9, 1, 1, 'F');

    let labelX = 19;
    if (orgLogoData) {
      if ((org.org_code || '').toUpperCase() === 'HAIR') {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(18.5, y + 1.2, 6.6, 6.6, 1.2, 1.2, 'F');
        doc.addImage(orgLogoData, 'PNG', 19.1, y + 1.8, 5.4, 5.4);
      } else {
        doc.addImage(orgLogoData, 'PNG', 18.5, y + 1.2, 6.6, 6.6);
      }
      labelX = 27.5;
    }

    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...BURGUNDY);
    doc.text(`${org.org_name} (${org.org_code})`, labelX, y + 5.8);
    y += 11.5;

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
      theme: 'striped',
      styles: {
        font: fontFamily,
        cellPadding: { top: 2, right: 2, bottom: 2, left: 2 },
        valign: 'middle',
      },
      headStyles: {
        fillColor: [115, 45, 65],
        textColor: [255, 255, 255],
        fontSize: 7,
        fontStyle: 'bold',
      },
      bodyStyles: { fontSize: 7, textColor: DARK_TEXT },
      alternateRowStyles: { fillColor: WARM_CREAM },
      columnStyles: {
        0: { cellWidth: 46, halign: 'left' },
        1: { cellWidth: 24, halign: 'left' },
        2: { cellWidth: 28, halign: 'left' },
        3: { cellWidth: 16, halign: 'right' },
        4: { cellWidth: 32, halign: 'right' },
        5: { cellWidth: 18, halign: 'right' },
        6: { cellWidth: 18, halign: 'right' },
      },
      didParseCell: (data) => {
        if (data.section === 'head' && data.column.index >= 3) {
          data.cell.styles.halign = 'right';
        }
      },
      head: [['Top Product', 'SKU', 'Category', 'Units', 'Revenue', 'Margin', 'Stock Left']],
      body:
        topProds.length > 0
          ? topProds.map((p) => [
              p.name,
              p.sku,
              p.category_name,
              String(p.units_sold),
              fmtPHP(p.revenue),
              `${p.margin_pct}%`,
              String(p.stock_left),
            ])
          : [['No completed product sales recorded', '-', '-', '-', '-', '-', '-']],
    });

    y = getLastTableY(doc, y + 20) + 4;
    y = ensureSpace(doc, y, 22);

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
      theme: 'striped',
      styles: {
        font: fontFamily,
        cellPadding: { top: 2, right: 2, bottom: 2, left: 2 },
        valign: 'middle',
      },
      headStyles: {
        fillColor: TERRACOTTA,
        textColor: [255, 255, 255],
        fontSize: 7,
        fontStyle: 'bold',
      },
      bodyStyles: { fontSize: 7, textColor: DARK_TEXT },
      alternateRowStyles: { fillColor: WARM_CREAM },
      columnStyles: {
        0: { cellWidth: 38, halign: 'left' },
        1: { cellWidth: 44, halign: 'left' },
        2: { cellWidth: 16, halign: 'right' },
        3: { cellWidth: 30, halign: 'right' },
        4: { cellWidth: 30, halign: 'right' },
        5: { cellWidth: 24, halign: 'right' },
      },
      didParseCell: (data) => {
        if (data.section === 'head' && data.column.index >= 2) {
          data.cell.styles.halign = 'right';
        }
      },
      head: [['Top Customer', 'Contact', 'Orders', 'Total Spent', 'Avg Order Value', 'Last Order']],
      body:
        topCusts.length > 0
          ? topCusts.map((c) => [
              c.full_name,
              c.email || c.phone || '-',
              String(c.order_count),
              fmtPHP(c.total_spent),
              fmtPHP(c.aov),
              fmtDateShort(c.last_order_at),
            ])
          : [['No customer transactions recorded', '-', '-', '-', '-', '-']],
    });

    y = getLastTableY(doc, y + 20) + 8;
  }

  // --- 5. Payment Method Mix & Low-Stock Inventory Risks ---
  y = drawSectionHeading(
    doc,
    fontFamily,
    '5. Payment Channels & Inventory Replenishment Risks',
    'Consolidated payment method distribution and SKUs at or below reorder threshold',
    y,
    34
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    styles: {
      font: fontFamily,
      cellPadding: { top: 2.2, right: 2.5, bottom: 2.2, left: 2.5 },
      lineColor: BORDER_TAN,
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: { fillColor: BURGUNDY, textColor: [255, 255, 255], fontSize: 7.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 7.5, textColor: DARK_TEXT },
    alternateRowStyles: { fillColor: WARM_CREAM },
    columnStyles: {
      0: { cellWidth: 66, halign: 'left' },
      1: { cellWidth: 32, halign: 'right' },
      2: { cellWidth: 52, halign: 'right' },
      3: { cellWidth: 32, halign: 'right' },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index >= 1) {
        data.cell.styles.halign = 'right';
      }
    },
    head: [['Payment Method', 'Transactions', 'Net Amount', 'Share %']],
    body:
      insights.payment_mix.length > 0
        ? insights.payment_mix.map((pm) => [
            pm.method,
            String(pm.count),
            fmtPHP(pm.amount),
            `${pm.pct}%`,
          ])
        : [['No payment data', '0', fmtPHP(0), '0%']],
  });

  y = getLastTableY(doc, y + 20) + 6;
  y = ensureSpace(doc, y, 24);

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    styles: {
      font: fontFamily,
      cellPadding: { top: 2.2, right: 2.5, bottom: 2.2, left: 2.5 },
      lineColor: BORDER_TAN,
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: { fillColor: [179, 56, 44], textColor: [255, 255, 255], fontSize: 7.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 7.5, textColor: DARK_TEXT },
    alternateRowStyles: { fillColor: WARM_CREAM },
    columnStyles: {
      0: { cellWidth: 56, halign: 'left' },
      1: { cellWidth: 42, halign: 'left' },
      2: { cellWidth: 40, halign: 'left' },
      3: { cellWidth: 20, halign: 'right' },
      4: { cellWidth: 24, halign: 'right' },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index >= 3) {
        data.cell.styles.halign = 'right';
      }
      if (data.section === 'body' && data.column.index === 3 && lowStockItems.length > 0) {
        const item = lowStockItems[data.row.index];
        if (item && item.quantity === 0) {
          data.cell.styles.textColor = CRIMSON;
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
    head: [['Low-Stock Product', 'Variant', 'Division', 'Qty Left', 'Reorder Level']],
    body:
      lowStockItems.length > 0
        ? lowStockItems.slice(0, 15).map((item) => [
            item.product_name,
            item.variant_label || 'Standard',
            item.org_name,
            String(item.quantity),
            String(item.reorder_level),
          ])
        : [['All inventory items are above reorder thresholds', '-', '-', '-', '-']],
  });

  // --- Running Header (Pages 2+) & Running Footer (All Pages) ---
  const totalPages = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    if (i > 1) {
      doc.setFillColor(...BURGUNDY);
      doc.rect(0, 0, pageWidth, 2.2, 'F');
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...BURGUNDY);
      doc.text('JACOH CORPORATION', 14, 11);
      doc.setFont(fontFamily, 'normal');
      doc.setTextColor(...MUTED_TEXT);
      doc.text(
        `Consolidated Executive Report • FY ${consolidatedReport.selected_year}`,
        pageWidth - 14,
        11,
        { align: 'right' }
      );
      doc.setDrawColor(...BORDER_TAN);
      doc.setLineWidth(0.25);
      doc.line(14, 14, pageWidth - 14, 14);
    }

    doc.setDrawColor(...BORDER_TAN);
    doc.setLineWidth(0.25);
    doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);

    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...MUTED_TEXT);
    doc.text('JACOH Corporation • Centralized Executive Report (Confidential)', 14, pageHeight - 8);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
  }

  const filename = `JACOH_Consolidated_Executive_Report_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
}
