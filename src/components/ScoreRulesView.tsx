import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Layers, Minus, Pencil, Plus, RotateCcw, Shield, Trash2 } from 'lucide-react';
import { EA_DURATION, EA_EASE } from '../utils/motion';
import {
  ALL_STARTER_METRICS,
  BoardMetric,
  ScoreBoard,
  ScoringPolicy,
  VALIDATION_LIMITS,
} from '../types';

interface ScoreRulesViewProps {
  board: ScoreBoard | null;
  metrics: BoardMetric[];
  currentAccountId: string | null;
  isAdmin: boolean;
  onRequireLogin: (reason: string) => void;
  onAddMetric: (payload: {
    name: string;
    defaultPoints: number;
    multiplier: number;
    description: string;
  }) => Promise<void>;
  onUpdateMetric: (payload: {
    metricId: string;
    name: string;
    defaultPoints: number;
    multiplier: number;
    description: string;
  }) => Promise<void>;
  onDeleteMetric: (metricId: string) => Promise<void>;
  onApplyRecruitmentPresets: () => Promise<void>;
  onUpdateBoardDetails: (payload: {
    name: string;
    description: string;
    scoringNotes: string;
    scoringPolicy: ScoringPolicy;
    dailyTarget: number;
  }) => Promise<void>;
}

const NEGATIVE_TEMPLATES = [
  {
    name: 'Candidate No-Show',
    defaultPoints: -10,
    description: 'Scheduled candidate did not attend interview without prior notice.',
  },
  {
    name: 'Offer Backout',
    defaultPoints: -20,
    description: 'Candidate declined or dropped out after offer acceptance.',
  },
  {
    name: 'Missed Daily Update',
    defaultPoints: -5,
    description: 'Missed end-of-day pipeline or candidate status update.',
  },
];

export const ScoreRulesView: React.FC<ScoreRulesViewProps> = ({
  board,
  metrics,
  currentAccountId,
  isAdmin,
  onRequireLogin,
  onAddMetric,
  onUpdateMetric,
  onDeleteMetric,
  onApplyRecruitmentPresets,
  onUpdateBoardDetails,
}) => {
  const isSignedIn = Boolean(currentAccountId);
  const canManageRules = isSignedIn && isAdmin;
  const formRef = useRef<HTMLFormElement>(null);
  const presetsTimerRef = useRef<number | null>(null);
  const notesTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (presetsTimerRef.current !== null) {
        window.clearTimeout(presetsTimerRef.current);
      }
      if (notesTimerRef.current !== null) {
        window.clearTimeout(notesTimerRef.current);
      }
    };
  }, []);

  const [boardName, setBoardName] = useState(board?.name || '');
  const [boardDesc, setBoardDesc] = useState(board?.description || '');
  const [scoringNotes, setScoringNotes] = useState(board?.scoringNotes || '');
  const [scoringPolicy, setScoringPolicy] = useState<ScoringPolicy>(
    board?.scoringPolicy || 'cumulative'
  );
  const [dailyTarget, setDailyTarget] = useState<string>(
    String(board?.dailyTarget ?? VALIDATION_LIMITS.DEFAULT_DAILY_TARGET)
  );
  const [dailyTargetError, setDailyTargetError] = useState<string | null>(null);
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);

  const [applyingPresets, setApplyingPresets] = useState(false);
  const [presetsApplied, setPresetsApplied] = useState(false);

  const [editingMetricId, setEditingMetricId] = useState<string | null>(null);
  const [metricName, setMetricName] = useState('');
  const [defaultPoints, setDefaultPoints] = useState('10');
  const [multiplier, setMultiplier] = useState('1');
  const [metricDesc, setMetricDesc] = useState('');
  const [savingMetric, setSavingMetric] = useState(false);
  const [metricError, setMetricError] = useState<string | null>(null);
  const [confirmDeleteMetricId, setConfirmDeleteMetricId] = useState<string | null>(null);
  const [deletingMetricId, setDeletingMetricId] = useState<string | null>(null);
  const [deleteMetricError, setDeleteMetricError] = useState<string | null>(null);

  useEffect(() => {
    if (board) {
      setBoardName(board.name);
      setBoardDesc(board.description);
      setScoringNotes(board.scoringNotes);
      setScoringPolicy(board.scoringPolicy || 'cumulative');
      setDailyTarget(String(board.dailyTarget ?? VALIDATION_LIMITS.DEFAULT_DAILY_TARGET));
    }
  }, [board]);

  const hasAllRecruitmentStages = useMemo(() => {
    return ALL_STARTER_METRICS.every((item) =>
      metrics.some(
        (m) =>
          m.id === item.id ||
          m.name.trim().toLowerCase() === item.name.trim().toLowerCase()
      )
    );
  }, [metrics]);

  const parsedPts = Number(defaultPoints);
  const isNegativeMode = Number.isFinite(parsedPts) && parsedPts < 0;

  const togglePointSign = (makeNegative: boolean) => {
    const absVal = Math.abs(Number.isFinite(parsedPts) && parsedPts !== 0 ? parsedPts : 10);
    setDefaultPoints(String(makeNegative ? -absVal : absVal));
  };

  const handleApplyPresets = async () => {
    if (!isSignedIn) {
      onRequireLogin('Sign in with your Admin account to manage scoring rules.');
      return;
    }
    if (!isAdmin) return;
    setApplyingPresets(true);
    setPresetsApplied(false);
    try {
      await onApplyRecruitmentPresets();
      setPresetsApplied(true);
      if (presetsTimerRef.current !== null) {
        window.clearTimeout(presetsTimerRef.current);
      }
      presetsTimerRef.current = window.setTimeout(() => {
        presetsTimerRef.current = null;
        setPresetsApplied(false);
      }, 2500);
    } finally {
      setApplyingPresets(false);
    }
  };

  const handleSaveBoardNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireLogin('Sign in with your Admin account to update board settings.');
      return;
    }
    if (!isAdmin) return;
    const parsedTarget = Math.round(Number(dailyTarget));
    if (
      !Number.isFinite(parsedTarget) ||
      parsedTarget < VALIDATION_LIMITS.MIN_DAILY_TARGET ||
      parsedTarget > VALIDATION_LIMITS.MAX_DAILY_TARGET
    ) {
      setDailyTargetError(
        `Daily target must be between ${VALIDATION_LIMITS.MIN_DAILY_TARGET} and ${VALIDATION_LIMITS.MAX_DAILY_TARGET.toLocaleString()} pts.`
      );
      return;
    }
    setDailyTargetError(null);
    setSavingNotes(true);
    setNotesSaved(false);
    try {
      await onUpdateBoardDetails({
        name: boardName,
        description: boardDesc,
        scoringNotes,
        scoringPolicy,
        dailyTarget: parsedTarget,
      });
      setDailyTarget(String(parsedTarget));
      setNotesSaved(true);
      if (notesTimerRef.current !== null) {
        window.clearTimeout(notesTimerRef.current);
      }
      notesTimerRef.current = window.setTimeout(() => {
        notesTimerRef.current = null;
        setNotesSaved(false);
      }, 2000);
    } finally {
      setSavingNotes(false);
    }
  };

  const startEditMetric = (m: BoardMetric) => {
    if (!canManageRules) return;
    setEditingMetricId(m.id);
    setMetricName(m.name);
    setDefaultPoints(String(m.defaultPoints));
    setMultiplier(String(m.multiplier));
    setMetricDesc(m.description);
    setMetricError(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleDeleteMetricConfirm = async (metricId: string) => {
    if (!canManageRules) return;
    setDeletingMetricId(metricId);
    setDeleteMetricError(null);
    try {
      await onDeleteMetric(metricId);
      if (editingMetricId === metricId) {
        resetMetricForm();
      }
      setConfirmDeleteMetricId(null);
    } catch (err) {
      setDeleteMetricError(
        err instanceof Error ? err.message : 'Unable to delete scoring rule.'
      );
    } finally {
      setDeletingMetricId(null);
    }
  };

  const applyNegativeTemplate = (tpl: {
    name: string;
    defaultPoints: number;
    description: string;
  }) => {
    if (!canManageRules) return;
    setEditingMetricId(null);
    setMetricName(tpl.name);
    setDefaultPoints(String(tpl.defaultPoints));
    setMultiplier('1');
    setMetricDesc(tpl.description);
    setMetricError(null);
  };

  const resetMetricForm = () => {
    setEditingMetricId(null);
    setMetricName('');
    setDefaultPoints('10');
    setMultiplier('1');
    setMetricDesc('');
    setMetricError(null);
  };

  const handleMetricSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireLogin('Sign in with your Admin account to add or edit scoring rules.');
      return;
    }
    if (!isAdmin) return;

    const cleanName = metricName.trim();
    const pts = Number(defaultPoints);
    const mult = Number(multiplier);

    if (!cleanName) {
      setMetricError('Category name is required.');
      return;
    }
    if (!Number.isFinite(pts)) {
      setMetricError('Base points must be a valid number.');
      return;
    }
    if (!Number.isFinite(mult) || mult <= 0) {
      setMetricError('Multiplier must be greater than 0.');
      return;
    }

    setSavingMetric(true);
    setMetricError(null);
    try {
      if (editingMetricId) {
        await onUpdateMetric({
          metricId: editingMetricId,
          name: cleanName,
          defaultPoints: pts,
          multiplier: mult,
          description: metricDesc.trim(),
        });
      } else {
        await onAddMetric({
          name: cleanName,
          defaultPoints: pts,
          multiplier: mult,
          description: metricDesc.trim(),
        });
      }
      resetMetricForm();
    } catch (err) {
      setMetricError(err instanceof Error ? err.message : 'Unable to save scoring rule.');
    } finally {
      setSavingMetric(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-5">
        {canManageRules && !hasAllRecruitmentStages && (
          <div className="ea-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-l-[#c81e1e]">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#0f2942] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#c81e1e]" />
                <span>Sync Missing Default Rules</span>
              </p>
              <p className="text-xs text-slate-600">
                Restore missing starter rules: Stages (5 / 10 / 15 / 30), Naukri (+30), Shine
                (+50), LinkedIn (+70), and Google Review (+5).
              </p>
            </div>
            <button
              type="button"
              disabled={applyingPresets}
              onClick={handleApplyPresets}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#c81e1e] rounded-xl hover:bg-[#a61717] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 rk-press"
            >
              {applyingPresets ? 'Syncing...' : 'Sync Default Rules'}
            </button>
          </div>
        )}

        <AnimatePresence>
          {presetsApplied && (
            <motion.div
              key="presets-applied-banner"
              role="status"
              initial={{ opacity: 0, y: -4, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.99 }}
              transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
              className="px-4 py-3 rounded-2xl bg-[#ecfdf5] border border-emerald-200 text-xs font-medium text-emerald-900 flex items-center gap-2"
            >
              <Check className="w-4 h-4 text-[#059669] shrink-0" />
              <span>
                Starter rules synced (Stages 5/10/15/30, Naukri 30, Shine 50, LinkedIn 70, Google
                Review 5).
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="ea-card rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200 bg-[#f9fafc] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0f2942]">
                Active Scoring Rules ({metrics.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {canManageRules
                  ? 'Tap Edit on any default or custom rule to change its points, or add positive/negative rules below.'
                  : 'Positive bonuses and negative penalty rules configured for this board.'}
              </p>
            </div>
            {canManageRules && hasAllRecruitmentStages && (
              <button
                type="button"
                disabled={applyingPresets}
                onClick={handleApplyPresets}
                className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold text-[#0f2942] bg-white border border-slate-200 rounded-xl hover:bg-[#eef3f8] transition-colors whitespace-nowrap shrink-0 rk-press"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{applyingPresets ? 'Resetting...' : 'Reset Defaults'}</span>
              </button>
            )}
          </div>

            <AnimatePresence>
              {deleteMetricError && (
                <motion.div
                  key="delete-metric-error"
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
                  className="mx-4 sm:mx-5 mt-3 p-2.5 rounded-xl bg-[#fef2f2] border border-red-200 text-xs text-red-800"
                >
                  {deleteMetricError}
                </motion.div>
              )}
            </AnimatePresence>

          {metrics.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-[#0f2942]">No scoring rules configured yet.</p>
              <p className="text-xs text-slate-500 mt-1">
                Use the form below or sync default recruitment rules to get started.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.map((metric) => {
                const net = Math.round(metric.defaultPoints * metric.multiplier * 100) / 100;
                const isNeg = net < 0;
                const isEditingThis = editingMetricId === metric.id;
                const isConfirmingDelete = confirmDeleteMetricId === metric.id;
                const isDeletingThis = deletingMetricId === metric.id;
                return (
                  <div
                    key={metric.id}
                    className={`px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 transition-colors ${
                      isEditingThis ? 'bg-[#eef3f8]/75' : 'hover:bg-[#f9fafc]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 truncate">{metric.name}</p>
                        {isNeg && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold text-[#c81e1e] bg-[#fef2f2] border border-red-200 rounded-full shrink-0">
                            Penalty
                          </span>
                        )}
                      </div>
                      {metric.description && (
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {metric.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-left sm:text-right font-mono tabular-nums">
                        <p
                          className={`text-sm font-bold ${
                            isNeg ? 'text-[#c81e1e]' : 'text-[#059669]'
                          }`}
                        >
                          {net >= 0 ? `+${net}` : net} pts
                        </p>
                        {metric.multiplier !== 1 && (
                          <p className="text-xs text-slate-400">
                            {metric.defaultPoints} × {metric.multiplier}x
                          </p>
                        )}
                      </div>
                      {canManageRules && (
                        <div className="flex items-center gap-1.5">
                          {isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1.5 rk-collapse-in">
                              <button
                                type="button"
                                disabled={isDeletingThis}
                                onClick={() => setConfirmDeleteMetricId(null)}
                                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={isDeletingThis}
                                onClick={() => handleDeleteMetricConfirm(metric.id)}
                                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#c81e1e] rounded-lg hover:bg-[#a61717] disabled:opacity-60"
                              >
                                {isDeletingThis ? 'Removing...' : 'Confirm'}
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                aria-label={`Edit ${metric.name}`}
                                onClick={() => startEditMetric(metric)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0f2942] bg-white border border-slate-200 hover:bg-[#eef3f8] rounded-lg transition-colors"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${metric.name}`}
                                onClick={() => {
                                  setConfirmDeleteMetricId(metric.id);
                                  setDeleteMetricError(null);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#c81e1e] bg-[#fef2f2] border border-red-200 hover:bg-red-100 rounded-lg transition-colors"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Remove</span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {canManageRules ? (
          <form
            ref={formRef}
            onSubmit={handleMetricSubmit}
            className="ea-card rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0f2942]">
                {editingMetricId ? 'Edit Rule Points' : 'Add Bonus or Negative Rule'}
              </h3>
              {editingMetricId && (
                <button
                  type="button"
                  onClick={resetMetricForm}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {!editingMetricId && (
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-slate-500">
                  Quick negative penalty presets:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {NEGATIVE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.name}
                      type="button"
                      onClick={() => applyNegativeTemplate(tpl)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#c81e1e] bg-[#fef2f2] border border-red-200 hover:bg-red-100 rounded-full transition-colors rk-press"
                    >
                      <Minus className="w-3 h-3" />
                      <span>
                        {tpl.name} ({tpl.defaultPoints})
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <AnimatePresence>
              {metricError && (
                <motion.div
                  key="metric-form-error"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
                  className="p-2.5 rounded-xl bg-[#fef2f2] border border-red-200 text-xs text-red-800"
                >
                  {metricError}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label htmlFor="rule-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Rule Name
                </label>
                <input
                  id="rule-name"
                  type="text"
                  maxLength={VALIDATION_LIMITS.MAX_METRIC_NAME_LEN}
                  value={metricName}
                  onChange={(e) => setMetricName(e.target.value)}
                  placeholder="e.g. Offer Backout, Urgent Closure"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="rule-pts" className="block text-xs font-medium text-slate-700 mb-1">
                  Points (+ or −)
                </label>
                <div className="flex items-center gap-1.5">
                  <div
                    role="group"
                    aria-label="Point sign"
                    className="inline-flex rounded-xl border border-slate-200 overflow-hidden shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() => togglePointSign(false)}
                      aria-label="Positive points"
                      className={`px-2.5 py-2 text-xs font-bold transition-colors ${
                        !isNegativeMode
                          ? 'bg-[#059669] text-white'
                          : 'bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePointSign(true)}
                      aria-label="Negative points"
                      className={`px-2.5 py-2 text-xs font-bold transition-colors ${
                        isNegativeMode
                          ? 'bg-[#c81e1e] text-white'
                          : 'bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      −
                    </button>
                  </div>
                  <input
                    id="rule-pts"
                    type="number"
                    step="any"
                    min={VALIDATION_LIMITS.MIN_BASE_POINTS}
                    max={VALIDATION_LIMITS.MAX_BASE_POINTS}
                    value={defaultPoints}
                    onChange={(e) => setDefaultPoints(e.target.value)}
                    className="w-full min-w-0 px-2.5 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                  />
                </div>
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="rule-mult" className="block text-xs font-medium text-slate-700 mb-1">
                  Multiplier
                </label>
                <input
                  id="rule-mult"
                  type="number"
                  step="any"
                  min={VALIDATION_LIMITS.MIN_MULTIPLIER}
                  max={VALIDATION_LIMITS.MAX_MULTIPLIER}
                  value={multiplier}
                  onChange={(e) => setMultiplier(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="rule-desc" className="block text-xs font-medium text-slate-700 mb-1">
                Rule Description <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="rule-desc"
                type="text"
                maxLength={VALIDATION_LIMITS.MAX_METRIC_DESC_LEN}
                value={metricDesc}
                onChange={(e) => setMetricDesc(e.target.value)}
                placeholder="When teammates should select this category"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingMetric}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-xl disabled:opacity-60 transition-colors whitespace-nowrap rk-press ${
                  isNegativeMode
                    ? 'bg-[#c81e1e] hover:bg-[#a61717]'
                    : 'bg-[#0f2942] hover:bg-[#163a5f]'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {savingMetric
                    ? 'Saving...'
                    : editingMetricId
                      ? 'Save Rule Changes'
                      : isNegativeMode
                        ? 'Add Negative Rule'
                        : 'Add Rule'}
                </span>
              </button>
            </div>
          </form>
        ) : (
          <div className="ea-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Shield className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-600 leading-relaxed">
                {isSignedIn
                  ? 'Only the Score Admin account can edit default point values or add/remove scoring rules for this board.'
                  : 'Sign in with the Score Admin account to edit default point values or add/remove scoring rules.'}
              </p>
            </div>
            {!isSignedIn && (
              <button
                type="button"
                onClick={() => onRequireLogin('Sign in with your Score Admin email to edit or remove rules.')}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0f2942] hover:bg-[#163a5f] rounded-xl whitespace-nowrap shrink-0 rk-press"
              >
                Sign In as Admin
              </button>
            )}
          </div>
        )}
      </div>

      <div className="lg:col-span-5 ea-card rounded-2xl p-5 space-y-5">
        <div>
          <h3 className="text-base font-bold text-[#0f2942]">
            Scoring Policy &amp; Mechanics
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Define whether multi-stage candidate milestones add up or count only the highest stage.
          </p>
        </div>

        <form onSubmit={handleSaveBoardNotes} className="space-y-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700">
              Candidate Stage Policy
            </span>
            <div className="space-y-2">
              <button
                type="button"
                disabled={!canManageRules}
                onClick={() => setScoringPolicy('cumulative')}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                  scoringPolicy === 'cumulative'
                    ? 'border-[#0f2942] bg-[#eef3f8]/70'
                    : 'border-slate-200 bg-white hover:bg-[#f9fafc]'
                } disabled:opacity-75`}
              >
                <p className="text-xs font-bold text-[#0f2942]">
                  Cumulative Scoring (10 + 15 + 30 = 55 pts)
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Interview + Offer = 25 pts. Full cycle joined = 55 pts.
                </p>
              </button>

              <button
                type="button"
                disabled={!canManageRules}
                onClick={() => setScoringPolicy('stage_specific')}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                  scoringPolicy === 'stage_specific'
                    ? 'border-[#0f2942] bg-[#eef3f8]/70'
                    : 'border-slate-200 bg-white hover:bg-[#f9fafc]'
                } disabled:opacity-75`}
              >
                <p className="text-xs font-bold text-[#0f2942]">
                  Stage-Specific Only (Highest Stage Counts)
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Only the highest achieved stage is awarded (e.g., Candidate Joined = 30 pts).
                </p>
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="board-daily-target" className="block text-xs font-medium text-slate-700 mb-1">
              Board-Wide Daily Target (pts)
            </label>
            <input
              id="board-daily-target"
              type="number"
              step={1}
              min={VALIDATION_LIMITS.MIN_DAILY_TARGET}
              max={VALIDATION_LIMITS.MAX_DAILY_TARGET}
              disabled={!canManageRules}
              value={dailyTarget}
              onChange={(e) => {
                setDailyTarget(e.target.value);
                if (dailyTargetError) setDailyTargetError(null);
              }}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-xl disabled:bg-[#f9fafc] disabled:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Shared daily goal displayed in the Quick Score header ring (default 100 pts).
            </p>
            {dailyTargetError && (
              <p role="alert" className="text-[11px] text-[#c81e1e] mt-1 font-medium">
                {dailyTargetError}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="board-title" className="block text-xs font-medium text-slate-700 mb-1">
              Board Name
            </label>
            <input
              id="board-title"
              type="text"
              disabled={!canManageRules}
              maxLength={VALIDATION_LIMITS.MAX_BOARD_NAME_LEN}
              value={boardName}
              onChange={(e) => setBoardName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl disabled:bg-[#f9fafc] disabled:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            />
          </div>

          <div>
            <label htmlFor="board-desc" className="block text-xs font-medium text-slate-700 mb-1">
              Summary
            </label>
            <textarea
              id="board-desc"
              rows={2}
              disabled={!canManageRules}
              maxLength={VALIDATION_LIMITS.MAX_BOARD_DESC_LEN}
              value={boardDesc}
              onChange={(e) => setBoardDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl disabled:bg-[#f9fafc] disabled:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            />
          </div>

          <div>
            <label htmlFor="board-notes" className="block text-xs font-medium text-slate-700 mb-1">
              Policy Notes
            </label>
            <textarea
              id="board-notes"
              rows={4}
              disabled={!canManageRules}
              maxLength={VALIDATION_LIMITS.MAX_SCORING_NOTES_LEN}
              value={scoringNotes}
              onChange={(e) => setScoringNotes(e.target.value)}
              placeholder="Explain how points, cumulative stages, or penalties apply for your RK HR team..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl disabled:bg-[#f9fafc] disabled:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            />
          </div>

          {canManageRules && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-[#059669] font-medium flex items-center gap-1">
                <AnimatePresence>
                  {notesSaved && (
                    <motion.span
                      key="notes-saved"
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
                      className="inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Saved</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
              <button
                type="submit"
                disabled={savingNotes}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0f2942] rounded-xl hover:bg-[#163a5f] disabled:opacity-60 transition-colors rk-press"
              >
                {savingNotes ? 'Saving...' : 'Save Policy & Settings'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
