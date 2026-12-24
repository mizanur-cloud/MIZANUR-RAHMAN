import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { saveAs } from 'file-saver';
import { SchoolClass, SchoolSettings, Subject } from '../types';
import {
  ExamTermId,
  ExamTermWindow,
  SubjectTermClassCounts,
  TermActiveCalendarStats,
} from './annualPlanUtils';
import { BENGALI_DAY_NAMES } from './scheduleTiers';
import { loadSchoolLogoBytes, loadSchoolLogoImage } from './logoAsset';
import {
  addCompressedCanvasPage,
  createCompressedA4Pdf,
  createScaledPdfCanvas,
} from './pdfOptimize';

const BRAND_FOREST = '145343';
const BORDER_HEX = 'CBD5E1';
const CANVAS_FONT_STACK = `'Plus Jakarta Sans', 'SutonnyMJ-Universal', 'Noto Serif Bengali', 'Noto Sans Bengali', sans-serif`;

const DOC_FONT_CONFIG = {
  ascii: 'Calibri',
  hAnsi: 'Calibri',
  cs: 'SutonnyMJ',
  eastAsia: 'Noto Serif Bengali',
};

const CELL_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 1, color: BORDER_HEX },
  bottom: { style: BorderStyle.SINGLE, size: 1, color: BORDER_HEX },
  left: { style: BorderStyle.SINGLE, size: 1, color: BORDER_HEX },
  right: { style: BorderStyle.SINGLE, size: 1, color: BORDER_HEX },
};

const A4_LANDSCAPE_PAGE_PROPS = {
  page: {
    size: {
      width: 11906, // A4 short edge (210mm)
      height: 16838, // A4 long edge (297mm)
      orientation: PageOrientation.LANDSCAPE,
    },
    margin: {
      top: 480,
      bottom: 480,
      left: 520,
      right: 520,
    },
  },
};

export interface SubjectTermExportRow {
  subject: Subject;
  counts: SubjectTermClassCounts;
}

export interface ClassTermChartExportTotals {
  weeklyPeriods: number;
  byTerm: Record<ExamTermId, number>;
  halfYearlyCumulative: number;
  yearlyTotal: number;
}

export interface ClassTermChartExportPayload {
  cls: SchoolClass;
  rows: SubjectTermExportRow[];
  totals: ClassTermChartExportTotals;
  terms: ExamTermWindow[];
  termCalendarStats: Record<ExamTermId, TermActiveCalendarStats>;
  academicYear: string;
  settings: SchoolSettings;
}

export interface AllClassesTermSummaryRow {
  cls: SchoolClass;
  subjectCount: number;
  weeklyTotal: number;
  byTerm: Record<ExamTermId, number>;
  halfYearlyCumulative: number;
  yearlyTotal: number;
}

export interface AllClassesTermChartExportPayload {
  rows: AllClassesTermSummaryRow[];
  terms: ExamTermWindow[];
  termCalendarStats: Record<ExamTermId, TermActiveCalendarStats>;
  academicYear: string;
  settings: SchoolSettings;
}

export function safeFilePart(raw: string): string {
  return (raw || 'Class').trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Class';
}

function formatShortDateEn(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => Number.isNaN(n))) return isoDate;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });
}

function createDocxHeader(
  settings: SchoolSettings,
  academicYear: string,
  title: string,
  subtitle: string,
  logoBytes: Uint8Array | null
): Paragraph[] {
  const paragraphs: Paragraph[] = [];

  if (logoBytes) {
    paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          new ImageRun({
            type: 'jpg',
            data: logoBytes,
            transformation: { width: 48, height: 48 },
            altText: {
              name: 'SchoolLogo',
              description: 'School Logo',
              title: 'School Logo',
            },
          }),
        ],
      })
    );
  }

  const sessionMeta = [
    `Academic Session: ${academicYear}`,
    settings.schoolEiin ? `EIIN: ${settings.schoolEiin}` : '',
    settings.schoolCode ? `School Code: ${settings.schoolCode}` : '',
  ]
    .filter(Boolean)
    .join('  ·  ');

  paragraphs.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 30 },
      children: [
        new TextRun({
          text: (settings.schoolName || 'Icon Dreams School and College').toUpperCase(),
          bold: true,
          size: 30,
          color: BRAND_FOREST,
          font: DOC_FONT_CONFIG,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: sessionMeta,
          size: 18,
          color: '475569',
          font: DOC_FONT_CONFIG,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 30 },
      children: [
        new TextRun({
          text: title,
          bold: true,
          size: 24,
          color: '0F172A',
          font: DOC_FONT_CONFIG,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: subtitle,
          size: 18,
          color: BRAND_FOREST,
          bold: true,
          font: DOC_FONT_CONFIG,
        }),
      ],
    })
  );

  return paragraphs;
}

function createDocxSignatureFooter(settings: SchoolSettings): Paragraph[] {
  return [
    new Paragraph({
      spacing: { before: 180, after: 40 },
      alignment: AlignmentType.RIGHT,
      children: [
        new TextRun({
          text: '_______________________________',
          size: 18,
          color: '64748B',
          font: DOC_FONT_CONFIG,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: settings.principalName
            ? `${settings.principalName} · Principal`
            : 'Head of Institution / Principal',
          bold: true,
          size: 18,
          color: '1E293B',
          font: DOC_FONT_CONFIG,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.LEFT,
      children: [
        new TextRun({
          text: `Generated by MizanSoftIT · ${settings.schoolName} · A4 Landscape`,
          size: 16,
          color: '64748B',
          font: DOC_FONT_CONFIG,
        }),
      ],
    }),
  ];
}

function makeDocxCell(
  lines: { text: string; bold?: boolean; size?: number; color?: string }[],
  widthDxa: number,
  options?: {
    fill?: string;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
  }
): TableCell {
  return new TableCell({
    width: { size: widthDxa, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    borders: CELL_BORDERS,
    shading: options?.fill ? { fill: options.fill, type: ShadingType.CLEAR } : undefined,
    margins: { top: 80, bottom: 80, left: 90, right: 90 },
    children: lines.map(
      (line, idx) =>
        new Paragraph({
          alignment: options?.align ?? AlignmentType.RIGHT,
          spacing: { after: idx < lines.length - 1 ? 24 : 0 },
          children: [
            new TextRun({
              text: line.text,
              bold: Boolean(line.bold),
              size: line.size ?? 18,
              color: line.color ?? '0F172A',
              font: DOC_FONT_CONFIG,
            }),
          ],
        })
    ),
  });
}

// =====================================================================
// 1. WORD (.docx) A4 LANDSCAPE EXPORT — SELECTED CLASS SUBJECT-TERM TABLE
// =====================================================================
export async function exportClassTermChartDocx(payload: ClassTermChartExportPayload): Promise<void> {
  const { cls, rows, totals, terms, termCalendarStats, academicYear, settings } = payload;
  const logoBytes = await loadSchoolLogoBytes();

  const halfYearlyDays =
    (termCalendarStats.first_monthly?.activeClassDays || 0) +
    (termCalendarStats.second_monthly?.activeClassDays || 0) +
    (termCalendarStats.half_yearly?.activeClassDays || 0);
  const totalYearDays = terms.reduce(
    (sum, t) => sum + (termCalendarStats[t.id]?.activeClassDays || 0),
    0
  );

  // Printable width on A4 Landscape (16838 - 1040 margins = 15798 DXA)
  const colWidths = [580, 3818, 1400, 1400, 1400, 1500, 1400, 1400, 1400, 1500];
  const totalTableW = colWidths.reduce((a, b) => a + b, 0);

  const headerCells: TableCell[] = [
    makeDocxCell([{ text: '#', bold: true, size: 18, color: 'FFFFFF' }], colWidths[0], {
      fill: BRAND_FOREST,
      align: AlignmentType.CENTER,
    }),
    makeDocxCell(
      [
        { text: 'বিষয় (Subject)', bold: true, size: 18, color: 'FFFFFF' },
        { text: 'সাপ্তাহিক রুটিন', size: 15, color: 'D1FAE5' },
      ],
      colWidths[1],
      { fill: BRAND_FOREST, align: AlignmentType.LEFT }
    ),
    makeDocxCell(
      [
        { text: '1st Monthly', bold: true, size: 17, color: 'FFFFFF' },
        {
          text: `${formatShortDateEn(terms[0].startDate)}–${formatShortDateEn(terms[0].endDate)}`,
          size: 14,
          color: 'D1FAE5',
        },
        { text: `${termCalendarStats.first_monthly?.activeClassDays || 0} দিন`, size: 14, color: 'E2E8F0' },
      ],
      colWidths[2],
      { fill: BRAND_FOREST, align: AlignmentType.RIGHT }
    ),
    makeDocxCell(
      [
        { text: '2nd Monthly', bold: true, size: 17, color: 'FFFFFF' },
        {
          text: `${formatShortDateEn(terms[1].startDate)}–${formatShortDateEn(terms[1].endDate)}`,
          size: 14,
          color: 'D1FAE5',
        },
        { text: `${termCalendarStats.second_monthly?.activeClassDays || 0} দিন`, size: 14, color: 'E2E8F0' },
      ],
      colWidths[3],
      { fill: BRAND_FOREST, align: AlignmentType.RIGHT }
    ),
    makeDocxCell(
      [
        { text: 'Half Yearly', bold: true, size: 17, color: 'FFFFFF' },
        {
          text: `${formatShortDateEn(terms[2].startDate)}–${formatShortDateEn(terms[2].endDate)}`,
          size: 14,
          color: 'D1FAE5',
        },
        { text: `${termCalendarStats.half_yearly?.activeClassDays || 0} দিন`, size: 14, color: 'E2E8F0' },
      ],
      colWidths[4],
      { fill: BRAND_FOREST, align: AlignmentType.RIGHT }
    ),
    makeDocxCell(
      [
        { text: 'Half Yearly মোট', bold: true, size: 17, color: 'FFFFFF' },
        { text: '১ম+২য়+অর্ধবার্ষিক', size: 14, color: 'E0E7FF' },
      ],
      colWidths[5],
      { fill: '312E81', align: AlignmentType.RIGHT }
    ),
    makeDocxCell(
      [
        { text: '3rd Monthly', bold: true, size: 17, color: 'FFFFFF' },
        {
          text: `${formatShortDateEn(terms[3].startDate)}–${formatShortDateEn(terms[3].endDate)}`,
          size: 14,
          color: 'D1FAE5',
        },
        { text: `${termCalendarStats.third_monthly?.activeClassDays || 0} দিন`, size: 14, color: 'E2E8F0' },
      ],
      colWidths[6],
      { fill: BRAND_FOREST, align: AlignmentType.RIGHT }
    ),
    makeDocxCell(
      [
        { text: '4th Monthly', bold: true, size: 17, color: 'FFFFFF' },
        {
          text: `${formatShortDateEn(terms[4].startDate)}–${formatShortDateEn(terms[4].endDate)}`,
          size: 14,
          color: 'D1FAE5',
        },
        { text: `${termCalendarStats.fourth_monthly?.activeClassDays || 0} দিন`, size: 14, color: 'E2E8F0' },
      ],
      colWidths[7],
      { fill: BRAND_FOREST, align: AlignmentType.RIGHT }
    ),
    makeDocxCell(
      [
        { text: 'Final Exam', bold: true, size: 17, color: 'FFFFFF' },
        {
          text: `${formatShortDateEn(terms[5].startDate)}–${formatShortDateEn(terms[5].endDate)}`,
          size: 14,
          color: 'D1FAE5',
        },
        { text: `${termCalendarStats.final_exam?.activeClassDays || 0} দিন`, size: 14, color: 'E2E8F0' },
      ],
      colWidths[8],
      { fill: BRAND_FOREST, align: AlignmentType.RIGHT }
    ),
    makeDocxCell(
      [
        { text: 'বার্ষিক মোট', bold: true, size: 17, color: 'FFFFFF' },
        { text: 'All 6 Terms', size: 14, color: 'D1FAE5' },
      ],
      colWidths[9],
      { fill: '065F46', align: AlignmentType.RIGHT }
    ),
  ];

  const dataRows = rows.map(({ subject, counts }, idx) => {
    const rowBg = idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
    const daysBn = counts.activeDays
      .map(d => BENGALI_DAY_NAMES[d]?.slice(0, 3) || d.slice(0, 3))
      .join(', ');
    const subMeta = `${counts.weeklyPeriods}/সপ্তাহ${daysBn ? ` · ${daysBn}` : ''}${
      !counts.hasExplicitRoutineEntries ? ' (অনুমিত)' : ''
    }`;

    return new TableRow({
      cantSplit: true,
      children: [
        makeDocxCell([{ text: String(idx + 1), size: 17, color: '64748B' }], colWidths[0], {
          fill: rowBg,
          align: AlignmentType.CENTER,
        }),
        makeDocxCell(
          [
            { text: subject.name, bold: true, size: 18, color: '0F172A' },
            { text: subMeta, size: 14, color: '64748B' },
          ],
          colWidths[1],
          { fill: rowBg, align: AlignmentType.LEFT }
        ),
        makeDocxCell([{ text: String(counts.byTerm.first_monthly), bold: true }], colWidths[2], {
          fill: rowBg,
        }),
        makeDocxCell([{ text: String(counts.byTerm.second_monthly), bold: true }], colWidths[3], {
          fill: rowBg,
        }),
        makeDocxCell([{ text: String(counts.byTerm.half_yearly), bold: true }], colWidths[4], {
          fill: rowBg,
        }),
        makeDocxCell(
          [{ text: String(counts.halfYearlyCumulative), bold: true, color: '3730A3' }],
          colWidths[5],
          { fill: 'EEF2FF' }
        ),
        makeDocxCell([{ text: String(counts.byTerm.third_monthly), bold: true }], colWidths[6], {
          fill: rowBg,
        }),
        makeDocxCell([{ text: String(counts.byTerm.fourth_monthly), bold: true }], colWidths[7], {
          fill: rowBg,
        }),
        makeDocxCell([{ text: String(counts.byTerm.final_exam), bold: true }], colWidths[8], {
          fill: rowBg,
        }),
        makeDocxCell(
          [{ text: String(counts.yearlyTotal), bold: true, color: BRAND_FOREST }],
          colWidths[9],
          { fill: 'ECFDF5' }
        ),
      ],
    });
  });

  const totalsRow = new TableRow({
    cantSplit: true,
    children: [
      makeDocxCell([{ text: 'Σ', bold: true, color: '0F172A' }], colWidths[0], {
        fill: 'F1F5F9',
        align: AlignmentType.CENTER,
      }),
      makeDocxCell(
        [
          { text: `${cls.name} সর্বমোট ক্লাস`, bold: true, size: 18 },
          { text: `(${totals.weeklyPeriods} পিরিয়ড/সপ্তাহ)`, size: 15, color: '475569' },
        ],
        colWidths[1],
        { fill: 'F1F5F9', align: AlignmentType.LEFT }
      ),
      makeDocxCell([{ text: String(totals.byTerm.first_monthly), bold: true }], colWidths[2], {
        fill: 'F1F5F9',
      }),
      makeDocxCell([{ text: String(totals.byTerm.second_monthly), bold: true }], colWidths[3], {
        fill: 'F1F5F9',
      }),
      makeDocxCell([{ text: String(totals.byTerm.half_yearly), bold: true }], colWidths[4], {
        fill: 'F1F5F9',
      }),
      makeDocxCell(
        [{ text: String(totals.halfYearlyCumulative), bold: true, color: '312E81' }],
        colWidths[5],
        { fill: 'E0E7FF' }
      ),
      makeDocxCell([{ text: String(totals.byTerm.third_monthly), bold: true }], colWidths[6], {
        fill: 'F1F5F9',
      }),
      makeDocxCell([{ text: String(totals.byTerm.fourth_monthly), bold: true }], colWidths[7], {
        fill: 'F1F5F9',
      }),
      makeDocxCell([{ text: String(totals.byTerm.final_exam), bold: true }], colWidths[8], {
        fill: 'F1F5F9',
      }),
      makeDocxCell(
        [{ text: String(totals.yearlyTotal), bold: true, color: BRAND_FOREST }],
        colWidths[9],
        { fill: 'D1FAE5' }
      ),
    ],
  });

  const table = new Table({
    width: { size: totalTableW, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: colWidths,
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: headerCells }),
      ...dataRows,
      totalsRow,
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: A4_LANDSCAPE_PAGE_PROPS,
        children: [
          ...createDocxHeader(
            settings,
            academicYear,
            `${cls.name} — পরীক্ষাভিত্তিক ক্লাস সংখ্যা তালিকা (Subject-Term Table)`,
            `অর্ধবার্ষিক পর্যন্ত মোট কর্মদিবস: ${halfYearlyDays} দিন  ·  বার্ষিক মোট: ${totalYearDays} দিন  ·  মোট বিষয়: ${rows.length}টি`,
            logoBytes
          ),
          table,
          ...createDocxSignatureFooter(settings),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${safeFilePart(cls.name)}_Subject_Term_Table_${academicYear}_A4.docx`);
}

// =====================================================================
// 2. WORD (.docx) A4 LANDSCAPE EXPORT — ALL CLASSES SUMMARY TABLE
// =====================================================================
export async function exportAllClassesTermChartDocx(
  payload: AllClassesTermChartExportPayload
): Promise<void> {
  const { rows, terms, termCalendarStats, academicYear, settings } = payload;
  const logoBytes = await loadSchoolLogoBytes();
  const colWidths = [2598, 1200, 1450, 1450, 1450, 1650, 1450, 1450, 1450, 1650];
  const totalTableW = colWidths.reduce((a, b) => a + b, 0);

  const headerCells: TableCell[] = [
    makeDocxCell([{ text: 'শ্রেণি (Class)', bold: true, size: 18, color: 'FFFFFF' }], colWidths[0], {
      fill: BRAND_FOREST,
      align: AlignmentType.LEFT,
    }),
    makeDocxCell([{ text: 'বিষয়', bold: true, size: 18, color: 'FFFFFF' }], colWidths[1], {
      fill: BRAND_FOREST,
    }),
    makeDocxCell([{ text: '1st Monthly', bold: true, size: 17, color: 'FFFFFF' }], colWidths[2], {
      fill: BRAND_FOREST,
    }),
    makeDocxCell([{ text: '2nd Monthly', bold: true, size: 17, color: 'FFFFFF' }], colWidths[3], {
      fill: BRAND_FOREST,
    }),
    makeDocxCell([{ text: 'Half Yearly', bold: true, size: 17, color: 'FFFFFF' }], colWidths[4], {
      fill: BRAND_FOREST,
    }),
    makeDocxCell([{ text: 'Half Yearly মোট', bold: true, size: 17, color: 'FFFFFF' }], colWidths[5], {
      fill: '312E81',
    }),
    makeDocxCell([{ text: '3rd Monthly', bold: true, size: 17, color: 'FFFFFF' }], colWidths[6], {
      fill: BRAND_FOREST,
    }),
    makeDocxCell([{ text: '4th Monthly', bold: true, size: 17, color: 'FFFFFF' }], colWidths[7], {
      fill: BRAND_FOREST,
    }),
    makeDocxCell([{ text: 'Final Exam', bold: true, size: 17, color: 'FFFFFF' }], colWidths[8], {
      fill: BRAND_FOREST,
    }),
    makeDocxCell([{ text: 'বার্ষিক মোট', bold: true, size: 17, color: 'FFFFFF' }], colWidths[9], {
      fill: '065F46',
    }),
  ];

  const dataRows = rows.map((row, idx) => {
    const bg = idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
    return new TableRow({
      cantSplit: true,
      children: [
        makeDocxCell(
          [
            { text: row.cls.name, bold: true, size: 18 },
            { text: `${row.weeklyTotal} পিরিয়ড/সপ্তাহ`, size: 14, color: '64748B' },
          ],
          colWidths[0],
          { fill: bg, align: AlignmentType.LEFT }
        ),
        makeDocxCell([{ text: String(row.subjectCount) }], colWidths[1], { fill: bg }),
        makeDocxCell([{ text: String(row.byTerm.first_monthly), bold: true }], colWidths[2], { fill: bg }),
        makeDocxCell([{ text: String(row.byTerm.second_monthly), bold: true }], colWidths[3], { fill: bg }),
        makeDocxCell([{ text: String(row.byTerm.half_yearly), bold: true }], colWidths[4], { fill: bg }),
        makeDocxCell(
          [{ text: String(row.halfYearlyCumulative), bold: true, color: '3730A3' }],
          colWidths[5],
          { fill: 'EEF2FF' }
        ),
        makeDocxCell([{ text: String(row.byTerm.third_monthly), bold: true }], colWidths[6], { fill: bg }),
        makeDocxCell([{ text: String(row.byTerm.fourth_monthly), bold: true }], colWidths[7], { fill: bg }),
        makeDocxCell([{ text: String(row.byTerm.final_exam), bold: true }], colWidths[8], { fill: bg }),
        makeDocxCell(
          [{ text: String(row.yearlyTotal), bold: true, color: BRAND_FOREST }],
          colWidths[9],
          { fill: 'ECFDF5' }
        ),
      ],
    });
  });

  const totalYearDays = terms.reduce(
    (sum, t) => sum + (termCalendarStats[t.id]?.activeClassDays || 0),
    0
  );

  const table = new Table({
    width: { size: totalTableW, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: colWidths,
    rows: [new TableRow({ tableHeader: true, cantSplit: true, children: headerCells }), ...dataRows],
  });

  const doc = new Document({
    sections: [
      {
        properties: A4_LANDSCAPE_PAGE_PROPS,
        children: [
          ...createDocxHeader(
            settings,
            academicYear,
            'সকল শ্রেণির পরীক্ষাভিত্তিক ক্লাস সংখ্যা তালিকা (All Classes Summary)',
            `সেশন ${academicYear}  ·  মোট শ্রেণি: ${rows.length}টি  ·  বার্ষিক কর্মদিবস: ${totalYearDays} দিন`,
            logoBytes
          ),
          table,
          ...createDocxSignatureFooter(settings),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `All_Classes_Subject_Term_Summary_${academicYear}_A4.docx`);
}

// =====================================================================
// CANVAS HIGH-DPI PDF HELPERS (EXACT A4 LANDSCAPE 297:210)
// =====================================================================
function drawFittedCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  weight: string,
  startPx: number,
  minPx: number,
  color: string,
  align: CanvasTextAlign = 'center'
) {
  let size = startPx;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;

  while (size > minPx) {
    ctx.font = `${weight} ${size}px ${CANVAS_FONT_STACK}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 1;
  }
  ctx.font = `${weight} ${size}px ${CANVAS_FONT_STACK}`;

  let output = text;
  if (ctx.measureText(output).width > maxWidth) {
    while (output.length > 1 && ctx.measureText(`${output}…`).width > maxWidth) {
      output = output.slice(0, -1);
    }
    output = `${output}…`;
  }
  ctx.fillText(output, x, y, maxWidth);
}

export interface PdfColumnDef {
  title: string;
  sub1?: string;
  sub2?: string;
  width: number;
  align: 'left' | 'center' | 'right';
  headerFill?: string;
  cellFill?: string;
  totalFill?: string;
  textColor?: string;
}

export interface PdfRowDef {
  cells: { primary: string; secondary?: string }[];
}

export function renderPaginatedA4TablePdf(params: {
  title: string;
  subtitle: string;
  academicYear: string;
  settings: SchoolSettings;
  columns: PdfColumnDef[];
  rows: PdfRowDef[];
  totalsRow?: PdfRowDef;
  logoImg: HTMLImageElement | null;
  fileName: string;
}) {
  const { title, subtitle, academicYear, settings, columns, rows, totalsRow, logoImg, fileName } = params;
  const W = 2400;
  const H = 1697; // Exact A4 Landscape 297:210 ratio
  const marginX = 84;
  const tableW = W - marginX * 2;
  const tableTop = 278;
  const headerH = 104;
  const footerReserve = 120;
  const maxBodyH = H - tableTop - headerH - footerReserve;
  const maxRowsPerPage = Math.max(8, Math.min(13, Math.floor(maxBodyH / 84)));

  const chunks: PdfRowDef[][] = [];
  for (let i = 0; i < Math.max(1, rows.length); i += maxRowsPerPage) {
    chunks.push(rows.slice(i, i + maxRowsPerPage));
  }

  const doc = createCompressedA4Pdf('landscape');
  const totalPages = chunks.length;

  chunks.forEach((pageRows, pageIdx) => {
    if (pageIdx > 0) doc.addPage();

    const { canvas, ctx } = createScaledPdfCanvas(W, H, 0.85);
    if (!ctx) return;

    // White A4 background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Top forest accent bar
    ctx.fillStyle = '#145343';
    ctx.fillRect(marginX, 56, tableW, 8);

    if (logoImg) {
      ctx.drawImage(logoImg, marginX + 10, 80, 136, 136);
    }

    const maxHeaderW = W - 560;
    drawFittedCanvasText(
      ctx,
      (settings.schoolName || 'Icon Dreams School and College').toUpperCase(),
      W / 2,
      108,
      maxHeaderW,
      '700',
      42,
      24,
      '#145343',
      'center'
    );

    const sessionMeta = [
      `Academic Session: ${academicYear}`,
      settings.schoolEiin ? `EIIN: ${settings.schoolEiin}` : '',
      settings.schoolCode ? `School Code: ${settings.schoolCode}` : '',
    ]
      .filter(Boolean)
      .join('  ·  ');
    drawFittedCanvasText(ctx, sessionMeta, W / 2, 152, maxHeaderW, '500', 22, 14, '#475569', 'center');
    drawFittedCanvasText(ctx, title, W / 2, 194, maxHeaderW, '700', 31, 18, '#0F172A', 'center');
    drawFittedCanvasText(ctx, subtitle, W / 2, 232, maxHeaderW, '600', 22, 14, '#145343', 'center');

    // Hairline rule
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(marginX, 258);
    ctx.lineTo(W - marginX, 258);
    ctx.stroke();

    // Scale column widths to exact tableW
    const rawTotalW = columns.reduce((s, c) => s + c.width, 0);
    const colXs: number[] = [];
    const colWs: number[] = [];
    let curX = marginX;
    columns.forEach(c => {
      const w = (c.width / rawTotalW) * tableW;
      colXs.push(curX);
      colWs.push(w);
      curX += w;
    });

    // Draw Table Header
    columns.forEach((col, cIdx) => {
      const cx = colXs[cIdx];
      const cw = colWs[cIdx];
      ctx.fillStyle = col.headerFill || '#145343';
      ctx.fillRect(cx, tableTop, cw, headerH);
      ctx.strokeStyle = '#0F3F33';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx, tableTop, cw, headerH);

      const textX =
        col.align === 'left' ? cx + 16 : col.align === 'right' ? cx + cw - 16 : cx + cw / 2;
      if (col.sub1 && col.sub2) {
        drawFittedCanvasText(ctx, col.title, textX, tableTop + 26, cw - 20, '700', 21, 13, '#FFFFFF', col.align);
        drawFittedCanvasText(ctx, col.sub1, textX, tableTop + 56, cw - 20, '500', 16, 11, '#D1FAE5', col.align);
        drawFittedCanvasText(ctx, col.sub2, textX, tableTop + 82, cw - 20, '600', 16, 11, '#E2E8F0', col.align);
      } else if (col.sub1) {
        drawFittedCanvasText(ctx, col.title, textX, tableTop + 34, cw - 20, '700', 21, 13, '#FFFFFF', col.align);
        drawFittedCanvasText(ctx, col.sub1, textX, tableTop + 70, cw - 20, '500', 16, 11, '#D1FAE5', col.align);
      } else {
        drawFittedCanvasText(ctx, col.title, textX, tableTop + headerH / 2, cw - 20, '700', 22, 13, '#FFFFFF', col.align);
      }
    });

    // Calculate row height dynamically to fill comfortably without squeezing
    const isLastPage = pageIdx === totalPages - 1;
    const includeTotals = Boolean(isLastPage && totalsRow);
    const totalRowSlots = pageRows.length + (includeTotals ? 1 : 0);
    const rowH = Math.min(92, Math.max(66, Math.floor(maxBodyH / Math.max(1, totalRowSlots))));

    // Draw Body Rows
    pageRows.forEach((row, rIdx) => {
      const ry = tableTop + headerH + rIdx * rowH;
      const altBg = rIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';

      row.cells.forEach((cell, cIdx) => {
        const col = columns[cIdx];
        const cx = colXs[cIdx];
        const cw = colWs[cIdx];

        ctx.fillStyle = col.cellFill || altBg;
        ctx.fillRect(cx, ry, cw, rowH);
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx, ry, cw, rowH);

        const textX =
          col.align === 'left' ? cx + 16 : col.align === 'right' ? cx + cw - 16 : cx + cw / 2;
        const primaryColor = col.textColor || '#0F172A';

        if (cell.secondary) {
          drawFittedCanvasText(
            ctx,
            cell.primary,
            textX,
            ry + rowH * 0.36,
            cw - 24,
            '700',
            22,
            13,
            primaryColor,
            col.align
          );
          drawFittedCanvasText(
            ctx,
            cell.secondary,
            textX,
            ry + rowH * 0.72,
            cw - 24,
            '500',
            16,
            11,
            '#64748B',
            col.align
          );
        } else {
          drawFittedCanvasText(
            ctx,
            cell.primary,
            textX,
            ry + rowH / 2,
            cw - 20,
            cIdx === 0 ? '600' : '700',
            23,
            14,
            cIdx === 0 ? '#64748B' : primaryColor,
            col.align
          );
        }
      });
    });

    // Draw Totals Footer Row on final page
    if (includeTotals && totalsRow) {
      const ry = tableTop + headerH + pageRows.length * rowH;
      totalsRow.cells.forEach((cell, cIdx) => {
        const col = columns[cIdx];
        const cx = colXs[cIdx];
        const cw = colWs[cIdx];

        ctx.fillStyle = col.totalFill || '#F1F5F9';
        ctx.fillRect(cx, ry, cw, rowH);
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx, ry, cw, rowH);

        const textX =
          col.align === 'left' ? cx + 16 : col.align === 'right' ? cx + cw - 16 : cx + cw / 2;
        const primaryColor = col.textColor || '#0F172A';

        if (cell.secondary) {
          drawFittedCanvasText(
            ctx,
            cell.primary,
            textX,
            ry + rowH * 0.36,
            cw - 24,
            '800',
            22,
            13,
            primaryColor,
            col.align
          );
          drawFittedCanvasText(
            ctx,
            cell.secondary,
            textX,
            ry + rowH * 0.72,
            cw - 24,
            '600',
            16,
            11,
            '#475569',
            col.align
          );
        } else {
          drawFittedCanvasText(
            ctx,
            cell.primary,
            textX,
            ry + rowH / 2,
            cw - 20,
            '800',
            24,
            14,
            primaryColor,
            col.align
          );
        }
      });
    }

    // Footer & Signature Line
    const footerY = H - 56;
    drawFittedCanvasText(
      ctx,
      `Generated by MizanSoftIT · ${settings.schoolName} · A4 · Page ${pageIdx + 1} of ${totalPages}`,
      marginX,
      footerY,
      860,
      '500',
      18,
      12,
      '#64748B',
      'left'
    );
    drawFittedCanvasText(
      ctx,
      'Prepared By: Md. Mizanur Rahman',
      W / 2 + 40,
      footerY,
      520,
      '600',
      18,
      12,
      '#334155',
      'center'
    );

    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(W - 440, footerY - 24);
    ctx.lineTo(W - marginX, footerY - 24);
    ctx.stroke();

    drawFittedCanvasText(
      ctx,
      settings.principalName ? `${settings.principalName} · Principal` : 'Head of Institution / Principal',
      W - marginX,
      footerY,
      440,
      '600',
      18,
      12,
      '#1E293B',
      'right'
    );

    addCompressedCanvasPage(doc, canvas, 297, 210, 0.86);
  });

  doc.save(fileName);
}

// =====================================================================
// 3. PDF A4 LANDSCAPE EXPORT — SELECTED CLASS SUBJECT-TERM TABLE
// =====================================================================
export async function exportClassTermChartPdf(payload: ClassTermChartExportPayload): Promise<void> {
  const { cls, rows, totals, terms, termCalendarStats, academicYear, settings } = payload;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly
    }
  }
  const logoImg = await loadSchoolLogoImage();

  const halfYearlyDays =
    (termCalendarStats.first_monthly?.activeClassDays || 0) +
    (termCalendarStats.second_monthly?.activeClassDays || 0) +
    (termCalendarStats.half_yearly?.activeClassDays || 0);
  const totalYearDays = terms.reduce(
    (sum, t) => sum + (termCalendarStats[t.id]?.activeClassDays || 0),
    0
  );

  const columns: PdfColumnDef[] = [
    { title: '#', width: 70, align: 'center' },
    { title: 'বিষয় ও সাপ্তাহিক রুটিন', sub1: 'Subject & Weekly Schedule', width: 520, align: 'left' },
    {
      title: '1st Monthly',
      sub1: `${formatShortDateEn(terms[0].startDate)}–${formatShortDateEn(terms[0].endDate)}`,
      sub2: `${termCalendarStats.first_monthly?.activeClassDays || 0} দিন`,
      width: 195,
      align: 'right',
    },
    {
      title: '2nd Monthly',
      sub1: `${formatShortDateEn(terms[1].startDate)}–${formatShortDateEn(terms[1].endDate)}`,
      sub2: `${termCalendarStats.second_monthly?.activeClassDays || 0} দিন`,
      width: 195,
      align: 'right',
    },
    {
      title: 'Half Yearly',
      sub1: `${formatShortDateEn(terms[2].startDate)}–${formatShortDateEn(terms[2].endDate)}`,
      sub2: `${termCalendarStats.half_yearly?.activeClassDays || 0} দিন`,
      width: 195,
      align: 'right',
    },
    {
      title: 'Half Yearly মোট',
      sub1: '১ম+২য়+অর্ধবার্ষিক',
      width: 215,
      align: 'right',
      headerFill: '#312E81',
      cellFill: '#EEF2FF',
      totalFill: '#E0E7FF',
      textColor: '#312E81',
    },
    {
      title: '3rd Monthly',
      sub1: `${formatShortDateEn(terms[3].startDate)}–${formatShortDateEn(terms[3].endDate)}`,
      sub2: `${termCalendarStats.third_monthly?.activeClassDays || 0} দিন`,
      width: 195,
      align: 'right',
    },
    {
      title: '4th Monthly',
      sub1: `${formatShortDateEn(terms[4].startDate)}–${formatShortDateEn(terms[4].endDate)}`,
      sub2: `${termCalendarStats.fourth_monthly?.activeClassDays || 0} দিন`,
      width: 195,
      align: 'right',
    },
    {
      title: 'Final Exam',
      sub1: `${formatShortDateEn(terms[5].startDate)}–${formatShortDateEn(terms[5].endDate)}`,
      sub2: `${termCalendarStats.final_exam?.activeClassDays || 0} দিন`,
      width: 195,
      align: 'right',
    },
    {
      title: 'বার্ষিক মোট',
      sub1: 'All 6 Terms',
      width: 215,
      align: 'right',
      headerFill: '#065F46',
      cellFill: '#ECFDF5',
      totalFill: '#D1FAE5',
      textColor: '#145343',
    },
  ];

  const pdfRows: PdfRowDef[] = rows.map(({ subject, counts }, idx) => {
    const daysBn = counts.activeDays
      .map(d => BENGALI_DAY_NAMES[d]?.slice(0, 3) || d.slice(0, 3))
      .join(', ');
    const subMeta = `${counts.weeklyPeriods}/সপ্তাহ${daysBn ? ` · ${daysBn}` : ''}${
      !counts.hasExplicitRoutineEntries ? ' · অনুমিত' : ''
    }`;
    return {
      cells: [
        { primary: String(idx + 1) },
        { primary: subject.name, secondary: subMeta },
        { primary: String(counts.byTerm.first_monthly) },
        { primary: String(counts.byTerm.second_monthly) },
        { primary: String(counts.byTerm.half_yearly) },
        { primary: String(counts.halfYearlyCumulative) },
        { primary: String(counts.byTerm.third_monthly) },
        { primary: String(counts.byTerm.fourth_monthly) },
        { primary: String(counts.byTerm.final_exam) },
        { primary: String(counts.yearlyTotal) },
      ],
    };
  });

  const totalsRow: PdfRowDef = {
    cells: [
      { primary: 'Σ' },
      { primary: `${cls.name} সর্বমোট ক্লাস`, secondary: `${totals.weeklyPeriods} পিরিয়ড/সপ্তাহ` },
      { primary: String(totals.byTerm.first_monthly) },
      { primary: String(totals.byTerm.second_monthly) },
      { primary: String(totals.byTerm.half_yearly) },
      { primary: String(totals.halfYearlyCumulative) },
      { primary: String(totals.byTerm.third_monthly) },
      { primary: String(totals.byTerm.fourth_monthly) },
      { primary: String(totals.byTerm.final_exam) },
      { primary: String(totals.yearlyTotal) },
    ],
  };

  renderPaginatedA4TablePdf({
    title: `${cls.name} — পরীক্ষাভিত্তিক ক্লাস সংখ্যা তালিকা (Subject-Term Table)`,
    subtitle: `অর্ধবার্ষিক পর্যন্ত: ${halfYearlyDays} কর্মদিবস  ·  বার্ষিক মোট: ${totalYearDays} কর্মদিবস  ·  মোট বিষয়: ${rows.length}টি`,
    academicYear,
    settings,
    columns,
    rows: pdfRows,
    totalsRow,
    logoImg,
    fileName: `${safeFilePart(cls.name)}_Subject_Term_Table_${academicYear}_A4.pdf`,
  });
}

// =====================================================================
// 4. PDF A4 LANDSCAPE EXPORT — ALL CLASSES SUMMARY TABLE
// =====================================================================
export async function exportAllClassesTermChartPdf(
  payload: AllClassesTermChartExportPayload
): Promise<void> {
  const { rows, terms, termCalendarStats, academicYear, settings } = payload;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly
    }
  }
  const logoImg = await loadSchoolLogoImage();

  const totalYearDays = terms.reduce(
    (sum, t) => sum + (termCalendarStats[t.id]?.activeClassDays || 0),
    0
  );

  const columns: PdfColumnDef[] = [
    { title: 'শ্রেণি (Class)', width: 340, align: 'left' },
    { title: 'বিষয়', width: 150, align: 'right' },
    { title: '1st Monthly', width: 205, align: 'right' },
    { title: '2nd Monthly', width: 205, align: 'right' },
    { title: 'Half Yearly', width: 205, align: 'right' },
    {
      title: 'Half Yearly মোট',
      width: 230,
      align: 'right',
      headerFill: '#312E81',
      cellFill: '#EEF2FF',
      textColor: '#312E81',
    },
    { title: '3rd Monthly', width: 205, align: 'right' },
    { title: '4th Monthly', width: 205, align: 'right' },
    { title: 'Final Exam', width: 205, align: 'right' },
    {
      title: 'বার্ষিক মোট',
      width: 230,
      align: 'right',
      headerFill: '#065F46',
      cellFill: '#ECFDF5',
      textColor: '#145343',
    },
  ];

  const pdfRows: PdfRowDef[] = rows.map(row => ({
    cells: [
      { primary: row.cls.name, secondary: `${row.weeklyTotal} পিরিয়ড/সপ্তাহ` },
      { primary: String(row.subjectCount) },
      { primary: String(row.byTerm.first_monthly) },
      { primary: String(row.byTerm.second_monthly) },
      { primary: String(row.byTerm.half_yearly) },
      { primary: String(row.halfYearlyCumulative) },
      { primary: String(row.byTerm.third_monthly) },
      { primary: String(row.byTerm.fourth_monthly) },
      { primary: String(row.byTerm.final_exam) },
      { primary: String(row.yearlyTotal) },
    ],
  }));

  renderPaginatedA4TablePdf({
    title: 'সকল শ্রেণির পরীক্ষাভিত্তিক ক্লাস সংখ্যা তালিকা (All Classes Summary)',
    subtitle: `সেশন ${academicYear}  ·  মোট শ্রেণি: ${rows.length}টি  ·  বার্ষিক কর্মদিবস: ${totalYearDays} দিন`,
    academicYear,
    settings,
    columns,
    rows: pdfRows,
    logoImg,
    fileName: `All_Classes_Subject_Term_Summary_${academicYear}_A4.pdf`,
  });
}
