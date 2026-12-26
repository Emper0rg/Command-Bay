import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  computeItemProgress,
  formatDueLabel,
  getDailyQuote,
  isTaskOverdue,
  toDateKey,
} from '../data/seed';
import type {
  CompletionLog,
  ItemKind,
  JournalEntry,
  TrackerItem,
  UserSubgroup,
} from '../types/tracker';
import { TelemetryRing, WeekDotMatrix } from './ChromeAssets';
import { SlidingGlassNav } from './SlidingGlassNav';
import { TaskCheckButton } from './ActionFeedback';

interface SharedCallbacks {
  currencySymbol: string;
  onSelectItem: (item: TrackerItem) => void;
  onToggleTask: (id: string) => void;
  onToggleStep: (itemId: string, stepId: string) => void;
  onAddStep: (itemId: string, title: string) => void;
  onUpdateSavings: (itemId: string, amount: number) => void;
  onMarkBought: (itemId: string) => void;
  onRestoreItem: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onOpenAdd: (kind?: ItemKind) => void;
}

interface HomeViewProps extends SharedCallbacks {
  items: TrackerItem[];
  subgroups: UserSubgroup[];
  forcedMobileTab?: 'tasks' | 'goals' | 'to_buy' | 'skills' | null;
  metrics: {
    tasksPct: number;
    goalsPct: number;
    toBuyPct: number;
    skillsPct: number;
    totalStillToBuy: number;
    weekColumns: { label: string; date: string; count: number; filled: number; isToday: boolean }[];
  };
}

const TaskRow: React.FC<{
  item: TrackerItem;
  onToggle: (id: string) => void;
  onSelect: (item: TrackerItem) => void;
}> = ({ item, onToggle, onSelect }) => {
  const overdue = isTaskOverdue(item);
  const dueText = formatDueLabel(item.dueAt, overdue);

  return (
    <div className="group flex items-center gap-2.5 py-1 text-sm">
      <TaskCheckButton
        completed={item.status === 'done'}
        overdue={overdue}
        size="sm"
        ariaLabel={`Complete ${item.title}`}
        onComplete={() => onToggle(item.id)}
      />
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="flex-1 text-left truncate cursor-pointer flex items-center gap-1.5"
      >
        <span className={overdue ? 'text-[#FF3B3B] font-semibold' : 'text-[#DBEAE5]'}>
          {item.title}
          {dueText ? ` · ${dueText}` : ''}
        </span>
        {item.repeat !== 'none' && (
          <Repeat className="w-3 h-3 text-[#8FA8AD] shrink-0" aria-label={`Repeats ${item.repeat}`} />
        )}
      </button>
    </div>
  );
};

export const DashboardSkeleton: React.FC = () => (
  <div className="flex flex-col gap-3.5" aria-busy="true" aria-label="Loading workspace">
    <div className="flex flex-col xl:flex-row gap-3.5">
      <div className="glass-card px-4 py-4 flex-1 flex items-center justify-around gap-2 min-h-[148px]">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col items-center gap-2">
            <div className="w-[72px] h-[72px] sm:w-[112px] sm:h-[112px] rounded-full border border-[#8FA8AD]/20 skeleton-bar" />
            <div className="w-12 h-2.5 skeleton-bar" />
          </div>
        ))}
      </div>
      <div className="glass-card px-5 py-4 flex flex-col justify-center gap-3 xl:min-w-[260px] min-h-[148px]">
        <div className="w-24 h-4 skeleton-bar" />
        <div className="flex justify-center gap-3.5">
          {[0, 1, 2, 3, 4, 5, 6].map((d) => (
            <div key={d} className="w-2.5 h-24 skeleton-bar" />
          ))}
        </div>
      </div>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
      {[0, 1, 2].map((c) => (
        <div key={c} className="glass-card p-5 space-y-3 min-h-[260px]">
          <div className="w-28 h-5 skeleton-bar" />
          <div className="w-full h-3 skeleton-bar" />
          <div className="w-5/6 h-3 skeleton-bar" />
          <div className="w-4/6 h-3 skeleton-bar" />
        </div>
      ))}
    </div>
  </div>
);

export const HomeView: React.FC<HomeViewProps> = ({
  items,
  subgroups,
  metrics,
  currencySymbol,
  forcedMobileTab = null,
  onSelectItem,
  onToggleTask,
  onOpenAdd,
}) => {
  const businessSubgroups = useMemo(
    () => subgroups.filter((s) => s.scope === 'business').map((s) => s.name),
    [subgroups],
  );
  const [selectedBiz, setSelectedBiz] = useState<string>(businessSubgroups[0] ?? '');
  const [mobileTab, setMobileTab] = useState<'tasks' | 'goals' | 'to_buy' | 'skills'>('tasks');

  useEffect(() => {
    if (forcedMobileTab) {
      setMobileTab(forcedMobileTab);
    }
  }, [forcedMobileTab]);

  const activeBiz = businessSubgroups.includes(selectedBiz)
    ? selectedBiz
    : businessSubgroups[0] ?? '';

  const openTasks = useMemo(
    () => items.filter((i) => i.kind === 'task' && i.status !== 'done' && i.status !== 'dropped'),
    [items],
  );

  const chores = openTasks.filter((t) => t.category === 'chore').slice(0, 4);
  const todos = openTasks
    .filter((t) => t.category === 'todo' || t.category === 'education')
    .slice(0, 4);
  const bizTasks = openTasks
    .filter((t) => t.category === 'business' && (!activeBiz || t.subgroup === activeBiz))
    .slice(0, 4);

  const goals = items
    .filter((i) => i.kind === 'goal' && i.status !== 'done' && i.status !== 'dropped')
    .slice(0, 4);

  const skills = items
    .filter((i) => i.kind === 'skill' && i.status !== 'done' && i.status !== 'dropped')
    .slice(0, 4);

  const toBuyItems = items.filter((i) => i.kind === 'to_buy' && i.status === 'todo').slice(0, 4);

  const tasksCard = (
    <div data-tour="tasks-card" className="glass-card p-4 sm:p-5 flex flex-col gap-2.5 h-full">
      <div className="flex items-center justify-between">
        <h2 className="font-doto text-xl text-[#DBEAE5] m-0">TASKS</h2>
        <button
          type="button"
          onClick={() => onOpenAdd('task')}
          className="text-xs text-[#8FA8AD] hover:text-[#DBEAE5] cursor-pointer"
        >
          + Task
        </button>
      </div>

      <div className="font-doto text-xs text-[#8FA8AD] mt-1">CHORES</div>
      {chores.length ? (
        chores.map((t) => (
          <TaskRow key={t.id} item={t} onToggle={onToggleTask} onSelect={onSelectItem} />
        ))
      ) : (
        <p className="text-xs text-[#8FA8AD]/70">All chores cleared</p>
      )}

      <div className="font-doto text-xs text-[#8FA8AD] mt-2">TO-DO</div>
      {todos.length ? (
        todos.map((t) => (
          <TaskRow key={t.id} item={t} onToggle={onToggleTask} onSelect={onSelectItem} />
        ))
      ) : (
        <p className="text-xs text-[#8FA8AD]/70">Nothing due</p>
      )}

      <div className="font-doto text-xs text-[#8FA8AD] mt-2">BUSINESS</div>
      {businessSubgroups.length > 0 && (
        <div className="flex flex-wrap gap-1.5 my-0.5">
          {businessSubgroups.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setSelectedBiz(name)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                activeBiz === name ? 'chrome-pill-active' : 'chrome-pill-idle'
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {bizTasks.length ? (
        bizTasks.map((t) => (
          <TaskRow key={t.id} item={t} onToggle={onToggleTask} onSelect={onSelectItem} />
        ))
      ) : (
        <p className="text-xs text-[#8FA8AD]/70">No open tasks in {activeBiz || 'Business'}</p>
      )}
    </div>
  );

  const goalsCard = (
    <div className="glass-card p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-doto text-xl text-[#DBEAE5] m-0">GOALS</h2>
        <button
          type="button"
          onClick={() => onOpenAdd('goal')}
          className="text-xs text-[#8FA8AD] hover:text-[#DBEAE5] cursor-pointer"
        >
          + Goal
        </button>
      </div>
      {goals.length ? (
        goals.map((g) => {
          const pct = computeItemProgress(g);
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => onSelectItem(g)}
              className="w-full text-left flex flex-col gap-1.5 cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-[#DBEAE5] group-hover:underline truncate">{g.title}</span>
                <span className="font-doto text-sm text-[#DBEAE5] shrink-0 tabular-nums">{pct}%</span>
              </div>
              <div className="dot-track w-full">
                <div className="dot-fill-synapse transition-all" style={{ width: `${pct}%` }} />
              </div>
            </button>
          );
        })
      ) : (
        <p className="text-xs text-[#8FA8AD]/70">No active goals yet.</p>
      )}
    </div>
  );

  const skillsCard = (
    <div className="glass-card p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-doto text-xl text-[#DBEAE5] m-0">SKILLS &amp; HOBBIES</h2>
        <button
          type="button"
          onClick={() => onOpenAdd('skill')}
          className="text-xs text-[#8FA8AD] hover:text-[#DBEAE5] cursor-pointer"
        >
          + Skill
        </button>
      </div>
      {skills.length ? (
        skills.map((s) => {
          const pct = computeItemProgress(s);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectItem(s)}
              className="w-full text-left flex flex-col gap-1.5 cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-[#DBEAE5] group-hover:underline truncate">{s.title}</span>
                <span className="font-doto text-sm text-[#DBEAE5] shrink-0 tabular-nums">{pct}%</span>
              </div>
              <div className="dot-track w-full">
                <div className="dot-fill-cryo transition-all" style={{ width: `${pct}%` }} />
              </div>
            </button>
          );
        })
      ) : (
        <p className="text-xs text-[#8FA8AD]/70">No skills tracked yet.</p>
      )}
    </div>
  );

  const toBuyCard = (
    <div className="glass-card p-4 sm:p-5 flex flex-col gap-2 h-full">
      <div className="flex items-center justify-between mb-1">
        <h2 className="font-doto text-xl text-[#DBEAE5] m-0">TO-BUY</h2>
        <button
          type="button"
          onClick={() => onOpenAdd('to_buy')}
          className="text-xs text-[#8FA8AD] hover:text-[#DBEAE5] cursor-pointer"
        >
          + To-buy
        </button>
      </div>
      <div className="flex-1">
        {toBuyItems.length ? (
          toBuyItems.map((w) => {
            const pct = computeItemProgress(w);
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => onSelectItem(w)}
                className="w-full flex items-center justify-between gap-2 py-2.5 border-b border-dotted border-[#8FA8AD]/35 text-sm text-left hover:bg-[#3D616D]/15 px-1 rounded cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[#DBEAE5] truncate">{w.title}</div>
                  <div className="text-[11px] text-[#8FA8AD]">
                    Saved {currencySymbol}
                    {(w.savedAmount ?? 0).toLocaleString()} ({pct}%)
                  </div>
                </div>
                <span className="font-doto text-base text-[#DBEAE5] shrink-0">
                  {currencySymbol} {(w.price ?? 0).toLocaleString()}
                </span>
              </button>
            );
          })
        ) : (
          <p className="text-xs text-[#8FA8AD]/70 py-2">Wishlist clear.</p>
        )}
      </div>
      <div className="flex items-center justify-between pt-2 text-sm">
        <span className="text-[#8FA8AD]">Total still to buy</span>
        <span className="font-doto text-base text-[#DBEAE5]">
          {currencySymbol} {metrics.totalStillToBuy.toLocaleString()}
        </span>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3.5">
      {/* Top Row: Rings + THIS WEEK */}
      <div data-tour="telemetry-rings" className="flex flex-col xl:flex-row gap-3.5">
        <div className="glass-card anim-rise anim-delay-1 px-2 py-3 sm:px-4 sm:py-4 flex-1 flex items-center justify-around gap-1">
          <div className="sm:hidden flex items-center justify-around w-full gap-1">
            <TelemetryRing label="Tasks" percent={metrics.tasksPct} accent="cryo" size="sm" />
            <TelemetryRing label="Goals" percent={metrics.goalsPct} accent="synapse" size="sm" />
            <TelemetryRing label="To-buy saved" percent={metrics.toBuyPct} accent="mist" size="sm" />
            <TelemetryRing label="Skills" percent={metrics.skillsPct} accent="steel" size="sm" />
          </div>
          <div className="hidden sm:flex items-center justify-around w-full gap-2">
            <TelemetryRing label="Tasks" percent={metrics.tasksPct} accent="cryo" size="md" />
            <TelemetryRing label="Goals" percent={metrics.goalsPct} accent="synapse" size="md" />
            <TelemetryRing label="To-buy saved" percent={metrics.toBuyPct} accent="mist" size="md" />
            <TelemetryRing label="Skills" percent={metrics.skillsPct} accent="steel" size="md" />
          </div>
        </div>

        <div className="glass-card anim-rise anim-delay-2 px-5 py-4 flex flex-col justify-center gap-2.5 xl:min-w-[260px]">
          <h2 className="font-doto text-xl text-[#DBEAE5] m-0">THIS WEEK</h2>
          <WeekDotMatrix columns={metrics.weekColumns} />
        </div>
      </div>

      {/* Mobile (<700px / sm) Sliding Glass Switcher Pills + Single Active Card */}
      <div className="md:hidden flex flex-col gap-3 anim-rise anim-delay-3">
        <SlidingGlassNav
          items={[
            { id: 'tasks', label: 'Tasks' },
            { id: 'goals', label: 'Goals' },
            { id: 'to_buy', label: 'To-buy' },
            { id: 'skills', label: 'Skills' },
          ]}
          activeId={mobileTab}
          onChange={setMobileTab}
          ariaLabel="Dashboard sections"
          size="sm"
          fullWidth
        />
        <div key={mobileTab} className="anim-view-in">
          {mobileTab === 'tasks' && tasksCard}
          {mobileTab === 'goals' && goalsCard}
          {mobileTab === 'to_buy' && toBuyCard}
          {mobileTab === 'skills' && skillsCard}
        </div>
      </div>

      {/* Tablet (iPad 700..1199px) & Laptop (>=1200px) Layout */}
      <div className="hidden md:grid md:grid-cols-2 xl:grid-cols-3 gap-3.5 items-stretch">
        <div className="anim-rise anim-delay-2">{tasksCard}</div>
        <div className="flex flex-col gap-3.5 anim-rise anim-delay-3">
          <div className="flex-1">{goalsCard}</div>
          <div className="flex-1">{skillsCard}</div>
        </div>
        <div className="md:col-span-2 xl:col-span-1 anim-rise anim-delay-4">{toBuyCard}</div>
      </div>
    </div>
  );
};

/* ---------------- TASKS SECTION ---------------- */
export const TasksView: React.FC<{
  items: TrackerItem[];
  subgroups: UserSubgroup[];
  onToggleTask: (id: string) => void;
  onSelectItem: (item: TrackerItem) => void;
  onOpenAdd: (kind?: ItemKind) => void;
}> = ({ items, subgroups, onToggleTask, onSelectItem, onOpenAdd }) => {
  const [catFilter, setCatFilter] = useState<'all' | 'chore' | 'todo' | 'education' | 'business'>(
    'all',
  );
  const [subFilter, setSubFilter] = useState<string>('all');

  const openTasks = items.filter(
    (i) => i.kind === 'task' && i.status !== 'done' && i.status !== 'dropped',
  );

  const visibleSubgroups = useMemo(() => {
    if (catFilter === 'business' || catFilter === 'education') {
      return subgroups.filter((s) => s.scope === catFilter).map((s) => s.name);
    }
    return [];
  }, [catFilter, subgroups]);

  const filtered = openTasks
    .filter((t) => (catFilter === 'all' ? true : t.category === catFilter))
    .filter((t) => (subFilter === 'all' ? true : t.subgroup === subFilter))
    .sort((a, b) => Number(isTaskOverdue(b)) - Number(isTaskOverdue(a)));

  return (
    <div className="glass-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-doto text-2xl text-[#DBEAE5] m-0">TASKS</h2>
          <p className="text-xs text-[#8FA8AD]">
            Ticked tasks move to Archive. Repeating chores reschedule automatically. Overdue tasks turn red.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenAdd('task')}
          className="chrome-add-btn px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Task
        </button>
      </div>

      <SlidingGlassNav
        items={[
          { id: 'all', label: 'All' },
          { id: 'chore', label: 'Chores' },
          { id: 'todo', label: 'To-do' },
          { id: 'education', label: 'Study' },
          { id: 'business', label: 'Business' },
        ]}
        activeId={catFilter}
        onChange={(id) => {
          setCatFilter(id);
          setSubFilter('all');
        }}
        ariaLabel="Task category filter"
        size="sm"
        className="flex-wrap"
      />

      {visibleSubgroups.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubFilter('all')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
              subFilter === 'all' ? 'chrome-pill-active' : 'chrome-pill-idle'
            }`}
          >
            All groups
          </button>
          {visibleSubgroups.map((sg) => (
            <button
              key={sg}
              type="button"
              onClick={() => setSubFilter(sg)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                subFilter === sg ? 'chrome-pill-active' : 'chrome-pill-idle'
              }`}
            >
              {sg}
            </button>
          ))}
        </div>
      )}

      <div className="divide-y divide-[#8FA8AD]/15">
        {filtered.length ? (
          filtered.map((t) => {
            const overdue = isTaskOverdue(t);
            const dueText = formatDueLabel(t.dueAt, overdue);
            return (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 py-3 hover:bg-[#162329]/35 px-2 rounded-xl"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <TaskCheckButton
                    completed={t.status === 'done'}
                    overdue={overdue}
                    size="md"
                    ariaLabel={`Complete ${t.title}`}
                    onComplete={() => onToggleTask(t.id)}
                  />
                  <button
                    type="button"
                    onClick={() => onSelectItem(t)}
                    className="text-left min-w-0 cursor-pointer"
                  >
                    <div
                      className={`text-sm font-medium truncate ${
                        overdue ? 'text-[#FF3B3B] font-semibold' : 'text-[#DBEAE5]'
                      }`}
                    >
                      {t.title}
                    </div>
                    <div className="text-[11px] text-[#8FA8AD] flex flex-wrap gap-2">
                      <span className="uppercase">{t.category}</span>
                      {t.subgroup && <span>· {t.subgroup}</span>}
                      {dueText && (
                        <span className={overdue ? 'text-[#FF3B3B] font-semibold' : ''}>
                          · {dueText}
                        </span>
                      )}
                      {t.repeat !== 'none' && <span>· repeats {t.repeat}</span>}
                    </div>
                  </button>
                </div>
                <span className="text-[10px] font-doto uppercase px-2 py-0.5 rounded-full border border-[#8FA8AD]/25 text-[#8FA8AD]">
                  {t.priority}
                </span>
              </div>
            );
          })
        ) : (
          <p className="text-sm text-[#8FA8AD] py-6 text-center">No open tasks in this view.</p>
        )}
      </div>
    </div>
  );
};

/* ---------------- GOALS & SKILLS SECTION ---------------- */
export const MilestoneCardsView: React.FC<{
  kind: 'goal' | 'skill';
  items: TrackerItem[];
  onToggleStep: (itemId: string, stepId: string) => void;
  onAddStep: (itemId: string, title: string) => void;
  onSelectItem: (item: TrackerItem) => void;
  onOpenAdd: (kind?: ItemKind) => void;
}> = ({ kind, items, onToggleStep, onAddStep, onSelectItem, onOpenAdd }) => {
  const [draftSteps, setDraftSteps] = useState<Record<string, string>>({});
  const [addedStepId, setAddedStepId] = useState<string | null>(null);
  const stepTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (stepTimerRef.current) window.clearTimeout(stepTimerRef.current);
    };
  }, []);

  const flashAddedStep = (itemId: string) => {
    setAddedStepId(itemId);
    if (stepTimerRef.current) window.clearTimeout(stepTimerRef.current);
    stepTimerRef.current = window.setTimeout(() => setAddedStepId(null), 700);
  };

  const active = items.filter(
    (i) => i.kind === kind && i.status !== 'dropped',
  );

  return (
    <div className="space-y-4">
      <div data-tour="goals-tour" className="glass-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-doto text-2xl text-[#DBEAE5] m-0">
            {kind === 'goal' ? 'GOALS' : 'SKILLS & HOBBIES'}
          </h2>
          <p className="text-xs text-[#8FA8AD]">
            Progress updates automatically as you tick off milestones or steps.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenAdd(kind)}
          className="chrome-add-btn px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add {kind === 'goal' ? 'Goal' : 'Skill'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {active.map((item) => {
          const pct = computeItemProgress(item);
          return (
            <div key={item.id} className="glass-card p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="text-left cursor-pointer"
                >
                  {item.subgroup && (
                    <span className="font-doto text-[11px] text-[#8FA8AD] uppercase block mb-0.5">
                      {item.subgroup}
                    </span>
                  )}
                  <h3 className="text-base font-bold text-[#DBEAE5] m-0 hover:underline">
                    {item.title}
                  </h3>
                  {item.why && <p className="text-xs text-[#8FA8AD] mt-1">{item.why}</p>}
                </button>
                <span className="font-doto text-lg text-[#DBEAE5] shrink-0 tabular-nums">{pct}%</span>
              </div>

              <div className="dot-track w-full">
                <div
                  className={kind === 'goal' ? 'dot-fill-synapse' : 'dot-fill-cryo'}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="space-y-1.5">
                {item.steps.map((step) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => onToggleStep(item.id, step.id)}
                    className="w-full flex items-center gap-2.5 text-left py-1.5 px-2.5 rounded-xl bg-[#010101]/45 border border-[#8FA8AD]/15 hover:border-[#DBEAE5]/35 cursor-pointer"
                  >
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all duration-300 ${
                        step.done
                          ? 'bg-[#FFD23F]/15 border-[#FFD23F] text-[#FFD23F] rotate-[360deg] shadow-[0_0_8px_rgba(255,210,63,0.45)]'
                          : 'border-[#8FA8AD]'
                      }`}
                    >
                      {step.done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </span>
                    <span
                      className={`text-xs transition-colors ${
                        step.done ? 'line-through text-[#8FA8AD]' : 'text-[#DBEAE5]'
                      }`}
                    >
                      {step.title}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex gap-2 mt-auto pt-1">
                <input
                  value={draftSteps[item.id] ?? ''}
                  onChange={(e) =>
                    setDraftSteps((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const draft = (draftSteps[item.id] ?? '').trim();
                      if (!draft) return;
                      onAddStep(item.id, draft);
                      setDraftSteps((prev) => ({ ...prev, [item.id]: '' }));
                      flashAddedStep(item.id);
                    }
                  }}
                  placeholder="Add milestone or step..."
                  className="flex-1 rounded-full bg-[#010101]/65 border border-[#8FA8AD]/25 px-3 py-1.5 text-xs text-[#DBEAE5]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const draft = (draftSteps[item.id] ?? '').trim();
                    if (!draft) return;
                    onAddStep(item.id, draft);
                    setDraftSteps((prev) => ({ ...prev, [item.id]: '' }));
                    flashAddedStep(item.id);
                  }}
                  className={`chrome-surface-btn px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    addedStepId === item.id ? 'btn-saved-flash' : ''
                  }`}
                >
                  {addedStepId === item.id ? (
                    <>
                      <Check className="w-3 h-3 stroke-[3]" />
                      Added
                    </>
                  ) : (
                    '+ Step'
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ---------------- TO-BUY SECTION ---------------- */
export const ToBuyView: React.FC<{
  items: TrackerItem[];
  currencySymbol: string;
  totalStillToBuy: number;
  onUpdateSavings: (id: string, amount: number) => void;
  onMarkBought: (id: string) => void;
  onSelectItem: (item: TrackerItem) => void;
  onOpenAdd: (kind?: ItemKind) => void;
}> = ({
  items,
  currencySymbol,
  totalStillToBuy,
  onUpdateSavings,
  onMarkBought,
  onSelectItem,
  onOpenAdd,
}) => {
  const [filter, setFilter] = useState<'all' | 'need' | 'want'>('all');
  const [savedItemId, setSavedItemId] = useState<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const flashSaved = (itemId: string) => {
    setSavedItemId(itemId);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSavedItemId(null), 700);
  };

  const active = items
    .filter((i) => i.kind === 'to_buy' && i.status === 'todo')
    .filter((i) => (filter === 'all' ? true : i.tier === filter));

  return (
    <div className="space-y-4">
      <div data-tour="tobuy-tour" className="glass-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-doto text-2xl text-[#DBEAE5] m-0">TO-BUY</h2>
          <p className="text-xs text-[#8FA8AD]">
            Log how much you’ve saved. Marking an item Bought moves it to Archive.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="font-doto text-sm text-[#DBEAE5] px-3 py-1.5 rounded-full glass-card-subtle">
            Still to buy: {currencySymbol} {totalStillToBuy.toLocaleString()}
          </div>
          <button
            type="button"
            onClick={() => onOpenAdd('to_buy')}
            className="chrome-add-btn px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add To-buy
          </button>
        </div>
      </div>

      <SlidingGlassNav
        items={[
          { id: 'all', label: 'All' },
          { id: 'need', label: 'Need' },
          { id: 'want', label: 'Want' },
        ]}
        activeId={filter}
        onChange={setFilter}
        ariaLabel="To-buy tier filter"
        size="sm"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {active.map((item) => {
          const pct = computeItemProgress(item);
          const price = item.price ?? 0;
          const saved = item.savedAmount ?? 0;
          return (
            <div key={item.id} className="glass-card p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="text-left cursor-pointer"
                >
                  <span className="font-doto text-[10px] uppercase text-[#8FA8AD]">
                    {item.tier ?? 'want'}
                  </span>
                  <h3 className="text-base font-bold text-[#DBEAE5] m-0 hover:underline">
                    {item.title}
                  </h3>
                </button>
                <span className="font-doto text-base text-[#DBEAE5]">
                  {currencySymbol} {price.toLocaleString()}
                </span>
              </div>

              <div className="dot-track w-full">
                <div className="dot-fill-cryo" style={{ width: `${pct}%` }} />
              </div>

              <div className="flex items-center justify-between text-xs text-[#8FA8AD]">
                <span>
                  Saved {currencySymbol} {saved.toLocaleString()}
                </span>
                <span className="font-doto text-[#DBEAE5] tabular-nums">{pct}%</span>
              </div>

              <div className="flex items-center justify-between gap-2 mt-auto pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSavings(item.id, saved + 500);
                    flashSaved(item.id);
                  }}
                  className={`chrome-pill-idle px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    savedItemId === item.id ? 'btn-saved-flash' : ''
                  }`}
                >
                  {savedItemId === item.id ? (
                    <>
                      <Check className="w-3 h-3 stroke-[3]" />
                      Saved
                    </>
                  ) : (
                    `+ ${currencySymbol}500`
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onMarkBought(item.id)}
                  className="chrome-pill-active px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Bought
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ---------------- JOURNAL SECTION ---------------- */
export const JournalView: React.FC<{
  entries: Record<string, JournalEntry>;
  completionLogs: CompletionLog[];
  onUpsertEntry: (date: string, patch: Partial<Omit<JournalEntry, 'date' | 'updatedAt'>>) => void;
}> = ({ entries, completionLogs, onUpsertEntry }) => {
  const today = toDateKey(new Date());
  const [selectedDate, setSelectedDate] = useState(today);
  const [tagDraft, setTagDraft] = useState('');

  const dailyQuote = getDailyQuote(selectedDate);
  const entry = entries[selectedDate] ?? {
    date: selectedDate,
    text: '',
    mood: null,
    tags: [],
    updatedAt: '',
  };

  const completedOnDate = useMemo(
    () => completionLogs.filter((l) => l.completedDate === selectedDate),
    [completionLogs, selectedDate],
  );

  const shiftDay = (delta: number) => {
    const d = new Date(`${selectedDate}T12:00:00`);
    d.setDate(d.getDate() + delta);
    setSelectedDate(toDateKey(d));
  };

  const timelineDates = useMemo(() => {
    const keys = new Set<string>([today, ...Object.keys(entries)]);
    completionLogs.forEach((l) => keys.add(l.completedDate));
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [entries, completionLogs, today]);

  const formattedDay = new Date(`${selectedDate}T12:00:00`).toLocaleDateString([], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div data-tour="journal-tour" className="lg:col-span-2 glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-doto text-2xl text-[#DBEAE5] m-0">JOURNAL</h2>
            <p className="font-serif-italic text-xl text-[#DBEAE5]">{formattedDay}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftDay(-1)}
              className="chrome-pill-idle p-2 rounded-full cursor-pointer"
              aria-label="Previous day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="rounded-full bg-[#010101]/65 border border-[#8FA8AD]/30 px-3 py-1.5 text-xs text-[#DBEAE5] [color-scheme:dark]"
            />
            <button
              type="button"
              onClick={() => shiftDay(1)}
              className="chrome-pill-idle p-2 rounded-full cursor-pointer"
              aria-label="Next day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Daily Quote */}
        <div className="glass-card-subtle px-4 py-3 flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-[#8FA8AD] shrink-0 mt-0.5" />
          <div className="text-xs text-[#DBEAE5]/90">
            <span className="font-serif-italic text-base">“{dailyQuote.text}”</span>{' '}
            <span className="text-[#8FA8AD]">— {dailyQuote.author}</span>
          </div>
        </div>

        {/* Mood + Autosave Status */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="font-doto text-xs text-[#8FA8AD] mr-1">MOOD</span>
            {([1, 2, 3, 4, 5] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onUpsertEntry(selectedDate, { mood: m })}
                className={`w-8 h-8 rounded-full text-xs font-doto cursor-pointer ${
                  entry.mood === m ? 'chrome-pill-active' : 'chrome-pill-idle'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <span
            key={entry.updatedAt || 'idle'}
            className="text-[11px] text-[#8FA8AD] inline-flex items-center gap-1.5"
          >
            {entry.updatedAt && (
              <span
                className="w-2 h-2 rounded-full bg-[#5EA3B5] anim-journal-dot"
                aria-hidden="true"
              />
            )}
            {entry.updatedAt
              ? `Autosaved ${new Date(entry.updatedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : 'Autosaves as you type'}
          </span>
        </div>

        <textarea
          rows={8}
          value={entry.text}
          onChange={(e) => onUpsertEntry(selectedDate, { text: e.target.value })}
          placeholder="How was today? Capture wins, thoughts, or lessons..."
          className="w-full rounded-2xl bg-[#010101]/65 border border-[#8FA8AD]/25 p-4 text-sm text-[#DBEAE5] placeholder:text-[#8FA8AD]/45 focus:outline-none focus:border-[#DBEAE5]"
        />

        {/* Tags */}
        <div className="flex flex-wrap items-center gap-2">
          {entry.tags.map((tag) => (
            <span
              key={tag}
              className="px-2.5 py-1 rounded-full text-xs bg-[#3D616D]/35 border border-[#8FA8AD]/25 text-[#DBEAE5] inline-flex items-center gap-1"
            >
              #{tag}
              <button
                type="button"
                onClick={() =>
                  onUpsertEntry(selectedDate, {
                    tags: entry.tags.filter((t) => t !== tag),
                  })
                }
                className="text-[#8FA8AD] hover:text-[#FF3B3B] cursor-pointer"
              >
                ×
              </button>
            </span>
          ))}
          <input
            value={tagDraft}
            onChange={(e) => setTagDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const clean = tagDraft.trim().replace(/^#/, '');
                if (clean && !entry.tags.includes(clean)) {
                  onUpsertEntry(selectedDate, { tags: [...entry.tags, clean] });
                }
                setTagDraft('');
              }
            }}
            placeholder="+ tag (Enter)"
            className="rounded-full bg-[#010101]/60 border border-[#8FA8AD]/20 px-3 py-1 text-xs text-[#DBEAE5] w-32"
          />
        </div>
      </div>

      {/* Right Column: Auto-listed Completions + Timeline */}
      <div className="space-y-4">
        <div className="glass-card p-5">
          <h3 className="font-doto text-base text-[#DBEAE5] m-0 mb-2">
            FINISHED ON {selectedDate === today ? 'TODAY' : selectedDate}
          </h3>
          {completedOnDate.length ? (
            <ul className="space-y-2 m-0 p-0 list-none">
              {completedOnDate.map((log) => (
                <li
                  key={log.id}
                  className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-dotted border-[#8FA8AD]/25"
                >
                  <span className="text-[#DBEAE5] flex items-center gap-1.5 truncate">
                    <Check className="w-3.5 h-3.5 text-[#5EA3B5] shrink-0" />
                    <span className="truncate">{log.itemTitle}</span>
                  </span>
                  <span className="text-[10px] uppercase text-[#8FA8AD] shrink-0">
                    {log.category}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#8FA8AD]">No items logged on this day yet.</p>
          )}
        </div>

        <div className="glass-card p-5">
          <h3 className="font-doto text-base text-[#DBEAE5] m-0 mb-3">TIMELINE</h3>
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
            {timelineDates.map((d) => {
              const e = entries[d];
              const count = completionLogs.filter((l) => l.completedDate === d).length;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDate(d)}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                    selectedDate === d
                      ? 'bg-[#3D616D]/40 border-[#DBEAE5]/45'
                      : 'bg-[#010101]/45 border-[#8FA8AD]/15 hover:border-[#8FA8AD]/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold text-[#DBEAE5]">
                    <span>{d}</span>
                    <span className="text-[11px] text-[#8FA8AD]">{count} done</span>
                  </div>
                  {e?.text && (
                    <p className="text-xs text-[#8FA8AD] truncate mt-1 mb-0">{e.text}</p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- ARCHIVE SECTION ---------------- */
export const ArchiveView: React.FC<{
  items: TrackerItem[];
  onRestoreItem: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onSelectItem: (item: TrackerItem) => void;
}> = ({ items, onRestoreItem, onDeleteItem, onSelectItem }) => {
  const [query, setQuery] = useState('');

  const archived = useMemo(
    () =>
      items
        .filter((i) => i.status === 'done' || i.status === 'bought' || i.status === 'dropped')
        .filter((i) =>
          query.trim()
            ? i.title.toLowerCase().includes(query.trim().toLowerCase()) ||
              i.category.toLowerCase().includes(query.trim().toLowerCase())
            : true,
        )
        .sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt)),
    [items, query],
  );

  return (
    <div className="glass-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-doto text-2xl text-[#DBEAE5] m-0">ARCHIVE</h2>
          <p className="text-xs text-[#8FA8AD]">
            Completed tasks, bought wishlist items, and dropped entries — never lost.
          </p>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#8FA8AD] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search archive..."
            className="rounded-full bg-[#010101]/65 border border-[#8FA8AD]/30 pl-8 pr-3.5 py-1.5 text-xs text-[#DBEAE5]"
          />
        </div>
      </div>

      <div className="divide-y divide-[#8FA8AD]/15">
        {archived.length ? (
          archived.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 px-2 rounded-xl hover:bg-[#162329]/30"
            >
              <button
                type="button"
                onClick={() => onSelectItem(item)}
                className="text-left min-w-0 flex-1 cursor-pointer"
              >
                <div className="text-sm text-[#DBEAE5] font-medium truncate">{item.title}</div>
                <div className="text-[11px] text-[#8FA8AD]">
                  {item.status.toUpperCase()} · {item.category}
                  {item.completedAt
                    ? ` · ${new Date(item.completedAt).toLocaleDateString()}`
                    : ''}
                </div>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRestoreItem(item.id)}
                  className="chrome-pill-idle px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restore
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteItem(item.id)}
                  className="p-1.5 rounded-full text-[#8FA8AD] hover:text-[#FF3B3B] cursor-pointer"
                  aria-label="Delete permanently"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-[#8FA8AD] py-6 text-center">Archive is empty.</p>
        )}
      </div>
    </div>
  );
};
