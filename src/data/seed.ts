import type { TrackerItem, TrackerStoreData, UserSubgroup } from '../types/tracker';

export const DAILY_QUOTES: { text: string; author: string }[] = [
  { text: 'Waste no more time arguing about what a good person should be. Be one.', author: 'Marcus Aurelius' },
  { text: 'We suffer more often in imagination than in reality.', author: 'Seneca' },
  { text: 'Well begun is half done.', author: 'Aristotle' },
  { text: 'How we spend our days is, of course, how we spend our lives.', author: 'Annie Dillard' },
  { text: 'First say to yourself what you would be; and then do what you have to do.', author: 'Epictetus' },
  { text: 'Small daily improvements over time lead to stunning results.', author: 'Robin Sharma' },
  { text: 'Action is the foundational key to all success.', author: 'Pablo Picasso' },
];

export function getDailyQuote(dateStr: string) {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return DAILY_QUOTES[hash % DAILY_QUOTES.length];
}

export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatHeaderDate(date: Date = new Date()): string {
  const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const day = days[date.getDay()];
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${day} ${dd}.${mm}.${yyyy}`;
}

export function isTaskOverdue(item: TrackerItem, now: Date = new Date()): boolean {
  if (item.kind !== 'task') return false;
  if (item.status === 'done' || item.status === 'dropped') return false;
  if (!item.dueAt) return false;
  const due = new Date(item.dueAt);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < now.getTime();
}

export function computeItemProgress(item: TrackerItem): number {
  if (item.kind === 'goal' || item.kind === 'skill') {
    if (!item.steps.length) return item.status === 'done' ? 100 : 0;
    const doneCount = item.steps.filter((s) => s.done).length;
    return Math.round((doneCount / item.steps.length) * 100);
  }
  if (item.kind === 'to_buy') {
    if (item.status === 'bought') return 100;
    const price = item.price ?? 0;
    const saved = item.savedAmount ?? 0;
    if (price <= 0) return 0;
    return Math.min(100, Math.round((saved / price) * 100));
  }
  return item.status === 'done' ? 100 : 0;
}

export function advanceDueDate(dueAt: string | null, repeat: TrackerItem['repeat']): string | null {
  const base = dueAt ? new Date(dueAt) : new Date();
  const safe = Number.isNaN(base.getTime()) ? new Date() : new Date(base.getTime());
  const now = new Date();
  // Ensure the next occurrence moves into the future if it was overdue
  const target = safe.getTime() < now.getTime() ? new Date(now.getTime()) : safe;

  if (repeat === 'daily') {
    target.setDate(target.getDate() + 1);
  } else if (repeat === 'weekly') {
    target.setDate(target.getDate() + 7);
  } else if (repeat === 'monthly') {
    target.setMonth(target.getMonth() + 1);
  } else {
    return dueAt;
  }
  return target.toISOString();
}

export function formatDueLabel(dueAt: string | null, overdue: boolean): string {
  if (!dueAt) return '';
  if (overdue) return 'overdue';
  const d = new Date(dueAt);
  if (Number.isNaN(d.getTime())) return '';
  const today = toDateKey(new Date());
  const target = toDateKey(d);
  const timeStr =
    d.getHours() === 0 && d.getMinutes() === 0
      ? ''
      : d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  if (target === today) {
    return timeStr || 'today';
  }
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  if (target === toDateKey(tomorrowDate)) {
    return timeStr ? `tomorrow ${timeStr}` : 'tomorrow';
  }
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptyStoreData(): TrackerStoreData {
  return {
    version: 1,
    currencySymbol: '₹',
    subgroups: [],
    items: [],
    completionLogs: [],
    journalEntries: {},
    onboardingDismissed: false,
  };
}

const LEGACY_SEED_ITEM_IDS = new Set([
  't_1', 't_2', 't_3', 't_4', 't_5', 't_6', 't_7',
  'g_1', 'g_2', 's_1', 's_2', 'w_1', 'w_2', 'w_3', 'a_1',
]);

export function stripLegacySeedWorkspace(data: TrackerStoreData): {
  data: TrackerStoreData;
  changed: boolean;
} {
  const hasOnlySeedItems =
    data.items.length > 0 && data.items.every((i) => LEGACY_SEED_ITEM_IDS.has(i.id));
  if (hasOnlySeedItems) {
    return {
      data: {
        ...createEmptyStoreData(),
        currencySymbol: data.currencySymbol || '₹',
      },
      changed: true,
    };
  }
  return { data, changed: false };
}

export const DEFAULT_SUBGROUPS: UserSubgroup[] = [
  { id: 'sg_biz_1', scope: 'business', name: 'Work / Venture A' },
  { id: 'sg_biz_2', scope: 'business', name: 'Side Project' },
  { id: 'sg_biz_3', scope: 'business', name: 'Operations' },
  { id: 'sg_edu_1', scope: 'education', name: 'Core Study' },
  { id: 'sg_edu_2', scope: 'education', name: 'Seminars & Notes' },
  { id: 'sg_hob_1', scope: 'hobby', name: 'Coding & AI' },
  { id: 'sg_hob_2', scope: 'hobby', name: 'Automotive & Mechanical' },
];

export function createSeedData(): TrackerStoreData {
  const now = new Date();
  const today = toDateKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const twoDaysAgo = new Date(now);
  twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
  const threeDaysAgo = new Date(now);
  threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

  const overdueIso = new Date(now.getTime() - 1000 * 60 * 60 * 5).toISOString();
  const tonightIso = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20, 30).toISOString();
  const gymIso = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 30).toISOString();
  const satIso = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 3).toISOString();
  const created = now.toISOString();

  return {
    version: 1,
    currencySymbol: '₹',
    subgroups: DEFAULT_SUBGROUPS,
    items: [
      {
        id: 't_1',
        kind: 'task',
        category: 'chore',
        subgroup: null,
        title: 'Electricity bill',
        notes: 'Pay monthly utility invoice online.',
        status: 'todo',
        priority: 'high',
        dueAt: overdueIso,
        repeat: 'monthly',
        steps: [],
        price: null,
        savedAmount: null,
        tier: null,
        link: null,
        tags: ['finance'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 't_2',
        kind: 'task',
        category: 'chore',
        subgroup: null,
        title: 'Evening workout & mobility',
        notes: '45 min strength + stretch.',
        status: 'todo',
        priority: 'medium',
        dueAt: gymIso,
        repeat: 'daily',
        steps: [],
        price: null,
        savedAmount: null,
        tier: null,
        link: null,
        tags: ['fitness'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 't_3',
        kind: 'task',
        category: 'education',
        subgroup: 'Core Study',
        title: 'DBMS unit 4 revision',
        notes: 'Transactions, concurrency & normalization notes.',
        status: 'todo',
        priority: 'high',
        dueAt: tonightIso,
        repeat: 'none',
        steps: [],
        price: null,
        savedAmount: null,
        tier: null,
        link: null,
        tags: ['study'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 't_4',
        kind: 'task',
        category: 'education',
        subgroup: 'Seminars & Notes',
        title: 'Prepare seminar slides',
        notes: 'Draft 8 slides and speaker notes.',
        status: 'todo',
        priority: 'medium',
        dueAt: satIso,
        repeat: 'none',
        steps: [],
        price: null,
        savedAmount: null,
        tier: null,
        link: null,
        tags: ['seminar'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 't_5',
        kind: 'task',
        category: 'business',
        subgroup: 'Work / Venture A',
        title: 'Order inventory supplies',
        notes: 'Restock consumables for next week.',
        status: 'todo',
        priority: 'high',
        dueAt: tonightIso,
        repeat: 'none',
        steps: [],
        price: null,
        savedAmount: null,
        tier: null,
        link: null,
        tags: ['ops'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 't_6',
        kind: 'task',
        category: 'business',
        subgroup: 'Work / Venture A',
        title: 'Confirm weekly roster',
        notes: 'Share shifts and check-in times.',
        status: 'todo',
        priority: 'medium',
        dueAt: satIso,
        repeat: 'weekly',
        steps: [],
        price: null,
        savedAmount: null,
        tier: null,
        link: null,
        tags: ['team'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 't_7',
        kind: 'task',
        category: 'business',
        subgroup: 'Side Project',
        title: 'Publish launch landing update',
        notes: 'Update pricing copy and screenshots.',
        status: 'doing',
        priority: 'medium',
        dueAt: satIso,
        repeat: 'none',
        steps: [],
        price: null,
        savedAmount: null,
        tier: null,
        link: null,
        tags: ['launch'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 'g_1',
        kind: 'goal',
        category: 'goal',
        subgroup: null,
        title: 'Ship personal OS simulator',
        why: 'Master process scheduling and memory concepts hands-on.',
        notes: 'Interactive visualizer with CPU & paging modules.',
        status: 'doing',
        priority: 'high',
        dueAt: satIso,
        repeat: 'none',
        steps: [
          { id: 'gs_1', title: 'Design scheduler state engine', done: true },
          { id: 'gs_2', title: 'Build Gantt chart timeline', done: true },
          { id: 'gs_3', title: 'Add Round-Robin & SJF modes', done: true },
          { id: 'gs_4', title: 'Write unit tests', done: false },
          { id: 'gs_5', title: 'Deploy public demo', done: false },
        ],
        price: null,
        savedAmount: null,
        tier: null,
        link: null,
        tags: ['project'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 'g_2',
        kind: 'goal',
        category: 'goal',
        subgroup: null,
        title: 'Consistent 30-day deep work sprint',
        why: 'Build reliable daily output across study and work.',
        notes: 'Track 2 focused blocks each morning.',
        status: 'doing',
        priority: 'medium',
        dueAt: null,
        repeat: 'none',
        steps: [
          { id: 'gs_6', title: 'Week 1 focus blocks logged', done: true },
          { id: 'gs_7', title: 'Week 2 focus blocks logged', done: false },
          { id: 'gs_8', title: 'Week 3 focus blocks logged', done: false },
        ],
        price: null,
        savedAmount: null,
        tier: null,
        link: null,
        tags: ['habit'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 's_1',
        kind: 'skill',
        category: 'hobby',
        subgroup: 'Coding & AI',
        title: 'TypeScript & Offline PWA Sync',
        notes: 'Build resilient local-first apps with IndexedDB.',
        status: 'doing',
        priority: 'medium',
        dueAt: null,
        repeat: 'none',
        steps: [
          { id: 'ss_1', title: 'IndexedDB schema & outbox pattern', done: true },
          { id: 'ss_2', title: 'Service worker asset caching', done: false },
          { id: 'ss_3', title: 'Conflict-safe cloud sync', done: false },
        ],
        price: null,
        savedAmount: null,
        tier: null,
        link: null,
        tags: ['coding'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 's_2',
        kind: 'skill',
        category: 'hobby',
        subgroup: 'Automotive & Mechanical',
        title: 'Diagnostic OBD-II & service checklist',
        notes: 'Document baseline maintenance intervals.',
        status: 'doing',
        priority: 'low',
        dueAt: null,
        repeat: 'none',
        steps: [
          { id: 'ss_4', title: 'Read live sensor telemetry', done: true },
          { id: 'ss_5', title: 'Inspect brake pad wear & fluid', done: false },
          { id: 'ss_6', title: 'Log torque specs sheet', done: false },
          { id: 'ss_7', title: 'Road test verification', done: false },
        ],
        price: null,
        savedAmount: null,
        tier: null,
        link: null,
        tags: ['mechanical'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 'w_1',
        kind: 'to_buy',
        category: 'to_buy',
        subgroup: null,
        title: 'Mechanical keyboard switches',
        notes: 'Tactile silent set for late-night work.',
        status: 'todo',
        priority: 'medium',
        dueAt: null,
        repeat: 'none',
        steps: [],
        price: 3500,
        savedAmount: 2000,
        tier: 'want',
        link: null,
        tags: ['desk'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 'w_2',
        kind: 'to_buy',
        category: 'to_buy',
        subgroup: null,
        title: 'USB-C GaN 65W charger',
        notes: 'Single travel brick for laptop, iPad & phone.',
        status: 'todo',
        priority: 'high',
        dueAt: null,
        repeat: 'none',
        steps: [],
        price: 2800,
        savedAmount: 1400,
        tier: 'need',
        link: null,
        tags: ['gear'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 'w_3',
        kind: 'to_buy',
        category: 'to_buy',
        subgroup: null,
        title: 'Torque wrench 3/8-inch',
        notes: 'Workshop precision tool.',
        status: 'todo',
        priority: 'medium',
        dueAt: null,
        repeat: 'none',
        steps: [],
        price: 4200,
        savedAmount: 800,
        tier: 'need',
        link: null,
        tags: ['workshop'],
        completedAt: null,
        createdAt: created,
        updatedAt: created,
      },
      {
        id: 'a_1',
        kind: 'task',
        category: 'todo',
        subgroup: null,
        title: 'Set up workspace backup plan',
        notes: 'Verified JSON export structure.',
        status: 'done',
        priority: 'low',
        dueAt: null,
        repeat: 'none',
        steps: [],
        price: null,
        savedAmount: null,
        tier: null,
        link: null,
        tags: ['setup'],
        completedAt: yesterday.toISOString(),
        createdAt: threeDaysAgo.toISOString(),
        updatedAt: yesterday.toISOString(),
      },
    ],
    completionLogs: [
      {
        id: 'cl_1',
        itemId: 'a_1',
        itemTitle: 'Set up workspace backup plan',
        itemKind: 'task',
        category: 'todo',
        completedDate: toDateKey(yesterday),
        completedAt: yesterday.toISOString(),
      },
      {
        id: 'cl_2',
        itemId: 'seed_2',
        itemTitle: 'Morning walk 3km',
        itemKind: 'task',
        category: 'chore',
        completedDate: toDateKey(yesterday),
        completedAt: yesterday.toISOString(),
      },
      {
        id: 'cl_3',
        itemId: 'seed_3',
        itemTitle: 'Cleared inbox & invoices',
        itemKind: 'task',
        category: 'business',
        completedDate: toDateKey(twoDaysAgo),
        completedAt: twoDaysAgo.toISOString(),
      },
      {
        id: 'cl_4',
        itemId: 'seed_4',
        itemTitle: 'Reviewed OS chapter 3',
        itemKind: 'task',
        category: 'education',
        completedDate: toDateKey(threeDaysAgo),
        completedAt: threeDaysAgo.toISOString(),
      },
      {
        id: 'cl_5',
        itemId: 'seed_5',
        itemTitle: 'Cleaned studio desk',
        itemKind: 'task',
        category: 'chore',
        completedDate: today,
        completedAt: now.toISOString(),
      },
    ],
    journalEntries: {
      [today]: {
        date: today,
        text: 'Focused on organizing today’s priorities. Keeping tasks small and ticking off milestones one step at a time.',
        mood: 4,
        tags: ['focus', 'planning'],
        updatedAt: now.toISOString(),
      },
      [toDateKey(yesterday)]: {
        date: toDateKey(yesterday),
        text: 'Solid rhythm in the afternoon. Cleared backup setup and kept evening routine light.',
        mood: 4,
        tags: ['routine'],
        updatedAt: yesterday.toISOString(),
      },
    },
  };
}
