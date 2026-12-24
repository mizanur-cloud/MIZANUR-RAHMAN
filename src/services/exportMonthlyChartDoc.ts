import {
  AnnualSubjectPlan,
  DayOfWeek,
  LessonPlanEntry,
  SchoolClass,
  SchoolSettings,
  Subject,
  TimetableEntry,
} from '../types';
import {
  CALENDAR_MONTHS,
  ClassMonthlySummaryRow,
  computeClassMonthlySubjectMatrix,
  MonthDefinition,
  MonthlyCalendarStats,
  SubjectMonthlyMatrixRow,
} from './monthlyClassChart';
import { loadSchoolLogoImage } from './logoAsset';
import {
  PdfColumnDef,
  PdfRowDef,
  renderPaginatedA4TablePdf,
  safeFilePart,
} from './exportTermChartDoc';
import {
  addCompressedCanvasPage,
  createCompressedA4Pdf,
  createScaledPdfCanvas,
} from './pdfOptimize';

const CANVAS_FONT_STACK = `'Plus Jakarta Sans', 'SutonnyMJ-Universal', 'Noto Serif Bengali', 'Noto Sans Bengali', sans-serif`;

async function preparePdfAssets() {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly
    }
  }
  return loadSchoolLogoImage();
}

function drawFittedText(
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

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        // Combine remaining words into last line
        const rest = [current, ...words.slice(i + 1)].join(' ');
        current = rest;
        break;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

// =====================================================================
// 1. PDF A4 LANDSCAPE — SINGLE MONTH: ALL CLASSES (ROWS) × SUBJECTS (COLS)
//    Left column = All Classes, Top header row = All Subjects
// =====================================================================
export async function exportMonthlyAllClassesBySubjectsPdf(params: {
  classes: SchoolClass[];
  subjects: Subject[];
  subjectMap: Map<string, Subject>;
  entries: TimetableEntry[];
  workingDays: DayOfWeek[];
  monthlyCalendarStats: MonthlyCalendarStats[];
  annualPlans: AnnualSubjectPlan[];
  lessonPlans: LessonPlanEntry[];
  monthDef: MonthDefinition;
  monthCalendar: MonthlyCalendarStats;
  academicYear: string;
  settings: SchoolSettings;
  isBn: boolean;
}): Promise<void> {
  const {
    classes,
    subjects,
    subjectMap,
    entries,
    workingDays,
    monthlyCalendarStats,
    annualPlans,
    lessonPlans,
    monthDef,
    monthCalendar,
    academicYear,
    settings,
    isBn,
  } = params;

  const logoImg = await preparePdfAssets();
  const monthLabel = isBn ? monthDef.nameBn : monthDef.nameEn;

  // Build per-class selected-month subject map
  const classData = classes.map(cls => {
    const matrix = computeClassMonthlySubjectMatrix({
      cls,
      subjects,
      subjectMap,
      entries,
      workingDays,
      monthlyCalendarStats,
      annualPlans,
      lessonPlans,
      academicYear,
    });
    const bySubjectId = new Map<string, { periods: number; classDays: number; planCount: number }>();
    let rowTotalPeriods = 0;
    let rowTotalDays = 0;
    matrix.forEach(row => {
      const cell = row.byMonth[monthDef.index];
      const periods = cell?.routinePeriods || 0;
      const classDays = cell?.routineClassDays || 0;
      const planCount = cell?.combinedPlanCount || 0;
      bySubjectId.set(row.subject.id, { periods, classDays, planCount });
      rowTotalPeriods += periods;
      rowTotalDays += classDays;
    });
    return { cls, bySubjectId, rowTotalPeriods, rowTotalDays };
  });

  // Collect ordered union of all subjects present across classes
  const usedSubjectIds = new Set<string>();
  classData.forEach(cd => {
    cd.bySubjectId.forEach((_val, subId) => usedSubjectIds.add(subId));
  });

  const orderedSubjects: Subject[] = [];
  subjects.forEach(s => {
    if (usedSubjectIds.has(s.id)) orderedSubjects.push(s);
  });
  usedSubjectIds.forEach(subId => {
    if (!orderedSubjects.some(s => s.id === subId)) {
      const found = subjectMap.get(subId);
      if (found) orderedSubjects.push(found);
    }
  });

  // Fallback empty-column guard
  if (orderedSubjects.length === 0) {
    renderPaginatedA4TablePdf({
      title: isBn
        ? `${monthLabel} ${academicYear} — শ্রেণি ও বিষয়ভিত্তিক মাসিক ক্লাস চার্ট`
        : `${monthLabel} ${academicYear} — Monthly Class × Subject Chart`,
      subtitle: isBn ? 'কোনো বিষয়ের তথ্য পাওয়া যায়নি' : 'No subjects found for this month',
      academicYear,
      settings,
      columns: [
        { title: isBn ? 'শ্রেণি (Class)' : 'Class', width: 600, align: 'left' },
        { title: isBn ? 'মোট পিরিয়ড' : 'Total Periods', width: 400, align: 'right' },
      ],
      rows: classData.map(cd => ({
        cells: [
          { primary: cd.cls.name },
          { primary: String(cd.rowTotalPeriods) },
        ],
      })),
      logoImg,
      fileName: `Monthly_Class_Subject_Chart_${monthDef.shortEn}_${academicYear}_A4.pdf`,
    });
    return;
  }

  // Compute column totals for every subject across all classes
  const subjectTotals = new Map<string, number>();
  orderedSubjects.forEach(sub => {
    let sum = 0;
    classData.forEach(cd => {
      sum += cd.bySubjectId.get(sub.id)?.periods || 0;
    });
    subjectTotals.set(sub.id, sum);
  });
  const grandTotalPeriods = classData.reduce((s, cd) => s + cd.rowTotalPeriods, 0);

  // Split horizontally only if there are too many subjects for one comfortable A4 landscape sheet
  const MAX_SUBJECTS_PER_PAGE = 26;
  const subjectChunks: Subject[][] = [];
  for (let i = 0; i < orderedSubjects.length; i += MAX_SUBJECTS_PER_PAGE) {
    subjectChunks.push(orderedSubjects.slice(i, i + MAX_SUBJECTS_PER_PAGE));
  }

  // Split vertically only if there are too many classes for one comfortable sheet
  const MAX_CLASSES_PER_PAGE = 18;
  const classChunks: typeof classData[] = [];
  for (let i = 0; i < Math.max(1, classData.length); i += MAX_CLASSES_PER_PAGE) {
    classChunks.push(classData.slice(i, i + MAX_CLASSES_PER_PAGE));
  }

  const pages: { subChunk: Subject[]; clsChunk: typeof classData; isLastSubChunk: boolean; isLastClsChunk: boolean }[] = [];
  subjectChunks.forEach((subChunk, sIdx) => {
    classChunks.forEach((clsChunk, cIdx) => {
      pages.push({
        subChunk,
        clsChunk,
        isLastSubChunk: sIdx === subjectChunks.length - 1,
        isLastClsChunk: cIdx === classChunks.length - 1,
      });
    });
  });

  const W = 2400;
  const H = 1697; // Exact A4 Landscape 297:210 ratio
  const marginX = 68;
  const tableW = W - marginX * 2; // 2264px
  const tableTop = 278;
  const footerReserve = 104;

  const doc = createCompressedA4Pdf('landscape');
  const totalPages = pages.length;

  pages.forEach((page, pageIdx) => {
    if (pageIdx > 0) doc.addPage();
    const { canvas, ctx } = createScaledPdfCanvas(W, H, 0.85);
    if (!ctx) return;

    // White background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Top accent bar
    ctx.fillStyle = '#145343';
    ctx.fillRect(marginX, 46, tableW, 8);

    if (logoImg) {
      ctx.drawImage(logoImg, marginX + 6, 70, 128, 128);
    }

    const maxHeaderW = W - 460;
    drawFittedText(
      ctx,
      (settings.schoolName || 'Icon Dreams School and College').toUpperCase(),
      W / 2,
      96,
      maxHeaderW,
      '700',
      40,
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
    drawFittedText(ctx, sessionMeta, W / 2, 138, maxHeaderW, '500', 21, 14, '#475569', 'center');

    const titleText = isBn
      ? `${monthLabel} ${academicYear} — শ্রেণি ও বিষয়ভিত্তিক মাসিক ক্লাস চার্ট`
      : `${monthLabel} ${academicYear} — Monthly Class & Subject Chart`;
    drawFittedText(ctx, titleText, W / 2, 178, maxHeaderW, '700', 30, 18, '#0F172A', 'center');

    const subtitleText = isBn
      ? `ক্লাস ডে: ${monthCalendar.activeClassDays}/${monthCalendar.totalDaysInMonth} দিন  ·  বন্ধ: ${monthCalendar.offDays} দিন  ·  পরীক্ষা: ${monthCalendar.examOnlyDays} দিন  ·  মোট শ্রেণি: ${classData.length}টি  ·  মোট বিষয়: ${orderedSubjects.length}টি`
      : `Active Class Days: ${monthCalendar.activeClassDays}/${monthCalendar.totalDaysInMonth}  ·  Off: ${monthCalendar.offDays}  ·  Exam: ${monthCalendar.examOnlyDays}  ·  Classes: ${classData.length}  ·  Subjects: ${orderedSubjects.length}`;
    drawFittedText(ctx, subtitleText, W / 2, 214, maxHeaderW, '600', 20, 13, '#145343', 'center');

    // Compact legend line above table
    const legendText = isBn
      ? 'প্রতিটি ঘরে: রুটিন পিরিয়ড সংখ্যা (নিচে ছোট করে ক্লাস ডে যদি ভিন্ন হয়)  ·  “—” = ঐ শ্রেণিতে বিষয়টি নির্ধারিত নয়'
      : 'Each cell shows scheduled routine periods (small “d” below shows distinct class days if different)  ·  “—” = not assigned to class';
    drawFittedText(ctx, legendText, W / 2, 246, tableW - 40, '500', 15, 11, '#64748B', 'center');

    // Hairline divider
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(marginX, 264);
    ctx.lineTo(W - marginX, 264);
    ctx.stroke();

    // Determine column widths dynamically
    const classColW = 220;
    const totalColW = page.isLastSubChunk ? 116 : 0;
    const subAreaW = tableW - classColW - totalColW;
    const subColW = subAreaW / Math.max(1, page.subChunk.length);
    const useVerticalHeaders = page.subChunk.length > 11 || subColW < 126;
    const headerH = useVerticalHeaders ? 210 : 96;

    const maxBodyH = H - tableTop - headerH - footerReserve;
    const showTotalRow = page.isLastClsChunk;
    const rowCount = page.clsChunk.length + (showTotalRow ? 1 : 0);
    const rowH = Math.min(92, Math.max(46, Math.floor(maxBodyH / Math.max(1, rowCount))));

    // Draw Left Header Cell: Classes
    ctx.fillStyle = '#145343';
    ctx.fillRect(marginX, tableTop, classColW, headerH);
    ctx.strokeStyle = '#0F3F33';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(marginX, tableTop, classColW, headerH);
    drawFittedText(
      ctx,
      isBn ? 'শ্রেণি' : 'Class',
      marginX + classColW / 2,
      tableTop + headerH / 2 - 14,
      classColW - 24,
      '700',
      24,
      16,
      '#FFFFFF',
      'center'
    );
    drawFittedText(
      ctx,
      isBn ? '(Classes)' : `(${classData.length})`,
      marginX + classColW / 2,
      tableTop + headerH / 2 + 16,
      classColW - 24,
      '500',
      16,
      12,
      '#D1FAE5',
      'center'
    );

    // Draw Subject Header Cells
    page.subChunk.forEach((sub, sIdx) => {
      const cx = marginX + classColW + sIdx * subColW;
      ctx.fillStyle = sIdx % 2 === 0 ? '#145343' : '#114A3B';
      ctx.fillRect(cx, tableTop, subColW, headerH);
      ctx.strokeStyle = '#0F3F33';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx, tableTop, subColW, headerH);

      if (useVerticalHeaders) {
        // Draw rotated vertical subject label bottom-to-top for crisp full readability
        ctx.save();
        ctx.translate(cx + subColW / 2, tableTop + headerH - 16);
        ctx.rotate(-Math.PI / 2);
        const maxLabelW = headerH - 28;
        let fontSize = Math.min(20, Math.max(13, Math.floor(subColW * 0.22)));
        while (fontSize > 11) {
          ctx.font = `700 ${fontSize}px ${CANVAS_FONT_STACK}`;
          if (ctx.measureText(sub.name).width <= maxLabelW) break;
          fontSize -= 1;
        }
        ctx.font = `700 ${fontSize}px ${CANVAS_FONT_STACK}`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        let label = sub.name;
        if (ctx.measureText(label).width > maxLabelW) {
          while (label.length > 1 && ctx.measureText(`${label}…`).width > maxLabelW) {
            label = label.slice(0, -1);
          }
          label = `${label}…`;
        }
        ctx.fillText(label, 0, 0, maxLabelW);
        ctx.restore();
      } else {
        // Horizontal wrapped 2-3 lines
        ctx.font = `700 18px ${CANVAS_FONT_STACK}`;
        const lines = wrapTextLines(ctx, sub.name, subColW - 14, 3);
        const lineH = 22;
        const startY = tableTop + headerH / 2 - ((lines.length - 1) * lineH) / 2;
        lines.forEach((ln, lIdx) => {
          drawFittedText(
            ctx,
            ln,
            cx + subColW / 2,
            startY + lIdx * lineH,
            subColW - 12,
            '700',
            18,
            11,
            '#FFFFFF',
            'center'
          );
        });
      }
    });

    // Draw Rightmost Total Header Cell
    if (page.isLastSubChunk) {
      const tx = marginX + classColW + subAreaW;
      ctx.fillStyle = '#065F46';
      ctx.fillRect(tx, tableTop, totalColW, headerH);
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx, tableTop, totalColW, headerH);
      drawFittedText(
        ctx,
        isBn ? 'মোট' : 'Total',
        tx + totalColW / 2,
        tableTop + headerH / 2 - 12,
        totalColW - 12,
        '700',
        21,
        14,
        '#FFFFFF',
        'center'
      );
      drawFittedText(
        ctx,
        isBn ? 'পিরিয়ড' : 'Periods',
        tx + totalColW / 2,
        tableTop + headerH / 2 + 16,
        totalColW - 12,
        '500',
        14,
        10,
        '#D1FAE5',
        'center'
      );
    }

    // Draw Class Rows
    page.clsChunk.forEach((cd, rIdx) => {
      const ry = tableTop + headerH + rIdx * rowH;
      const altBg = rIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';

      // Left Class Name Cell
      ctx.fillStyle = rIdx % 2 === 1 ? '#EEF5F2' : '#F4F9F7';
      ctx.fillRect(marginX, ry, classColW, rowH);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(marginX, ry, classColW, rowH);

      drawFittedText(
        ctx,
        cd.cls.name,
        marginX + 16,
        ry + rowH / 2,
        classColW - 28,
        '700',
        22,
        13,
        '#0F172A',
        'left'
      );

      // Subject Cells
      page.subChunk.forEach((sub, sIdx) => {
        const cx = marginX + classColW + sIdx * subColW;
        const val = cd.bySubjectId.get(sub.id);

        ctx.fillStyle = val ? altBg : rIdx % 2 === 1 ? '#F1F5F9' : '#F8FAFC';
        ctx.fillRect(cx, ry, subColW, rowH);
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.25;
        ctx.strokeRect(cx, ry, subColW, rowH);

        if (!val) {
          drawFittedText(
            ctx,
            '—',
            cx + subColW / 2,
            ry + rowH / 2,
            subColW - 8,
            '500',
            18,
            12,
            '#CBD5E1',
            'center'
          );
        } else {
          const showDaysSub = val.classDays > 0 && val.classDays !== val.periods;
          const periodFont = Math.min(24, Math.max(15, Math.floor(Math.min(subColW * 0.34, rowH * 0.42))));
          if (showDaysSub && rowH >= 54) {
            drawFittedText(
              ctx,
              String(val.periods),
              cx + subColW / 2,
              ry + rowH * 0.39,
              subColW - 10,
              '700',
              periodFont,
              13,
              '#0F172A',
              'center'
            );
            drawFittedText(
              ctx,
              `${val.classDays}d`,
              cx + subColW / 2,
              ry + rowH * 0.72,
              subColW - 10,
              '600',
              Math.max(11, Math.min(14, periodFont - 6)),
              10,
              '#0369A1',
              'center'
            );
          } else {
            drawFittedText(
              ctx,
              String(val.periods),
              cx + subColW / 2,
              ry + rowH / 2,
              subColW - 10,
              '700',
              periodFont,
              13,
              '#0F172A',
              'center'
            );
          }
        }
      });

      // Rightmost Class Total Cell
      if (page.isLastSubChunk) {
        const tx = marginX + classColW + subAreaW;
        ctx.fillStyle = '#ECFDF5';
        ctx.fillRect(tx, ry, totalColW, rowH);
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tx, ry, totalColW, rowH);
        drawFittedText(
          ctx,
          String(cd.rowTotalPeriods),
          tx + totalColW / 2,
          ry + rowH / 2,
          totalColW - 12,
          '800',
          22,
          14,
          '#145343',
          'center'
        );
      }
    });

    // Bottom Totals Row (Σ)
    if (showTotalRow) {
      const ry = tableTop + headerH + page.clsChunk.length * rowH;

      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(marginX, ry, classColW, rowH);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.strokeRect(marginX, ry, classColW, rowH);
      drawFittedText(
        ctx,
        isBn ? 'সর্বমোট (Σ)' : 'Total (Σ)',
        marginX + 16,
        ry + rowH / 2,
        classColW - 28,
        '800',
        21,
        13,
        '#0F172A',
        'left'
      );

      page.subChunk.forEach((sub, sIdx) => {
        const cx = marginX + classColW + sIdx * subColW;
        const colSum = subjectTotals.get(sub.id) || 0;
        ctx.fillStyle = '#F1F5F9';
        ctx.fillRect(cx, ry, subColW, rowH);
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(cx, ry, subColW, rowH);
        drawFittedText(
          ctx,
          String(colSum),
          cx + subColW / 2,
          ry + rowH / 2,
          subColW - 10,
          '800',
          Math.min(22, Math.max(13, Math.floor(subColW * 0.28))),
          11,
          '#145343',
          'center'
        );
      });

      if (page.isLastSubChunk) {
        const tx = marginX + classColW + subAreaW;
        ctx.fillStyle = '#D1FAE5';
        ctx.fillRect(tx, ry, totalColW, rowH);
        ctx.strokeStyle = '#065F46';
        ctx.lineWidth = 2;
        ctx.strokeRect(tx, ry, totalColW, rowH);
        drawFittedText(
          ctx,
          String(grandTotalPeriods),
          tx + totalColW / 2,
          ry + rowH / 2,
          totalColW - 12,
          '800',
          22,
          13,
          '#064E3B',
          'center'
        );
      }
    }

    // Footer & Signature
    const footerY = H - 48;
    drawFittedText(
      ctx,
      `Generated by MizanSoftIT · ${settings.schoolName} · A4 · Page ${pageIdx + 1} of ${totalPages}`,
      marginX,
      footerY,
      860,
      '500',
      17,
      12,
      '#64748B',
      'left'
    );
    drawFittedText(
      ctx,
      'Prepared By: Md. Mizanur Rahman',
      W / 2 + 40,
      footerY,
      520,
      '600',
      17,
      12,
      '#334155',
      'center'
    );

    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(W - 420, footerY - 22);
    ctx.lineTo(W - marginX, footerY - 22);
    ctx.stroke();

    drawFittedText(
      ctx,
      settings.principalName ? `${settings.principalName} · Principal` : 'Head of Institution / Principal',
      W - marginX,
      footerY,
      440,
      '600',
      17,
      12,
      '#1E293B',
      'right'
    );

    addCompressedCanvasPage(doc, canvas, 297, 210, 0.86);
  });

  doc.save(`All_Classes_x_Subjects_${monthDef.shortEn}_${academicYear}_A4.pdf`);
}

// =====================================================================
// 2. PDF A4 LANDSCAPE — 12-MONTH MATRIX (SINGLE CLASS OR ALL CLASSES)
// =====================================================================
export async function exportMonthlyYearMatrixPdf(params: {
  scopeView: 'single_class' | 'all_classes';
  cls?: SchoolClass;
  subjectRows: SubjectMonthlyMatrixRow[];
  classRows: ClassMonthlySummaryRow[];
  monthlyCalendarStats: MonthlyCalendarStats[];
  academicYear: string;
  settings: SchoolSettings;
  isBn: boolean;
}): Promise<void> {
  const {
    scopeView,
    cls,
    subjectRows,
    classRows,
    monthlyCalendarStats,
    academicYear,
    settings,
    isBn,
  } = params;
  const logoImg = await preparePdfAssets();

  const totalYearDays = monthlyCalendarStats.reduce((s, st) => s + (st.activeClassDays || 0), 0);

  const columns: PdfColumnDef[] = [
    { title: '#', width: 62, align: 'center' },
    {
      title:
        scopeView === 'single_class'
          ? isBn
            ? 'বিষয় (Subject)'
            : 'Subject'
          : isBn
          ? 'শ্রেণি (Class)'
          : 'Class',
      width: 390,
      align: 'left',
    },
    ...CALENDAR_MONTHS.map<PdfColumnDef>(m => ({
      title: isBn ? m.shortBn : m.shortEn,
      sub1: `${monthlyCalendarStats[m.index]?.activeClassDays || 0}d`,
      width: 128,
      align: 'right',
    })),
    {
      title: isBn ? 'মোট' : 'Total',
      sub1: academicYear,
      width: 155,
      align: 'right',
      headerFill: '#065F46',
      cellFill: '#ECFDF5',
      totalFill: '#D1FAE5',
      textColor: '#145343',
    },
  ];

  const monthTotals = new Array<number>(12).fill(0);
  let grandTotal = 0;

  const pdfRows: PdfRowDef[] =
    scopeView === 'single_class'
      ? subjectRows.map((row, idx) => {
          const monthCells = CALENDAR_MONTHS.map(m => {
            const cell = row.byMonth[m.index];
            const val = cell?.routinePeriods || 0;
            monthTotals[m.index] += val;
            return {
              primary: String(val),
              secondary: cell && cell.combinedPlanCount > 0 ? `P:${cell.combinedPlanCount}` : undefined,
            };
          });
          grandTotal += row.yearlyRoutinePeriods;
          return {
            cells: [
              { primary: String(idx + 1) },
              {
                primary: row.subject.name,
                secondary: `${row.weeklyPeriods}${isBn ? '/সপ্তাহ' : '/wk'}`,
              },
              ...monthCells,
              { primary: String(row.yearlyRoutinePeriods) },
            ],
          };
        })
      : classRows.map((r, idx) => {
          const monthCells = CALENDAR_MONTHS.map(m => {
            const val = r.byMonthPeriods[m.index] || 0;
            monthTotals[m.index] += val;
            return { primary: String(val) };
          });
          grandTotal += r.yearlyPeriods;
          return {
            cells: [
              { primary: String(idx + 1) },
              {
                primary: r.cls.name,
                secondary: `${r.subjectCount} ${isBn ? 'টি বিষয়' : 'subjects'}`,
              },
              ...monthCells,
              { primary: String(r.yearlyPeriods) },
            ],
          };
        });

  const totalsRow: PdfRowDef = {
    cells: [
      { primary: 'Σ' },
      {
        primary:
          scopeView === 'single_class'
            ? isBn
              ? `${cls?.name || ''} সর্বমোট`
              : `${cls?.name || ''} Total`
            : isBn
            ? 'সকল শ্রেণি সর্বমোট'
            : 'All Classes Total',
      },
      ...monthTotals.map(v => ({ primary: String(v) })),
      { primary: String(grandTotal) },
    ],
  };

  const title =
    scopeView === 'single_class'
      ? isBn
        ? `${cls?.name || 'Class'} — ১২ মাসের পূর্ণ ক্লাস ম্যাট্রিক্স (${academicYear})`
        : `${cls?.name || 'Class'} — Full 12-Month Class Matrix (${academicYear})`
      : isBn
      ? `সকল শ্রেণি — ১২ মাসের পূর্ণ ক্লাস ম্যাট্রিক্স (${academicYear})`
      : `All Classes — Full 12-Month Class Matrix (${academicYear})`;

  const subtitle = isBn
    ? `সেশন ${academicYear}  ·  বার্ষিক মোট কর্মদিবস: ${totalYearDays} দিন  ·  মোট পিরিয়ড: ${grandTotal}`
    : `Session ${academicYear}  ·  Active Class Days: ${totalYearDays}  ·  Total Periods: ${grandTotal}`;

  const filePrefix =
    scopeView === 'single_class' ? safeFilePart(cls?.name || 'Class') : 'All_Classes';

  renderPaginatedA4TablePdf({
    title,
    subtitle,
    academicYear,
    settings,
    columns,
    rows: pdfRows,
    totalsRow,
    logoImg,
    fileName: `${filePrefix}_12_Month_Class_Matrix_${academicYear}_A4.pdf`,
  });
}
