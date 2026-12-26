import {
  Component,
  type ErrorInfo,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { User } from '@supabase/supabase-js';
import { Bell, Cloud, CloudOff, HelpCircle, UserCircle2, WifiOff } from 'lucide-react';
import { ActionToast, type ToastNotice } from './components/ActionFeedback';
import { AddModal } from './components/AddModal';
import { AuthModal } from './components/AuthModal';
import { ChromeEmblem } from './components/ChromeAssets';
import { CommandBayIntro } from './components/CommandBayIntro';
import { GuidedTour } from './components/GuidedTour';
import { ItemDetailModal } from './components/ItemDetailModal';
import { LoginPage } from './components/LoginPage';
import { NotificationGuideBanner } from './components/NotificationGuideCard';
import {
  ArchiveView,
  DashboardSkeleton,
  HomeView,
  JournalView,
  MilestoneCardsView,
  TasksView,
  ToBuyView,
} from './components/SectionViews';
import { SlidingGlassNav } from './components/SlidingGlassNav';
import { formatHeaderDate } from './data/seed';
import { loadNotifPromptDismissed, saveNotifPromptDismissed } from './lib/idbStore';
import { getActivePushSubscription, vapidPublicKey } from './lib/pushClient';
import { isSupabaseConfigured, supabase } from './lib/supabaseClient';
import { useTrackerStore } from './state/useTrackerStore';
import type { ItemKind, NavView, TrackerItem } from './types/tracker';

const DESKTOP_NAV: { id: NavView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'goals', label: 'Goals' },
  { id: 'to_buy', label: 'To-buy' },
  { id: 'skills', label: 'Skills' },
  { id: 'journal', label: 'Journal' },
  { id: 'archive', label: 'Archive' },
];

const IPAD_BOTTOM_NAV: { id: NavView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'goals', label: 'Goals' },
  { id: 'to_buy', label: 'To-buy' },
  { id: 'skills', label: 'Skills' },
  { id: 'archive', label: 'Archive' },
];

class IntroErrorBoundary extends Component<
  { onFallback: () => void; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    this.props.onFallback();
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [introDone, setIntroDone] = useState(false);
  const handleIntroComplete = useCallback(() => setIntroDone(true), []);
  const [view, setView] = useState<NavView>(() => {
    if (typeof window === 'undefined') return 'home';
    const param = new URLSearchParams(window.location.search).get('view') as NavView | null;
    const valid: NavView[] = ['home', 'tasks', 'goals', 'to_buy', 'skills', 'journal', 'archive'];
    return param && valid.includes(param) ? param : 'home';
  });
  const [pushActive, setPushActive] = useState(false);
  const [notifBannerDismissed, setNotifBannerDismissed] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('view=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setPushActive(false);
      setNotifBannerDismissed(true);
      return;
    }
    let cancelled = false;
    Promise.all([
      getActivePushSubscription(),
      loadNotifPromptDismissed(user.id),
    ]).then(([sub, dismissed]) => {
      if (!cancelled) {
        setPushActive(Boolean(sub));
        setNotifBannerDismissed(dismissed);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user]);
  const [addOpen, setAddOpen] = useState(false);
  const [addDefaultKind, setAddDefaultKind] = useState<ItemKind>('task');
  const [authOpen, setAuthOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourMobileTab, setTourMobileTab] = useState<
    'tasks' | 'goals' | 'to_buy' | 'skills' | null
  >(null);
  const tourAutoShownForRef = useRef<string | null>(null);

  type MobileTabKey = 'home' | 'journal' | 'archive' | 'more';
  const mobileNavRef = useRef<HTMLElement>(null);
  const mobileBtnRefs = useRef<Record<MobileTabKey, HTMLButtonElement | null>>({
    home: null,
    journal: null,
    archive: null,
    more: null,
  });
  const [mobilePill, setMobilePill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const activeMobileKey: MobileTabKey = moreMenuOpen
    ? 'more'
    : view === 'home' || view === 'journal' || view === 'archive'
      ? view
      : 'more';

  useLayoutEffect(() => {
    const update = () => {
      const btn = mobileBtnRefs.current[activeMobileKey];
      if (!btn || btn.offsetWidth <= 0) return;
      setMobilePill({ left: btn.offsetLeft, width: btn.offsetWidth, ready: true });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [activeMobileKey, user, authReady, introDone]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (!nextUser) {
        setSelectedItemId(null);
        setAddOpen(false);
        setAuthOpen(false);
        setMoreMenuOpen(false);
        setTourOpen(false);
        setTourMobileTab(null);
        tourAutoShownForRef.current = null;
        setView('home');
      }
      setAuthReady(true);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const {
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
  } = useTrackerStore(user?.id ?? null);

  // Auto-open interactive walkthrough once for newly signed-in blank accounts
  useEffect(() => {
    if (!user || !loaded || !introDone) return;
    if (tourAutoShownForRef.current === user.id) return;
    const isFreshAccount =
      !store.onboardingDismissed &&
      store.items.length === 0 &&
      store.completionLogs.length === 0 &&
      Object.keys(store.journalEntries).length === 0;

    if (isFreshAccount) {
      tourAutoShownForRef.current = user.id;
      const t = window.setTimeout(() => setTourOpen(true), 220);
      return () => window.clearTimeout(t);
    }
    tourAutoShownForRef.current = user.id;
  }, [
    user,
    loaded,
    introDone,
    store.onboardingDismissed,
    store.items.length,
    store.completionLogs.length,
    store.journalEntries,
  ]);

  const handleTourNavigate = useCallback(
    (
      nextView: NavView,
      mobileTab?: 'tasks' | 'goals' | 'to_buy' | 'skills',
    ) => {
      setView(nextView);
      setMoreMenuOpen(false);
      setTourMobileTab(mobileTab ?? null);
    },
    [],
  );

  const handleTourClose = useCallback(() => {
    setTourOpen(false);
    setTourMobileTab(null);
    dismissOnboarding();
  }, [dismissOnboarding]);

  const selectedItem: TrackerItem | null =
    store.items.find((i) => i.id === selectedItemId) ?? null;

  const [toast, setToast] = useState<ToastNotice | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showNotice = useCallback((title: string, badge = 'Saved') => {
    toastSeqRef.current += 1;
    setToast({ id: toastSeqRef.current, title, badge });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  const kindDisplayName = (kind: ItemKind) =>
    kind === 'to_buy'
      ? 'To-buy'
      : kind === 'goal'
        ? 'Goal'
        : kind === 'skill'
          ? 'Skill'
          : 'Task';

  const handleAddItem = useCallback(
    (input: Parameters<typeof addItem>[0]) => {
      const created = addItem(input);
      showNotice(`New ${kindDisplayName(input.kind).toLowerCase()} added`, 'Saved');
      return created;
    },
    [addItem, showNotice],
  );

  const handleToggleTask = useCallback(
    (id: string) => {
      const target = store.items.find((i) => i.id === id);
      toggleTask(id);
      if (!target) return;
      if (target.status === 'done') {
        showNotice('Task restored', 'Saved');
      } else if (target.repeat !== 'none') {
        showNotice('Chore done · Next cycle set', 'Saved');
      } else {
        showNotice('Task completed', 'Archived');
      }
    },
    [store.items, toggleTask, showNotice],
  );

  const handleToggleStep = useCallback(
    (itemId: string, stepId: string) => {
      const item = store.items.find((i) => i.id === itemId);
      const step = item?.steps.find((s) => s.id === stepId);
      toggleStep(itemId, stepId);
      showNotice(step?.done ? 'Step unchecked' : 'Step completed', 'Saved');
    },
    [store.items, toggleStep, showNotice],
  );

  const handleAddStep = useCallback(
    (itemId: string, title: string) => {
      if (!title.trim()) return;
      addStep(itemId, title);
      showNotice('Step added', 'Saved');
    },
    [addStep, showNotice],
  );

  const handleUpdateSavings = useCallback(
    (itemId: string, amount: number) => {
      updateSavings(itemId, amount);
      showNotice('Savings updated', 'Saved');
    },
    [updateSavings, showNotice],
  );

  const handleMarkBought = useCallback(
    (itemId: string) => {
      markBought(itemId);
      showNotice('Marked as bought', 'Archived');
    },
    [markBought, showNotice],
  );

  const handleRestoreItem = useCallback(
    (id: string) => {
      const target = store.items.find((i) => i.id === id);
      restoreItem(id);
      showNotice(
        `${target ? kindDisplayName(target.kind) : 'Item'} restored`,
        'Saved',
      );
    },
    [store.items, restoreItem, showNotice],
  );

  const handleDropItem = useCallback(
    (id: string) => {
      dropItem(id);
      showNotice('Moved to Archive', 'Saved');
    },
    [dropItem, showNotice],
  );

  const handleDeleteItem = useCallback(
    (id: string) => {
      deleteItem(id);
      showNotice('Item deleted', 'Removed');
    },
    [deleteItem, showNotice],
  );

  const handleUpdateItem = useCallback(
    (itemId: string, patch: Parameters<typeof updateItem>[1]) => {
      updateItem(itemId, patch);
      showNotice('Changes updated', 'Saved');
    },
    [updateItem, showNotice],
  );

  const handleUpsertJournalEntry = useCallback(
    (date: string, patch: Parameters<typeof upsertJournalEntry>[1]) => {
      upsertJournalEntry(date, patch);
      if ('mood' in patch) {
        showNotice('Mood updated', 'Saved');
      } else if ('tags' in patch) {
        showNotice('Journal tags updated', 'Saved');
      }
    },
    [upsertJournalEntry, showNotice],
  );

  const handleAddSubgroup = useCallback(
    (scope: Parameters<typeof addSubgroup>[0], name: string) => {
      if (!name.trim()) return;
      addSubgroup(scope, name);
      showNotice('Category added', 'Saved');
    },
    [addSubgroup, showNotice],
  );

  const handleRemoveSubgroup = useCallback(
    (id: string) => {
      removeSubgroup(id);
      showNotice('Category removed', 'Saved');
    },
    [removeSubgroup, showNotice],
  );

  const handleSetCurrency = useCallback(
    (symbol: string) => {
      setCurrencySymbol(symbol);
      showNotice('Currency updated', 'Saved');
    },
    [setCurrencySymbol, showNotice],
  );

  const handleExportJson = useCallback(() => {
    exportJson();
    showNotice('Backup exported', 'Saved');
  }, [exportJson, showNotice]);

  const handleImportJson = useCallback(
    (raw: string) => {
      importJson(raw);
      showNotice('Backup imported', 'Saved');
    },
    [importJson, showNotice],
  );

  const handleResetWorkspace = useCallback(() => {
    resetWorkspace();
    showNotice('Workspace cleared', 'Saved');
  }, [resetWorkspace, showNotice]);

  const openAddModal = (kind: ItemKind = 'task') => {
    setAddDefaultKind(kind);
    setAddOpen(true);
  };

  const syncIcon =
    syncState.status === 'offline' ? (
      <WifiOff className="w-3.5 h-3.5 text-[#FF3B3B]" />
    ) : user ? (
      <Cloud className="w-3.5 h-3.5 text-[#5EA3B5]" />
    ) : (
      <CloudOff className="w-3.5 h-3.5 text-[#8FA8AD]" />
    );

  if (!introDone) {
    return (
      <IntroErrorBoundary onFallback={handleIntroComplete}>
        <CommandBayIntro onComplete={handleIntroComplete} />
      </IntroErrorBoundary>
    );
  }

  if (!authReady) {
    return (
      <div className="norvex-canvas flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <ChromeEmblem className="w-12 h-12 animate-pulse" />
          <div className="font-doto text-sm text-[#8FA8AD]">COMMAND BAY</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="norvex-canvas">
      {/* Ambient Glass halftone dot layers */}
      <div className="halftone-tr anim-halftone" />
      <div className="halftone-bl anim-halftone" />
      <div className="halftone-mid anim-halftone" />

      <div className="relative z-10 max-w-[1360px] mx-auto min-h-[100dvh] flex flex-col px-3.5 sm:px-5 pt-4 pb-24 xl:pb-6 gap-3.5">
        {/* HEADER */}
        <header className="flex items-center gap-2 anim-rise">
          <button
            type="button"
            onClick={() => setView('home')}
            className="flex items-center gap-2.5 flex-1 text-left cursor-pointer min-w-0"
          >
            <ChromeEmblem className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 anim-emblem" />
            <div className="min-w-0">
              <div className="text-[21px] sm:text-[30px] leading-none text-[#DBEAE5] truncate">
                <span className="font-doto">COMMAND</span>{' '}
                <span className="font-serif-italic">Bay</span>
              </div>
              <div className="font-doto text-xs sm:text-[13px] text-[#8FA8AD] mt-1">
                {formatHeaderDate(new Date())}
              </div>
            </div>
          </button>

          {/* Laptop (>=1200px / xl) Sliding Glass Nav + Actions */}
          <div className="hidden xl:flex items-center gap-2">
            <SlidingGlassNav
              items={DESKTOP_NAV}
              activeId={view}
              onChange={setView}
              ariaLabel="Primary"
              dataTour="nav-bar"
            />
            <button
              type="button"
              data-tour="add-btn"
              onClick={() => openAddModal('task')}
              className="chrome-add-btn px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              + Add
            </button>
            <button
              type="button"
              data-tour="bell-btn"
              onClick={() => setAuthOpen(true)}
              className="chrome-pill-idle p-2 rounded-full cursor-pointer relative"
              title={pushActive ? 'Task reminders active' : 'Enable task reminders'}
              aria-label="Task reminders"
            >
              <Bell className={`w-4 h-4 ${pushActive ? 'text-[#5EA3B5]' : 'text-[#DBEAE5]'}`} />
              {pushActive && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#5EA3B5]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="chrome-pill-idle p-2 rounded-full cursor-pointer"
              title="How COMMAND Bay works"
              aria-label="Replay app guide"
            >
              <HelpCircle className="w-4 h-4 text-[#8FA8AD]" />
            </button>
            <button
              type="button"
              data-tour="sync-btn"
              onClick={() => setAuthOpen(true)}
              className="chrome-pill-idle px-3 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              title="Account, OTP Sync & Backup"
            >
              {syncIcon}
              <span className="hidden 2xl:inline">
                {user ? 'Synced' : 'Sign in'}
              </span>
            </button>
          </div>

          {/* iPad (700..1199px / md..xl) Compact Top Actions */}
          <div className="hidden md:flex xl:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setView('journal')}
              className={`px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer ${
                view === 'journal' ? 'chrome-pill-active' : 'chrome-pill-idle'
              }`}
            >
              Journal
            </button>
            <button
              type="button"
              data-tour="add-btn"
              onClick={() => openAddModal('task')}
              className="chrome-add-btn px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              + Add
            </button>
            <button
              type="button"
              data-tour="bell-btn"
              onClick={() => setAuthOpen(true)}
              className="chrome-pill-idle p-2 rounded-full cursor-pointer relative"
              title={pushActive ? 'Task reminders active' : 'Enable task reminders'}
              aria-label="Task reminders"
            >
              <Bell className={`w-4 h-4 ${pushActive ? 'text-[#5EA3B5]' : 'text-[#DBEAE5]'}`} />
              {pushActive && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#5EA3B5]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="chrome-pill-idle p-2 rounded-full cursor-pointer"
              title="How COMMAND Bay works"
              aria-label="Replay app guide"
            >
              <HelpCircle className="w-4 h-4 text-[#8FA8AD]" />
            </button>
            <button
              type="button"
              data-tour="sync-btn"
              onClick={() => setAuthOpen(true)}
              className="chrome-pill-idle p-2 rounded-full cursor-pointer"
              aria-label="Account and sync"
            >
              {syncIcon}
            </button>
          </div>

          {/* Mobile (<768px) Reminders / Guide / Sync Pill */}
          <div className="flex md:hidden items-center gap-1.5">
            <button
              type="button"
              data-tour="bell-btn"
              onClick={() => setAuthOpen(true)}
              className="chrome-pill-idle p-2 rounded-full cursor-pointer relative"
              title={pushActive ? 'Task reminders active' : 'Enable task reminders'}
              aria-label="Task reminders"
            >
              <Bell className={`w-3.5 h-3.5 ${pushActive ? 'text-[#5EA3B5]' : 'text-[#DBEAE5]'}`} />
              {pushActive && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#5EA3B5]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="chrome-pill-idle p-2 rounded-full cursor-pointer"
              aria-label="Replay app guide"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#8FA8AD]" />
            </button>
            <button
              type="button"
              data-tour="sync-btn"
              onClick={() => setAuthOpen(true)}
              className="chrome-pill-idle px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {syncIcon}
              <UserCircle2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* STATUS / OFFLINE / ERROR STRIP */}
        {(syncState.status === 'offline' || syncState.errorMessage) && (
          <div className="glass-card-subtle px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#8FA8AD]">
              {syncState.status === 'offline'
                ? 'Offline mode — changes are stored locally and will sync when back online.'
                : syncState.errorMessage}
            </span>
            {syncState.errorMessage && (
              <button
                type="button"
                onClick={retrySync}
                className="chrome-pill-idle px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer"
              >
                Retry sync
              </button>
            )}
          </div>
        )}

        {/* DEDICATED PER-DEVICE NOTIFICATION SETUP GUIDE */}
        {loaded &&
          user &&
          !tourOpen &&
          !pushActive &&
          !notifBannerDismissed &&
          Boolean(vapidPublicKey) && (
            <NotificationGuideBanner
              userId={user.id}
              onEnabled={() => {
                setPushActive(true);
                showNotice('Task reminders enabled', 'Saved');
              }}
              onDismiss={() => {
                setNotifBannerDismissed(true);
                void saveNotifPromptDismissed(user.id);
              }}
            />
          )}

        {/* MAIN VIEW */}
        <main key={loaded ? view : 'loading'} className="flex-1 anim-view-in">
          {!loaded ? (
            <DashboardSkeleton />
          ) : (
            <>
              {view === 'home' && (
            <HomeView
              items={store.items}
              subgroups={store.subgroups}
              metrics={metrics}
              currencySymbol={store.currencySymbol}
              forcedMobileTab={tourMobileTab}
              onSelectItem={(item) => setSelectedItemId(item.id)}
              onToggleTask={handleToggleTask}
              onToggleStep={handleToggleStep}
              onAddStep={handleAddStep}
              onUpdateSavings={handleUpdateSavings}
              onMarkBought={handleMarkBought}
              onRestoreItem={handleRestoreItem}
              onDeleteItem={handleDeleteItem}
              onOpenAdd={openAddModal}
            />
          )}

          {view === 'tasks' && (
            <TasksView
              items={store.items}
              subgroups={store.subgroups}
              onToggleTask={handleToggleTask}
              onSelectItem={(item) => setSelectedItemId(item.id)}
              onOpenAdd={openAddModal}
            />
          )}

          {view === 'goals' && (
            <MilestoneCardsView
              kind="goal"
              items={store.items}
              onToggleStep={handleToggleStep}
              onAddStep={handleAddStep}
              onSelectItem={(item) => setSelectedItemId(item.id)}
              onOpenAdd={openAddModal}
            />
          )}

          {view === 'to_buy' && (
            <ToBuyView
              items={store.items}
              currencySymbol={store.currencySymbol}
              totalStillToBuy={metrics.totalStillToBuy}
              onUpdateSavings={handleUpdateSavings}
              onMarkBought={handleMarkBought}
              onSelectItem={(item) => setSelectedItemId(item.id)}
              onOpenAdd={openAddModal}
            />
          )}

          {view === 'skills' && (
            <MilestoneCardsView
              kind="skill"
              items={store.items}
              onToggleStep={handleToggleStep}
              onAddStep={handleAddStep}
              onSelectItem={(item) => setSelectedItemId(item.id)}
              onOpenAdd={openAddModal}
            />
          )}

          {view === 'journal' && (
            <JournalView
              entries={store.journalEntries}
              completionLogs={store.completionLogs}
              onUpsertEntry={handleUpsertJournalEntry}
            />
          )}

          {view === 'archive' && (
            <ArchiveView
              items={store.items}
              onRestoreItem={handleRestoreItem}
              onDeleteItem={handleDeleteItem}
              onSelectItem={(item) => setSelectedItemId(item.id)}
            />
          )}
            </>
          )}
        </main>
      </div>

      {/* iPad Sliding Liquid-Glass Bottom Bar (700..1199px / md..xl) */}
      <SlidingGlassNav
        items={IPAD_BOTTOM_NAV}
        activeId={view}
        onChange={setView}
        ariaLabel="Tablet navigation"
        dataTour="nav-bar"
        className="hidden md:inline-flex xl:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-30"
      />

      {/* Phone (<768px / md) Fixed Frosted Glass Dock with Sliding Highlight */}
      <nav
        ref={mobileNavRef}
        data-tour="nav-bar"
        className="mobile-dock-glass flex md:hidden fixed bottom-0 inset-x-0 z-30 px-1.5 items-center"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        aria-label="Mobile navigation"
      >
        <span
          aria-hidden="true"
          className="mobile-dock-pill"
          style={{
            width: `${mobilePill.width}px`,
            transform: `translate3d(${mobilePill.left}px, 0, 0)`,
            opacity: mobilePill.ready ? 1 : 0,
          }}
        />
        <button
          ref={(el) => {
            mobileBtnRefs.current.home = el;
          }}
          type="button"
          onClick={() => {
            setView('home');
            setMoreMenuOpen(false);
          }}
          className={`relative z-10 flex-1 py-3.5 text-xs font-bold transition-colors cursor-pointer ${
            activeMobileKey === 'home' ? 'text-[#DBEAE5]' : 'text-[#8FA8AD]'
          }`}
        >
          Home
        </button>
        <button
          ref={(el) => {
            mobileBtnRefs.current.journal = el;
          }}
          type="button"
          onClick={() => {
            setView('journal');
            setMoreMenuOpen(false);
          }}
          className={`relative z-10 flex-1 py-3.5 text-xs font-bold transition-colors cursor-pointer ${
            activeMobileKey === 'journal' ? 'text-[#DBEAE5]' : 'text-[#8FA8AD]'
          }`}
        >
          Journal
        </button>
        <div className="relative z-10 px-1 py-1.5 flex items-center justify-center">
          <button
            type="button"
            data-tour="add-btn"
            onClick={() => {
              setMoreMenuOpen(false);
              openAddModal('task');
            }}
            className="chrome-add-btn px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer"
          >
            + Add
          </button>
        </div>
        <button
          ref={(el) => {
            mobileBtnRefs.current.archive = el;
          }}
          type="button"
          onClick={() => {
            setView('archive');
            setMoreMenuOpen(false);
          }}
          className={`relative z-10 flex-1 py-3.5 text-xs font-bold transition-colors cursor-pointer ${
            activeMobileKey === 'archive' ? 'text-[#DBEAE5]' : 'text-[#8FA8AD]'
          }`}
        >
          Archive
        </button>
        <button
          ref={(el) => {
            mobileBtnRefs.current.more = el;
          }}
          type="button"
          onClick={() => setMoreMenuOpen((v) => !v)}
          className={`relative z-10 flex-1 py-3.5 text-xs font-bold transition-colors cursor-pointer ${
            activeMobileKey === 'more' ? 'text-[#DBEAE5]' : 'text-[#8FA8AD]'
          }`}
        >
          More
        </button>
      </nav>

      {/* Phone "More" Drawer */}
      {moreMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-20 bg-black/60 backdrop-blur-[2px]"
          onClick={() => setMoreMenuOpen(false)}
        >
          <div
            className="fixed inset-x-3 z-30"
            style={{ bottom: 'calc(68px + env(safe-area-inset-bottom, 0px))' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="glass-card anim-modal p-4 space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    ['tasks', 'Tasks'],
                    ['goals', 'Goals'],
                    ['to_buy', 'To-buy'],
                    ['skills', 'Skills'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setView(id);
                      setMoreMenuOpen(false);
                    }}
                    className={`w-full min-h-[42px] px-3 rounded-full text-xs font-bold flex items-center justify-center cursor-pointer ${
                      view === id ? 'chrome-pill-active' : 'chrome-pill-idle'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  setAuthOpen(true);
                }}
                className="w-full min-h-[42px] px-3 rounded-full text-xs font-bold chrome-surface-btn flex items-center justify-center cursor-pointer"
              >
                Sync, Email OTP &amp; Backup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <AddModal
        open={addOpen}
        defaultKind={addDefaultKind}
        subgroups={store.subgroups}
        currencySymbol={store.currencySymbol}
        onClose={() => setAddOpen(false)}
        onCreate={handleAddItem}
      />

      <ItemDetailModal
        item={selectedItem}
        currencySymbol={store.currencySymbol}
        onClose={() => setSelectedItemId(null)}
        onToggleTask={handleToggleTask}
        onToggleStep={handleToggleStep}
        onAddStep={handleAddStep}
        onUpdateSavings={handleUpdateSavings}
        onMarkBought={handleMarkBought}
        onUpdateItem={handleUpdateItem}
        onDropItem={handleDropItem}
        onRestoreItem={handleRestoreItem}
        onDeleteItem={handleDeleteItem}
      />

      <AuthModal
        open={authOpen}
        user={user}
        syncState={syncState}
        subgroups={store.subgroups}
        currencySymbol={store.currencySymbol}
        onClose={() => setAuthOpen(false)}
        onAddSubgroup={handleAddSubgroup}
        onRemoveSubgroup={handleRemoveSubgroup}
        onCurrencyChange={handleSetCurrency}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onResetWorkspace={handleResetWorkspace}
        onReplayTour={() => {
          setAuthOpen(false);
          setTourOpen(true);
        }}
        onPushStatusChange={(active) => {
          setPushActive(active);
          showNotice(active ? 'Task reminders enabled' : 'Task reminders disabled', 'Saved');
        }}
      />

      <GuidedTour
        open={tourOpen}
        onNavigateView={handleTourNavigate}
        onClose={handleTourClose}
      />

      <ActionToast toast={toast} />
    </div>
  );
}

export default App;
