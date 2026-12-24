export type ItemKind = 'task' | 'goal' | 'to_buy' | 'skill';

export type TaskCategory = 'chore' | 'todo' | 'business' | 'education';

export type ItemStatus = 'todo' | 'doing' | 'done' | 'bought' | 'dropped';

export type Priority = 'low' | 'medium' | 'high';

export type RepeatCycle = 'none' | 'daily' | 'weekly' | 'monthly';

export type ToBuyTier = 'need' | 'want';

export type NavView =
  | 'home'
  | 'tasks'
  | 'goals'
  | 'to_buy'
  | 'skills'
  | 'journal'
  | 'archive';

export interface StepItem {
  id: string;
  title: string;
  done: boolean;
}

export interface TrackerItem {
  id: string;
  kind: ItemKind;
  category: string; // 'chore' | 'todo' | 'business' | 'education' | 'hobby' | 'goal' | 'to_buy' | 'skill'
  subgroup: string | null;
  title: string;
  notes: string;
  why?: string;
  status: ItemStatus;
  priority: Priority;
  dueAt: string | null; // ISO timestamp or YYYY-MM-DDTHH:mm
  repeat: RepeatCycle;
  steps: StepItem[];
  price: number | null;
  savedAmount: number | null;
  tier: ToBuyTier | null;
  link: string | null;
  tags: string[];
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CompletionLog {
  id: string;
  itemId: string;
  itemTitle: string;
  itemKind: ItemKind;
  category: string;
  completedDate: string; // YYYY-MM-DD
  completedAt: string;
}

export interface JournalEntry {
  date: string; // YYYY-MM-DD
  text: string;
  mood: 1 | 2 | 3 | 4 | 5 | null;
  tags: string[];
  updatedAt: string;
}

export interface UserSubgroup {
  id: string;
  scope: 'business' | 'education' | 'hobby';
  name: string;
}

export interface UserProfile {
  id: string;
  displayName: string;
  contact: string; // email or phone
  currencySymbol: string;
}

export interface SyncState {
  status: 'local' | 'synced' | 'syncing' | 'offline' | 'pending';
  pendingCount: number;
  lastSyncedAt: string | null;
  errorMessage?: string | null;
}

export interface TrackerStoreData {
  version: number;
  items: TrackerItem[];
  completionLogs: CompletionLog[];
  journalEntries: Record<string, JournalEntry>;
  subgroups: UserSubgroup[];
  currencySymbol: string;
  onboardingDismissed?: boolean;
}
