import {
  AcademicCalendarDayOverride,
  DayOfWeek,
  PeriodTiming,
  ProxyLogEntry,
  SchoolClass,
  Subject,
  Teacher,
  WhatsAppMessageTemplates,
  WhatsAppTemplateKey,
} from '../types';
import { resolveEffectiveCalendarDay } from '../data/academicCalendar2026';
import {
  getCalendarDaysForYear,
  getCalendarSeedForDate,
  resolveCalendarYearKey,
} from '../data/academicCalendarRegistry';
import { BENGALI_DAY_NAMES } from '../services/scheduleTiers';
import { getDayOfWeekFromDateStr } from '../services/workloadService';

export interface SubstitutionShareItem {
  id: string;
  date: string;
  day: DayOfWeek;
  periodIndex: number;
  periodLabel: string;
  periodTime: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  subjectName: string;
  absentTeacherId: string;
  absentTeacherName: string;
  substituteTeacherId: string;
  substituteTeacherName: string;
  room?: string;
  isSavedLog: boolean;
}

export interface ExamCalendarEventOption {
  dateKey: string;
  title: string;
  dayName: string;
  isDefaultOffDay: boolean;
}

export interface SavedGuardianContact {
  id: string;
  label: string;
  phone: string;
  classId?: string;
}

export interface WhatsAppTemplateMeta {
  key: WhatsAppTemplateKey;
  title: string;
  audienceLabel: string;
  description: string;
  placeholders: { token: string; label: string }[];
}

export const DEFAULT_WHATSAPP_TEMPLATES: Required<WhatsAppMessageTemplates> = {
  substitutionTeachersGroup: [
    '*{{schoolName}}*',
    '*দৈনিক প্রক্সি (বদলি) ক্লাস নোটিশ — শিক্ষকদের জন্য*',
    'তারিখ: {{date}} ({{dayBn}} / {{dayEn}})',
    '',
    '{{absentTeachersBlock}}',
    '{{substitutionList}}',
    '',
    'সংশ্লিষ্ট সকল শিক্ষককে নির্ধারিত সময়ে শ্রেণিকক্ষে উপস্থিত থাকার জন্য অনুরোধ করা হলো।',
    '— রুটিন প্রশাসন',
  ].join('\n'),

  substitutionTeacherIndividual: [
    '*{{schoolName}}*',
    'সম্মানিত *{{teacherName}}*,',
    'আসসালামু আলাইকুম। আজ *{{date}} ({{dayBn}} / {{dayEn}})* তারিখে আপনার নির্ধারিত প্রক্সি (বদলি) ক্লাসের তথ্য:',
    '',
    '{{substitutionList}}',
    '',
    'নির্ধারিত সময়ে ক্লাসটি পরিচালনা করার জন্য আন্তরিক অনুরোধ করা হলো। ধন্যবাদ।',
  ].join('\n'),

  substitutionGuardians: [
    '*{{schoolName}}*',
    '*অভিভাবকদের জন্য রুটিন সমন্বয় (Substitution) নোটিশ*',
    'তারিখ: {{date}} ({{dayBn}}) · শ্রেণি: {{scope}}',
    '',
    'সম্মানিত অভিভাবকবৃন্দ,',
    'সদয় অবগতির জন্য জানানো যাচ্ছে যে, শিক্ষকদের সাময়িক অনুপস্থিতির কারণে আজকের শ্রেণি কার্যক্রম সচল রাখতে নিচের পিরিয়ডগুলোতে বিকল্প (বদলি) শিক্ষক দায়িত্ব পালন করবেন:',
    '',
    '{{substitutionList}}',
    '',
    'সকল শ্রেণির পাঠদান ও ছুটির সময়সূচি যথারীতি অপরিবর্তিত থাকবে।',
    '{{dashboardLinkLine}}',
    '— {{principalName}} / প্রতিষ্ঠান কর্তৃপক্ষ',
  ].join('\n'),

  examTeachers: [
    '*{{schoolName}}*',
    '*Exam Day Notice — শিক্ষক ও পরিদর্শকদের জন্য*',
    'তারিখ: {{date}} ({{dayBn}} / {{dayEn}})',
    '',
    'পরীক্ষা / কার্যক্রম: *{{examTitle}}*',
    '{{targetClassesLine}}',
    '{{examTimeLine}}',
    '{{reportingTimeLine}}',
    '',
    '{{regularClassStatus}}',
    '{{nextRegularClassLine}}',
    '{{extraNotesBlock}}',
    '',
    'সকল শিক্ষক ও দায়িত্বপ্রাপ্ত পরিদর্শকদের নির্ধারিত সময়ে পরীক্ষা কক্ষ ও কন্ট্রোল রুমে উপস্থিত থাকার অনুরোধ করা হলো।',
    '— পরীক্ষা নিয়ন্ত্রণ ও রুটিন কমিটি',
  ].join('\n'),

  examGuardians: [
    '*{{schoolName}}*',
    '*জরুরি পরীক্ষার নোটিশ (Exam Notice) — অভিভাবক ও শিক্ষার্থীদের জন্য*',
    'তারিখ: {{date}} ({{dayBn}})',
    '',
    'সম্মানিত অভিভাবক ও প্রিয় শিক্ষার্থীবৃন্দ,',
    'আসসালামু আলাইকুম। সকলের অবগতির জন্য জানানো যাচ্ছে যে, *{{date}}* তারিখে *{{examTitle}}* অনুষ্ঠিত হবে।',
    '',
    '{{targetClassesLine}}',
    '{{examTimeLine}}',
    '{{reportingTimeLine}}',
    '{{regularClassStatusBullet}}',
    '{{nextRegularClassBullet}}',
    '{{extraNotesBlock}}',
    '{{dashboardLinkLine}}',
    '',
    'শিক্ষার্থীদের যথাসময়ে পূর্ণ স্কুল ইউনিফর্ম, প্রবেশপত্র ও প্রয়োজনীয় শিক্ষা উপকরণসহ উপস্থিত হওয়ার জন্য অনুরোধ করা হলো।',
    '— {{principalName}} / প্রতিষ্ঠান কর্তৃপক্ষ',
  ].join('\n'),
};

export const WHATSAPP_TEMPLATE_META: WhatsAppTemplateMeta[] = [
  {
    key: 'substitutionTeachersGroup',
    title: 'দৈনিক প্রক্সি তালিকা (শিক্ষক গ্রুপ)',
    audienceLabel: 'Teachers · Group / Broadcast',
    description: 'একটি তারিখের সকল বদলি/প্রক্সি ক্লাসের পূর্ণ তালিকা স্টাফ WhatsApp গ্রুপে পাঠানোর টেমপ্লেট।',
    placeholders: [
      { token: '{{schoolName}}', label: 'প্রতিষ্ঠানের নাম' },
      { token: '{{date}}', label: 'তারিখ' },
      { token: '{{dayBn}}', label: 'বাংলা বার' },
      { token: '{{dayEn}}', label: 'ইংরেজি বার' },
      { token: '{{absentTeachers}}', label: 'অনুপস্থিত শিক্ষকদের নাম' },
      { token: '{{substituteTeachers}}', label: 'বদলি শিক্ষকদের নাম' },
      { token: '{{absentTeachersBlock}}', label: 'অনুপস্থিত শিক্ষক ব্লক' },
      { token: '{{substitutionList}}', label: 'প্রক্সি ক্লাসের পূর্ণ তালিকা' },
      { token: '{{substituteDetails}}', label: 'বদলি বিস্তারিত (পিরিয়ড ও কক্ষ)' },
      { token: '{{substitutionCount}}', label: 'মোট প্রক্সি সংখ্যা' },
      { token: '{{principalName}}', label: 'অধ্যক্ষের নাম' },
    ],
  },
  {
    key: 'substitutionTeacherIndividual',
    title: 'ব্যক্তিগত প্রক্সি বার্তা (নির্দিষ্ট শিক্ষক)',
    audienceLabel: 'Teachers · Direct 1-to-1',
    description: 'যেকোনো একজন বদলি শিক্ষকের WhatsApp-এ সরাসরি তাঁর নির্ধারিত প্রক্সি ক্লাস পাঠানোর টেমপ্লেট।',
    placeholders: [
      { token: '{{schoolName}}', label: 'প্রতিষ্ঠানের নাম' },
      { token: '{{teacherName}}', label: 'বদলি শিক্ষকের নাম' },
      { token: '{{teacherInitials}}', label: 'শিক্ষকের ইনিশিয়াল' },
      { token: '{{teacherDesignation}}', label: 'পদবি' },
      { token: '{{absentTeachers}}', label: 'অনুপস্থিত শিক্ষক' },
      { token: '{{date}}', label: 'তারিখ' },
      { token: '{{dayBn}}', label: 'বাংলা বার' },
      { token: '{{dayEn}}', label: 'ইংরেজি বার' },
      { token: '{{substitutionList}}', label: 'প্রক্সি ক্লাসের তালিকা' },
      { token: '{{substituteDetails}}', label: 'বদলি ক্লাসের বিস্তারিত' },
      { token: '{{substitutionCount}}', label: 'প্রক্সি সংখ্যা' },
      { token: '{{principalName}}', label: 'অধ্যক্ষের নাম' },
    ],
  },
  {
    key: 'substitutionGuardians',
    title: 'রুটিন সমন্বয় নোটিশ (অভিভাবক)',
    audienceLabel: 'Guardians · Class / All',
    description: 'শ্রেণি বা শাখা অনুযায়ী অভিভাবকদের জন্য বিকল্প শিক্ষক ও ক্লাস সচল থাকার নোটিশ।',
    placeholders: [
      { token: '{{schoolName}}', label: 'প্রতিষ্ঠানের নাম' },
      { token: '{{date}}', label: 'তারিখ' },
      { token: '{{dayBn}}', label: 'বাংলা বার' },
      { token: '{{scope}}', label: 'নির্বাচিত শ্রেণি' },
      { token: '{{substituteTeachers}}', label: 'বদলি শিক্ষকদের নাম' },
      { token: '{{substitutionList}}', label: 'বদলি ক্লাসের তালিকা' },
      { token: '{{substituteDetails}}', label: 'বদলি ক্লাসের বিস্তারিত' },
      { token: '{{substitutionCount}}', label: 'মোট বদলি ক্লাস' },
      { token: '{{dashboardLinkLine}}', label: 'ড্যাশবোর্ড লিংক' },
      { token: '{{principalName}}', label: 'অধ্যক্ষের নাম' },
    ],
  },
  {
    key: 'examTeachers',
    title: 'পরীক্ষার নোটিশ (শিক্ষক / পরিদর্শক)',
    audienceLabel: 'Exam · Teachers',
    description: 'পরীক্ষার দিনে শিক্ষকদের দায়িত্ব, রিপোর্টিং সময় এবং নিয়মিত ক্লাস স্থগিতের তথ্য।',
    placeholders: [
      { token: '{{schoolName}}', label: 'প্রতিষ্ঠানের নাম' },
      { token: '{{date}}', label: 'তারিখ' },
      { token: '{{dayBn}}', label: 'বাংলা বার' },
      { token: '{{dayEn}}', label: 'ইংরেজি বার' },
      { token: '{{examTitle}}', label: 'পরীক্ষার নাম' },
      { token: '{{targetClassesLine}}', label: 'আওতাভুক্ত শ্রেণি' },
      { token: '{{examTimeLine}}', label: 'পরীক্ষার সময়' },
      { token: '{{reportingTimeLine}}', label: 'উপস্থিতির সময়' },
      { token: '{{regularClassStatus}}', label: 'ক্লাস স্ট্যাটাস' },
      { token: '{{nextRegularClassLine}}', label: 'পরবর্তী নিয়মিত ক্লাস' },
      { token: '{{extraNotesBlock}}', label: 'বিশেষ নির্দেশনা' },
      { token: '{{principalName}}', label: 'অধ্যক্ষের নাম' },
    ],
  },
  {
    key: 'examGuardians',
    title: 'পরীক্ষার নোটিশ (অভিভাবক ও শিক্ষার্থী)',
    audienceLabel: 'Exam · Guardians',
    description: 'অভিভাবক ও শিক্ষার্থীদের জন্য পরীক্ষার তারিখ, সময়সূচি, ইউনিফর্ম ও প্রবেশপত্র নির্দেশনা।',
    placeholders: [
      { token: '{{schoolName}}', label: 'প্রতিষ্ঠানের নাম' },
      { token: '{{date}}', label: 'তারিখ' },
      { token: '{{dayBn}}', label: 'বাংলা বার' },
      { token: '{{examTitle}}', label: 'পরীক্ষার নাম' },
      { token: '{{targetClassesLine}}', label: 'আওতাভুক্ত শ্রেণি' },
      { token: '{{examTimeLine}}', label: 'পরীক্ষার সময়' },
      { token: '{{reportingTimeLine}}', label: 'উপস্থিতির সময়' },
      { token: '{{regularClassStatusBullet}}', label: 'নিয়মিত ক্লাস তথ্য' },
      { token: '{{nextRegularClassBullet}}', label: 'পরবর্তী ক্লাস শুরু' },
      { token: '{{extraNotesBlock}}', label: 'বিশেষ নির্দেশনা' },
      { token: '{{dashboardLinkLine}}', label: 'ড্যাশবোর্ড লিংক' },
      { token: '{{principalName}}', label: 'অধ্যক্ষের নাম' },
    ],
  },
];

export function renderWhatsAppTemplate(
  template: string,
  variables: Record<string, string>
): string {
  const replaced = template.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(variables, key) ? variables[key] : ''
  );

  // Clean up lines that became empty because optional variables were empty, while keeping intentional spacing
  const lines = replaced.split('\n');
  const collapsed: string[] = [];
  for (const line of lines) {
    const trimmedRight = line.replace(/\s+$/, '');
    if (trimmedRight === '') {
      if (collapsed.length > 0 && collapsed[collapsed.length - 1] !== '') {
        collapsed.push('');
      }
    } else {
      collapsed.push(trimmedRight);
    }
  }
  while (collapsed.length > 0 && collapsed[0] === '') collapsed.shift();
  while (collapsed.length > 0 && collapsed[collapsed.length - 1] === '') collapsed.pop();

  return collapsed.join('\n');
}

export function resolveTemplateText(
  key: WhatsAppTemplateKey,
  templates?: WhatsAppMessageTemplates
): string {
  const custom = templates?.[key];
  if (typeof custom === 'string' && custom.trim().length > 0) {
    return custom;
  }
  return DEFAULT_WHATSAPP_TEMPLATES[key];
}

export function isCustomTemplateActive(
  key: WhatsAppTemplateKey,
  templates?: WhatsAppMessageTemplates
): boolean {
  const custom = templates?.[key];
  return (
    typeof custom === 'string' &&
    custom.trim().length > 0 &&
    custom.trim() !== DEFAULT_WHATSAPP_TEMPLATES[key].trim()
  );
}

export function cleanWhatsAppTemplatesMap(
  templates?: WhatsAppMessageTemplates
): WhatsAppMessageTemplates {
  const cleaned: WhatsAppMessageTemplates = {};
  if (!templates) return cleaned;
  for (const meta of WHATSAPP_TEMPLATE_META) {
    const val = templates[meta.key];
    if (
      typeof val === 'string' &&
      val.trim().length > 0 &&
      val.trim() !== DEFAULT_WHATSAPP_TEMPLATES[meta.key].trim()
    ) {
      cleaned[meta.key] = val;
    }
  }
  return cleaned;
}

const KNOWN_TEMPLATE_VARIABLES_BY_KEY: Record<WhatsAppTemplateKey, Set<string>> = {
  substitutionTeachersGroup: new Set([
    'schoolName',
    'principalName',
    'date',
    'dayBn',
    'dayEn',
    'absentTeachers',
    'absentCount',
    'absentTeachersBlock',
    'substituteTeachers',
    'substitutionCount',
    'substitutionList',
    'substituteDetails',
  ]),
  substitutionTeacherIndividual: new Set([
    'schoolName',
    'principalName',
    'date',
    'dayBn',
    'dayEn',
    'teacherName',
    'teacherInitials',
    'teacherDesignation',
    'absentTeachers',
    'substitutionCount',
    'substitutionList',
    'substituteDetails',
  ]),
  substitutionGuardians: new Set([
    'schoolName',
    'principalName',
    'date',
    'dayBn',
    'dayEn',
    'scope',
    'substituteTeachers',
    'substitutionCount',
    'substitutionList',
    'substituteDetails',
    'dashboardUrl',
    'dashboardLinkLine',
  ]),
  examTeachers: new Set([
    'schoolName',
    'principalName',
    'date',
    'dayBn',
    'dayEn',
    'examTitle',
    'targetClasses',
    'targetClassesLine',
    'examTime',
    'examTimeLine',
    'reportingTime',
    'reportingTimeLine',
    'regularClassStatus',
    'regularClassStatusBullet',
    'nextRegularClass',
    'nextRegularClassLine',
    'nextRegularClassBullet',
    'extraNotes',
    'extraNotesBlock',
    'dashboardUrl',
    'dashboardLinkLine',
  ]),
  examGuardians: new Set([
    'schoolName',
    'principalName',
    'date',
    'dayBn',
    'dayEn',
    'examTitle',
    'targetClasses',
    'targetClassesLine',
    'examTime',
    'examTimeLine',
    'reportingTime',
    'reportingTimeLine',
    'regularClassStatus',
    'regularClassStatusBullet',
    'nextRegularClass',
    'nextRegularClassLine',
    'nextRegularClassBullet',
    'extraNotes',
    'extraNotesBlock',
    'dashboardUrl',
    'dashboardLinkLine',
  ]),
};

export function extractTemplatePlaceholders(template: string): string[] {
  const found = new Set<string>();
  const regex = /\{\{([a-zA-Z0-9_]+)\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(template)) !== null) {
    found.add(match[1]);
  }
  return Array.from(found);
}

export function getUnknownTemplatePlaceholders(
  key: WhatsAppTemplateKey,
  template: string
): string[] {
  const allowed = KNOWN_TEMPLATE_VARIABLES_BY_KEY[key];
  return extractTemplatePlaceholders(template)
    .filter(tokenName => !allowed.has(tokenName))
    .map(tokenName => `{{${tokenName}}}`);
}

export interface TemplatePreviewScenario {
  schoolName: string;
  principalName: string;
  academicYear?: string;
  substituteTeacherName: string;
  substituteTeacherInitials: string;
  substituteTeacherDesignation: string;
  absentTeacherName: string;
  className: string;
  sectionName: string;
  periodLabel: string;
  periodTime: string;
  subjectName: string;
  room: string;
  examTitle: string;
  targetClasses: string;
  examTime: string;
  reportingTime: string;
  extraNotes: string;
  includeDashboardLink: boolean;
}

export function buildTemplatePreviewVariables(
  key: WhatsAppTemplateKey,
  scenario: TemplatePreviewScenario
): Record<string, string> {
  const school = scenario.schoolName.trim() || 'My School';
  const principal = scenario.principalName.trim() || 'অধ্যক্ষ';
  const subName = scenario.substituteTeacherName.trim() || 'কামরুল হাসান';
  const subInitials = scenario.substituteTeacherInitials.trim() || 'KH';
  const subDesignation = scenario.substituteTeacherDesignation.trim() || 'Assistant Teacher';
  const absName = scenario.absentTeacherName.trim() || 'রহিম উদ্দিন';
  const clsName = scenario.className.trim() || 'Class VIII';
  const secName = scenario.sectionName.trim() || 'A';
  const pLabel = scenario.periodLabel.trim() || '2nd Period';
  const pTime = scenario.periodTime.trim() || '10:15 AM - 11:00 AM';
  const subj = scenario.subjectName.trim() || 'Mathematics';
  const roomPart = scenario.room.trim() ? ` · কক্ষ ${scenario.room.trim()}` : '';
  const scopeTitle = `${clsName} (${secName})`;

  const groupList = [
    `*প্রক্সি সময়সূচি (1টি ক্লাস):*`,
    `1. *${pLabel}* (${pTime}) — ${clsName} (${secName})${roomPart}`,
    `   বিষয়: ${subj} | অনুপস্থিত: ${absName} → *বদলি: ${subName}*`,
  ].join('\n');

  const individualList = [
    `1. *${pLabel}* (${pTime}) — *${clsName} (${secName})*${roomPart}`,
    `   বিষয়: ${subj} (অনুপস্থিত: ${absName})`,
  ].join('\n');

  const guardianList = [
    `1. *${clsName} (${secName})* — ${pLabel} (${pTime})`,
    `   বিষয়: ${subj} · দায়িত্বপ্রাপ্ত শিক্ষক: ${subName}`,
  ].join('\n');

  const resolvedList =
    key === 'substitutionGuardians'
      ? guardianList
      : key === 'substitutionTeacherIndividual'
      ? individualList
      : groupList;

  const previewYear = resolveCalendarYearKey(scenario.academicYear);
  const cleanNotes = scenario.extraNotes.trim();
  const dashboardUrl = scenario.includeDashboardLink ? 'https://school-routine.app/' : '';

  return {
    schoolName: school,
    principalName: principal,
    date: `16 Dec ${previewYear}`,
    dayBn: previewYear === '2027' ? 'বৃহস্পতিবার' : 'বুধবার',
    dayEn: previewYear === '2027' ? 'Thursday' : 'Wednesday',
    absentTeachers: absName,
    absentCount: '1',
    absentTeachersBlock: absName ? `ছুটিতে/অনুপস্থিত শিক্ষক (1 জন): ${absName}\n` : '',
    substituteTeachers: subName,
    teacherName: subName,
    teacherInitials: subInitials,
    teacherDesignation: subDesignation,
    scope: scopeTitle,
    substitutionCount: '1',
    substitutionList: resolvedList,
    substituteDetails: resolvedList,
    examTitle: scenario.examTitle.trim() || 'বার্ষিক পরীক্ষা / মডেল টেস্ট',
    targetClasses: scenario.targetClasses.trim(),
    targetClassesLine: scenario.targetClasses.trim()
      ? `আওতাভুক্ত শ্রেণি: ${scenario.targetClasses.trim()}`
      : '',
    examTime: scenario.examTime.trim(),
    examTimeLine: scenario.examTime.trim()
      ? `${key === 'examTeachers' ? 'পরীক্ষার সময়' : 'পরীক্ষার সময়সূচি'}: ${scenario.examTime.trim()}`
      : '',
    reportingTime: scenario.reportingTime.trim(),
    reportingTimeLine: scenario.reportingTime.trim()
      ? `${key === 'examTeachers' ? 'শিক্ষকদের উপস্থিতি' : 'শিক্ষার্থীদের উপস্থিতি'}: ${scenario.reportingTime.trim()}`
      : '',
    regularClassStatus:
      'আজ পরীক্ষা চলমান থাকায় নিয়মিত শ্রেণি রুটিনের পাঠদান সাময়িকভাবে স্থগিত থাকবে।',
    regularClassStatusBullet: '• পরীক্ষার দিন নিয়মিত শ্রেণি পাঠদান বন্ধ থাকবে।',
    nextRegularClass: `17 Dec ${previewYear}`,
    nextRegularClassLine: `পরবর্তী নিয়মিত ক্লাস: 17 Dec ${previewYear}`,
    nextRegularClassBullet: `• পরবর্তী নিয়মিত ক্লাস শুরু: 17 Dec ${previewYear}`,
    extraNotes: cleanNotes,
    extraNotesBlock: cleanNotes
      ? `\n${key === 'examTeachers' ? 'বিশেষ নির্দেশনা' : 'নির্দেশনা'}: ${cleanNotes}`
      : '',
    dashboardUrl,
    dashboardLinkLine: dashboardUrl ? `\nডিজিটাল নোটিশ ও রুটিন: ${dashboardUrl}` : '',
  };
}

const GUARDIAN_CONTACTS_STORAGE_KEY = 'idsc_whatsapp_guardian_contacts_v1';

export function loadSavedGuardianContacts(): SavedGuardianContact[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(GUARDIAN_CONTACTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      item =>
        item &&
        typeof item.id === 'string' &&
        typeof item.label === 'string' &&
        typeof item.phone === 'string'
    );
  } catch {
    return [];
  }
}

export function saveSavedGuardianContacts(contacts: SavedGuardianContact[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GUARDIAN_CONTACTS_STORAGE_KEY, JSON.stringify(contacts));
  } catch {
    // Ignore quota/storage errors
  }
}

/**
 * Normalizes Bangladeshi or international phone numbers into digits suitable for https://wa.me/<digits>
 */
export function normalizeWhatsAppPhone(rawPhone?: string): string {
  if (!rawPhone) return '';
  let digits = rawPhone.replace(/[^\d]/g, '');
  if (!digits) return '';

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Local Bangladesh mobile format: 01XXXXXXXXX (11 digits) -> 8801XXXXXXXXX
  if (digits.length === 11 && digits.startsWith('01')) {
    return `88${digits}`;
  }

  // Shortened local mobile without leading zero: 1XXXXXXXXX (10 digits) -> 8801XXXXXXXXX
  if (digits.length === 10 && digits.startsWith('1')) {
    return `880${digits}`;
  }

  return digits;
}

export function buildWhatsAppShareUrl(message: string, rawPhone?: string): string {
  const normalizedPhone = normalizeWhatsAppPhone(rawPhone);
  const encodedText = encodeURIComponent(message.trim());
  if (normalizedPhone) {
    return `https://wa.me/${normalizedPhone}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

export function formatReadableDateBnEn(dateKey: string): {
  dateFormatted: string;
  dayEn: DayOfWeek;
  dayBn: string;
} {
  const dayEn = getDayOfWeekFromDateStr(dateKey);
  const dayBn = BENGALI_DAY_NAMES[dayEn] || dayEn;
  const parts = dateKey.split('-').map(Number);
  if (parts.length === 3 && parts.every(n => !Number.isNaN(n))) {
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    const dateFormatted = dt.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    return { dateFormatted, dayEn, dayBn };
  }
  return { dateFormatted: dateKey, dayEn, dayBn };
}

/**
 * Resolves the active exam / model-test title for a given dateKey, walking backwards through
 * contiguous olive exam days if a multi-day exam only has a title on its start day.
 */
export function resolveExamTitleForDate(
  dateKey: string,
  calendarOverrides?: Record<string, AcademicCalendarDayOverride>
): string | null {
  const seed = getCalendarSeedForDate(dateKey);
  if (!seed) return null;

  const eff = resolveEffectiveCalendarDay(seed, calendarOverrides?.[dateKey]);
  const isOlive = eff.primary.color === 'olive' || eff.secondary?.color === 'olive';
  if (!isOlive) return null;

  const directLabel = eff.secondary?.color === 'olive' ? eff.secondary.label : eff.primary.label;
  if (directLabel && directLabel.trim()) {
    return directLabel.trim();
  }

  const yearDays = getCalendarDaysForYear(dateKey.slice(0, 4));
  const idx = yearDays.findIndex(d => d.dateKey === dateKey);
  if (idx > 0) {
    for (let i = idx - 1; i >= Math.max(0, idx - 18); i--) {
      const prevSeed = yearDays[i];
      const prevEff = resolveEffectiveCalendarDay(prevSeed, calendarOverrides?.[prevSeed.dateKey]);
      const prevIsOlive =
        prevEff.primary.color === 'olive' || prevEff.secondary?.color === 'olive';
      const prevIsHoliday =
        prevEff.primary.color === 'red' ||
        prevEff.primary.color === 'yellow' ||
        prevEff.primary.color === 'green';

      if (prevIsOlive) {
        const prevLabel =
          prevEff.secondary?.color === 'olive' ? prevEff.secondary.label : prevEff.primary.label;
        if (prevLabel && prevLabel.trim()) {
          return prevLabel.trim();
        }
      } else if (!prevIsHoliday) {
        break;
      }
    }
  }

  return 'নির্ধারিত পরীক্ষা / মডেল টেস্ট';
}

export function listCalendarExamEvents(
  calendarOverrides?: Record<string, AcademicCalendarDayOverride>,
  academicYear?: string
): ExamCalendarEventOption[] {
  const events: ExamCalendarEventOption[] = [];
  const yearDays = getCalendarDaysForYear(academicYear);

  for (const seed of yearDays) {
    const eff = resolveEffectiveCalendarDay(seed, calendarOverrides?.[seed.dateKey]);
    const isOlive = eff.primary.color === 'olive' || eff.secondary?.color === 'olive';
    if (!isOlive) continue;

    const rawLabel =
      (eff.secondary?.color === 'olive' ? eff.secondary.label : eff.primary.label) || '';
    const resolvedTitle =
      rawLabel.trim() || resolveExamTitleForDate(seed.dateKey, calendarOverrides) || 'Exam Day';
    const { dayBn } = formatReadableDateBnEn(seed.dateKey);

    events.push({
      dateKey: seed.dateKey,
      title: resolvedTitle,
      dayName: dayBn,
      isDefaultOffDay: eff.defaultOffDay,
    });
  }

  return events;
}

export function convertProxyLogsToShareItems(
  logs: ProxyLogEntry[],
  dateKey: string
): SubstitutionShareItem[] {
  return logs
    .filter(l => l.date === dateKey && l.status !== 'cancelled' && l.proxyTeacherId)
    .sort((a, b) => a.periodIndex - b.periodIndex || a.className.localeCompare(b.className))
    .map(l => ({
      id: l.id,
      date: l.date,
      day: l.day,
      periodIndex: l.periodIndex,
      periodLabel: l.periodLabel,
      periodTime: l.periodTime,
      classId: l.classId,
      className: l.className,
      sectionId: l.sectionId,
      sectionName: l.sectionName,
      subjectName: l.subjectName,
      absentTeacherId: l.absentTeacherId,
      absentTeacherName: l.absentTeacherName,
      substituteTeacherId: l.proxyTeacherId,
      substituteTeacherName: l.proxyTeacherName,
      room: l.room,
      isSavedLog: true,
    }));
}

export function formatSubstitutionNoticeForTeachers(params: {
  schoolName: string;
  principalName?: string;
  dateKey: string;
  items: SubstitutionShareItem[];
  absentTeacherNames?: string[];
  classFilterId?: string;
  sectionFilterId?: string;
  periodTimings?: PeriodTiming[];
  customTemplates?: WhatsAppMessageTemplates;
}): string {
  const {
    schoolName,
    principalName = 'অধ্যক্ষ',
    dateKey,
    items,
    absentTeacherNames = [],
    classFilterId,
    sectionFilterId,
    customTemplates,
  } = params;
  const { dateFormatted, dayBn, dayEn } = formatReadableDateBnEn(dateKey);

  const filtered = items.filter(item => {
    if (classFilterId && item.classId !== classFilterId) return false;
    if (sectionFilterId && item.sectionId !== sectionFilterId) return false;
    return true;
  });

  const absentTeachersBlock =
    absentTeacherNames.length > 0
      ? `ছুটিতে/অনুপস্থিত শিক্ষক (${absentTeacherNames.length} জন): ${absentTeacherNames.join(', ')}\n`
      : '';

  const substitutionList =
    filtered.length === 0
      ? 'এই তারিখের জন্য কোনো প্রক্সি/বদলি ক্লাস নির্ধারিত নেই।'
      : [
          `*প্রক্সি সময়সূচি (${filtered.length}টি ক্লাস):*`,
          ...filtered.flatMap((item, idx) => {
            const roomPart = item.room ? ` · কক্ষ ${item.room}` : '';
            return [
              `${idx + 1}. *${item.periodLabel}* (${item.periodTime}) — ${item.className} (${item.sectionName})${roomPart}`,
              `   বিষয়: ${item.subjectName} | অনুপস্থিত: ${item.absentTeacherName} → *বদলি: ${item.substituteTeacherName}*`,
            ];
          }),
        ].join('\n');

  const substituteTeacherNames = Array.from(
    new Set(filtered.map(item => item.substituteTeacherName).filter(Boolean))
  );

  const template = resolveTemplateText('substitutionTeachersGroup', customTemplates);
  return renderWhatsAppTemplate(template, {
    schoolName,
    principalName: principalName || 'অধ্যক্ষ',
    date: dateFormatted,
    dayBn,
    dayEn,
    absentTeachers: absentTeacherNames.join(', '),
    absentCount: String(absentTeacherNames.length),
    absentTeachersBlock,
    substituteTeachers: substituteTeacherNames.join(', '),
    substitutionCount: String(filtered.length),
    substitutionList,
    substituteDetails: substitutionList,
  });
}

export function formatIndividualTeacherSubstitutionNotice(params: {
  schoolName: string;
  principalName?: string;
  dateKey: string;
  teacher: Teacher;
  items: SubstitutionShareItem[];
  customTemplates?: WhatsAppMessageTemplates;
}): string {
  const {
    schoolName,
    principalName = 'অধ্যক্ষ',
    dateKey,
    teacher,
    items,
    customTemplates,
  } = params;
  const { dateFormatted, dayBn, dayEn } = formatReadableDateBnEn(dateKey);
  const myItems = items
    .filter(item => item.substituteTeacherId === teacher.id)
    .sort((a, b) => a.periodIndex - b.periodIndex);

  const substitutionList =
    myItems.length === 0
      ? 'আজ আপনার কোনো প্রক্সি ক্লাস নেই।'
      : myItems
          .flatMap((item, idx) => {
            const roomPart = item.room ? ` · কক্ষ ${item.room}` : '';
            return [
              `${idx + 1}. *${item.periodLabel}* (${item.periodTime}) — *${item.className} (${item.sectionName})*${roomPart}`,
              `   বিষয়: ${item.subjectName} (অনুপস্থিত: ${item.absentTeacherName})`,
            ];
          })
          .join('\n');

  const absentTeacherNames = Array.from(
    new Set(myItems.map(item => item.absentTeacherName).filter(Boolean))
  );

  const template = resolveTemplateText('substitutionTeacherIndividual', customTemplates);
  return renderWhatsAppTemplate(template, {
    schoolName,
    principalName: principalName || 'অধ্যক্ষ',
    date: dateFormatted,
    dayBn,
    dayEn,
    teacherName: teacher.name,
    teacherInitials: teacher.initials || '',
    teacherDesignation: teacher.designation || 'Teacher',
    absentTeachers: absentTeacherNames.join(', '),
    substitutionCount: String(myItems.length),
    substitutionList,
    substituteDetails: substitutionList,
  });
}

export function formatSubstitutionNoticeForGuardians(params: {
  schoolName: string;
  principalName?: string;
  dateKey: string;
  items: SubstitutionShareItem[];
  classes: SchoolClass[];
  classFilterId?: string;
  sectionFilterId?: string;
  dashboardUrl?: string;
  customTemplates?: WhatsAppMessageTemplates;
}): string {
  const {
    schoolName,
    principalName = 'অধ্যক্ষ',
    dateKey,
    items,
    classes,
    classFilterId,
    sectionFilterId,
    dashboardUrl,
    customTemplates,
  } = params;
  const { dateFormatted, dayBn, dayEn } = formatReadableDateBnEn(dateKey);

  const filtered = items.filter(item => {
    if (classFilterId && item.classId !== classFilterId) return false;
    if (sectionFilterId && item.sectionId !== sectionFilterId) return false;
    return true;
  });

  const targetClass = classFilterId ? classes.find(c => c.id === classFilterId) : undefined;
  const targetSection =
    targetClass && sectionFilterId
      ? targetClass.sections.find(s => s.id === sectionFilterId)
      : undefined;

  const scopeTitle = targetClass
    ? `${targetClass.name}${targetSection ? ` (${targetSection.name})` : ''}`
    : 'সকল শ্রেণি';

  const substitutionList =
    filtered.length === 0
      ? 'নির্বাচিত শ্রেণির আজকের সকল ক্লাস নিয়মিত রুটিন অনুযায়ী পরিচালিত হচ্ছে।'
      : filtered
          .flatMap((item, idx) => [
            `${idx + 1}. *${item.className} (${item.sectionName})* — ${item.periodLabel} (${item.periodTime})`,
            `   বিষয়: ${item.subjectName} · দায়িত্বপ্রাপ্ত শিক্ষক: ${item.substituteTeacherName}`,
          ])
          .join('\n');

  const substituteTeacherNames = Array.from(
    new Set(filtered.map(item => item.substituteTeacherName).filter(Boolean))
  );

  const template = resolveTemplateText('substitutionGuardians', customTemplates);
  return renderWhatsAppTemplate(template, {
    schoolName,
    principalName: principalName || 'অধ্যক্ষ',
    date: dateFormatted,
    dayBn,
    dayEn,
    scope: scopeTitle,
    substituteTeachers: substituteTeacherNames.join(', '),
    substitutionCount: String(filtered.length),
    substitutionList,
    substituteDetails: substitutionList,
    dashboardUrl: dashboardUrl || '',
    dashboardLinkLine: dashboardUrl ? `লাইভ রুটিন দেখুন: ${dashboardUrl}` : '',
  });
}

export function formatExamNoticeMessage(params: {
  schoolName: string;
  principalName?: string;
  audience: 'guardians' | 'teachers';
  dateKey: string;
  examTitle: string;
  examTime?: string;
  reportingTime?: string;
  targetClasses?: string;
  extraNotes?: string;
  nextRegularClassLabel?: string | null;
  regularClassesSuspended?: boolean;
  dashboardUrl?: string;
  customTemplates?: WhatsAppMessageTemplates;
}): string {
  const {
    schoolName,
    principalName = 'অধ্যক্ষ',
    audience,
    dateKey,
    examTitle,
    examTime = '',
    reportingTime = '',
    targetClasses = '',
    extraNotes = '',
    nextRegularClassLabel = null,
    regularClassesSuspended = true,
    dashboardUrl = '',
    customTemplates,
  } = params;

  const { dateFormatted, dayBn, dayEn } = formatReadableDateBnEn(dateKey);

  const cleanTargetClasses = targetClasses.trim();
  const cleanExamTime = examTime.trim();
  const cleanReportingTime = reportingTime.trim();
  const cleanNotes = extraNotes.trim();
  const cleanNextClass = nextRegularClassLabel ? nextRegularClassLabel.trim() : '';

  const templateKey: WhatsAppTemplateKey =
    audience === 'teachers' ? 'examTeachers' : 'examGuardians';
  const template = resolveTemplateText(templateKey, customTemplates);

  const regularClassStatus = regularClassesSuspended
    ? 'আজ পরীক্ষা চলমান থাকায় নিয়মিত শ্রেণি রুটিনের পাঠদান সাময়িকভাবে স্থগিত থাকবে।'
    : 'পরীক্ষার পাশাপাশি নির্ধারিত নিয়মিত শ্রেণি কার্যক্রম পরিচালিত হবে।';

  const regularClassStatusBullet = regularClassesSuspended
    ? '• পরীক্ষার দিন নিয়মিত শ্রেণি পাঠদান বন্ধ থাকবে।'
    : '• পরীক্ষার পাশাপাশি নির্ধারিত শ্রেণি কার্যক্রম চলমান থাকবে।';

  return renderWhatsAppTemplate(template, {
    schoolName,
    principalName: principalName || 'অধ্যক্ষ',
    date: dateFormatted,
    dayBn,
    dayEn,
    examTitle,
    targetClasses: cleanTargetClasses,
    targetClassesLine: cleanTargetClasses ? `আওতাভুক্ত শ্রেণি: ${cleanTargetClasses}` : '',
    examTime: cleanExamTime,
    examTimeLine: cleanExamTime
      ? `${audience === 'teachers' ? 'পরীক্ষার সময়' : 'পরীক্ষার সময়সূচি'}: ${cleanExamTime}`
      : '',
    reportingTime: cleanReportingTime,
    reportingTimeLine: cleanReportingTime
      ? `${audience === 'teachers' ? 'শিক্ষকদের উপস্থিতি' : 'শিক্ষার্থীদের উপস্থিতি'}: ${cleanReportingTime}`
      : '',
    regularClassStatus,
    regularClassStatusBullet,
    nextRegularClass: cleanNextClass,
    nextRegularClassLine: cleanNextClass ? `পরবর্তী নিয়মিত ক্লাস: ${cleanNextClass}` : '',
    nextRegularClassBullet: cleanNextClass ? `• পরবর্তী নিয়মিত ক্লাস শুরু: ${cleanNextClass}` : '',
    extraNotes: cleanNotes,
    extraNotesBlock: cleanNotes
      ? `\n${audience === 'teachers' ? 'বিশেষ নির্দেশনা' : 'নির্দেশনা'}: ${cleanNotes}`
      : '',
    dashboardUrl,
    dashboardLinkLine: dashboardUrl ? `\nডিজিটাল নোটিশ ও রুটিন: ${dashboardUrl}` : '',
  });
}

export function buildPublicDashboardUrl(teacherId?: string): string {
  if (typeof window === 'undefined') return '';
  try {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    if (teacherId) {
      url.searchParams.set('tab', 'teachers');
      url.searchParams.set('teacherId', teacherId);
    }
    return url.toString();
  } catch {
    return '';
  }
}

export function buildSubjectMap(subjects: Subject[]): Map<string, Subject> {
  return new Map(subjects.map(s => [s.id, s]));
}

