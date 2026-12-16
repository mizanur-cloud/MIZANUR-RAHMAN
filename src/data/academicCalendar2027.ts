import { AcademicCalendarDayOverride, CalendarTrackColor } from '../types';
import {
  AcademicCalendarDaySeed,
  AcademicCalendarMonthMeta,
} from './academicCalendar2026';

export const ACADEMIC_CALENDAR_2027_MONTHS: AcademicCalendarMonthMeta[] = [
  { month: 1, title: "January'27", daysInMonth: 31, quarter: 1 },
  { month: 2, title: "February'27", daysInMonth: 28, quarter: 1 },
  { month: 3, title: "March'27", daysInMonth: 31, quarter: 1 },
  { month: 4, title: "April'27", daysInMonth: 30, quarter: 2 },
  { month: 5, title: "May'27", daysInMonth: 31, quarter: 2 },
  { month: 6, title: "June'27", daysInMonth: 30, quarter: 2 },
  { month: 7, title: "July'27", daysInMonth: 31, quarter: 3 },
  { month: 8, title: "August'27", daysInMonth: 31, quarter: 3 },
  { month: 9, title: "September'27", daysInMonth: 30, quarter: 3 },
  { month: 10, title: "October'27", daysInMonth: 31, quarter: 4 },
  { month: 11, title: "November'27", daysInMonth: 30, quarter: 4 },
  { month: 12, title: "December'27", daysInMonth: 31, quarter: 4 },
];

interface RawSeedRule2027 {
  from: number;
  to?: number;
  color: CalendarTrackColor;
  label?: string;
  secondaryColor?: CalendarTrackColor;
  secondaryLabel?: string;
  dateCellRed?: boolean;
  defaultOffDay?: boolean;
}

const WEEKDAYS_SHORT: ('Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat')[] = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function buildMonthRules2027(): Record<number, RawSeedRule2027[]> {
  return {
    // Q1: January, February, March 2027 (Exact from January - March 27.pdf)
    1: [
      { from: 1, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 2,
        color: 'neutral',
        label: '1st Academic Council Meeting',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 3,
        color: 'blue',
        label: 'Academic Class Resume',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 4, to: 7, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 8, to: 9, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 10, to: 14, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 15, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 16,
        color: 'neutral',
        label: 'Special Parents Meeting of Class V, VIII & X',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 17, to: 21, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 22, to: 23, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 24, to: 28, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 29, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 30,
        color: 'purple',
        label: 'Annual Sports Starts',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 31, color: 'purple', dateCellRed: false, defaultOffDay: false },
    ],
    2: [
      { from: 1, color: 'purple', dateCellRed: false, defaultOffDay: false },
      {
        from: 2,
        color: 'purple',
        label: "Annual Sports Ends. Prize Given Ceremony & Freshers' Reception.",
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 3, to: 4, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 5, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 6,
        color: 'neutral',
        label: '2nd Academic Council Meeting',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 7, to: 11, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 12, to: 13, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 14, to: 18, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 19, to: 20, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 21,
        color: 'blue',
        label: 'International mother language day & Banglar Mukut-2027',
        dateCellRed: false,
        defaultOffDay: false,
      },
      {
        from: 22,
        color: 'olive',
        label: '1st Monthly Test Starts (Play- IX)',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 23, to: 24, color: 'olive', dateCellRed: false, defaultOffDay: false },
      {
        from: 25,
        color: 'olive',
        label: '1st Monthly Test Ends (Play- IX) · Departure of the Residential students.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 26, to: 27, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 28,
        color: 'yellow',
        label: 'Ramadan Vacation Starts',
        dateCellRed: false,
        defaultOffDay: true,
      },
    ],
    3: [
      {
        from: 1,
        color: 'yellow',
        label: 'Publication of 1st Monthly test (Play-IX) Result',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 2, to: 4, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      { from: 5, to: 6, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 7, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      {
        from: 8,
        color: 'yellow',
        label: '*Laylat-al-Qadar',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 9, to: 11, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      { from: 12, to: 13, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 14, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      {
        from: 15,
        color: 'yellow',
        label: 'Ramadan Vacation ends. Arrival of the Residential students',
        dateCellRed: false,
        defaultOffDay: true,
      },
      {
        from: 16,
        color: 'blue',
        label: 'Academic Class Resume',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 17, to: 18, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 19, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 20,
        color: 'neutral',
        label: '3rd Academic Council Meeting',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 21, to: 25, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 26,
        color: 'green',
        label: 'Celebration of Independence day. Art Competition & Exhibition',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 27, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 28, to: 31, color: 'blue', dateCellRed: false, defaultOffDay: false },
    ],

    // Q2: April, May, June 2027 (Exact from April - June 27.pdf)
    4: [
      { from: 1, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 2, to: 3, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 4,
        color: 'green',
        label: 'Easter Sunday',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 5, to: 8, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 9, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 10,
        color: 'green',
        label: '3rd Annual Debate',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 11, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 12,
        color: 'green',
        label: 'Chaytra Sangkranty',
        dateCellRed: false,
        defaultOffDay: true,
      },
      {
        from: 13,
        color: 'purple',
        label: 'Celebration of Bengali new year',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 14, to: 15, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 16, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 17,
        color: 'neutral',
        label: '4th Academic Council Meeting',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 18, to: 21, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 22,
        color: 'olive',
        label: '2nd Monthly test Starts (Play-IX)',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 23, to: 24, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 25, color: 'olive', dateCellRed: false, defaultOffDay: false },
      {
        from: 26,
        color: 'olive',
        label: '2nd Monthly test Ends (Play-IX)',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 27, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 28,
        color: 'blue',
        label: 'Publication of 2nd Monthly test (Play-IX) Result',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 29, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 30, color: 'red', dateCellRed: true, defaultOffDay: true },
    ],
    5: [
      { from: 1, color: 'red', label: 'May Day', dateCellRed: true, defaultOffDay: true },
      { from: 2, to: 5, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 6,
        color: 'purple',
        label: 'English Carnival',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 7, to: 8, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 9, to: 12, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 13,
        color: 'blue',
        label: 'Departure of the Residential students.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 14, to: 15, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 16,
        color: 'yellow',
        label: 'Eid ul-Adha & Summer vacation Starts',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 17, to: 20, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      { from: 21, to: 22, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 23,
        color: 'yellow',
        label: 'Birth Celebration of Kazi Nazrul Islam',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 24, to: 26, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      {
        from: 27,
        color: 'yellow',
        label: 'Eid ul-Adha & Summer vacation ends',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 28, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 29,
        color: 'neutral',
        label: '5th Academic Council Meeting · Arrival of the Residential students',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 30,
        color: 'blue',
        label: 'Academic Class Resume',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 31, color: 'blue', dateCellRed: false, defaultOffDay: false },
    ],
    6: [
      { from: 1, to: 3, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 4, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 5,
        color: 'red',
        label: 'World Environment day',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 6, to: 10, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 11, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 12,
        color: 'neutral',
        label: '6th Academic Council Meeting',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 13, to: 14, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 15,
        color: 'olive',
        label: 'Half Yearly Exam Start (Play-IX) · Pre Test Starts of Class X',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 16, to: 17, color: 'olive', dateCellRed: false, defaultOffDay: false },
      { from: 18, to: 19, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 20,
        color: 'olive',
        label: 'International Fathers day',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 21, to: 24, color: 'olive', dateCellRed: false, defaultOffDay: false },
      { from: 25, to: 26, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 27, color: 'olive', dateCellRed: false, defaultOffDay: false },
      {
        from: 28,
        color: 'olive',
        label: 'Half Yearly Exam End (Play-IX) · Pre Test End of Class X',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 29, to: 30, color: 'blue', dateCellRed: false, defaultOffDay: false },
    ],

    // Q3: July, August, September 2027 (Exact from July- Sept 27.pdf)
    7: [
      { from: 1, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 2, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 3,
        color: 'neutral',
        label: '7th Academic Council Meeting & Result Analysis of Half Yearly exam (play-V)',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 4,
        color: 'blue',
        label: 'Publication of Half Yearly exam (play-V)',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 5, to: 8, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 9, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 10,
        color: 'red',
        label: 'Result Analysis of Half Yearly exam & Pre test (VI-X)',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 11,
        color: 'blue',
        label: 'Publication of Half Yearly & Pre test exam (VI-X)',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 12, to: 15, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 16, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 17,
        color: 'red',
        label: 'Biology Olympiad',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 18, to: 22, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 23, to: 24, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 25, to: 29, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 30, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 31,
        color: 'red',
        label: 'ICT Olympiad',
        dateCellRed: true,
        defaultOffDay: true,
      },
    ],
    8: [
      {
        from: 1,
        color: 'olive',
        label: '3rd Monthly Test Start (play-IX)',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 2, to: 3, color: 'olive', dateCellRed: false, defaultOffDay: false },
      {
        from: 4,
        color: 'olive',
        label: '3rd Monthly Test End (play-IX) · Departure of the Residential students.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 5, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      { from: 6, to: 7, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 8, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      {
        from: 9,
        color: 'yellow',
        label: 'Arrival of the Residential students',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 10, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 11,
        color: 'blue',
        label: 'Publication of 3rd Monthly test (Play-IX) Result',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 12, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 13, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 14,
        color: 'neutral',
        label: '8th Academic Council Meeting',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 15, to: 19, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 20, to: 21, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 22, to: 26, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 27, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 28,
        color: 'red',
        label: 'Math Olympiad',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 29, to: 31, color: 'blue', dateCellRed: false, defaultOffDay: false },
    ],
    9: [
      { from: 1, to: 2, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 3, to: 4, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 5, to: 7, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 8,
        color: 'purple',
        label: 'Celebration of ICON day & Dreams day.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 9, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 10, to: 11, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 12,
        color: 'blue',
        secondaryColor: 'olive',
        secondaryLabel: 'Test Exam of Class X Starts',
        dateCellRed: false,
        defaultOffDay: false,
      },
      {
        from: 13,
        to: 16,
        color: 'blue',
        secondaryColor: 'olive',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 17, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 18,
        color: 'neutral',
        label: '9th Academic Council Meeting',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 19,
        to: 23,
        color: 'blue',
        secondaryColor: 'olive',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 24, to: 25, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 26,
        color: 'blue',
        secondaryColor: 'olive',
        dateCellRed: false,
        defaultOffDay: false,
      },
      {
        from: 27,
        color: 'blue',
        secondaryColor: 'olive',
        secondaryLabel: 'Test Exam of Class X',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 28, to: 30, color: 'blue', dateCellRed: false, defaultOffDay: false },
    ],

    // Q4: October, November, December 2027 (Exact from Oct - Dec 27.pdf)
    10: [
      { from: 1, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 2,
        color: 'red',
        label: 'Physics Olympiad',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 3,
        color: 'blue',
        label: 'Publication of Test Exam of Class X Result.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      {
        from: 4,
        color: 'blue',
        label: "Celebration of World Teachers' Day",
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 5, to: 6, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 7,
        color: 'olive',
        label: '4th Monthly test (play-IX) Start.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 8, to: 9, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 10, color: 'olive', dateCellRed: false, defaultOffDay: false },
      {
        from: 11,
        color: 'olive',
        label: '4th Monthly test (play-IX) End.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 12, to: 13, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 14,
        color: 'blue',
        label: 'Publication of 4th Monthly test (Play-IX) Result',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 15, to: 16, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 17,
        color: 'yellow',
        label: 'Durga Puja Vacation Starts',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 18, to: 21, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      { from: 22, to: 23, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 24,
        color: 'yellow',
        label: 'Lakshmi Puja · Arrival of the Residential students',
        dateCellRed: false,
        defaultOffDay: true,
      },
      {
        from: 25,
        color: 'purple',
        label: 'Science & Innovation week Starts',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 26, to: 27, color: 'purple', dateCellRed: false, defaultOffDay: false },
      {
        from: 28,
        color: 'purple',
        label: 'Science & Innovation week Ends.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 29, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 30,
        color: 'neutral',
        label: '10th Academic Council Meeting',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 31,
        color: 'purple',
        label: 'Science Olympiad. Science & Innovation Fair.',
        dateCellRed: false,
        defaultOffDay: false,
      },
    ],
    11: [
      { from: 1, to: 4, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 5, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 6,
        color: 'red',
        label: 'Chemistry Olympiad',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 7, to: 11, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 12, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 13,
        color: 'neutral',
        label: '11th Academic Council Meeting',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 14, to: 18, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 19, to: 20, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 21, to: 25, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 26, to: 27, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 28, to: 30, color: 'blue', dateCellRed: false, defaultOffDay: false },
    ],
    12: [
      {
        from: 1,
        color: 'olive',
        label: 'Annual Examination starts (Play-IX)',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 2, color: 'olive', dateCellRed: false, defaultOffDay: false },
      { from: 3, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 4,
        color: 'neutral',
        label: '12th Academic Council Meeting',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 5, to: 9, color: 'olive', dateCellRed: false, defaultOffDay: false },
      { from: 10, to: 11, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 12, to: 14, color: 'olive', dateCellRed: false, defaultOffDay: false },
      {
        from: 15,
        color: 'olive',
        label: 'Annual Examination Ends (Play-IX)',
        dateCellRed: false,
        defaultOffDay: false,
      },
      {
        from: 16,
        color: 'green',
        label: 'Celebration of Victory day.',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 17, to: 18, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 19,
        color: 'yellow',
        label: 'Winter Vacation Starts',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 20, to: 21, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      {
        from: 22,
        color: 'yellow',
        label: 'Annual Examination (Play-IX) Result Analysis.',
        dateCellRed: false,
        defaultOffDay: true,
      },
      {
        from: 23,
        color: 'yellow',
        label: 'Publication of Annual Examination (Play-IX)',
        dateCellRed: false,
        defaultOffDay: true,
      },
      {
        from: 24,
        color: 'green',
        label: 'Christmas Day',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 25,
        color: 'red',
        label: 'Admission test 2028 Session',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 26,
        color: 'purple',
        label: 'School Convocation & Annual cultural Fest.',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 27, to: 30, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      { from: 31, color: 'red', dateCellRed: true, defaultOffDay: true },
    ],
  };
}

export function buildAcademicCalendar2027Seeds(): AcademicCalendarDaySeed[] {
  const rulesByMonth = buildMonthRules2027();
  const days: AcademicCalendarDaySeed[] = [];

  for (const meta of ACADEMIC_CALENDAR_2027_MONTHS) {
    const monthRules = rulesByMonth[meta.month] || [];
    for (let d = 1; d <= meta.daysInMonth; d++) {
      const utc = new Date(Date.UTC(2027, meta.month - 1, d));
      const weekdayShort = WEEKDAYS_SHORT[utc.getUTCDay()];
      const isWeekend = weekdayShort === 'Fri' || weekdayShort === 'Sat';
      const dateKey = `2027-${pad2(meta.month)}-${pad2(d)}`;
      const rule = monthRules.find(r => d >= r.from && d <= (r.to ?? r.from));

      const color: CalendarTrackColor = rule?.color || (isWeekend ? 'red' : 'blue');
      const dateCellRed = Boolean(rule?.dateCellRed ?? (isWeekend || color === 'red'));
      const defaultOffDay = Boolean(
        rule?.defaultOffDay ?? (isWeekend || color === 'red' || color === 'yellow' || color === 'green')
      );

      days.push({
        dateKey,
        month: meta.month,
        dayOfMonth: d,
        weekdayShort,
        dateCellRed,
        primary: {
          color,
          ...(rule?.label ? { label: rule.label } : {}),
        },
        ...(rule?.secondaryColor
          ? {
              secondary: {
                color: rule.secondaryColor,
                ...(rule.secondaryLabel ? { label: rule.secondaryLabel } : {}),
              },
            }
          : {}),
        defaultOffDay,
      });
    }
  }

  return days;
}

export const ACADEMIC_CALENDAR_2027_DAYS: AcademicCalendarDaySeed[] =
  buildAcademicCalendar2027Seeds();

export const ACADEMIC_CALENDAR_2027_MAP: Record<string, AcademicCalendarDaySeed> = Object.fromEntries(
  ACADEMIC_CALENDAR_2027_DAYS.map(d => [d.dateKey, d])
);

export const DEFAULT_OFF_DATES_2027: string[] = ACADEMIC_CALENDAR_2027_DAYS
  .filter(d => d.defaultOffDay)
  .map(d => d.dateKey);

// Signature dates that were wrongly marked off in the pre-PDF rough draft (now active blue/olive in official 4 PDFs)
const LEGACY_DRAFT_2027_MARKER_DATES = [
  '2027-01-03',
  '2027-02-21',
  '2027-06-07',
  '2027-08-10',
  '2027-11-14',
  '2027-12-07',
];

export function isLegacyDraft2027Calendar(
  offDates?: string[],
  customOverrides?: Record<string, AcademicCalendarDayOverride>
): boolean {
  if (!offDates || offDates.length === 0) return false;
  if (customOverrides && Object.keys(customOverrides).length > 0) return false;
  const offSet = new Set(offDates);
  return LEGACY_DRAFT_2027_MARKER_DATES.every(d => offSet.has(d));
}
