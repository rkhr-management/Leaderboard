import React, { useEffect, useMemo, useState } from 'react';
import { Check, Layers, Pencil, Plus, Trash2 } from 'lucide-react';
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
  }) => Promise<void>;
}

export const ScoreRulesView: React.FC<ScoreRulesViewProps> = ({
  board,
  metrics,
  currentAccountId,
  onRequireLogin,
  onAddMetric,
  onUpdateMetric,
  onDeleteMetric,
  onApplyRecruitmentPresets,
  onUpdateBoardDetails,
}) => {
  const isSignedIn = Boolean(currentAccountId);

  const [boardName, setBoardName] = useState(board?.name || '');
  const [boardDesc, setBoardDesc] = useState(board?.description || '');
  const [scoringNotes, setScoringNotes] = useState(board?.scoringNotes || '');
  const [scoringPolicy, setScoringPolicy] = useState<ScoringPolicy>(
    board?.scoringPolicy || 'cumulative'
  );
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

  useEffect(() => {
    if (board) {
      setBoardName(board.name);
      setBoardDesc(board.description);
      setScoringNotes(board.scoringNotes);
      setScoringPolicy(board.scoringPolicy || 'cumulative');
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

  const handleApplyPresets = async () => {
    if (!isSignedIn) {
      onRequireLogin('Sign in with your name and email to load the 4 recruitment stages.');
      return;
    }
    setApplyingPresets(true);
    setPresetsApplied(false);
    try {
      await onApplyRecruitmentPresets();
      setPresetsApplied(true);
      setTimeout(() => setPresetsApplied(false), 2500);
    } finally {
      setApplyingPresets(false);
    }
  };

  const handleSaveBoardNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireLogin('Sign in with your name and email to update board settings.');
      return;
    }
    setSavingNotes(true);
    setNotesSaved(false);
    try {
      await onUpdateBoardDetails({
        name: boardName,
        description: boardDesc,
        scoringNotes,
        scoringPolicy,
      });
      setNotesSaved(true);
      setTimeout(() => setNotesSaved(false), 2000);
    } finally {
      setSavingNotes(false);
    }
  };

  const startEditMetric = (m: BoardMetric) => {
    if (!isSignedIn) {
      onRequireLogin('Sign in with your name and email to edit scoring categories.');
      return;
    }
    setEditingMetricId(m.id);
    setMetricName(m.name);
    setDefaultPoints(String(m.defaultPoints));
    setMultiplier(String(m.multiplier));
    setMetricDesc(m.description);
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
      onRequireLogin('Sign in with your name and email to add or edit scoring rules.');
      return;
    }

    const cleanName = metricName.trim();
    const pts = Number(defaultPoints);
    const mult = Number(multiplier);

    if (!cleanName) {
      setMetricError('Category name is required.');
      return;
    }
    if (!Number.isFinite(pts)) {
      setMetricError('Default points must be a valid number.');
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
      <div className="lg:col-span-7 space-y-6">
        {!hasAllRecruitmentStages && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#C81E1E]" />
                <span>Sync Recruitment, Source &amp; Review Rules</span>
              </p>
              <p className="text-xs text-slate-600">
                Add missing rules: Stages (5 / 10 / 15 / 30), Naukri (+30), Shine (+50), LinkedIn
                (+70), and Google Review (+5).
              </p>
            </div>
            <button
              type="button"
              disabled={applyingPresets}
              onClick={handleApplyPresets}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#C81E1E] rounded-lg hover:bg-[#A61717] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {applyingPresets ? 'Syncing...' : 'Sync All Rules'}
            </button>
          </div>
        )}

        {presetsApplied && (
          <div
            role="status"
            className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>
              Synced Stages (5/10/15/30), Naukri (30), Shine (50), LinkedIn (70), and Google Review
              (5).
            </span>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Active Scoring Categories</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Point values used in 1-Tap Rules and Multi-Stage candidate scoring.
            </p>
          </div>

          {metrics.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No scoring categories configured yet. Load presets above or add one below.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.map((metric) => {
                const net = Math.round(metric.defaultPoints * metric.multiplier * 100) / 100;
                return (
                  <div
                    key={metric.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{metric.name}</p>
                      {metric.description && (
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {metric.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right font-mono tabular-nums">
                        <p className="text-sm font-semibold text-slate-900">
                          {net >= 0 ? `+${net}` : net} pts
                        </p>
                        <p className="text-xs text-slate-400">
                          {metric.defaultPoints} × {metric.multiplier}x
                        </p>
                      </div>
                      {isSignedIn && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Edit ${metric.name}`}
                            onClick={() => startEditMetric(metric)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 rounded"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${metric.name}`}
                            onClick={() => onDeleteMetric(metric.id)}
                            className="p-1.5 text-slate-400 hover:text-red-700 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <form
          onSubmit={handleMetricSubmit}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {editingMetricId ? 'Edit Scoring Category' : 'Add Scoring Category'}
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

          {metricError && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {metricError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label htmlFor="rule-name" className="block text-xs font-medium text-slate-700 mb-1">
                Category Name
              </label>
              <input
                id="rule-name"
                type="text"
                maxLength={VALIDATION_LIMITS.MAX_METRIC_NAME_LEN}
                value={metricName}
                onChange={(e) => setMetricName(e.target.value)}
                placeholder="e.g. Candidate Joined, Offer Released"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="rule-pts" className="block text-xs font-medium text-slate-700 mb-1">
                Base Points
              </label>
              <input
                id="rule-pts"
                type="number"
                step="any"
                min={VALIDATION_LIMITS.MIN_BASE_POINTS}
                max={VALIDATION_LIMITS.MAX_BASE_POINTS}
                value={defaultPoints}
                onChange={(e) => setDefaultPoints(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
              />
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
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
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
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingMetric}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {savingMetric
                  ? 'Saving...'
                  : editingMetricId
                    ? 'Save Category'
                    : isSignedIn
                      ? 'Add Category'
                      : 'Sign In to Add Category'}
              </span>
            </button>
          </div>
        </form>
      </div>

      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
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
                disabled={!isSignedIn}
                onClick={() => setScoringPolicy('cumulative')}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  scoringPolicy === 'cumulative'
                    ? 'border-[#0F2942] bg-[#0F2942]/5'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                } disabled:opacity-75`}
              >
                <p className="text-xs font-semibold text-slate-900">
                  Cumulative Scoring (5 + 10 + 15 + 30 = 60 pts)
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Shortlisted + Interview = 15 pts. Full cycle joined = 60 pts.
                </p>
              </button>

              <button
                type="button"
                disabled={!isSignedIn}
                onClick={() => setScoringPolicy('stage_specific')}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  scoringPolicy === 'stage_specific'
                    ? 'border-[#0F2942] bg-[#0F2942]/5'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                } disabled:opacity-75`}
              >
                <p className="text-xs font-semibold text-slate-900">
                  Stage-Specific Only (Highest Stage Counts)
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Only the highest achieved stage is awarded (e.g., Candidate Joined = 30 pts).
                </p>
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="board-title" className="block text-xs font-medium text-slate-700 mb-1">
              Board Name
            </label>
            <input
              id="board-title"
              type="text"
              disabled={!isSignedIn}
              maxLength={VALIDATION_LIMITS.MAX_BOARD_NAME_LEN}
              value={boardName}
              onChange={(e) => setBoardName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            />
          </div>

          <div>
            <label htmlFor="board-desc" className="block text-xs font-medium text-slate-700 mb-1">
              Summary
            </label>
            <textarea
              id="board-desc"
              rows={2}
              disabled={!isSignedIn}
              maxLength={VALIDATION_LIMITS.MAX_BOARD_DESC_LEN}
              value={boardDesc}
              onChange={(e) => setBoardDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            />
          </div>

          <div>
            <label htmlFor="board-notes" className="block text-xs font-medium text-slate-700 mb-1">
              Policy Notes
            </label>
            <textarea
              id="board-notes"
              rows={4}
              disabled={!isSignedIn}
              maxLength={VALIDATION_LIMITS.MAX_SCORING_NOTES_LEN}
              value={scoringNotes}
              onChange={(e) => setScoringNotes(e.target.value)}
              placeholder="Explain how points, cumulative stages, or adjustments apply for your RK HR team..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-emerald-700 font-medium flex items-center gap-1">
              {notesSaved && (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved</span>
                </>
              )}
            </span>
            <button
              type="submit"
              disabled={savingNotes}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] disabled:opacity-60 transition-colors"
            >
              {savingNotes
                ? 'Saving...'
                : isSignedIn
                  ? 'Save Policy & Settings'
                  : 'Sign In to Edit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
