import {
  AnnualSubjectPlan,
  LessonPlanEntry,
  SchoolClass,
  SectionSubjectConfig,
  Subject,
  SubjectRequirement,
  Teacher,
  TimetableEntry,
} from '../types';

export type CanonicalSubjectKey =
  | 'bangla'
  | 'english'
  | 'mathematics'
  | 'science'
  | 'bgs'
  | 'ict'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'higher_math'
  | 'agriculture'
  | 'islam'
  | 'hindu'
  | 'block_all';

interface CanonicalRule {
  key: CanonicalSubjectKey;
  preferredId: string;
  canonicalName: string;
  defaultCode: string;
  defaultColor: string;
  isElective?: boolean;
  exactAliases: string[];
}

const CANONICAL_RULES: CanonicalRule[] = [
  {
    key: 'bangla',
    preferredId: 'sub-ban',
    canonicalName: 'Bangla',
    defaultCode: 'BAN',
    defaultColor: '#3B82F6',
    exactAliases: [
      'bangla',
      'bengali',
      'bangali',
      'banglaa',
      'bnagla',
      'bengli',
      'bangle',
      'bengoli',
      'ban',
      'বাংলা',
    ],
  },
  {
    key: 'english',
    preferredId: 'sub-eng',
    canonicalName: 'English',
    defaultCode: 'ENG',
    defaultColor: '#6366F1',
    exactAliases: [
      'english',
      'engilsh',
      'engish',
      'englsh',
      'englih',
      'englsih',
      'englist',
      'eng',
      'ইংরেজি',
    ],
  },
  {
    key: 'higher_math',
    preferredId: 'sub-hmt',
    canonicalName: 'Higher Mathematics',
    defaultCode: 'HMT',
    defaultColor: '#059669',
    isElective: true,
    exactAliases: [
      'higher mathematics',
      'higher math',
      'higher maths',
      'higher mathamatics',
      'higher mathmatics',
      'higher mathematic',
      'higer math',
      'higer mathematics',
      'heigher math',
      'heigher mathematics',
      'h math',
      'h.math',
      'hmath',
      'hmt',
      'উচ্চতর গণিত',
      'উচ্চতর গনিত',
    ],
  },
  {
    key: 'mathematics',
    preferredId: 'sub-mat',
    canonicalName: 'Mathematics',
    defaultCode: 'MAT',
    defaultColor: '#10B981',
    exactAliases: [
      'mathematics',
      'mathamatics',
      'mathmatics',
      'mathematcis',
      'mathemetics',
      'mathematic',
      'math',
      'maths',
      'general math',
      'general mathematics',
      'gen math',
      'gen mathematics',
      'গণিত',
      'গনিত',
    ],
  },
  {
    key: 'physics',
    preferredId: 'sub-phy',
    canonicalName: 'Physics',
    defaultCode: 'PHY',
    defaultColor: '#F97316',
    exactAliases: [
      'physics',
      'physicse',
      'physic',
      'phisics',
      'physcis',
      'phyics',
      'physice',
      'phy',
      'পদার্থবিজ্ঞান',
      'পদার্থ বিজ্ঞান',
    ],
  },
  {
    key: 'chemistry',
    preferredId: 'sub-che',
    canonicalName: 'Chemistry',
    defaultCode: 'CHE',
    defaultColor: '#84CC16',
    exactAliases: [
      'chemistry',
      'chemestry',
      'chemisty',
      'chemsitry',
      'chimistry',
      'chemstry',
      'chem',
      'রসায়ন',
      'রসায়ন',
    ],
  },
  {
    key: 'biology',
    preferredId: 'sub-bio',
    canonicalName: 'Biology',
    defaultCode: 'BIO',
    defaultColor: '#10B981',
    exactAliases: [
      'biology',
      'biologi',
      'biologey',
      'biolgy',
      'bio',
      'জীববিজ্ঞান',
      'জীব বিজ্ঞান',
    ],
  },
  {
    key: 'science',
    preferredId: 'sub-sci',
    canonicalName: 'Science',
    defaultCode: 'SCI',
    defaultColor: '#06B6D4',
    exactAliases: [
      'science',
      'general science',
      'gen science',
      'scince',
      'seince',
      'sience',
      'sciense',
      'sciene',
      'sci',
      'বিজ্ঞান',
      'সাধারণ বিজ্ঞান',
    ],
  },
  {
    key: 'bgs',
    preferredId: 'sub-bgs',
    canonicalName: 'Bangladesh and Global Studies',
    defaultCode: 'BGS',
    defaultColor: '#14B8A6',
    exactAliases: [
      'bangladesh and global studies',
      'bangladesh & global studies',
      'bangladesh and global study',
      'bangladesh & global study',
      'bangladesh global studies',
      'bangaldesh and global studies',
      'bangladesh and goble studies',
      'bangladesh and global studis',
      'bangladesh & goble studies',
      'bgs',
      'b.g.s',
      'বাংলাদেশ ও বিশ্বপরিচয়',
      'বাংলাদেশ ও বিশ্বপরিচয়',
    ],
  },
  {
    key: 'ict',
    preferredId: 'sub-ict',
    canonicalName: 'ICT',
    defaultCode: 'ICT',
    defaultColor: '#EC4899',
    exactAliases: [
      'ict',
      'i.c.t',
      'information & comm. tech',
      'information and comm. tech',
      'information & communication technology',
      'information and communication technology',
      'information & comm tech',
      'information and comm tech',
      'information technology',
      'info & comm tech',
      'তথ্য ও যোগাযোগ প্রযুক্তি',
    ],
  },
  {
    key: 'agriculture',
    preferredId: 'sub-agr',
    canonicalName: 'Agriculture Studies',
    defaultCode: 'AGR',
    defaultColor: '#16A34A',
    isElective: true,
    exactAliases: [
      'agriculture studies',
      'agriculture',
      'agricultre',
      'agritulture',
      'agritulture studies',
      'agricultur',
      'agri',
      'কৃষি শিক্ষা',
      'কৃষিশিক্ষা',
    ],
  },
  {
    key: 'islam',
    preferredId: 'sub-rel',
    canonicalName: 'Islam',
    defaultCode: 'REL',
    defaultColor: '#8B5CF6',
    isElective: true,
    exactAliases: [
      'islam',
      'islam religion',
      'islam religion & moral ed.',
      'islam religion and moral ed.',
      'islam religion & moral education',
      'islam religion and moral education',
      'islam & moral education',
      'islam and moral education',
      'islam & moral ed.',
      'islamic studies',
      'islamiat',
      'ilam',
      'religion',
      'religion & moral education',
      'ইসলাম ধর্ম',
      'ইসলাম ও নৈতিক শিক্ষা',
    ],
  },
  {
    key: 'hindu',
    preferredId: 'sub-hin',
    canonicalName: 'Hindu',
    defaultCode: 'HIN',
    defaultColor: '#F97316',
    isElective: true,
    exactAliases: [
      'hindu',
      'hindu religion',
      'hindu religion & moral ed.',
      'hindu religion and moral ed.',
      'hindu religion & moral education',
      'hindu religion and moral education',
      'hindu & moral education',
      'hindu and moral education',
      'hindu & moral ed.',
      'hinduism',
      'হিন্দু ধর্ম',
      'হিন্দু ও নৈতিক শিক্ষা',
    ],
  },
  {
    key: 'block_all',
    preferredId: 'sub-block-play-nur',
    canonicalName: 'সকল বিষয় (ব্লক টিচার)',
    defaultCode: 'ALL',
    defaultColor: '#8B5CF6',
    exactAliases: ['সকল বিষয় (ব্লক টিচার)', 'সকল বিষয় (ব্লক টিচার)'],
  },
];

const PREFERRED_ID_TO_RULE = new Map<string, CanonicalRule>(
  CANONICAL_RULES.map(r => [r.preferredId, r])
);

const ALIAS_TO_RULE = new Map<string, CanonicalRule>();
CANONICAL_RULES.forEach(rule => {
  rule.exactAliases.forEach(alias => {
    ALIAS_TO_RULE.set(alias.trim().replace(/\s+/g, ' ').toLowerCase(), rule);
  });
});

function cleanDisplaySpaces(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function normalizeLookupKey(text: string): string {
  return cleanDisplaySpaces(text)
    .toLowerCase()
    .replace(/\s*&\s*/g, ' and ')
    .replace(/[._]+/g, '.')
    .replace(/\s+/g, ' ');
}

export function resolveCanonicalSubjectRule(subject: Pick<Subject, 'id' | 'name' | 'code'>): CanonicalRule | null {
  const byId = PREFERRED_ID_TO_RULE.get(subject.id);
  if (byId) return byId;

  const rawNorm = cleanDisplaySpaces(subject.name).toLowerCase();
  const normWithAnd = normalizeLookupKey(subject.name);
  const byName = ALIAS_TO_RULE.get(rawNorm) || ALIAS_TO_RULE.get(normWithAnd);
  if (byName) return byName;

  const codeNorm = cleanDisplaySpaces(subject.code || '').toLowerCase();
  if (codeNorm && ALIAS_TO_RULE.has(codeNorm)) {
    return ALIAS_TO_RULE.get(codeNorm) || null;
  }
  return null;
}

function resolveMergeGroupKey(subject: Subject): string {
  const rule = resolveCanonicalSubjectRule(subject);
  if (rule) return `canonical:${rule.key}`;
  // Fallback: merge exact/case/whitespace duplicates of any custom subject
  const normalizedName = cleanDisplaySpaces(subject.name).toLowerCase();
  return `custom:${normalizedName || subject.id}`;
}

export function getCanonicalSubjectName(subject: Subject): string {
  const rule = resolveCanonicalSubjectRule(subject);
  if (rule) return rule.canonicalName;
  return cleanDisplaySpaces(subject.name);
}

export function inferClassNumericGrade(cls: Pick<SchoolClass, 'id' | 'name' | 'numericGrade'>): number {
  if (typeof cls.numericGrade === 'number' && !Number.isNaN(cls.numericGrade)) {
    return cls.numericGrade;
  }
  const lower = (cls.name || '').toLowerCase();
  if (lower.includes('play')) return -2;
  if (lower.includes('nursery')) return -1;
  if (lower.includes('kg')) return 0;
  const digitMatch = lower.match(/\b(10|[1-9])\b/);
  if (digitMatch) return Number(digitMatch[1]);
  if (lower.includes('ix')) return 9;
  if (lower.includes('viii')) return 8;
  if (lower.includes('vii')) return 7;
  if (lower.includes('vi')) return 6;
  if (lower.includes('iv')) return 4;
  if (lower.includes('v')) return 5;
  if (lower.includes('iii')) return 3;
  if (lower.includes('ii')) return 2;
  if (lower.includes('i')) return 1;
  if (lower.includes('x')) return 10;
  return 99;
}

const ORDER_CLASS_1_TO_5: CanonicalSubjectKey[] = [
  'bangla',
  'english',
  'mathematics',
  'science',
  'bgs',
  'islam',
  'hindu',
];

const ORDER_CLASS_6_TO_8: CanonicalSubjectKey[] = [
  'bangla',
  'english',
  'mathematics',
  'science',
  'bgs',
  'ict',
  'islam',
  'hindu',
];

const ORDER_CLASS_9_TO_10: CanonicalSubjectKey[] = [
  'bangla',
  'english',
  'mathematics',
  'physics',
  'chemistry',
  'biology',
  'bgs',
  'ict',
  'higher_math',
  'agriculture',
  'islam',
  'hindu',
];

const GLOBAL_SUBJECT_ORDER: CanonicalSubjectKey[] = [
  'bangla',
  'english',
  'mathematics',
  'science',
  'physics',
  'chemistry',
  'biology',
  'bgs',
  'ict',
  'higher_math',
  'agriculture',
  'islam',
  'hindu',
  'block_all',
];

export function getSubjectSortRankForClass(
  cls: Pick<SchoolClass, 'id' | 'name' | 'numericGrade'>,
  subject: Pick<Subject, 'id' | 'name' | 'code'> | undefined
): number {
  if (!subject) return 9999;
  const grade = inferClassNumericGrade(cls);
  const rule = resolveCanonicalSubjectRule(subject);

  // Treat legacy Social Studies (sub-soc) in Class 1-8 alongside BGS slot
  const effectiveKey: CanonicalSubjectKey | 'soc' | null =
    rule?.key ??
    (subject.id === 'sub-soc' || cleanDisplaySpaces(subject.name).toLowerCase() === 'social studies'
      ? 'soc'
      : null);

  if (!effectiveKey) return 5000;

  const lookupKey: CanonicalSubjectKey = effectiveKey === 'soc' ? 'bgs' : effectiveKey;
  const tierList =
    grade >= 9
      ? ORDER_CLASS_9_TO_10
      : grade >= 6
      ? ORDER_CLASS_6_TO_8
      : ORDER_CLASS_1_TO_5;

  const idx = tierList.indexOf(lookupKey);
  if (idx >= 0) {
    // Keep Social Studies immediately after BGS if both somehow exist
    return effectiveKey === 'soc' ? idx * 10 + 1 : idx * 10;
  }

  const fallbackIdx = GLOBAL_SUBJECT_ORDER.indexOf(lookupKey);
  return fallbackIdx >= 0 ? 1000 + fallbackIdx * 10 : 5000;
}

export function sortSubjectIdsForClass(
  cls: Pick<SchoolClass, 'id' | 'name' | 'numericGrade'>,
  subjectIds: string[],
  subjects: Subject[]
): string[] {
  const subjectMap = new Map(subjects.map(s => [s.id, s]));
  return [...subjectIds].sort((aId, bId) => {
    const subA = subjectMap.get(aId);
    const subB = subjectMap.get(bId);
    const rankA = getSubjectSortRankForClass(cls, subA);
    const rankB = getSubjectSortRankForClass(cls, subB);
    if (rankA !== rankB) return rankA - rankB;
    return (subA?.name || aId).localeCompare(subB?.name || bId);
  });
}

export function sortSubjectsForClass(
  cls: Pick<SchoolClass, 'id' | 'name' | 'numericGrade'>,
  subjects: Subject[]
): Subject[] {
  return [...subjects].sort((a, b) => {
    const rankA = getSubjectSortRankForClass(cls, a);
    const rankB = getSubjectSortRankForClass(cls, b);
    if (rankA !== rankB) return rankA - rankB;
    return a.name.localeCompare(b.name);
  });
}

export function sortClassRequirementsForClass(
  cls: Pick<SchoolClass, 'id' | 'name' | 'numericGrade'>,
  reqs: SubjectRequirement[],
  subjects: Subject[]
): SubjectRequirement[] {
  const subjectMap = new Map(subjects.map(s => [s.id, s]));
  return [...reqs].sort((a, b) => {
    const subA = subjectMap.get(a.subjectId);
    const subB = subjectMap.get(b.subjectId);
    const rankA = getSubjectSortRankForClass(cls, subA);
    const rankB = getSubjectSortRankForClass(cls, subB);
    if (rankA !== rankB) return rankA - rankB;
    return (subA?.name || a.subjectId).localeCompare(subB?.name || b.subjectId);
  });
}

export function sortGlobalSubjects(subjects: Subject[]): Subject[] {
  return [...subjects].sort((a, b) => {
    const ruleA = resolveCanonicalSubjectRule(a);
    const ruleB = resolveCanonicalSubjectRule(b);
    const idxA = ruleA ? GLOBAL_SUBJECT_ORDER.indexOf(ruleA.key) : -1;
    const idxB = ruleB ? GLOBAL_SUBJECT_ORDER.indexOf(ruleB.key) : -1;
    const rankA = idxA >= 0 ? idxA : a.id === 'sub-soc' ? 75 : 500;
    const rankB = idxB >= 0 ? idxB : b.id === 'sub-soc' ? 75 : 500;
    if (rankA !== rankB) return rankA - rankB;
    return a.name.localeCompare(b.name);
  });
}

export interface NormalizedSubjectDatasetResult {
  subjects: Subject[];
  classes: SchoolClass[];
  teachers: Teacher[];
  entries: TimetableEntry[];
  annualPlans?: AnnualSubjectPlan[];
  lessonPlans?: LessonPlanEntry[];
  remapIdMap: Map<string, string>;
  didChange: boolean;
}

function pickWinningSubject(group: Subject[], preferredId?: string, refCounts?: Map<string, number>): Subject {
  if (preferredId) {
    const exactPref = group.find(s => s.id === preferredId);
    if (exactPref) return exactPref;
  }
  const builtIn = group.find(s => s.id.startsWith('sub-') && s.id.length <= 18);
  if (builtIn) return builtIn;
  if (refCounts) {
    return [...group].sort((a, b) => (refCounts.get(b.id) || 0) - (refCounts.get(a.id) || 0))[0];
  }
  return group[0];
}

/**
 * Fixes misspelled subject names, merges duplicate subjects with identical/equivalent names,
 * remaps all references across classes, teachers, entries, and plans, and arranges every class's
 * subjects in the requested grade-specific academic order.
 */
export function normalizeSubjectCatalogAndOrder(input: {
  subjects: Subject[];
  classes: SchoolClass[];
  teachers: Teacher[];
  entries: TimetableEntry[];
  annualPlans?: AnnualSubjectPlan[];
  lessonPlans?: LessonPlanEntry[];
}): NormalizedSubjectDatasetResult {
  const { subjects, classes, teachers, entries, annualPlans, lessonPlans } = input;

  // Count existing references to pick the best survivor if duplicates are both custom
  const refCounts = new Map<string, number>();
  const bumpRef = (id?: string) => {
    if (!id) return;
    refCounts.set(id, (refCounts.get(id) || 0) + 1);
  };
  classes.forEach(c => {
    c.subjectRequirements.forEach(r => bumpRef(r.subjectId));
    c.sections.forEach(s => {
      s.selectedSubjectIds?.forEach(id => bumpRef(id));
      if (s.subjectConfigs) Object.keys(s.subjectConfigs).forEach(id => bumpRef(id));
    });
  });
  entries.forEach(e => bumpRef(e.subjectId));
  teachers.forEach(t => t.subjectIds.forEach(id => bumpRef(id)));

  // Group subjects by canonical / normalized name key
  const groups = new Map<string, Subject[]>();
  for (const sub of subjects) {
    const key = resolveMergeGroupKey(sub);
    const list = groups.get(key);
    if (list) list.push(sub);
    else groups.set(key, [sub]);
  }

  const remapIdMap = new Map<string, string>();
  const dedupedSubjects: Subject[] = [];

  groups.forEach(group => {
    const rule = resolveCanonicalSubjectRule(group[0]);
    const winner = pickWinningSubject(group, rule?.preferredId, refCounts);
    const mergedFixed = Array.from(
      new Set(group.flatMap(s => s.fixedPeriodIndices || []))
    ).sort((a, b) => a - b);

    const normalizedWinner: Subject = {
      ...winner,
      name: rule ? rule.canonicalName : cleanDisplaySpaces(winner.name),
      code: cleanDisplaySpaces(winner.code || rule?.defaultCode || '').toUpperCase() || winner.code,
      color: winner.color || rule?.defaultColor || '#3B82F6',
      ...(rule?.isElective || group.some(s => s.isElective) ? { isElective: true } : {}),
      ...(mergedFixed.length > 0 ? { fixedPeriodIndices: mergedFixed } : {}),
    };

    dedupedSubjects.push(normalizedWinner);
    group.forEach(s => {
      remapIdMap.set(s.id, normalizedWinner.id);
    });
  });

  const sortedGlobalSubjects = sortGlobalSubjects(dedupedSubjects);
  const remapId = (id: string): string => remapIdMap.get(id) || id;

  // Remap & sort classes (subjectRequirements, selectedSubjectIds, subjectConfigs)
  const normalizedClasses: SchoolClass[] = classes.map(cls => {
    if (cls.numericGrade <= -1 || cls.id === 'cls-play' || cls.id === 'cls-nursery') {
      return cls;
    }

    // Merge duplicate subjectRequirements after remapping
    const reqBySub = new Map<string, SubjectRequirement>();
    for (const req of cls.subjectRequirements) {
      const targetId = remapId(req.subjectId);
      const existing = reqBySub.get(targetId);
      if (!existing) {
        reqBySub.set(targetId, { ...req, subjectId: targetId });
      } else {
        const mergedFixed = Array.from(
          new Set([...(existing.fixedPeriodIndices || []), ...(req.fixedPeriodIndices || [])])
        ).sort((a, b) => a - b);
        reqBySub.set(targetId, {
          subjectId: targetId,
          periodsPerWeek: Math.max(existing.periodsPerWeek, req.periodsPerWeek),
          assignedTeacherId: existing.assignedTeacherId || req.assignedTeacherId,
          ...(mergedFixed.length > 0 ? { fixedPeriodIndices: mergedFixed } : {}),
        });
      }
    }

    const sortedReqs = sortClassRequirementsForClass(
      cls,
      Array.from(reqBySub.values()),
      sortedGlobalSubjects
    );

    const normalizedSections = cls.sections.map(sec => {
      let nextSelectedIds = sec.selectedSubjectIds;
      if (sec.selectedSubjectIds) {
        const uniqueIds = Array.from(new Set(sec.selectedSubjectIds.map(remapId)));
        nextSelectedIds = sortSubjectIdsForClass(cls, uniqueIds, sortedGlobalSubjects);
      }

      let nextConfigs = sec.subjectConfigs;
      if (sec.subjectConfigs) {
        const mergedCfg: Record<string, SectionSubjectConfig> = {};
        Object.entries(sec.subjectConfigs).forEach(([rawId, cfg]) => {
          const targetId = remapId(rawId);
          const prev = mergedCfg[targetId];
          if (!prev) {
            mergedCfg[targetId] = { ...cfg };
          } else {
            const fixed =
              prev.fixedPeriodIndices || cfg.fixedPeriodIndices
                ? Array.from(
                    new Set([...(prev.fixedPeriodIndices || []), ...(cfg.fixedPeriodIndices || [])])
                  ).sort((a, b) => a - b)
                : undefined;
            mergedCfg[targetId] = {
              periodsPerWeek:
                prev.periodsPerWeek !== undefined && cfg.periodsPerWeek !== undefined
                  ? Math.max(prev.periodsPerWeek, cfg.periodsPerWeek)
                  : prev.periodsPerWeek ?? cfg.periodsPerWeek,
              assignedTeacherId: prev.assignedTeacherId || cfg.assignedTeacherId,
              ...(fixed !== undefined ? { fixedPeriodIndices: fixed } : {}),
            };
          }
        });
        nextConfigs = mergedCfg;
      }

      return {
        ...sec,
        ...(nextSelectedIds !== undefined ? { selectedSubjectIds: nextSelectedIds } : {}),
        ...(nextConfigs !== undefined ? { subjectConfigs: nextConfigs } : {}),
      };
    });

    return {
      ...cls,
      subjectRequirements: sortedReqs,
      sections: normalizedSections,
    };
  });

  // Remap teachers
  const normalizedTeachers: Teacher[] = teachers.map(t => {
    const nextSubjectIds = Array.from(new Set((t.subjectIds || []).map(remapId)));
    const nextAssignments = t.assignedClassSections
      ? t.assignedClassSections.reduce<NonNullable<Teacher['assignedClassSections']>>((acc, a) => {
          const mapped = {
            ...a,
            ...(a.subjectId ? { subjectId: remapId(a.subjectId) } : {}),
          };
          const dup = acc.some(
            x =>
              x.classId === mapped.classId &&
              (x.sectionId || '') === (mapped.sectionId || '') &&
              (x.subjectId || '') === (mapped.subjectId || '')
          );
          if (!dup) acc.push(mapped);
          return acc;
        }, [])
      : undefined;

    return {
      ...t,
      subjectIds: nextSubjectIds,
      ...(nextAssignments !== undefined ? { assignedClassSections: nextAssignments } : {}),
    };
  });

  // Remap entries & deduplicate identical (class, section, day, period, subject)
  const seenEntryKeys = new Set<string>();
  const normalizedEntries: TimetableEntry[] = [];
  for (const e of entries) {
    const targetSubId = remapId(e.subjectId);
    const slotSubKey = `${e.classId}__${e.sectionId}__${e.day}__${e.periodIndex}__${targetSubId}`;
    if (seenEntryKeys.has(slotSubKey)) continue;
    seenEntryKeys.add(slotSubKey);
    normalizedEntries.push(targetSubId === e.subjectId ? e : { ...e, subjectId: targetSubId });
  }

  // Optional annualPlans remapping + merge
  let normalizedAnnualPlans = annualPlans;
  if (annualPlans) {
    const planMap = new Map<string, AnnualSubjectPlan>();
    for (const plan of annualPlans) {
      const targetSubId = remapId(plan.subjectId);
      const key = `${plan.classId}__${targetSubId}__${plan.academicYear}`;
      const existing = planMap.get(key);
      if (!existing) {
        planMap.set(key, targetSubId === plan.subjectId ? plan : { ...plan, subjectId: targetSubId });
      } else {
        const mergedTopics = [...(existing.topics || []), ...(plan.topics || [])];
        const mergedFiles = [...(existing.fileRefs || []), ...(plan.fileRefs || [])];
        planMap.set(key, {
          ...existing,
          topics: mergedTopics,
          fileRefs: mergedFiles,
          updatedAt:
            (plan.updatedAt || '') > (existing.updatedAt || '') ? plan.updatedAt : existing.updatedAt,
        });
      }
    }
    normalizedAnnualPlans = Array.from(planMap.values());
  }

  // Optional lessonPlans subject name canonicalization
  const normalizedLessonPlans = lessonPlans
    ? lessonPlans.map(lp => {
        const matchedRule = resolveCanonicalSubjectRule({ id: '', name: lp.subject, code: '' });
        const nextSubject = matchedRule ? matchedRule.canonicalName : cleanDisplaySpaces(lp.subject);
        return nextSubject === lp.subject ? lp : { ...lp, subject: nextSubject };
      })
    : undefined;

  const didChange =
    JSON.stringify(subjects) !== JSON.stringify(sortedGlobalSubjects) ||
    JSON.stringify(classes) !== JSON.stringify(normalizedClasses) ||
    JSON.stringify(teachers) !== JSON.stringify(normalizedTeachers) ||
    JSON.stringify(entries) !== JSON.stringify(normalizedEntries) ||
    (annualPlans !== undefined && JSON.stringify(annualPlans) !== JSON.stringify(normalizedAnnualPlans)) ||
    (lessonPlans !== undefined && JSON.stringify(lessonPlans) !== JSON.stringify(normalizedLessonPlans));

  return {
    subjects: sortedGlobalSubjects,
    classes: normalizedClasses,
    teachers: normalizedTeachers,
    entries: normalizedEntries,
    annualPlans: normalizedAnnualPlans,
    lessonPlans: normalizedLessonPlans,
    remapIdMap,
    didChange,
  };
}
