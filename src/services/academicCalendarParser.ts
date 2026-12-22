import ExcelJS from 'exceljs';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { saveAs } from 'file-saver';
import { AcademicCalendarDayOverride, CalendarTrackColor } from '../types';
import { arrayBufferToBase64 } from './annualPlanUtils';
import { normalizeBengaliDigits } from './annualPlanParser';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedCalendarDayEntry {
  date: string; // YYYY-MM-DD
  label: string;
  color: CalendarTrackColor;
  secondaryLabel?: string;
  secondaryColor?: CalendarTrackColor;
  isOffDay: boolean;
  dateCellRed: boolean;
}

export interface AcademicCalendarFileParseResult {
  items: ParsedCalendarDayEntry[];
  source: 'excel' | 'csv' | 'word' | 'pdf' | 'ai';
  warnings: string[];
  detectedInstitutionTitle?: string;
  rawPreviewText?: string;
}

const VALID_COLORS = new Set<CalendarTrackColor>([
  'blue',
  'olive',
  'red',
  'yellow',
  'purple',
  'green',
  'lavender',
  'neutral',
]);

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  'জানুয়ারি': 1,
  'জানুয়ারি': 1,
  feb: 2,
  february: 2,
  'ফেব্রুয়ারি': 2,
  'ফেব্রুয়ারি': 2,
  mar: 3,
  march: 3,
  'মার্চ': 3,
  apr: 4,
  april: 4,
  'এপ্রিল': 4,
  may: 5,
  'মে': 5,
  jun: 6,
  june: 6,
  'জুন': 6,
  jul: 7,
  july: 7,
  'জুলাই': 7,
  aug: 8,
  august: 8,
  'আগস্ট': 8,
  sep: 9,
  sept: 9,
  september: 9,
  'সেপ্টেম্বর': 9,
  oct: 10,
  october: 10,
  'অক্টোবর': 10,
  nov: 11,
  november: 11,
  'নভেম্বর': 11,
  dec: 12,
  december: 12,
  'ডিসেম্বর': 12,
};

export function classifyCalendarEvent(
  label: string,
  dateIso: string,
  explicitOffFlag?: string
): { color: CalendarTrackColor; isOffDay: boolean; dateCellRed: boolean } {
  const lower = label.toLowerCase().trim();
  const offHint = (explicitOffFlag || '').toLowerCase().trim();

  // Check weekday (Fri=5, Sat=6)
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dow = dt.getUTCDay();
  const isWeekend = dow === 5 || dow === 6;

  // Explicit Off/Holiday flag column from Excel/CSV/Word
  let explicitOff: boolean | null = null;
  if (offHint) {
    if (/^(off|yes|y|true|1|holiday|closed|ছুটি|বন্ধ|হ্যাঁ)$/i.test(offHint)) {
      explicitOff = true;
    } else if (/^(active|no|n|false|0|class|working|open|খোলা|না)$/i.test(offHint)) {
      explicitOff = false;
    }
  }

  // Long vacations (Yellow)
  if (
    /vacation|summer\s*break|winter\s*break|eid\s*vacation|puja\s*vacation|ramadan\s*vacation|অবকাশ|গ্রীষ্মকালীন|শীতকালীন|দীর্ঘ\s*ছুটি|রমজান\s*ছুটি/i.test(
      lower
    )
  ) {
    return { color: 'yellow', isOffDay: explicitOff ?? true, dateCellRed: true };
  }

  // National / Religious observance days (Green)
  if (
    /independence\s*day|victory\s*day|mother\s*language|ekushey|21\s*feb|16\s*dec|26\s*mar|shab-e|eid-ul|eid\s*e|durga\s*puja|pohela\s*boishakh|bengali\s*new\s*year|buddha\s*purnima|christmas|may\s*day|mourning\s*day|স্বাধীনতা\s*দিবস|বিজয়\s*দিবস|বিজয়\s*দিবস|শহীদ\s*দিবস|একুশে|মাতৃভাষা|পহেলা\s*বৈশাখ|বর্ষবরণ|ঈদ|দুর্গাপূজা|শব-ই|শবে\s*বরাত|শবে\s*কদর|বুদ্ধ\s*পূর্ণিমা|বড়দিন|বড়দিন|মে\s*দিবস/i.test(
      lower
    )
  ) {
    const offLikely =
      !/observ|rally|celebrat|program\s*at\s*school|অনুষ্ঠান\s*সহ/i.test(lower) ||
      /holiday|closed|off|ছুটি|বন্ধ/i.test(lower);
    return { color: 'green', isOffDay: explicitOff ?? offLikely, dateCellRed: offLikely };
  }

  // Weekly / Government holiday / closed (Red)
  if (
    /holiday|school\s*off|closed|weekly\s*off|govt\.?\s*holiday|public\s*holiday|off\s*day|সরকারি\s*ছুটি|সাপ্তাহিক\s*ছুটি|ছুটি|বন্ধ/i.test(
      lower
    )
  ) {
    return { color: 'red', isOffDay: explicitOff ?? true, dateCellRed: true };
  }

  // Exams & assessments (Olive)
  if (
    /exam|test|model\s*test|monthly\s*test|half\s*yearly|annual\s*exam|pre-test|mid\s*term|assessment|viva|practical|quiz|পরীক্ষা|মডেল\s*টেস্ট|মাসিক\s*পরীক্ষা|অর্ধবার্ষিক|বার্ষিক\s*পরীক্ষা|মূল্যায়ন|মূল্যায়ন|প্রাক-নির্বাচনী|নির্বাচনী/i.test(
      lower
    )
  ) {
    return {
      color: 'olive',
      isOffDay: explicitOff ?? false,
      dateCellRed: isWeekend,
    };
  }

  // Co-curricular / Sports / Cultural / Olympiad (Purple)
  if (
    /sport|olympiad|cultural|science\s*fair|debate|competition|picnic|study\s*tour|prize\s*giving|annual\s*milad|scout|rally|rehearsal|ক্রীড়া|ক্রীড়া|অলিম্পিয়াড|অলিম্পিয়াড|সাংস্কৃতিক|বিজ্ঞান\s*মেলা|বিতর্ক|প্রতিযোগিতা|পিকনিক|শিক্ষা\s*সফর|পুরস্কার\s*বিতরণী|মিলাদ|বার্ষিক\s*অনুষ্ঠান/i.test(
      lower
    )
  ) {
    return {
      color: 'purple',
      isOffDay: explicitOff ?? false,
      dateCellRed: isWeekend,
    };
  }

  // Meetings / Council / Guardian / Result publication (Lavender)
  if (
    /meeting|council|governing\s*body|guardian|parents|result|ptm|workshop|training|সভা|কাউন্সিল|জিবি|অভিভাবক\s*সমাবেশ|ফলাফল|রেজাল্ট|কর্মশালা|প্রশিক্ষণ/i.test(
      lower
    )
  ) {
    return {
      color: 'lavender',
      isOffDay: explicitOff ?? false,
      dateCellRed: isWeekend,
    };
  }

  // Regular class / academic activities (Blue)
  if (
    /regular\s*class|class\s*start|academic|school\s*reopen|classes\s*resume|orientation|admission|নিয়মিত|নিয়মিত|ক্লাস\s*শুরু|একাডেমিক|পাঠদান|পুনরায়\s*খোলা|পুনরায়\s*খোলা|ভর্তি/i.test(
      lower
    )
  ) {
    return {
      color: 'blue',
      isOffDay: explicitOff ?? isWeekend,
      dateCellRed: isWeekend,
    };
  }

  if (isWeekend && !lower) {
    return { color: 'red', isOffDay: explicitOff ?? true, dateCellRed: true };
  }

  return {
    color: isWeekend ? 'red' : 'blue',
    isOffDay: explicitOff ?? isWeekend,
    dateCellRed: isWeekend,
  };
}

function isValidIsoDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() + 1 === m && dt.getUTCDate() === d;
}

function toIsoDate(year: number, month: number, day: number): string | null {
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return isValidIsoDate(iso) ? iso : null;
}

export function parseCalendarDateToken(raw: string, defaultYear: number): string | null {
  const cleaned = normalizeBengaliDigits(raw || '')
    .replace(/\u00A0/g, ' ')
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = cleaned.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (isoMatch) {
    return toIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmyMatch) {
    return toIsoDate(Number(dmyMatch[3]), Number(dmyMatch[2]), Number(dmyMatch[1]));
  }

  // DD/MM/YY
  const dmyShort = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})$/);
  if (dmyShort) {
    const yy = Number(dmyShort[3]);
    return toIsoDate(2000 + yy, Number(dmyShort[2]), Number(dmyShort[1]));
  }

  // DD MMM YYYY or DD MMM (e.g. "15 Jan 2026", "15 January", "২১ ফেব্রুয়ারি ২০২৬")
  const dMonthY = cleaned.match(/^(\d{1,2})\s+([a-zA-Z\u0980-\u09FF]+)(?:\s+(\d{2,4}))?$/);
  if (dMonthY) {
    const mKey = dMonthY[2].toLowerCase().replace(/\.$/, '');
    const monthNum = MONTH_NAME_MAP[mKey];
    if (monthNum) {
      let yr = defaultYear;
      if (dMonthY[3]) {
        const yRaw = Number(dMonthY[3]);
        yr = yRaw < 100 ? 2000 + yRaw : yRaw;
      }
      return toIsoDate(yr, monthNum, Number(dMonthY[1]));
    }
  }

  // MMM DD YYYY or MMM DD (e.g. "Jan 15 2026", "February 21")
  const mDayY = cleaned.match(/^([a-zA-Z\u0980-\u09FF]+)\s+(\d{1,2})(?:\s+(\d{2,4}))?$/);
  if (mDayY) {
    const mKey = mDayY[1].toLowerCase().replace(/\.$/, '');
    const monthNum = MONTH_NAME_MAP[mKey];
    if (monthNum) {
      let yr = defaultYear;
      if (mDayY[3]) {
        const yRaw = Number(mDayY[3]);
        yr = yRaw < 100 ? 2000 + yRaw : yRaw;
      }
      return toIsoDate(yr, monthNum, Number(mDayY[2]));
    }
  }

  // DD-MMM-YY or DD-MMM-YYYY (Excel text export format)
  const dHyphenM = cleaned.match(/^(\d{1,2})[-/]([a-zA-Z]+)[-/](\d{2,4})$/);
  if (dHyphenM) {
    const monthNum = MONTH_NAME_MAP[dHyphenM[2].toLowerCase()];
    if (monthNum) {
      const yRaw = Number(dHyphenM[3]);
      return toIsoDate(yRaw < 100 ? 2000 + yRaw : yRaw, monthNum, Number(dHyphenM[1]));
    }
  }

  return null;
}

function parseColorToken(raw: string | undefined): CalendarTrackColor | null {
  if (!raw) return null;
  const low = raw.toLowerCase().trim();
  if (VALID_COLORS.has(low as CalendarTrackColor)) return low as CalendarTrackColor;
  if (/blue|নীল|academic|regular|class/.test(low)) return 'blue';
  if (/olive|অলিভ|exam|test|পরীক্ষা/.test(low)) return 'olive';
  if (/red|লাল|holiday|closed|off|ছুটি/.test(low)) return 'red';
  if (/yellow|হলুদ|vacation|অবকাশ/.test(low)) return 'yellow';
  if (/purple|magenta|বেগুনি|sport|olympiad|cultural/.test(low)) return 'purple';
  if (/green|সবুজ|national|religious/.test(low)) return 'green';
  if (/lavender|ল্যাভেন্ডার|meeting|council|guardian/.test(low)) return 'lavender';
  if (/neutral|white|সাদা/.test(low)) return 'neutral';
  return null;
}

function deduplicateAndSortCalendarEntries(
  items: ParsedCalendarDayEntry[],
  targetYear?: number
): ParsedCalendarDayEntry[] {
  const byDate = new Map<string, ParsedCalendarDayEntry>();
  for (const item of items) {
    if (!item || !isValidIsoDate(item.date)) continue;
    if (targetYear) {
      const yr = Number(item.date.slice(0, 4));
      if (yr !== targetYear) continue;
    }
    const label = (item.label || '').replace(/\s+/g, ' ').trim().slice(0, 180);
    const secondaryLabel = item.secondaryLabel
      ? item.secondaryLabel.replace(/\s+/g, ' ').trim().slice(0, 180)
      : undefined;
    const color = VALID_COLORS.has(item.color) ? item.color : 'blue';
    const secondaryColor =
      item.secondaryColor && VALID_COLORS.has(item.secondaryColor)
        ? item.secondaryColor
        : undefined;

    const existing = byDate.get(item.date);
    if (!existing) {
      byDate.set(item.date, {
        date: item.date,
        label,
        color,
        ...(secondaryLabel && secondaryColor ? { secondaryLabel, secondaryColor } : {}),
        isOffDay: Boolean(item.isOffDay),
        dateCellRed: Boolean(item.dateCellRed),
      });
    } else {
      // Merge same date intelligently: prefer non-empty label & split if distinct
      const mergedLabel = existing.label || label;
      const mergedSecondary =
        existing.secondaryLabel ||
        (label && existing.label && !existing.label.toLowerCase().includes(label.toLowerCase())
          ? label
          : secondaryLabel);
      const mergedSecColor = existing.secondaryColor || (mergedSecondary ? color : secondaryColor);
      byDate.set(item.date, {
        date: item.date,
        label: mergedLabel,
        color: existing.label ? existing.color : color,
        ...(mergedSecondary && mergedSecColor
          ? { secondaryLabel: mergedSecondary, secondaryColor: mergedSecColor }
          : {}),
        isOffDay: existing.isOffDay || item.isOffDay,
        dateCellRed: existing.dateCellRed || item.dateCellRed,
      });
    }
  }

  return Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 370);
}

function detectInstitutionTitle(lines: string[]): string | undefined {
  for (const raw of lines.slice(0, 10)) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (
      line.length >= 6 &&
      line.length <= 120 &&
      /(school|college|academy|madrasah|institute|বিশ্ববিদ্যালয়|বিদ্যালয়|বিদ্যালয়|কলেজ|একাডেমি|মাদ্রাসা)/i.test(
        line
      )
    ) {
      return line;
    }
  }
  return undefined;
}

const DATE_HEADER_RE = /^(date|তারিখ|day\s*date|event\s*date)$/i;
const EVENT_HEADER_RE =
  /(program|event|holiday|occasion|activity|activities|description|title|detail|details|remarks|note|বিবরণ|ইভেন্ট|ছুটি|কার্যক্রম|অনুষ্ঠান|উপলক্ষ|মন্তব্য)/i;
const OFF_HEADER_RE = /^(off|off\s*day|is\s*off|status|type|holiday\?|বন্ধ|ছুটি\s*কিনা|স্ট্যাটাস)$/i;
const COLOR_HEADER_RE = /^(color|colour|track|category|রঙ|ক্যাটাগরি)$/i;
const WEEKDAY_ONLY_RE = /^(sun|mon|tue|wed|thu|fri|sat|sunday|monday|tuesday|wednesday|thursday|friday|saturday|রবি|সোম|মঙ্গল|বুধ|বৃহঃ|বৃহস্পতি|শুক্র|শনি|রবিবার|সোমবার|মঙ্গলবার|বুধবার|বৃহস্পতিবার|শুক্রবার|শনিবার)\.?$/i;

export function extractCalendarEntriesFromTableRows(
  rows: string[][],
  defaultYear: number
): ParsedCalendarDayEntry[] {
  const nonEmpty = rows
    .map(r => r.map(c => (c || '').replace(/\s+/g, ' ').trim()))
    .filter(r => r.some(c => c.length > 0));
  if (nonEmpty.length === 0) return [];

  let headerIdx = -1;
  let dateCol = -1;
  let eventCol = -1;
  let offCol = -1;
  let colorCol = -1;
  let secondaryCol = -1;

  for (let r = 0; r < Math.min(8, nonEmpty.length); r++) {
    const row = nonEmpty[r];
    let dCol = -1;
    let eCol = -1;
    let oCol = -1;
    let cCol = -1;
    let sCol = -1;

    row.forEach((cell, idx) => {
      const clean = normalizeBengaliDigits(cell).trim();
      if (!clean) return;
      if (dCol === -1 && DATE_HEADER_RE.test(clean)) dCol = idx;
      else if (eCol === -1 && EVENT_HEADER_RE.test(clean)) eCol = idx;
      else if (sCol === -1 && eCol !== -1 && /(secondary|event\s*2|program\s*2|দ্বিতীয়|দ্বিতীয়)/i.test(clean))
        sCol = idx;
      else if (oCol === -1 && OFF_HEADER_RE.test(clean)) oCol = idx;
      else if (cCol === -1 && COLOR_HEADER_RE.test(clean)) cCol = idx;
    });

    if (dCol !== -1 && eCol !== -1) {
      headerIdx = r;
      dateCol = dCol;
      eventCol = eCol;
      offCol = oCol;
      colorCol = cCol;
      secondaryCol = sCol;
      break;
    }
  }

  const parsed: ParsedCalendarDayEntry[] = [];

  if (headerIdx !== -1 && dateCol !== -1 && eventCol !== -1) {
    for (let r = headerIdx + 1; r < nonEmpty.length; r++) {
      const row = nonEmpty[r];
      const dateIso = parseCalendarDateToken(row[dateCol] || '', defaultYear);
      if (!dateIso) continue;
      const label = (row[eventCol] || '').trim();
      const offRaw = offCol !== -1 ? row[offCol] : undefined;
      const colorRaw = colorCol !== -1 ? row[colorCol] : undefined;
      const secLabel = secondaryCol !== -1 ? (row[secondaryCol] || '').trim() : '';

      const classified = classifyCalendarEvent(label, dateIso, offRaw);
      const explicitColor = parseColorToken(colorRaw);
      const secClassified = secLabel ? classifyCalendarEvent(secLabel, dateIso) : null;

      parsed.push({
        date: dateIso,
        label,
        color: explicitColor || classified.color,
        ...(secLabel && secClassified
          ? { secondaryLabel: secLabel, secondaryColor: secClassified.color }
          : {}),
        isOffDay: classified.isOffDay,
        dateCellRed:
          explicitColor === 'red' || explicitColor === 'yellow'
            ? true
            : classified.dateCellRed,
      });
    }
    if (parsed.length > 0) {
      return deduplicateAndSortCalendarEntries(parsed, defaultYear);
    }
  }

  // Heuristic for headerless table rows: find first date cell, take remaining text cells
  for (const row of nonEmpty) {
    let foundDate: string | null = null;
    let foundDateIdx = -1;
    for (let c = 0; c < Math.min(3, row.length); c++) {
      const maybeDate = parseCalendarDateToken(row[c] || '', defaultYear);
      if (maybeDate) {
        foundDate = maybeDate;
        foundDateIdx = c;
        break;
      }
    }
    if (!foundDate) continue;

    let offFlag: string | undefined;
    let explicitColor: CalendarTrackColor | null = null;
    const textParts: string[] = [];

    for (let c = 0; c < row.length; c++) {
      if (c === foundDateIdx) continue;
      const cell = (row[c] || '').trim();
      if (!cell || WEEKDAY_ONLY_RE.test(cell)) continue;
      if (/^(off|off\s*day|holiday|yes|no|active|ছুটি|বন্ধ|খোলা)$/i.test(cell) && !offFlag) {
        offFlag = cell;
        continue;
      }
      const colorTry = VALID_COLORS.has(cell.toLowerCase() as CalendarTrackColor)
        ? (cell.toLowerCase() as CalendarTrackColor)
        : null;
      if (colorTry && !explicitColor) {
        explicitColor = colorTry;
        continue;
      }
      textParts.push(cell);
    }

    const label = textParts.join(' · ').trim();
    if (!label && !offFlag) continue;
    const classified = classifyCalendarEvent(label, foundDate, offFlag);
    parsed.push({
      date: foundDate,
      label,
      color: explicitColor || classified.color,
      isOffDay: classified.isOffDay,
      dateCellRed:
        explicitColor === 'red' || explicitColor === 'yellow' ? true : classified.dateCellRed,
    });
  }

  return deduplicateAndSortCalendarEntries(parsed, defaultYear);
}

export function extractCalendarEntriesFromLines(
  lines: string[],
  defaultYear: number
): ParsedCalendarDayEntry[] {
  const parsed: ParsedCalendarDayEntry[] = [];

  for (const rawLine of lines) {
    const line = normalizeBengaliDigits(rawLine || '')
      .replace(/\u00A0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!line || line.length < 6) continue;

    // Pattern 1: Single date at start ("2026-01-21 - Saraswati Puja", "21 Feb 2026: International Mother Language Day")
    const startDateMatch = line.match(
      /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}\s+[a-zA-Z\u0980-\u09FF]+(?:\s+\d{2,4})?|[a-zA-Z\u0980-\u09FF]+\s+\d{1,2}(?:,?\s+\d{2,4})?)\s*(?:[-–—:|,\t]|\s{2,})\s*(.+)$/
    );
    if (startDateMatch) {
      const dateIso = parseCalendarDateToken(startDateMatch[1], defaultYear);
      let label = startDateMatch[2].trim();
      // Strip leading weekday name if present ("Thu - ...")
      label = label.replace(/^(sun|mon|tue|wed|thu|fri|sat|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\.?\s*[-–—:|,\t]\s*/i, '').trim();
      if (dateIso && label.length >= 2) {
        const classified = classifyCalendarEvent(label, dateIso);
        parsed.push({
          date: dateIso,
          label,
          color: classified.color,
          isOffDay: classified.isOffDay,
          dateCellRed: classified.dateCellRed,
        });
        continue;
      }
    }

    // Pattern 2: Date range on one line ("2026-03-17 to 2026-03-26: Eid Vacation")
    const rangeMatch = line.match(
      /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})\s*(?:to|–|—|-|থেকে)\s*(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})\s*[:\-–—|,\t]\s*(.+)$/i
    );
    if (rangeMatch) {
      const startIso = parseCalendarDateToken(rangeMatch[1], defaultYear);
      const endIso = parseCalendarDateToken(rangeMatch[2], defaultYear);
      const label = rangeMatch[3].trim();
      if (startIso && endIso && label.length >= 2) {
        const startDt = new Date(`${startIso}T00:00:00Z`);
        const endDt = new Date(`${endIso}T00:00:00Z`);
        const diffDays = Math.round((endDt.getTime() - startDt.getTime()) / 86400000);
        if (diffDays >= 0 && diffDays <= 45) {
          for (let i = 0; i <= diffDays; i++) {
            const cur = new Date(startDt.getTime() + i * 86400000);
            const curIso = cur.toISOString().slice(0, 10);
            const classified = classifyCalendarEvent(label, curIso);
            parsed.push({
              date: curIso,
              label,
              color: classified.color,
              isOffDay: classified.isOffDay,
              dateCellRed: classified.dateCellRed,
            });
          }
        }
      }
    }
  }

  return deduplicateAndSortCalendarEntries(parsed, defaultYear);
}

function cellValueToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return '';
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === 'object') {
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map(part => part.text || '').join('');
    }
    if ('result' in val && val.result !== undefined && val.result !== null) {
      return cellValueToString(val.result as ExcelJS.CellValue);
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text;
    }
  }
  return String(val);
}

function parseCsvGrid(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];
    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentField += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') i++;
      currentRow.push(currentField.trim());
      if (currentRow.some(c => c.length > 0)) rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some(c => c.length > 0)) rows.push(currentRow);
  }
  return rows;
}

async function parseExcelBuffer(
  buffer: ArrayBuffer,
  defaultYear: number
): Promise<{ items: ParsedCalendarDayEntry[]; rawText: string; title?: string }> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const allItems: ParsedCalendarDayEntry[] = [];
  const rawLines: string[] = [];

  for (const worksheet of workbook.worksheets) {
    const grid: string[][] = [];
    worksheet.eachRow({ includeEmpty: false }, row => {
      const rowValues: string[] = [];
      const maxCols = Math.max(row.cellCount, row.actualCellCount, 1);
      for (let col = 1; col <= maxCols; col++) {
        const cell = row.getCell(col);
        let text = '';
        if (cell.value instanceof Date) {
          text = cell.value.toISOString().slice(0, 10);
        } else {
          text = (cell.text && cell.text.trim()) || cellValueToString(cell.value).trim();
        }
        rowValues.push(text);
      }
      if (rowValues.some(v => v.length > 0)) {
        grid.push(rowValues);
        rawLines.push(rowValues.filter(Boolean).join('\t'));
      }
    });

    allItems.push(...extractCalendarEntriesFromTableRows(grid, defaultYear));
  }

  return {
    items: deduplicateAndSortCalendarEntries(allItems, defaultYear),
    rawText: rawLines.join('\n'),
    title: detectInstitutionTitle(rawLines),
  };
}

async function parseWordDocxBuffer(
  buffer: ArrayBuffer,
  defaultYear: number
): Promise<{ items: ParsedCalendarDayEntry[]; rawText: string; title?: string }> {
  const [htmlRes, textRes] = await Promise.all([
    mammoth.convertToHtml({ arrayBuffer: buffer }),
    mammoth.extractRawText({ arrayBuffer: buffer }),
  ]);

  const rawText = (textRes.value || '').trim();
  const collected: ParsedCalendarDayEntry[] = [];

  if (typeof DOMParser !== 'undefined' && htmlRes.value) {
    const doc = new DOMParser().parseFromString(htmlRes.value, 'text/html');
    const tables = Array.from(doc.querySelectorAll('table'));
    for (const table of tables) {
      const grid: string[][] = [];
      for (const tr of Array.from(table.querySelectorAll('tr'))) {
        const cells = Array.from(tr.querySelectorAll('th, td')).map(
          td => (td.textContent || '').replace(/\s+/g, ' ').trim()
        );
        if (cells.some(c => c.length > 0)) grid.push(cells);
      }
      collected.push(...extractCalendarEntriesFromTableRows(grid, defaultYear));
    }
  }

  const lines = rawText.split(/\r?\n/);
  collected.push(...extractCalendarEntriesFromLines(lines, defaultYear));

  return {
    items: deduplicateAndSortCalendarEntries(collected, defaultYear),
    rawText,
    title: detectInstitutionTitle(lines),
  };
}

async function parsePdfBuffer(
  buffer: ArrayBuffer,
  defaultYear: number
): Promise<{ items: ParsedCalendarDayEntry[]; rawText: string; title?: string }> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const allLines: string[] = [];
  const allRows: string[][] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();

    interface PositionedText {
      x: number;
      y: number;
      width: number;
      str: string;
    }

    const tokens: PositionedText[] = [];
    for (const item of content.items) {
      if (!('str' in item) || !item.str || !item.str.trim()) continue;
      const transform = (item as any).transform as number[] | undefined;
      const x = transform ? Number(transform[4]) || 0 : 0;
      const y = transform ? Number(transform[5]) || 0 : 0;
      const width = Number((item as any).width) || item.str.length * 4;
      tokens.push({ x, y, width, str: item.str.trim() });
    }

    tokens.sort((a, b) => {
      if (Math.abs(a.y - b.y) > 3.5) return b.y - a.y;
      return a.x - b.x;
    });

    const groupedLines: PositionedText[][] = [];
    for (const tok of tokens) {
      const lastLine = groupedLines[groupedLines.length - 1];
      if (!lastLine || Math.abs(lastLine[0].y - tok.y) > 3.5) {
        groupedLines.push([tok]);
      } else {
        lastLine.push(tok);
      }
    }

    for (const lineTokens of groupedLines) {
      lineTokens.sort((a, b) => a.x - b.x);
      const cells: string[] = [];
      let currentCell = '';
      let prevEndX: number | null = null;

      for (const tok of lineTokens) {
        if (prevEndX === null) {
          currentCell = tok.str;
        } else {
          const gap = tok.x - prevEndX;
          if (gap > 16) {
            cells.push(currentCell.trim());
            currentCell = tok.str;
          } else {
            currentCell += (gap > 2 ? ' ' : '') + tok.str;
          }
        }
        prevEndX = tok.x + tok.width;
      }
      if (currentCell.trim()) cells.push(currentCell.trim());

      if (cells.length > 0) {
        allRows.push(cells);
        allLines.push(cells.join('\t'));
      }
    }
  }

  const fromTables = extractCalendarEntriesFromTableRows(allRows, defaultYear);
  const fromLines = extractCalendarEntriesFromLines(allLines, defaultYear);
  return {
    items: deduplicateAndSortCalendarEntries([...fromTables, ...fromLines], defaultYear),
    rawText: allLines.join('\n').trim(),
    title: detectInstitutionTitle(allLines),
  };
}

async function parseCalendarWithServerAi(params: {
  idToken: string;
  fileName: string;
  mimeType: string;
  academicYear: string;
  rawText?: string;
  base64Data?: string;
}): Promise<{ items: ParsedCalendarDayEntry[]; institutionTitle?: string }> {
  const res = await fetch('/api/parse-academic-calendar-file', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.idToken}`,
    },
    body: JSON.stringify({
      fileName: params.fileName,
      mimeType: params.mimeType,
      academicYear: params.academicYear,
      ...(params.rawText ? { rawText: params.rawText } : {}),
      ...(params.base64Data ? { base64Data: params.base64Data } : {}),
    }),
  });

  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    throw new Error(errJson.error || `সার্ভার রেসপন্স ত্রুটি (${res.status})`);
  }

  const json = (await res.json()) as {
    success?: boolean;
    institutionTitle?: string;
    items?: ParsedCalendarDayEntry[];
  };
  const yr = Number(params.academicYear) || new Date().getFullYear();
  return {
    items: deduplicateAndSortCalendarEntries(Array.isArray(json.items) ? json.items : [], yr),
    institutionTitle:
      typeof json.institutionTitle === 'string' && json.institutionTitle.trim()
        ? json.institutionTitle.trim()
        : undefined,
  };
}

export async function parseAcademicCalendarFile(
  file: File,
  context: {
    academicYear: string;
    idToken?: string | null;
  }
): Promise<AcademicCalendarFileParseResult> {
  const ext = file.name.trim().split('.').pop()?.toLowerCase() || '';
  const defaultYear = Number(context.academicYear) || new Date().getFullYear();
  const warnings: string[] = [];

  if (ext === 'csv') {
    const text = await file.text();
    const grid = parseCsvGrid(text);
    const items = extractCalendarEntriesFromTableRows(grid, defaultYear);
    if (items.length > 0) {
      return {
        items,
        source: 'csv',
        warnings,
        detectedInstitutionTitle: detectInstitutionTitle(text.split(/\r?\n/)),
        rawPreviewText: text.slice(0, 600),
      };
    }
    const lineItems = extractCalendarEntriesFromLines(text.split(/\r?\n/), defaultYear);
    return {
      items: lineItems,
      source: 'csv',
      warnings,
      detectedInstitutionTitle: detectInstitutionTitle(text.split(/\r?\n/)),
      rawPreviewText: text.slice(0, 600),
    };
  }

  const buffer = await file.arrayBuffer();

  if (ext === 'xlsx' || ext === 'xlsm') {
    const { items, rawText, title } = await parseExcelBuffer(buffer, defaultYear);
    if (items.length >= 3) {
      return {
        items,
        source: 'excel',
        warnings,
        detectedInstitutionTitle: title,
        rawPreviewText: rawText.slice(0, 600),
      };
    }
    if (rawText && context.idToken) {
      try {
        const aiRes = await parseCalendarWithServerAi({
          idToken: context.idToken,
          fileName: file.name,
          mimeType: 'text/plain',
          academicYear: context.academicYear,
          rawText,
        });
        if (aiRes.items.length > items.length) {
          return {
            items: aiRes.items,
            source: 'ai',
            warnings,
            detectedInstitutionTitle: aiRes.institutionTitle || title,
            rawPreviewText: rawText.slice(0, 600),
          };
        }
      } catch (err: any) {
        warnings.push(err?.message || 'AI পার্সার চালু করা যায়নি।');
      }
    }
    return {
      items,
      source: 'excel',
      warnings:
        items.length === 0
          ? [
              ...warnings,
              'Excel শিটে তারিখ ও ইভেন্ট/ছুটির কলাম পাওয়া যায়নি। কলাম শিরোনাম হিসেবে "Date", "Event / Holiday", এবং "Off Day" ব্যবহার করুন।',
            ]
          : warnings,
      detectedInstitutionTitle: title,
      rawPreviewText: rawText.slice(0, 600),
    };
  }

  if (ext === 'xls') {
    warnings.push(
      'পুরোনো .xls ফরম্যাট ব্রাউজারে সরাসরি পড়া যায় না — Excel থেকে .xlsx বা .csv হিসেবে সেভ করে আপলোড করুন।'
    );
    return { items: [], source: 'excel', warnings };
  }

  if (ext === 'docx') {
    const { items, rawText, title } = await parseWordDocxBuffer(buffer, defaultYear);
    if (items.length >= 3) {
      return {
        items,
        source: 'word',
        warnings,
        detectedInstitutionTitle: title,
        rawPreviewText: rawText.slice(0, 600),
      };
    }
    if (rawText && context.idToken) {
      try {
        const aiRes = await parseCalendarWithServerAi({
          idToken: context.idToken,
          fileName: file.name,
          mimeType: 'text/plain',
          academicYear: context.academicYear,
          rawText,
        });
        if (aiRes.items.length > items.length) {
          return {
            items: aiRes.items,
            source: 'ai',
            warnings,
            detectedInstitutionTitle: aiRes.institutionTitle || title,
            rawPreviewText: rawText.slice(0, 600),
          };
        }
      } catch (err: any) {
        warnings.push(err?.message || 'Word ফাইল AI দিয়ে পার্স করা যায়নি।');
      }
    }
    return {
      items,
      source: 'word',
      warnings:
        items.length === 0
          ? [
              ...warnings,
              'Word ফাইলে তারিখ-ভিত্তিক ইভেন্ট বা ছুটি পাওয়া যায়নি। অনুগ্রহ করে টেবিল বা "2026-01-21: Holiday" ফরম্যাটে সাজিয়ে আপলোড করুন।',
            ]
          : warnings,
      detectedInstitutionTitle: title,
      rawPreviewText: rawText.slice(0, 600),
    };
  }

  if (ext === 'doc') {
    if (context.idToken) {
      try {
        const aiRes = await parseCalendarWithServerAi({
          idToken: context.idToken,
          fileName: file.name,
          mimeType: file.type || 'application/msword',
          academicYear: context.academicYear,
          base64Data: arrayBufferToBase64(buffer),
        });
        return {
          items: aiRes.items,
          source: 'ai',
          warnings,
          detectedInstitutionTitle: aiRes.institutionTitle,
        };
      } catch (err: any) {
        warnings.push(
          err?.message || '.doc ফাইল AI দিয়ে পার্স করা যায়নি। অনুগ্রহ করে .docx হিসেবে সেভ করে চেষ্টা করুন।'
        );
      }
    } else {
      warnings.push('পুরোনো .doc ফাইল পার্স করতে .docx হিসেবে সেভ করুন অথবা Admin লগইন নিশ্চিত করুন।');
    }
    return { items: [], source: 'word', warnings };
  }

  if (ext === 'pdf') {
    let rawText = '';
    let localItems: ParsedCalendarDayEntry[] = [];
    let title: string | undefined;
    try {
      const pdfRes = await parsePdfBuffer(buffer, defaultYear);
      rawText = pdfRes.rawText;
      localItems = pdfRes.items;
      title = pdfRes.title;
      // Multi-column school calendars often need AI to map dates cleanly; only skip AI if local extracted a strong table
      if (localItems.length >= 15) {
        return {
          items: localItems,
          source: 'pdf',
          warnings,
          detectedInstitutionTitle: title,
          rawPreviewText: rawText.slice(0, 600),
        };
      }
    } catch {
      // Fall through to server AI PDF parser
    }

    if (context.idToken) {
      try {
        const aiRes = await parseCalendarWithServerAi({
          idToken: context.idToken,
          fileName: file.name,
          mimeType: 'application/pdf',
          academicYear: context.academicYear,
          base64Data: arrayBufferToBase64(buffer),
        });
        if (aiRes.items.length > localItems.length) {
          return {
            items: aiRes.items,
            source: 'ai',
            warnings,
            detectedInstitutionTitle: aiRes.institutionTitle || title,
            rawPreviewText: rawText.slice(0, 600),
          };
        }
      } catch (err: any) {
        warnings.push(err?.message || 'PDF ফাইল AI দিয়ে বিশ্লেষণ করা যায়নি।');
      }
    }

    if (localItems.length > 0) {
      return {
        items: localItems,
        source: 'pdf',
        warnings,
        detectedInstitutionTitle: title,
        rawPreviewText: rawText.slice(0, 600),
      };
    }

    return {
      items: [],
      source: 'pdf',
      warnings: [
        ...warnings,
        'PDF ফাইল থেকে তারিখ ও ইভেন্ট আলাদা করা যায়নি। ইন্টারনেট সংযোগ ও Admin লগইন নিশ্চিত করে আবার চেষ্টা করুন।',
      ],
      rawPreviewText: rawText.slice(0, 600),
    };
  }

  warnings.push('সমর্থিত ফরম্যাট: PDF (.pdf), Word (.docx, .doc), Excel (.xlsx, .xls, .csv)।');
  return { items: [], source: 'excel', warnings };
}

export function applyParsedCalendarEntries(params: {
  existingOffDates: string[];
  existingOverrides: Record<string, AcademicCalendarDayOverride>;
  parsedItems: ParsedCalendarDayEntry[];
  mode: 'merge' | 'replace';
  applyOffDays: boolean;
  includeWeekendsInReplace?: boolean;
  academicYear: string;
}): {
  nextOffDates: string[];
  nextOverrides: Record<string, AcademicCalendarDayOverride>;
} {
  const {
    existingOffDates,
    existingOverrides,
    parsedItems,
    mode,
    applyOffDays,
    includeWeekendsInReplace = true,
    academicYear,
  } = params;

  const nextOverrides: Record<string, AcademicCalendarDayOverride> =
    mode === 'replace' ? {} : { ...existingOverrides };
  const nextOffSet = new Set<string>(mode === 'replace' ? [] : existingOffDates);

  if (mode === 'replace' && applyOffDays && includeWeekendsInReplace) {
    const yr = Number(academicYear) || new Date().getFullYear();
    const start = new Date(Date.UTC(yr, 0, 1));
    const end = new Date(Date.UTC(yr, 11, 31));
    for (let d = start.getTime(); d <= end.getTime(); d += 86400000) {
      const dt = new Date(d);
      const dow = dt.getUTCDay();
      if (dow === 5 || dow === 6) {
        nextOffSet.add(dt.toISOString().slice(0, 10));
      }
    }
  }

  for (const item of parsedItems) {
    if (!isValidIsoDate(item.date)) continue;
    nextOverrides[item.date] = {
      color: item.color,
      label: item.label.trim().slice(0, 180),
      ...(item.secondaryLabel && item.secondaryColor
        ? {
            secondaryLabel: item.secondaryLabel.trim().slice(0, 180),
            secondaryColor: item.secondaryColor,
          }
        : {}),
      dateCellRed: item.dateCellRed,
    };

    if (applyOffDays) {
      if (item.isOffDay) nextOffSet.add(item.date);
      else nextOffSet.delete(item.date);
    }
  }

  return {
    nextOffDates: Array.from(nextOffSet).sort().slice(0, 370),
    nextOverrides,
  };
}

export async function downloadAcademicCalendarTemplateExcel(academicYear: string): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`Calendar ${academicYear}`);
  ws.columns = [
    { header: 'Date', key: 'date', width: 15 },
    { header: 'Event / Holiday / Program', key: 'label', width: 42 },
    { header: 'Color', key: 'color', width: 14 },
    { header: 'Off Day', key: 'off', width: 12 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.addRows([
    { date: `${academicYear}-01-01`, label: 'Classes Resume / New Session', color: 'blue', off: 'No' },
    { date: `${academicYear}-02-21`, label: 'International Mother Language Day', color: 'green', off: 'Yes' },
    { date: `${academicYear}-03-10`, label: '1st Monthly Test Starts', color: 'olive', off: 'No' },
    { date: `${academicYear}-03-26`, label: 'Independence Day', color: 'green', off: 'Yes' },
    { date: `${academicYear}-04-14`, label: 'Bengali New Year (Pohela Boishakh)', color: 'green', off: 'Yes' },
    { date: `${academicYear}-06-15`, label: 'Half Yearly Exam Starts', color: 'olive', off: 'No' },
    { date: `${academicYear}-12-16`, label: 'Victory Day', color: 'green', off: 'Yes' },
  ]);
  const buffer = await wb.xlsx.writeBuffer();
  saveAs(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `Academic_Calendar_Template_${academicYear}.xlsx`
  );
}
