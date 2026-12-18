import {
  DayOfWeek,
  SchoolClass,
  SchoolSettings,
  Subject,
  Teacher,
  TimetableEntry,
} from '../types';
import {
  AGRICULTURE_ROOM,
  getCombinedHinduRoom,
  getEffectiveSubjectFixedPeriods,
  getMaxReligionConcurrentSections,
  isAgricultureSubject,
  isHinduReligionRoom,
  isHinduReligionSubject,
  isPlayOrNursery,
  isReligionSubject,
  isTeacherBlockedAtSlot,
} from './parallelSubjects';
import { isSlotDismissed } from './scheduleTiers';

export interface SlotSwapValidationParams {
  classes: SchoolClass[];
  teachers: Teacher[];
  subjects: Subject[];
  settings: SchoolSettings;
  entries: TimetableEntry[];
  classId: string;
  sectionId: string;
  dayA: DayOfWeek;
  periodA: number;
  dayB: DayOfWeek;
  periodB: number;
}

export interface SlotSwapValidationResult {
  ok: boolean;
  reason?: string;
}

export function validateSectionSlotSwap({
  classes,
  teachers,
  subjects,
  settings,
  entries,
  classId,
  sectionId,
  dayA,
  periodA,
  dayB,
  periodB,
}: SlotSwapValidationParams): SlotSwapValidationResult {
  if (dayA === dayB && periodA === periodB) {
    return { ok: false, reason: 'একই স্লট নির্বাচিত হয়েছে।' };
  }

  const cls = classes.find(c => c.id === classId);
  if (!cls) return { ok: false, reason: 'শ্রেণি পাওয়া যায়নি।' };

  if (
    isSlotDismissed(cls, dayA, periodA, sectionId, settings.workingDays) ||
    isSlotDismissed(cls, dayB, periodB, sectionId, settings.workingDays)
  ) {
    return { ok: false, reason: 'ছুটির পিরিয়ডে ক্লাস বদল করা যাবে না।' };
  }

  const slotAEntries = entries.filter(
    e => e.classId === classId && e.sectionId === sectionId && e.day === dayA && e.periodIndex === periodA
  );
  const slotBEntries = entries.filter(
    e => e.classId === classId && e.sectionId === sectionId && e.day === dayB && e.periodIndex === periodB
  );

  if (slotAEntries.length === 0 && slotBEntries.length === 0) {
    return { ok: false, reason: 'দুটি স্লটই বর্তমানে খালি।' };
  }

  const isPlayNur = isPlayOrNursery(cls);
  const teacherMap = new Map(teachers.map(t => [t.id, t]));
  const classMap = new Map(classes.map(c => [c.id, c]));
  const subjectMap = new Map(subjects.map(s => [s.id, s]));
  const maxRelConcurrent = getMaxReligionConcurrentSections(settings);
  const combinedHinduRoom = getCombinedHinduRoom(settings);

  const checkMove = (
    moving: TimetableEntry[],
    targetDay: DayOfWeek,
    targetPeriod: number,
    leavingFromTargetSlot: TimetableEntry[]
  ): string | null => {
    const leavingIds = new Set(leavingFromTargetSlot.map(e => e.id));
    for (const entry of moving) {
      if (!isPlayNur && entry.day !== targetDay) {
        const sameDayDuplicate = entries.find(
          other =>
            other.classId === classId &&
            other.sectionId === sectionId &&
            other.day === targetDay &&
            other.subjectId === entry.subjectId &&
            !leavingIds.has(other.id)
        );
        if (sameDayDuplicate) {
          const subName = subjectMap.get(entry.subjectId)?.name || 'এই বিষয়';
          return `${targetDay} দিনে "${subName}" ক্লাস ইতোমধ্যেই রয়েছে — একই দিনে একটি বিষয় একবারের বেশি রাখা যাবে না।`;
        }
      }

      const allowedFixedPeriods = getEffectiveSubjectFixedPeriods(
        cls,
        sectionId,
        entry.subjectId,
        subjects
      );
      if (allowedFixedPeriods && allowedFixedPeriods.length > 0 && !allowedFixedPeriods.includes(targetPeriod)) {
        const subName = subjectMap.get(entry.subjectId)?.name || 'এই বিষয়';
        return `"${subName}" বিষয়টি শুধুমাত্র নির্ধারিত পিরিয়ডে (${allowedFixedPeriods.map(p => `P${p}`).join(', ')}) রাখা যাবে — P${targetPeriod}-এ বদল করা সম্ভব নয়।`;
      }

      const isHinduCombined =
        isHinduReligionSubject(entry.subjectId, subjects) &&
        isHinduReligionRoom(entry.room || combinedHinduRoom, settings);

      if (entry.teacherId) {
        const teacherObj = teacherMap.get(entry.teacherId);
        if (teacherObj && isTeacherBlockedAtSlot(teacherObj, targetDay, targetPeriod)) {
          return `${teacherObj.name}-এর জন্য ${targetDay} (P${targetPeriod}) বন্ধ/অবসর পিরিয়ড হিসেবে নির্ধারিত রয়েছে।`;
        }

        const teacherCollisions = entries.filter(
          other =>
            !(other.classId === classId && other.sectionId === sectionId) &&
            other.day === targetDay &&
            other.periodIndex === targetPeriod &&
            other.teacherId === entry.teacherId
        );
        if (teacherCollisions.length > 0) {
          const allCombinedHindu =
            isHinduCombined &&
            teacherCollisions.every(
              o =>
                isHinduReligionSubject(o.subjectId, subjects) &&
                isHinduReligionRoom(o.room, settings)
            );
          const relSectionsAtSlot = new Set(
            entries
              .filter(
                o =>
                  !(o.classId === classId && o.sectionId === sectionId) &&
                  o.day === targetDay &&
                  o.periodIndex === targetPeriod &&
                  isReligionSubject(o.subjectId, subjects)
              )
              .map(o => `${o.classId}_${o.sectionId}`)
          );
          if (!allCombinedHindu || relSectionsAtSlot.size >= maxRelConcurrent) {
            const tName = teacherMap.get(entry.teacherId)?.name || 'Teacher';
            const otherCls = classMap.get(teacherCollisions[0].classId)?.name || 'অন্য শ্রেণি';
            return `${tName} ঐ সময়ে (${targetDay}, P${targetPeriod}) ${otherCls}-এ ব্যস্ত আছেন।`;
          }
        }
      }

      if (isReligionSubject(entry.subjectId, subjects)) {
        const relSectionsAtSlot = new Set(
          entries
            .filter(
              o =>
                !(o.classId === classId && o.sectionId === sectionId) &&
                o.day === targetDay &&
                o.periodIndex === targetPeriod &&
                isReligionSubject(o.subjectId, subjects)
            )
            .map(o => `${o.classId}_${o.sectionId}`)
        );
        if (relSectionsAtSlot.size >= maxRelConcurrent) {
          return `${targetDay} (P${targetPeriod}) স্লটে সর্বোচ্চ ${maxRelConcurrent}টি সেকশনের সম্মিলিত ধর্ম ক্লাস পূর্ণ হয়ে গেছে।`;
        }
      }

      const usesAgricultureRoom =
        entry.room === AGRICULTURE_ROOM || isAgricultureSubject(entry.subjectId, subjects);
      if (usesAgricultureRoom) {
        const roomCollision = entries.find(
          other =>
            !(other.classId === classId && other.sectionId === sectionId) &&
            other.day === targetDay &&
            other.periodIndex === targetPeriod &&
            (other.room === AGRICULTURE_ROOM || isAgricultureSubject(other.subjectId, subjects))
        );
        if (roomCollision) {
          const otherCls = classMap.get(roomCollision.classId)?.name || 'অন্য শ্রেণি';
          return `${AGRICULTURE_ROOM} ঐ সময়ে (${targetDay}, P${targetPeriod}) ${otherCls}-এর জন্য নির্ধারিত।`;
        }
      } else if (entry.room && !isHinduCombined) {
        const normTargetRoom = entry.room.trim().toLowerCase();
        const roomCollision = entries.find(
          other =>
            !(other.classId === classId && other.sectionId === sectionId) &&
            other.day === targetDay &&
            other.periodIndex === targetPeriod &&
            (other.room || '').trim().toLowerCase() === normTargetRoom
        );
        if (roomCollision) {
          const otherCls = classMap.get(roomCollision.classId)?.name || 'অন্য শ্রেণি';
          return `রুম "${entry.room}" ঐ সময়ে (${targetDay}, P${targetPeriod}) ${otherCls}-এ ব্যবহৃত হচ্ছে।`;
        }
      }
    }
    return null;
  };

  const errA = checkMove(slotAEntries, dayB, periodB, slotBEntries);
  if (errA) return { ok: false, reason: errA };
  const errB = checkMove(slotBEntries, dayA, periodA, slotAEntries);
  if (errB) return { ok: false, reason: errB };

  return { ok: true };
}
