import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  advanceDueDate,
  computeItemProgress,
  createEmptyStoreData,
  isTaskOverdue,
  stripLegacySeedWorkspace,
  toDateKey,
  uid,
} from '../data/seed';
import {
  clearOutboxSync,
  enqueueOutboxSync,
  hasOutboxPending,
  loadStoreLocal,
  saveStoreLocal,
} from '../lib/idbStore';
import {
  isSupabaseConfigured,
  pullRemoteWorkspace,
  pushRemoteWorkspace,
  supabase,
} from '../lib/supabaseClient';
import type {
  ItemKind,
  JournalEntry,
  Priority,
  RepeatCycle,
  StepItem,
  SyncState,
  ToBuyTier,
  TrackerItem,
  TrackerStoreData,
  UserSubgroup,
} from '../types/tracker';

export interface NewItemInput {
  kind: ItemKind;
  category: string;
  subgroup: string | null;
  title: string;
  notes?: string;
  why?: string;
  priority?: Priority;
  dueAt?: string | null;
  repeat?: RepeatCycle;
  steps?: string[];
  price?: number | null;
  savedAmount?: number | null;
  tier?: ToBuyTier | null;
  link?: string | null;
}

export function useTrackerStore(userId: string | null) {
  const [store, setStore] = useState<TrackerStoreData>(() => createEmptyStoreData());
  const [loaded, setLoaded] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>(() => ({
    status: navigator.onLine ? (userId ? 'syncing' : 'local') : 'offline',
    pendingCount: 0,
    lastSyncedAt: null,
  }));

  const storeRef = useRef(store);
  storeRef.current = store;

  const pushToCloud = useCallback(
    async (nextData: TrackerStoreData) => {
      if (!userId || !isSupabaseConfigured) return;
      if (!navigator.onLine) {
        await enqueueOutboxSync(userId);
        setSyncState((prev) => ({ ...prev, status: 'offline', pendingCount: 1 }));
        return;
      }
      setSyncState((prev) => ({ ...prev, status: 'syncing' }));
      try {
        const syncedAt = await pushRemoteWorkspace(userId, nextData);
        await clearOutboxSync(userId);
        setSyncState({
          status: 'synced',
          pendingCount: 0,
          lastSyncedAt: syncedAt,
          errorMessage: null,
        });
      } catch {
        await enqueueOutboxSync(userId);
        setSyncState((prev) => ({
          ...prev,
          status: 'pending',
          pendingCount: 1,
          errorMessage: 'Cloud sync paused. Changes are saved locally and will retry.',
        }));
      }
    },
    [userId],
  );

  // Initial load from IndexedDB + remote reconciliation
  useEffect(() => {
    let active = true;
    if (!userId) {
      setStore(createEmptyStoreData());
      setLoaded(false);
      setSyncState({
        status: navigator.onLine ? 'local' : 'offline',
        pendingCount: 0,
        lastSyncedAt: null,
      });
      return;
    }

    (async () => {
      const rawLocal = await loadStoreLocal(userId);
      const localCleaned = rawLocal ? stripLegacySeedWorkspace(rawLocal) : null;
      let working = localCleaned ? localCleaned.data : createEmptyStoreData();
      if (!rawLocal || localCleaned?.changed) {
        await saveStoreLocal(userId, working);
      }
      if (!active) return;
      setStore(working);
      setLoaded(true);

      if (isSupabaseConfigured) {
        const pending = await hasOutboxPending(userId);
        if (!navigator.onLine) {
          setSyncState({ status: 'offline', pendingCount: pending ? 1 : 0, lastSyncedAt: null });
          return;
        }
        setSyncState((prev) => ({ ...prev, status: 'syncing' }));
        try {
          if (pending) {
            const syncedAt = await pushRemoteWorkspace(userId, working);
            await clearOutboxSync(userId);
            if (active) {
              setSyncState({ status: 'synced', pendingCount: 0, lastSyncedAt: syncedAt });
            }
          } else {
            const remote = await pullRemoteWorkspace(userId);
            if (remote && active) {
              const remoteCleaned = stripLegacySeedWorkspace(remote.data);
              setStore(remoteCleaned.data);
              await saveStoreLocal(userId, remoteCleaned.data);
              if (remoteCleaned.changed) {
                const syncedAt = await pushRemoteWorkspace(userId, remoteCleaned.data);
                if (active) {
                  setSyncState({ status: 'synced', pendingCount: 0, lastSyncedAt: syncedAt });
                }
              } else {
                setSyncState({ status: 'synced', pendingCount: 0, lastSyncedAt: remote.updatedAt });
              }
            } else if (active) {
              const syncedAt = await pushRemoteWorkspace(userId, working);
              setSyncState({ status: 'synced', pendingCount: 0, lastSyncedAt: syncedAt });
            }
          }
        } catch {
          if (active) {
            setSyncState({ status: 'pending', pendingCount: pending ? 1 : 0, lastSyncedAt: null });
          }
        }
      } else {
        setSyncState({
          status: navigator.onLine ? 'local' : 'offline',
          pendingCount: 0,
          lastSyncedAt: null,
        });
      }
    })();

    return () => {
      active = false;
    };
  }, [userId]);

  // Listen to online/offline & window focus to catch up automatically across devices
  useEffect(() => {
    const handleOnline = async () => {
      if (!userId || !isSupabaseConfigured) {
        setSyncState((prev) => ({ ...prev, status: 'local' }));
        return;
      }
      const pending = await hasOutboxPending(userId);
      if (pending) {
        await pushToCloud(storeRef.current);
      } else {
        try {
          const remote = await pullRemoteWorkspace(userId);
          if (remote) {
            setStore(remote.data);
            await saveStoreLocal(userId, remote.data);
            setSyncState({ status: 'synced', pendingCount: 0, lastSyncedAt: remote.updatedAt });
          }
        } catch {
          // Keep current state
        }
      }
    };

    const handleOffline = () => {
      setSyncState((prev) => ({ ...prev, status: 'offline' }));
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleOnline);
    };
  }, [userId, pushToCloud]);

  // Realtime sync across open devices when Supabase is active
  useEffect(() => {
    if (!userId || !supabase) return;
    const channel = supabase
      .channel(`workspace-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_workspaces',
          filter: `user_id=eq.${userId}`,
        },
        async (payload) => {
          const row = payload.new as { payload?: TrackerStoreData; updated_at?: string } | undefined;
          if (row?.payload) {
            const pending = await hasOutboxPending(userId);
            if (!pending) {
              setStore(row.payload);
              await saveStoreLocal(userId, row.payload);
              setSyncState({
                status: 'synced',
                pendingCount: 0,
                lastSyncedAt: row.updated_at ?? new Date().toISOString(),
              });
            }
          }
        },
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [userId]);

  const commit = useCallback(
    (updater: (prev: TrackerStoreData) => TrackerStoreData) => {
      if (!userId) return;
      setStore((prev) => {
        const next = updater(prev);
        void saveStoreLocal(userId, next);
        void pushToCloud(next);
        return next;
      });
    },
    [userId, pushToCloud],
  );

  // Rule 1: Unified "+ Add"
  const addItem = useCallback(
    (input: NewItemInput) => {
      const nowIso = new Date().toISOString();
      const steps: StepItem[] = (input.steps ?? [])
        .map((s) => s.trim())
        .filter(Boolean)
        .map((title) => ({ id: uid('st'), title, done: false }));

      const cleanSubgroup = input.subgroup?.trim() || null;

      const safeLink =
        input.kind === 'to_buy' &&
        input.link &&
        /^https?:\/\//i.test(input.link.trim())
          ? input.link.trim().slice(0, 500)
          : null;

      const newItem: TrackerItem = {
        id: uid(input.kind),
        kind: input.kind,
        category: input.category,
        subgroup: cleanSubgroup ? cleanSubgroup.slice(0, 60) : null,
        title: input.title.trim().slice(0, 160),
        notes: (input.notes ?? '').trim().slice(0, 2000),
        why: input.why?.trim().slice(0, 500),
        status: input.kind === 'goal' || input.kind === 'skill' ? 'doing' : 'todo',
        priority: input.priority ?? 'medium',
        dueAt: input.dueAt ?? null,
        repeat: input.repeat ?? 'none',
        steps,
        price: input.kind === 'to_buy' ? Math.max(0, Number(input.price) || 0) : null,
        savedAmount:
          input.kind === 'to_buy' ? Math.max(0, Number(input.savedAmount) || 0) : null,
        tier: input.kind === 'to_buy' ? input.tier ?? 'want' : null,
        link: safeLink,
        tags: [],
        completedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      commit((prev) => {
        let nextSubgroups = prev.subgroups;
        if (
          cleanSubgroup &&
          (input.category === 'business' ||
            input.category === 'education' ||
            input.category === 'hobby')
        ) {
          const exists = prev.subgroups.some(
            (s) =>
              s.scope === input.category &&
              s.name.toLowerCase() === cleanSubgroup.toLowerCase(),
          );
          if (!exists) {
            nextSubgroups = [
              ...prev.subgroups,
              { id: uid('sg'), scope: input.category, name: cleanSubgroup },
            ];
          }
        }
        return {
          ...prev,
          subgroups: nextSubgroups,
          items: [newItem, ...prev.items],
        };
      });
      return newItem;
    },
    [commit],
  );

  // Rule 2: Ticked tasks go to Archive; repeating chores come back on next dueAt
  const toggleTask = useCallback(
    (itemId: string) => {
      const now = new Date();
      const nowIso = now.toISOString();
      const dateKey = toDateKey(now);

      commit((prev) => {
        const target = prev.items.find((i) => i.id === itemId);
        if (!target) return prev;

        if (target.status === 'done') {
          // Un-archiving
          return {
            ...prev,
            items: prev.items.map((i) =>
              i.id === itemId
                ? { ...i, status: 'todo', completedAt: null, updatedAt: nowIso }
                : i,
            ),
            completionLogs: prev.completionLogs.filter(
              (l) => !(l.itemId === itemId && l.completedDate === dateKey),
            ),
          };
        }

        const log = {
          id: uid('cl'),
          itemId: target.id,
          itemTitle: target.title,
          itemKind: target.kind,
          category: target.category,
          completedDate: dateKey,
          completedAt: nowIso,
        };

        if (target.repeat !== 'none') {
          const nextDue = advanceDueDate(target.dueAt, target.repeat);
          return {
            ...prev,
            items: prev.items.map((i) =>
              i.id === itemId
                ? { ...i, dueAt: nextDue, status: 'todo', updatedAt: nowIso }
                : i,
            ),
            completionLogs: [log, ...prev.completionLogs],
          };
        }

        return {
          ...prev,
          items: prev.items.map((i) =>
            i.id === itemId
              ? { ...i, status: 'done', completedAt: nowIso, updatedAt: nowIso }
              : i,
          ),
          completionLogs: [log, ...prev.completionLogs],
        };
      });
    },
    [commit],
  );

  // Rule 3: Goals and skills progress moves as milestones/steps are ticked
  const toggleStep = useCallback(
    (itemId: string, stepId: string) => {
      const now = new Date();
      const nowIso = now.toISOString();
      commit((prev) => ({
        ...prev,
        items: prev.items.map((i) => {
          if (i.id !== itemId) return i;
          const nextSteps = i.steps.map((s) =>
            s.id === stepId ? { ...s, done: !s.done } : s,
          );
          const allDone = nextSteps.length > 0 && nextSteps.every((s) => s.done);
          return {
            ...i,
            steps: nextSteps,
            status: allDone ? 'done' : 'doing',
            completedAt: allDone ? nowIso : null,
            updatedAt: nowIso,
          };
        }),
      }));
    },
    [commit],
  );

  const addStep = useCallback(
    (itemId: string, stepTitle: string) => {
      const clean = stepTitle.trim();
      if (!clean) return;
      const nowIso = new Date().toISOString();
      commit((prev) => ({
        ...prev,
        items: prev.items.map((i) =>
          i.id === itemId
            ? {
                ...i,
                status: 'doing',
                completedAt: null,
                steps: [...i.steps, { id: uid('st'), title: clean, done: false }],
                updatedAt: nowIso,
              }
            : i,
        ),
      }));
    },
    [commit],
  );

  // Rule 4: To-buy — log savings & mark Bought to archive
  const updateSavings = useCallback(
    (itemId: string, nextSavedAmount: number) => {
      const nowIso = new Date().toISOString();
      commit((prev) => ({
        ...prev,
        items: prev.items.map((i) =>
          i.id === itemId
            ? {
                ...i,
                savedAmount: Math.max(0, Math.round(nextSavedAmount)),
                updatedAt: nowIso,
              }
            : i,
        ),
      }));
    },
    [commit],
  );

  const markBought = useCallback(
    (itemId: string) => {
      const now = new Date();
      const nowIso = now.toISOString();
      const dateKey = toDateKey(now);

      commit((prev) => {
        const target = prev.items.find((i) => i.id === itemId);
        if (!target) return prev;
        const log = {
          id: uid('cl'),
          itemId: target.id,
          itemTitle: `Bought: ${target.title}`,
          itemKind: target.kind,
          category: target.category,
          completedDate: dateKey,
          completedAt: nowIso,
        };
        return {
          ...prev,
          items: prev.items.map((i) =>
            i.id === itemId
              ? {
                  ...i,
                  status: 'bought',
                  savedAmount: i.price ?? i.savedAmount,
                  completedAt: nowIso,
                  updatedAt: nowIso,
                }
              : i,
          ),
          completionLogs: [log, ...prev.completionLogs],
        };
      });
    },
    [commit],
  );

  const restoreItem = useCallback(
    (itemId: string) => {
      const now = new Date();
      const nowIso = now.toISOString();
      const todayKey = toDateKey(now);
      commit((prev) => ({
        ...prev,
        items: prev.items.map((i) =>
          i.id === itemId
            ? {
                ...i,
                status: i.kind === 'goal' || i.kind === 'skill' ? 'doing' : 'todo',
                completedAt: null,
                updatedAt: nowIso,
              }
            : i,
        ),
        completionLogs: prev.completionLogs.filter(
          (l) => !(l.itemId === itemId && l.completedDate === todayKey),
        ),
      }));
    },
    [commit],
  );

  const dropItem = useCallback(
    (itemId: string) => {
      const nowIso = new Date().toISOString();
      commit((prev) => ({
        ...prev,
        items: prev.items.map((i) =>
          i.id === itemId
            ? { ...i, status: 'dropped', completedAt: nowIso, updatedAt: nowIso }
            : i,
        ),
      }));
    },
    [commit],
  );

  const deleteItem = useCallback(
    (itemId: string) => {
      commit((prev) => ({
        ...prev,
        items: prev.items.filter((i) => i.id !== itemId),
      }));
    },
    [commit],
  );

  const updateItem = useCallback(
    (itemId: string, patch: Partial<TrackerItem>) => {
      const nowIso = new Date().toISOString();
      const safePatch: Partial<TrackerItem> = { ...patch };
      if ('link' in safePatch) {
        safePatch.link =
          typeof safePatch.link === 'string' && /^https?:\/\//i.test(safePatch.link.trim())
            ? safePatch.link.trim().slice(0, 500)
            : null;
      }
      commit((prev) => ({
        ...prev,
        items: prev.items.map((i) =>
          i.id === itemId ? { ...i, ...safePatch, updatedAt: nowIso } : i,
        ),
      }));
    },
    [commit],
  );

  // Rule 5: Journal — one autosaved entry per day
  const upsertJournalEntry = useCallback(
    (date: string, patch: Partial<Omit<JournalEntry, 'date' | 'updatedAt'>>) => {
      const nowIso = new Date().toISOString();
      commit((prev) => {
        const existing = prev.journalEntries[date] ?? {
          date,
          text: '',
          mood: null,
          tags: [],
          updatedAt: nowIso,
        };
        return {
          ...prev,
          journalEntries: {
            ...prev.journalEntries,
            [date]: {
              ...existing,
              ...patch,
              date,
              updatedAt: nowIso,
            },
          },
        };
      });
    },
    [commit],
  );

  const addSubgroup = useCallback(
    (scope: UserSubgroup['scope'], name: string) => {
      const clean = name.trim();
      if (!clean) return;
      commit((prev) => ({
        ...prev,
        subgroups: [...prev.subgroups, { id: uid('sg'), scope, name: clean }],
      }));
    },
    [commit],
  );

  const removeSubgroup = useCallback(
    (subgroupId: string) => {
      commit((prev) => ({
        ...prev,
        subgroups: prev.subgroups.filter((s) => s.id !== subgroupId),
      }));
    },
    [commit],
  );

  const setCurrencySymbol = useCallback(
    (symbol: string) => {
      commit((prev) => ({
        ...prev,
        currencySymbol: symbol || '₹',
      }));
    },
    [commit],
  );

  const dismissOnboarding = useCallback(() => {
    commit((prev) =>
      prev.onboardingDismissed ? prev : { ...prev, onboardingDismissed: true },
    );
  }, [commit]);

  const resetWorkspace = useCallback(() => {
    commit((prev) => ({
      ...createEmptyStoreData(),
      currencySymbol: prev.currencySymbol || '₹',
    }));
  }, [commit]);

  const exportJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(storeRef.current, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `command-bay-backup-${toDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const importJson = useCallback(
    (raw: string) => {
      if (raw.length > 5_000_000) {
        throw new Error('Backup file is too large.');
      }
      const parsed = JSON.parse(raw) as Partial<TrackerStoreData>;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed) ||
        !Array.isArray(parsed.items) ||
        !Array.isArray(parsed.completionLogs ?? []) ||
        typeof (parsed.journalEntries ?? {}) !== 'object' ||
        parsed.journalEntries === null ||
        Array.isArray(parsed.journalEntries)
      ) {
        throw new Error('Invalid backup file format.');
      }
      const sanitizedItems = parsed.items
        .filter((i): i is TrackerItem => Boolean(i && typeof i.id === 'string' && typeof i.title === 'string'))
        .map((i) => ({
          ...i,
          title: i.title.slice(0, 160),
          notes: typeof i.notes === 'string' ? i.notes.slice(0, 2000) : '',
          link:
            typeof i.link === 'string' && /^https?:\/\//i.test(i.link.trim())
              ? i.link.trim().slice(0, 500)
              : null,
        }));
      commit(() => ({
        version: 1,
        items: sanitizedItems,
        completionLogs: Array.isArray(parsed.completionLogs) ? parsed.completionLogs : [],
        journalEntries: parsed.journalEntries ?? {},
        subgroups: Array.isArray(parsed.subgroups) ? parsed.subgroups : [],
        currencySymbol:
          typeof parsed.currencySymbol === 'string' && parsed.currencySymbol.length <= 4
            ? parsed.currencySymbol
            : '₹',
        onboardingDismissed: Boolean(parsed.onboardingDismissed),
      }));
    },
    [commit],
  );

  const retrySync = useCallback(() => {
    void pushToCloud(storeRef.current);
  }, [pushToCloud]);

  // Derived telemetry metrics for the 4 rings + THIS WEEK dot matrix
  const metrics = useMemo(() => {
    const now = new Date();
    const today = toDateKey(now);

    const allTasks = store.items.filter((i) => i.kind === 'task' && i.status !== 'dropped');
    const completedTodayTaskIds = new Set(
      store.completionLogs
        .filter((l) => l.completedDate === today && l.itemKind === 'task')
        .map((l) => l.itemId),
    );
    const doneTasksCount = allTasks.filter((t) =>
      t.repeat === 'none'
        ? t.status === 'done'
        : t.status === 'done' || completedTodayTaskIds.has(t.id),
    ).length;
    const openTasks = allTasks.filter((t) => t.status !== 'done');
    const tasksPct =
      allTasks.length === 0 ? 0 : Math.round((doneTasksCount / allTasks.length) * 100);

    const activeGoals = store.items.filter(
      (i) => i.kind === 'goal' && i.status !== 'dropped',
    );
    const goalsPct =
      activeGoals.length === 0
        ? 0
        : Math.round(
            activeGoals.reduce((acc, g) => acc + computeItemProgress(g), 0) /
              activeGoals.length,
          );

    const activeToBuy = store.items.filter(
      (i) => i.kind === 'to_buy' && i.status === 'todo',
    );
    const totalPrice = activeToBuy.reduce((sum, w) => sum + (w.price ?? 0), 0);
    const totalSaved = activeToBuy.reduce(
      (sum, w) => sum + Math.min(w.price ?? 0, w.savedAmount ?? 0),
      0,
    );
    const toBuyPct = totalPrice === 0 ? 0 : Math.round((totalSaved / totalPrice) * 100);
    const totalStillToBuy = Math.max(0, totalPrice - totalSaved);

    const activeSkills = store.items.filter(
      (i) => i.kind === 'skill' && i.status !== 'dropped',
    );
    const skillsPct =
      activeSkills.length === 0
        ? 0
        : Math.round(
            activeSkills.reduce((acc, s) => acc + computeItemProgress(s), 0) /
              activeSkills.length,
          );

    const overdueCount = openTasks.filter((t) => isTaskOverdue(t, now)).length;

    // Week Mon..Sun dot matrix (each day 0..6 dots)
    const dayOfWeek = (now.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const monday = new Date(now);
    monday.setDate(now.getDate() - dayOfWeek);

    const weekLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const weekColumns = weekLabels.map((label, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const key = toDateKey(d);
      const count = store.completionLogs.filter((l) => l.completedDate === key).length;
      const filled = Math.min(6, count);
      return { label, date: key, count, filled, isToday: key === today };
    });

    return {
      tasksPct,
      goalsPct,
      toBuyPct,
      skillsPct,
      totalPrice,
      totalSaved,
      totalStillToBuy,
      overdueCount,
      weekColumns,
    };
  }, [store]);

  return {
    store,
    loaded,
    syncState,
    metrics,
    addItem,
    toggleTask,
    toggleStep,
    addStep,
    updateSavings,
    markBought,
    restoreItem,
    dropItem,
    deleteItem,
    updateItem,
    upsertJournalEntry,
    addSubgroup,
    removeSubgroup,
    setCurrencySymbol,
    dismissOnboarding,
    resetWorkspace,
    exportJson,
    importJson,
    retrySync,
  };
}
