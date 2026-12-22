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
    // Q1: January, February, March 2027 (Exact from printed Academic Calendar-2027 Q1 photo)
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
      { from: 4, to: 5, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 6,
        color: 'red',
        label: '*Shab E Miraj',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 7, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 8, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 9,
        color: 'red',
        label: 'Weekly Test-1',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 10, to: 14, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 15, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 16,
        color: 'red',
        label: 'Weekly Test-2',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 17, to: 21, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 22, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 23,
        color: 'red',
        label: 'Weekly Test-3',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 24,
        color: 'red',
        label: '*Shab E Barat',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 25, to: 28, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 29, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 30,
        color: 'red',
        label: 'Annual Sports Starts · Weekly Test-4',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 31, color: 'blue', dateCellRed: false, defaultOffDay: false },
    ],
    2: [
      { from: 1, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 2,
        color: 'blue',
        label: "Annual Sports Ends. Prize Given Ceremony & Freshers' Reception.",
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 3, to: 4, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 5, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 6,
        color: 'neutral',
        label: '2nd Academic Council Meeting · Weekly Test-5',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 7, to: 10, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 11,
        color: 'red',
        label: 'Saraswati Puja',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 12, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 13,
        color: 'red',
        label: 'Azan, Qirat & Nashid Competition · Weekly Test-6',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 14, to: 16, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 17,
        color: 'olive',
        label: '1st Monthly Test Starts (Play-IX)',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 18, color: 'olive', dateCellRed: false, defaultOffDay: false },
      { from: 19, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 20,
        color: 'red',
        label: 'Maghi Purnima',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 21,
        color: 'green',
        label: 'International mother language day & Banglar Mukut-2027',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 22, color: 'olive', dateCellRed: false, defaultOffDay: false },
      {
        from: 23,
        color: 'olive',
        label: '1st Monthly Test Ends (Play-IX) · Departure of the Residential students.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      {
        from: 24,
        color: 'yellow',
        label: 'Ramadan Vacation Starts',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 25, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      { from: 26, to: 27, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 28,
        color: 'yellow',
        label: 'Publication of 1st Monthly test (Play-IX) Result',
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
      { from: 2, to: 6, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      {
        from: 7,
        color: 'yellow',
        label: '*Laylat-al-Qadar · Departure of the Residential SSC-27 Batch students.',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 8, to: 10, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      {
        from: 11,
        color: 'yellow',
        label: 'Ramadan Vacation ends.',
        dateCellRed: false,
        defaultOffDay: true,
      },
      {
        from: 12,
        color: 'red',
        label: 'Arrival of the Residential SSC-27 Batch students.',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 13,
        color: 'red',
        label: 'Arrival of the Residential students',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 14,
        color: 'blue',
        label: 'Academic Class Resume · SSC 2027 Exam Start',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 15, to: 18, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 19, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 20,
        color: 'neutral',
        label: '3rd Academic Council Meeting · Weekly Test-7',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 21, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 22,
        color: 'red',
        label: 'Shuvo Dol Jattra',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 23, to: 25, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 26,
        color: 'green',
        label: 'Celebration of Independence day. Art Competition & Exhibition',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 27,
        color: 'red',
        label: 'Weekly Test-8',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 28,
        color: 'red',
        label: 'Easter Sunday',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 29, to: 31, color: 'blue', dateCellRed: false, defaultOffDay: false },
    ],

    // Q2: April, May, June 2027 (Exact from printed Academic Calendar-2027 Q2 photo)
    4: [
      { from: 1, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 2, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 3,
        color: 'red',
        label: 'Weekly Test-9',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 4, to: 8, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 9, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 10,
        color: 'red',
        label: '4th Annual Debate · Weekly Test-10',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 11, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 12,
        color: 'red',
        label: 'Boishabi',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 13,
        color: 'red',
        label: 'Chaytra Sangkranty',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 14,
        color: 'red',
        label: 'Celebration of Bengali new year',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 15, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 16, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 17,
        color: 'neutral',
        label: '4th Academic Council Meeting · Weekly Test-11',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 18, to: 22, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 23, to: 24, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 25, to: 29, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 30, color: 'red', dateCellRed: true, defaultOffDay: true },
    ],
    5: [
      {
        from: 1,
        color: 'red',
        label: 'May Day · Weekly Test-12',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 2, to: 5, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 6,
        color: 'blue',
        label: 'English Carnival',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 7, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 8,
        color: 'red',
        label: 'Weekly Test-13',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 9, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 10,
        color: 'olive',
        label: '2nd Monthly test Starts (Play-IX)',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 11, to: 12, color: 'olive', dateCellRed: false, defaultOffDay: false },
      {
        from: 13,
        color: 'olive',
        label: '2nd Monthly test Ends (Play-IX) · Departure of the Residential students.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 14, to: 15, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 16,
        color: 'yellow',
        label: 'Eid ul-Adha & Summer Vacation Starts',
        dateCellRed: false,
        defaultOffDay: true,
      },
      {
        from: 17,
        color: 'yellow',
        label: 'Publication of 2nd Monthly test (Play-IX) Result',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 18, to: 20, color: 'yellow', dateCellRed: false, defaultOffDay: true },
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
        label: 'Eid ul-Adha & Summer Vacation ends',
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
        label: 'World Environment day · Weekly Test-14',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 6, to: 10, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 11, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 12,
        color: 'neutral',
        label: '6th Academic Council Meeting · Weekly Test-15',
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
      {
        from: 16,
        color: 'red',
        label: '*Ashura',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 17, color: 'olive', dateCellRed: false, defaultOffDay: false },
      { from: 18, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 19, color: 'olive', dateCellRed: false, defaultOffDay: false },
      {
        from: 20,
        color: 'olive',
        label: 'International Fathers day',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 21, to: 24, color: 'olive', dateCellRed: false, defaultOffDay: false },
      { from: 25, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 26, to: 28, color: 'olive', dateCellRed: false, defaultOffDay: false },
      {
        from: 29,
        color: 'olive',
        label: 'Half Yearly Exam End (Play-IX) · Pre Test End of Class X',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 30, color: 'blue', dateCellRed: false, defaultOffDay: false },
    ],

    // Q3: July, August, September 2027 (Exact from printed Academic Calendar-2027 Q3 photo)
    7: [
      { from: 1, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 2, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 3,
        color: 'neutral',
        label: '7th Academic Council Meeting & Result Analysis of Half Yearly exam (Play-V)',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 4,
        color: 'blue',
        label: 'Publication of Half Yearly exam (Play-V)',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 5, to: 8, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 9, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 10,
        color: 'red',
        label: 'Result Analysis of Half Yearly exam & Pre test (VI-X) · Weekly Test-16',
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
        label: 'Biology Olympiad · Weekly Test-17',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 18, to: 22, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 23, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 24,
        color: 'red',
        label: 'Weekly Test-18',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 25, to: 27, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 28,
        color: 'red',
        label: '*Akheri Chahar Somba',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 29, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 30, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 31,
        color: 'red',
        label: 'ICT Olympiad · Weekly Test-19',
        dateCellRed: true,
        defaultOffDay: true,
      },
    ],
    8: [
      {
        from: 1,
        color: 'olive',
        label: '3rd Monthly Test Start (Play-IX)',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 2, to: 3, color: 'olive', dateCellRed: false, defaultOffDay: false },
      {
        from: 4,
        color: 'olive',
        label: '3rd Monthly Test End (Play-IX) · Departure of the Residential students.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      {
        from: 5,
        color: 'red',
        label: 'July Genocide Day',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 6, to: 7, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 8,
        color: 'yellow',
        label: 'Short Rain Vacation Start',
        dateCellRed: false,
        defaultOffDay: true,
      },
      {
        from: 9,
        color: 'yellow',
        label: 'Short Rain Vacation End · Arrival of the Residential students',
        dateCellRed: false,
        defaultOffDay: true,
      },
      {
        from: 10,
        color: 'blue',
        label: 'Class Resume',
        dateCellRed: false,
        defaultOffDay: false,
      },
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
      {
        from: 15,
        color: 'red',
        label: '*Eid E Miladunnabi',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 16, to: 19, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 20, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 21,
        color: 'red',
        label: 'Weekly Test-20',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 22, to: 24, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 25,
        color: 'red',
        label: 'Shuvo Janmasthomi',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 26, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 27, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 28,
        color: 'red',
        label: 'Math Olympiad · Weekly Test-21',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 29, to: 31, color: 'blue', dateCellRed: false, defaultOffDay: false },
    ],
    9: [
      { from: 1, to: 2, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 3, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 4,
        color: 'red',
        label: 'Weekly Test-22',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 5, to: 8, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 9,
        color: 'blue',
        label: 'Celebration of ICON day & Dreams day.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 10, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 11,
        color: 'red',
        label: 'Weekly Test-23',
        dateCellRed: true,
        defaultOffDay: true,
      },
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
        color: 'red',
        label: '*Fatiha E Yeazdahom',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 14,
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
        label: '9th Academic Council Meeting · Weekly Test-24',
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
      { from: 24, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 25,
        color: 'red',
        label: 'Weekly Test-25',
        dateCellRed: true,
        defaultOffDay: true,
      },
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
        secondaryLabel: 'Test Exam of Class X End',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 28, to: 30, color: 'blue', dateCellRed: false, defaultOffDay: false },
    ],

    // Q4: October, November, December 2027 (Exact from printed Academic Calendar-2027 Q4 photo)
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
        color: 'olive',
        label: 'Publication of Test Exam of Class X Result. · 4th Monthly test (Play-IX) Start.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      {
        from: 4,
        color: 'olive',
        label: "Celebration of World Teachers' Day",
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 5, color: 'olive', dateCellRed: false, defaultOffDay: false },
      {
        from: 6,
        color: 'olive',
        label: '4th Monthly test (Play-IX) End. · Departure of the Residential students.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      {
        from: 7,
        color: 'yellow',
        label: 'Durga Puja Vacation Starts',
        dateCellRed: false,
        defaultOffDay: true,
      },
      { from: 8, to: 9, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 10, to: 13, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      {
        from: 14,
        color: 'red',
        label: 'Lakshmi Puja',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 15, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 16,
        color: 'neutral',
        label: 'Arrival of the Residential students · 10th Academic Council Meeting',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 17,
        color: 'blue',
        label: 'Publication of 4th Monthly test (Play-IX) Result',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 18, to: 21, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 22, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 23,
        color: 'red',
        label: 'Weekly Test-26',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 24,
        color: 'blue',
        label: 'Science & Innovation week Starts',
        dateCellRed: false,
        defaultOffDay: false,
      },
      { from: 25, to: 26, color: 'blue', dateCellRed: false, defaultOffDay: false },
      {
        from: 27,
        color: 'blue',
        label: 'Science & Innovation week Ends.',
        dateCellRed: false,
        defaultOffDay: false,
      },
      {
        from: 28,
        color: 'red',
        label: 'Shama Puja',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 29, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 30,
        color: 'red',
        label: 'Science Olympiad., Science & Innovation Fair.',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 31, color: 'blue', dateCellRed: false, defaultOffDay: false },
    ],
    11: [
      { from: 1, to: 4, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 5, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 6,
        color: 'red',
        label: 'Chemistry Olympiad · Weekly Test-27',
        dateCellRed: true,
        defaultOffDay: true,
      },
      {
        from: 7,
        color: 'red',
        label: 'Jatio Biplob Shonghoti Dibosh',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 8, to: 11, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 12, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 13,
        color: 'neutral',
        label: '11th Academic Council Meeting · Weekly Test-28',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 14, to: 18, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 19, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 20,
        color: 'red',
        label: 'Weekly Test-29',
        dateCellRed: true,
        defaultOffDay: true,
      },
      { from: 21, to: 25, color: 'blue', dateCellRed: false, defaultOffDay: false },
      { from: 26, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 27,
        color: 'red',
        label: 'Weekly Test-30',
        dateCellRed: true,
        defaultOffDay: true,
      },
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
      { from: 4, to: 9, color: 'olive', dateCellRed: false, defaultOffDay: false },
      { from: 10, color: 'red', dateCellRed: true, defaultOffDay: true },
      { from: 11, to: 14, color: 'olive', dateCellRed: false, defaultOffDay: false },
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
      { from: 17, color: 'red', dateCellRed: true, defaultOffDay: true },
      {
        from: 18,
        color: 'neutral',
        label: '12th Academic Council Meeting',
        dateCellRed: true,
        defaultOffDay: true,
      },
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
        color: 'red',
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
      { from: 26, to: 29, color: 'yellow', dateCellRed: false, defaultOffDay: true },
      {
        from: 30,
        color: 'yellow',
        label: 'Winter Vacation Ends',
        dateCellRed: false,
        defaultOffDay: true,
      },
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

// Signature dates that were wrongly marked off in the pre-PDF rough draft
const LEGACY_DRAFT_2027_MARKER_DATES = [
  '2027-01-03',
  '2027-06-07',
  '2027-08-10',
  '2027-11-14',
  '2027-12-07',
];

// Holidays newly added as OFF days in the official printed 2027 photos (were active in V2 PDF draft)
const V3_REQUIRED_OFF_DATES_2027 = [
  '2027-01-06', // *Shab E Miraj
  '2027-01-24', // *Shab E Barat
  '2027-02-11', // Saraswati Puja
  '2027-03-22', // Shuvo Dol Jattra
  '2027-04-14', // Bengali New Year
  '2027-08-15', // *Eid E Miladunnabi
  '2027-11-07', // Jatio Biplob Shonghoti Dibosh
];

export function isLegacyDraft2027Calendar(
  offDates?: string[],
  customOverrides?: Record<string, AcademicCalendarDayOverride>
): boolean {
  if (!offDates || offDates.length === 0) return false;
  if (customOverrides && Object.keys(customOverrides).length > 0) return false;
  const offSet = new Set(offDates);
  const isV1RoughDraft = LEGACY_DRAFT_2027_MARKER_DATES.every(d => offSet.has(d));
  const isV2OldPdfDraft =
    offSet.has('2027-03-14') &&
    V3_REQUIRED_OFF_DATES_2027.every(d => !offSet.has(d));
  return isV1RoughDraft || isV2OldPdfDraft;
}

