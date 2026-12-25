import React, { useEffect, useRef, useState } from 'react';
import { Check, ExternalLink, Plus, RotateCcw, ShoppingBag, Trash2, X } from 'lucide-react';
import { computeItemProgress, isTaskOverdue } from '../data/seed';
import type { TrackerItem } from '../types/tracker';
import { DateTimePicker } from './DateTimePicker';

interface ItemDetailModalProps {
  item: TrackerItem | null;
  currencySymbol: string;
  onClose: () => void;
  onToggleTask: (id: string) => void;
  onToggleStep: (itemId: string, stepId: string) => void;
  onAddStep: (itemId: string, title: string) => void;
  onUpdateSavings: (itemId: string, amount: number) => void;
  onMarkBought: (itemId: string) => void;
  onUpdateItem: (itemId: string, patch: Partial<TrackerItem>) => void;
  onDropItem: (itemId: string) => void;
  onRestoreItem: (itemId: string) => void;
  onDeleteItem: (itemId: string) => void;
}

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({
  item,
  currencySymbol,
  onClose,
  onToggleTask,
  onToggleStep,
  onAddStep,
  onUpdateSavings,
  onMarkBought,
  onUpdateItem,
  onDropItem,
  onRestoreItem,
  onDeleteItem,
}) => {
  const [newStep, setNewStep] = useState('');
  const [saveDelta, setSaveDelta] = useState('');
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const triggerFlash = (key: string) => {
    setSavedKey(key);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setSavedKey(null), 750);
  };

  if (!item) return null;

  const overdue = isTaskOverdue(item);
  const progress = computeItemProgress(item);
  const isArchived = item.status === 'done' || item.status === 'bought' || item.status === 'dropped';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-card anim-modal w-full sm:max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 rounded-t-3xl sm:rounded-[22px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="font-doto text-[11px] uppercase px-2 py-0.5 rounded-full bg-[#3D616D]/40 border border-[#8FA8AD]/30 text-[#DBEAE5]">
                {item.kind === 'to_buy' ? 'TO-BUY' : item.category}
              </span>
              {item.subgroup && (
                <span className="text-[11px] text-[#8FA8AD]">{item.subgroup}</span>
              )}
              {overdue && (
                <span className="text-[11px] font-bold text-[#FF3B3B]">OVERDUE</span>
              )}
            </div>
            <input
              value={item.title}
              onChange={(e) => onUpdateItem(item.id, { title: e.target.value })}
              className="w-full bg-transparent text-lg font-bold text-[#DBEAE5] focus:outline-none border-b border-transparent focus:border-[#8FA8AD]/40 pb-0.5"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="chrome-pill-idle rounded-full p-2 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {item.why && (
          <div className="glass-card-subtle p-3 mb-4 text-xs text-[#DBEAE5]/90">
            <span className="font-doto text-[10px] text-[#8FA8AD] block mb-0.5">WHY IT MATTERS</span>
            {item.why}
          </div>
        )}

        {/* Notes */}
        <div className="mb-4">
          <label className="block font-doto text-[11px] text-[#8FA8AD] mb-1">NOTES</label>
          <textarea
            rows={2}
            value={item.notes}
            onChange={(e) => onUpdateItem(item.id, { notes: e.target.value })}
            placeholder="Add notes..."
            className="w-full rounded-xl bg-[#010101]/65 border border-[#8FA8AD]/25 px-3 py-2 text-sm text-[#DBEAE5] placeholder:text-[#8FA8AD]/45"
          />
        </div>

        {/* Task specific */}
        {item.kind === 'task' && (
          <div className="space-y-3 mb-4">
            <div>
              <label className="block font-doto text-[11px] text-[#8FA8AD] mb-1">
                DUE DATE &amp; TIME
              </label>
              <DateTimePicker
                value={item.dueAt}
                onChange={(next) => onUpdateItem(item.id, { dueAt: next })}
                includeTime
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-doto text-[11px] text-[#8FA8AD] mb-1">REPEAT</label>
                <select
                  value={item.repeat}
                  onChange={(e) =>
                    onUpdateItem(item.id, { repeat: e.target.value as TrackerItem['repeat'] })
                  }
                  className="w-full rounded-xl bg-[#0b1316] border border-[#8FA8AD]/25 px-3 py-2 text-xs text-[#DBEAE5]"
                >
                  <option value="none">One-time</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <div>
                <label className="block font-doto text-[11px] text-[#8FA8AD] mb-1">PRIORITY</label>
                <select
                  value={item.priority}
                  onChange={(e) =>
                    onUpdateItem(item.id, { priority: e.target.value as TrackerItem['priority'] })
                  }
                  className="w-full rounded-xl bg-[#0b1316] border border-[#8FA8AD]/25 px-3 py-2 text-xs text-[#DBEAE5]"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Goal & Skill Milestones */}
        {(item.kind === 'goal' || item.kind === 'skill') && (
          <div className="mb-4">
            <div className="mb-3">
              <label className="block font-doto text-[11px] text-[#8FA8AD] mb-1">
                TARGET DATE
              </label>
              <DateTimePicker
                value={item.dueAt}
                onChange={(next) => onUpdateItem(item.id, { dueAt: next })}
                includeTime={false}
                placeholder="Select target date"
              />
            </div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-doto text-[11px] text-[#8FA8AD]">MILESTONES / STEPS</span>
              <span className="font-doto text-xs text-[#DBEAE5]">{progress}%</span>
            </div>
            <div className="dot-track mb-3">
              <div className="dot-fill-synapse" style={{ width: `${progress}%` }} />
            </div>

            <div className="space-y-1.5 mb-3">
              {item.steps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onToggleStep(item.id, step.id)}
                  className="w-full flex items-center gap-2.5 text-left px-3 py-2 rounded-xl bg-[#010101]/55 border border-[#8FA8AD]/20 hover:border-[#DBEAE5]/40 cursor-pointer"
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
                    className={`text-sm transition-colors ${
                      step.done ? 'line-through text-[#8FA8AD]' : 'text-[#DBEAE5]'
                    }`}
                  >
                    {step.title}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                value={newStep}
                onChange={(e) => setNewStep(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onAddStep(item.id, newStep);
                    setNewStep('');
                  }
                }}
                placeholder="Add milestone or step..."
                className="flex-1 rounded-xl bg-[#010101]/65 border border-[#8FA8AD]/25 px-3 py-1.5 text-xs text-[#DBEAE5]"
              />
              <button
                type="button"
                onClick={() => {
                  onAddStep(item.id, newStep);
                  setNewStep('');
                }}
                className="chrome-surface-btn px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>
        )}

        {/* To-buy Savings */}
        {item.kind === 'to_buy' && (
          <div className="glass-card-subtle p-4 mb-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-doto text-xs text-[#8FA8AD]">SAVED PROGRESS</span>
              <span className="font-doto text-sm text-[#DBEAE5]">
                {currencySymbol}
                {(item.savedAmount ?? 0).toLocaleString()} / {currencySymbol}
                {(item.price ?? 0).toLocaleString()} ({progress}%)
              </span>
            </div>
            <div className="dot-track">
              <div className="dot-fill-cryo" style={{ width: `${progress}%` }} />
            </div>

            <div className="flex flex-wrap gap-2 items-center">
              {[500, 1000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    onUpdateSavings(item.id, (item.savedAmount ?? 0) + amt);
                    triggerFlash(`add-${amt}`);
                  }}
                  className={`chrome-pill-idle px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    savedKey === `add-${amt}` ? 'btn-saved-flash' : ''
                  }`}
                >
                  {savedKey === `add-${amt}` ? (
                    <>
                      <Check className="w-3 h-3 stroke-[3]" />
                      Saved
                    </>
                  ) : (
                    `+${currencySymbol}${amt}`
                  )}
                </button>
              ))}
              <div className="flex flex-1 gap-1.5 min-w-[140px]">
                <input
                  type="number"
                  min="0"
                  value={saveDelta}
                  onChange={(e) => setSaveDelta(e.target.value)}
                  placeholder="Set saved"
                  className="w-full rounded-full bg-[#010101]/70 border border-[#8FA8AD]/30 px-3 py-1.5 text-xs text-[#DBEAE5]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (saveDelta !== '') {
                      onUpdateSavings(item.id, Number(saveDelta));
                      setSaveDelta('');
                      triggerFlash('set');
                    }
                  }}
                  className={`chrome-surface-btn px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    savedKey === 'set' ? 'btn-saved-flash' : ''
                  }`}
                >
                  {savedKey === 'set' ? (
                    <>
                      <Check className="w-3 h-3 stroke-[3]" />
                      Saved
                    </>
                  ) : (
                    'Set'
                  )}
                </button>
              </div>
            </div>

            {item.link && /^https?:\/\//i.test(item.link.trim()) && (
              <a
                href={item.link.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-[#8FA8AD] hover:text-[#DBEAE5]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open product link
              </a>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#8FA8AD]/20">
          <div className="flex gap-2">
            {!isArchived ? (
              <button
                type="button"
                onClick={() => {
                  onDropItem(item.id);
                  onClose();
                }}
                className="chrome-pill-idle px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer"
              >
                Drop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onRestoreItem(item.id);
                  onClose();
                }}
                className="chrome-surface-btn px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onDeleteItem(item.id);
                onClose();
              }}
              className="px-3 py-1.5 rounded-full text-xs font-bold border border-[#FF3B3B]/40 text-[#FF3B3B] hover:bg-[#FF3B3B]/15 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>

          {item.kind === 'task' && !isArchived && (
            <button
              type="button"
              onClick={() => {
                onToggleTask(item.id);
                onClose();
              }}
              className="chrome-pill-active px-4 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              {item.repeat !== 'none' ? 'Complete & Schedule Next' : 'Done → Archive'}
            </button>
          )}

          {item.kind === 'to_buy' && item.status !== 'bought' && (
            <button
              type="button"
              onClick={() => {
                onMarkBought(item.id);
                onClose();
              }}
              className="chrome-pill-active px-4 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Mark Bought → Archive
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
