import { DayOfWeek, PeriodTiming, SchoolClass, SchoolSettings, Subject, TimetableEntry } from '../types';
import { AGRICULTURE_ROOM, isHinduReligionRoom } from './parallelSubjects';

export type RoomCategory = 'classroom' | 'lab';

export interface RoomUtilizationDatum {
  roomKey: string;
  roomName: string;
  shortName: string;
  category: RoomCategory;
  categoryLabel: string;
  occupiedSlots: number;
  capacitySlots: number;
  occupancyPct: number;
  totalSessions: number;
  freeSlots: number;
  ownerLabels: string[];
  subjectNames: string[];
}

export interface RoomUtilizationSummary {
  rooms: RoomUtilizationDatum[];
  totalRooms: number;
  classroomCount: number;
  labCount: number;
  overallOccupancyPct: number;
  classroomAvgPct: number;
  labAvgPct: number;
  peakRoom: RoomUtilizationDatum | null;
  leastUsedRoom: RoomUtilizationDatum | null;
}

const LAB_AND_SPECIAL_REGEX =
  /\b(lab|laboratory|ict|computer|science|physics|chemistry|bio|biology|agriculture|agri|ground|field|hall|auditorium|library|workshop|practical)\b/i;

function normalizeRoomKey(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

function formatShortRoomName(name: string): string {
  return name
    .replace(/^Room\s+/i, 'Rm ')
    .replace(/^Agriculture Room$/i, 'Agri Room')
    .replace(/^Morning Shift/i, 'Morning');
}

export function classifyRoomCategory(
  roomName: string,
  isHomeroom: boolean,
  settings?: Pick<SchoolSettings, 'religionSchedule'>
): RoomCategory {
  if (
    LAB_AND_SPECIAL_REGEX.test(roomName) ||
    roomName.includes('ল্যাব') ||
    roomName.includes('মাঠ') ||
    roomName === AGRICULTURE_ROOM ||
    (!isHomeroom && isHinduReligionRoom(roomName, settings))
  ) {
    return 'lab';
  }
  return 'classroom';
}

export function computeRoomUtilization(params: {
  classes: SchoolClass[];
  subjects: Subject[];
  entries: TimetableEntry[];
  workingDays: DayOfWeek[];
  periodTimings: PeriodTiming[];
  settings?: Pick<SchoolSettings, 'religionSchedule'>;
  scopeDay?: DayOfWeek | 'all';
}): RoomUtilizationSummary {
  const {
    classes,
    subjects,
    entries,
    workingDays,
    periodTimings,
    settings,
    scopeDay = 'all',
  } = params;

  const teachingPeriods = periodTimings.filter(p => !p.isBreak && !p.isLocked);
  const daysInScope = scopeDay === 'all' ? workingDays : workingDays.filter(d => d === scopeDay);
  const capacitySlots = Math.max(1, daysInScope.length * Math.max(1, teachingPeriods.length));

  const subjectMap = new Map(subjects.map(s => [s.id, s]));
  const classMap = new Map(classes.map(c => [c.id, c]));

  interface Accumulator {
    roomKey: string;
    roomName: string;
    isHomeroom: boolean;
    slotKeys: Set<string>;
    totalSessions: number;
    ownerLabels: Set<string>;
    subjectNames: Set<string>;
  }

  const roomMap = new Map<string, Accumulator>();

  const ensureRoom = (rawName: string, isHomeroom: boolean): Accumulator => {
    const cleanName = rawName.trim().replace(/\s+/g, ' ');
    const key = normalizeRoomKey(cleanName);
    const existing = roomMap.get(key);
    if (existing) {
      if (isHomeroom) existing.isHomeroom = true;
      return existing;
    }
    const created: Accumulator = {
      roomKey: key,
      roomName: cleanName,
      isHomeroom,
      slotKeys: new Set<string>(),
      totalSessions: 0,
      ownerLabels: new Set<string>(),
      subjectNames: new Set<string>(),
    };
    roomMap.set(key, created);
    return created;
  };

  // 1. Seed all configured section homerooms (so even 0%-utilized rooms appear accurately)
  for (const cls of classes) {
    for (const sec of cls.sections) {
      const configuredRoom = sec.roomNumber?.trim();
      if (configuredRoom) {
        const acc = ensureRoom(configuredRoom, true);
        acc.ownerLabels.add(`${cls.name} · ${sec.name}`);
      }
    }
  }

  // 2. Tally scheduled entries across rooms & labs
  const validPeriodSet = new Set(teachingPeriods.map(p => p.periodIndex));
  const validDaySet = new Set(daysInScope);

  for (const entry of entries) {
    if (!validDaySet.has(entry.day)) continue;
    if (!validPeriodSet.has(entry.periodIndex)) continue;

    const cls = classMap.get(entry.classId);
    const sec = cls?.sections.find(s => s.id === entry.sectionId);
    const resolvedRoom =
      entry.room?.trim() ||
      sec?.roomNumber?.trim() ||
      (cls && sec ? `${cls.name} (${sec.name})` : 'Unassigned Room');

    const isHomeroomEntry = Boolean(
      sec?.roomNumber?.trim() &&
        normalizeRoomKey(resolvedRoom) === normalizeRoomKey(sec.roomNumber)
    );

    const acc = ensureRoom(resolvedRoom, isHomeroomEntry);
    acc.slotKeys.add(`${entry.day}__${entry.periodIndex}`);
    acc.totalSessions += 1;

    if (cls && sec) {
      acc.ownerLabels.add(`${cls.name} · ${sec.name}`);
    }
    const sub = subjectMap.get(entry.subjectId);
    if (sub?.name) {
      acc.subjectNames.add(sub.name);
    }
  }

  const rooms: RoomUtilizationDatum[] = Array.from(roomMap.values())
    .map(acc => {
      const category = classifyRoomCategory(acc.roomName, acc.isHomeroom, settings);
      const occupiedSlots = Math.min(capacitySlots, acc.slotKeys.size);
      const occupancyPct = Math.min(100, Math.round((occupiedSlots / capacitySlots) * 100));
      const freeSlots = Math.max(0, capacitySlots - occupiedSlots);

      return {
        roomKey: acc.roomKey,
        roomName: acc.roomName,
        shortName: formatShortRoomName(acc.roomName),
        category,
        categoryLabel: category === 'lab' ? 'Lab & Special' : 'Classroom',
        occupiedSlots,
        capacitySlots,
        occupancyPct,
        totalSessions: acc.totalSessions,
        freeSlots,
        ownerLabels: Array.from(acc.ownerLabels),
        subjectNames: Array.from(acc.subjectNames),
      };
    })
    .sort((a, b) => {
      if (b.occupancyPct !== a.occupancyPct) return b.occupancyPct - a.occupancyPct;
      if (a.category !== b.category) return a.category === 'lab' ? -1 : 1;
      return a.roomName.localeCompare(b.roomName);
    });

  const classrooms = rooms.filter(r => r.category === 'classroom');
  const labs = rooms.filter(r => r.category === 'lab');

  const avg = (list: RoomUtilizationDatum[]) =>
    list.length > 0
      ? Math.round(list.reduce((sum, r) => sum + r.occupancyPct, 0) / list.length)
      : 0;

  return {
    rooms,
    totalRooms: rooms.length,
    classroomCount: classrooms.length,
    labCount: labs.length,
    overallOccupancyPct: avg(rooms),
    classroomAvgPct: avg(classrooms),
    labAvgPct: avg(labs),
    peakRoom: rooms[0] || null,
    leastUsedRoom: rooms.length > 0 ? rooms[rooms.length - 1] : null,
  };
}
