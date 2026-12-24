import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import type { NewItemInput } from '../state/useTrackerStore';
import { DateTimePicker } from './DateTimePicker';
import { SlidingGlassNav } from './SlidingGlassNav';
import type {
  ItemKind,
  Priority,
  RepeatCycle,
  ToBuyTier,
  UserSubgroup,
} from '../types/tracker';

interface AddModalProps {
  open: boolean;
  defaultKind?: ItemKind;
  subgroups: UserSubgroup[];
  currencySymbol: string;
  onClose: () => void;
  onCreate: (input: NewItemInput) => void;
}

const KIND_LABELS: { id: ItemKind; label: string }[] = [
  { id: 'task', label: 'Task' },
  { id: 'goal', label: 'Goal' },
  { id: 'to_buy', label: 'To-buy' },
  { id: 'skill', label: 'Skill' },
];

export const AddModal: React.FC<AddModalProps> = ({
  open,
  defaultKind = 'task',
  subgroups,
  currencySymbol,
  onClose,
  onCreate,
}) => {
  const [kind, setKind] = useState<ItemKind>(defaultKind);
  const [title, setTitle] = useState('');
  const [taskCategory, setTaskCategory] = useState<'chore' | 'todo' | 'education' | 'business'>('chore');
  const [subgroup, setSubgroup] = useState<string>('');
  const [dueAt, setDueAt] = useState<string | null>(null);
  const [repeat, setRepeat] = useState<RepeatCycle>('none');
  const [priority, setPriority] = useState<Priority>('medium');
  const [why, setWhy] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [price, setPrice] = useState('');
  const [savedAmount, setSavedAmount] = useState('');
  const [tier, setTier] = useState<ToBuyTier>('need');
  const [link, setLink] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (open) {
      setKind(defaultKind);
      setFormError(null);
      setSubmitting(false);
      setSavedFlash(false);
    }
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [open, defaultKind]);

  const availableSubgroups = useMemo(() => {
    if (kind === 'skill') {
      return subgroups.filter((s) => s.scope === 'hobby');
    }
    if (kind === 'task' && (taskCategory === 'business' || taskCategory === 'education')) {
      return subgroups.filter((s) => s.scope === taskCategory);
    }
    return [];
  }, [kind, taskCategory, subgroups]);

  if (!open) return null;

  const resetAndClose = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setTitle('');
    setNotes('');
    setWhy('');
    setStepsText('');
    setPrice('');
    setSavedAmount('');
    setLink('');
    setDueAt(null);
    setRepeat('none');
    setSubgroup('');
    setFormError(null);
    setSubmitting(false);
    setSavedFlash(false);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    if (!title.trim()) {
      setFormError('Please enter a title.');
      return;
    }

    if (kind === 'to_buy') {
      const p = Number(price || 0);
      const s = Number(savedAmount || 0);
      if (Number.isNaN(p) || p < 0 || Number.isNaN(s) || s < 0) {
        setFormError('Price and saved amount must be 0 or greater.');
        return;
      }
      if (link.trim() && !/^https?:\/\//i.test(link.trim())) {
        setFormError('Product link must start with http:// or https://');
        return;
      }
    }

    setSubmitting(true);

    const parsedSteps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const category =
      kind === 'task'
        ? taskCategory
        : kind === 'skill'
          ? 'hobby'
          : kind;

    onCreate({
      kind,
      category,
      subgroup: subgroup.trim() || null,
      title: title.trim(),
      notes,
      why: kind === 'goal' ? why : undefined,
      priority,
      dueAt: dueAt || null,
      repeat: kind === 'task' ? repeat : 'none',
      steps: kind === 'goal' || kind === 'skill' ? parsedSteps : [],
      price: kind === 'to_buy' ? Number(price) || 0 : null,
      savedAmount: kind === 'to_buy' ? Number(savedAmount) || 0 : null,
      tier: kind === 'to_buy' ? tier : null,
      link: kind === 'to_buy' ? link : null,
    });
    setSavedFlash(true);
    closeTimerRef.current = window.setTimeout(() => {
      resetAndClose();
    }, 340);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={resetAndClose}
    >
      <div
        className="glass-card anim-modal w-full sm:max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 rounded-t-3xl sm:rounded-[22px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-doto text-xl text-[#DBEAE5] m-0">+ ADD ITEM</h2>
            <p className="text-xs text-[#8FA8AD] mt-0.5">
              Choose Task, Goal, To-buy, or Skill
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="chrome-pill-idle rounded-full p-2 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Type Selector */}
        <SlidingGlassNav
          items={KIND_LABELS}
          activeId={kind}
          onChange={(nextKind) => {
            setKind(nextKind);
            setSubgroup('');
            setFormError(null);
          }}
          ariaLabel="Item type"
          fullWidth
          className="mb-5"
        />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">TITLE</label>
            <input
              autoFocus
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === 'task'
                  ? 'e.g. Pay internet bill or DBMS lab'
                  : kind === 'goal'
                    ? 'e.g. Launch side project'
                    : kind === 'to_buy'
                      ? 'e.g. Noise-cancelling headphones'
                      : 'e.g. Rust async programming'
              }
              className="w-full rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3.5 py-2.5 text-sm text-[#DBEAE5] placeholder:text-[#8FA8AD]/50 focus:outline-none focus:border-[#DBEAE5]"
            />
          </div>

          {kind === 'task' && (
            <>
              <div>
                <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                  SECTION
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      ['chore', 'Chores'],
                      ['todo', 'To-do'],
                      ['education', 'Study'],
                      ['business', 'Business'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        setTaskCategory(val);
                        setSubgroup('');
                      }}
                      className={`py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        taskCategory === val ? 'chrome-pill-active' : 'chrome-pill-idle'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {(taskCategory === 'business' || taskCategory === 'education') && (
                <div>
                  <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                    SUBGROUP / CATEGORY (OPTIONAL)
                  </label>
                  <input
                    list="task-subgroup-list"
                    value={subgroup}
                    onChange={(e) => setSubgroup(e.target.value)}
                    placeholder={
                      taskCategory === 'business'
                        ? 'e.g. Venture, Client, Ops'
                        : 'e.g. Math, DBMS, Lab'
                    }
                    className="w-full rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3 py-2 text-sm text-[#DBEAE5] placeholder:text-[#8FA8AD]/50"
                  />
                  <datalist id="task-subgroup-list">
                    {availableSubgroups.map((sg) => (
                      <option key={sg.id} value={sg.name} />
                    ))}
                  </datalist>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                    DUE DATE &amp; TIME
                  </label>
                  <DateTimePicker
                    value={dueAt}
                    onChange={setDueAt}
                    includeTime
                    placeholder="Select due date & time"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                    REPEAT
                  </label>
                  <select
                    value={repeat}
                    onChange={(e) => setRepeat(e.target.value as RepeatCycle)}
                    className="w-full rounded-xl bg-[#0b1316] border border-[#8FA8AD]/30 px-3 py-2 text-sm text-[#DBEAE5]"
                  >
                    <option value="none">One-time</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {(kind === 'goal' || kind === 'skill') && (
            <>
              {kind === 'goal' && (
                <div>
                  <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                    WHY IT MATTERS
                  </label>
                  <input
                    value={why}
                    onChange={(e) => setWhy(e.target.value)}
                    placeholder="Motivation or outcome you want"
                    className="w-full rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3.5 py-2 text-sm text-[#DBEAE5] placeholder:text-[#8FA8AD]/50"
                  />
                </div>
              )}

              {kind === 'skill' && (
                <div>
                  <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                    HOBBY / AREA (OPTIONAL)
                  </label>
                  <input
                    list="skill-subgroup-list"
                    value={subgroup}
                    onChange={(e) => setSubgroup(e.target.value)}
                    placeholder="e.g. Coding, Design, Mechanics"
                    className="w-full rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3 py-2 text-sm text-[#DBEAE5] placeholder:text-[#8FA8AD]/50"
                  />
                  <datalist id="skill-subgroup-list">
                    {availableSubgroups.map((sg) => (
                      <option key={sg.id} value={sg.name} />
                    ))}
                  </datalist>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                  MILESTONES / STEPS (ONE PER LINE)
                </label>
                <textarea
                  rows={3}
                  value={stepsText}
                  onChange={(e) => setStepsText(e.target.value)}
                  placeholder={'Step 1: Research & outline\nStep 2: First build\nStep 3: Ship'}
                  className="w-full rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3.5 py-2 text-sm text-[#DBEAE5] placeholder:text-[#8FA8AD]/50"
                />
              </div>

              <div>
                <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                  TARGET DATE
                </label>
                <DateTimePicker
                  value={dueAt}
                  onChange={setDueAt}
                  includeTime={false}
                  placeholder="Select target date"
                />
              </div>
            </>
          )}

          {kind === 'to_buy' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                    PRICE ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="2500"
                    className="w-full rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3 py-2 text-sm text-[#DBEAE5]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                    SAVED SO FAR ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={savedAmount}
                    onChange={(e) => setSavedAmount(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3 py-2 text-sm text-[#DBEAE5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                    TYPE
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['need', 'want'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTier(t)}
                        className={`py-2 rounded-full text-xs font-bold capitalize cursor-pointer ${
                          tier === t ? 'chrome-pill-active' : 'chrome-pill-idle'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                    LINK (OPTIONAL)
                  </label>
                  <input
                    type="url"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3 py-2 text-sm text-[#DBEAE5]"
                  />
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                PRIORITY
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'medium', 'high'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`py-1.5 rounded-full text-xs font-semibold capitalize cursor-pointer ${
                      priority === p ? 'chrome-pill-active' : 'chrome-pill-idle'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-doto text-[#8FA8AD] mb-1.5">
                NOTES
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional context..."
                className="w-full rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3 py-2 text-sm text-[#DBEAE5]"
              />
            </div>
          </div>

          {formError && <p className="text-xs text-[#FF3B3B]">{formError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetAndClose}
              className="chrome-pill-idle px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`chrome-add-btn px-5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-90 ${
                savedFlash ? 'btn-saved-flash' : ''
              }`}
            >
              {savedFlash ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  Saved
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  Save {KIND_LABELS.find((k) => k.id === kind)?.label}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
