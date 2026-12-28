import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { playScoreFeedback } from '../utils/feedback';
import { EA_DURATION, EA_EASE, EA_SPRING } from '../utils/motion';
import {
  Calculator,
  Check,
  Layers,
  Minus,
  Plus,
  Save,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  ALL_STARTER_METRICS,
  BoardMember,
  BoardMetric,
  calculateItemizedBundle,
  CANDIDATE_SOURCES,
  GOOGLE_REVIEW_BONUS,
  RECRUITMENT_STAGES,
  RecruitmentStageDef,
  ScoreEntry,
  ScoringPolicy,
  VALIDATION_LIMITS,
} from '../types';

interface ScoreLoggerPanelProps {
  boardId: string;
  members: BoardMember[];
  metrics: BoardMetric[];
  scoringPolicy?: ScoringPolicy;
  currentAccountId: string;
  currentUserEmail?: string;
  isAdmin: boolean;
  initialMemberId?: string;
  editingEntry?: ScoreEntry | null;
  isModal?: boolean;
  soundEnabled?: boolean;
  onClose?: () => void;
  onSwitchAccount?: () => void;
  onAddMember: (name: string, role: string) => Promise<BoardMember>;
  onAddMetric?: (payload: {
    name: string;
    defaultPoints: number;
    multiplier: number;
    description: string;
  }) => Promise<BoardMetric | void>;
  onUpdateMetric?: (payload: {
    metricId: string;
    name: string;
    defaultPoints: number;
    multiplier: number;
    description: string;
  }) => Promise<void>;
  onDeleteMetric?: (metricId: string) => Promise<void>;
  onSubmitScore: (payload: {
    memberId: string;
    memberName: string;
    metricId: string;
    metricName: string;
    basePoints: number;
    multiplier: number;
    note: string;
  }) => Promise<void>;
  onSubmitBatch?: (payload: {
    memberId: string;
    memberName: string;
    items: Array<{
      metricId: string;
      metricName: string;
      basePoints: number;
      multiplier: number;
      note: string;
    }>;
  }) => Promise<void>;
  onUpdateScore?: (payload: {
    entryId: string;
    metricId: string;
    metricName: string;
    basePoints: number;
    multiplier: number;
    note: string;
  }) => Promise<void>;
}

const QUICK_MULTIPLIERS = [0.5, 1, 1.5, 2, 3, 5];
type LoggerMode = 'stages' | 'custom';

function findMetricDef(
  def: RecruitmentStageDef,
  metrics: BoardMetric[]
): RecruitmentStageDef | null {
  const matched = metrics.find(
    (m) =>
      m.id === def.id ||
      m.name.trim().toLowerCase() === def.name.trim().toLowerCase()
  );
  return matched
    ? {
        id: matched.id,
        name: matched.name,
        points: Math.round(matched.defaultPoints * matched.multiplier * 100) / 100,
        description: matched.description || def.description,
      }
    : null;
}

export const ScoreLoggerPanel: React.FC<ScoreLoggerPanelProps> = ({
  members,
  metrics,
  scoringPolicy = 'cumulative',
  currentAccountId,
  currentUserEmail,
  isAdmin,
  initialMemberId,
  editingEntry = null,
  isModal = false,
  soundEnabled = false,
  onClose,
  onSwitchAccount,
  onAddMember,
  onAddMetric,
  onUpdateMetric,
  onDeleteMetric,
  onSubmitScore,
  onSubmitBatch,
  onUpdateScore,
}) => {
  const ownMemberId = `member-${currentAccountId}`;
  const isEditing = Boolean(editingEntry);

  const [loggerMode, setLoggerMode] = useState<LoggerMode>(() =>
    editingEntry ? 'custom' : 'stages'
  );

  const [selectedMemberId, setSelectedMemberId] = useState<string>(() => {
    if (editingEntry) return editingEntry.memberId;
    if (!isAdmin) return ownMemberId;
    return initialMemberId || members[0]?.id || '';
  });

  // Per-item quantity multiplier state
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [batchNote, setBatchNote] = useState('');

  // Single / Custom state
  const [selectedMetricId, setSelectedMetricId] = useState<string>(() => {
    if (editingEntry) return editingEntry.metricId || 'custom';
    return metrics[0]?.id || 'custom';
  });
  const [basePoints, setBasePoints] = useState<string>(() => {
    if (editingEntry) return String(editingEntry.basePoints);
    return metrics[0] ? String(metrics[0].defaultPoints) : '5';
  });
  const [multiplier, setMultiplier] = useState<string>(() => {
    if (editingEntry) return String(editingEntry.multiplier);
    return metrics[0] ? String(metrics[0].multiplier) : '1';
  });
  const [customMetricName, setCustomMetricName] = useState<string>(
    editingEntry && !metrics.some((m) => m.id === editingEntry.metricId)
      ? editingEntry.metricName
      : 'Custom Points'
  );
  const [note, setNote] = useState<string>(editingEntry?.note || '');

  const [showNewMember, setShowNewMember] = useState(isAdmin && members.length === 0);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [savingRuleOnly, setSavingRuleOnly] = useState(false);
  const [saveEditedAsDefault, setSaveEditedAsDefault] = useState(true);
  const [saveCustomAsRule, setSaveCustomAsRule] = useState(true);
  const [confirmDeleteMetricId, setConfirmDeleteMetricId] = useState<string | null>(null);
  const [deletingMetricId, setDeletingMetricId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  const scheduleClose = (delayMs: number) => {
    if (!isModal || !onClose) return;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, delayMs);
  };

  const activeStages = useMemo(
    () =>
      RECRUITMENT_STAGES.map((s) => findMetricDef(s, metrics)).filter(
        (item): item is RecruitmentStageDef => item !== null
      ),
    [metrics]
  );

  const activeSources = useMemo(
    () =>
      CANDIDATE_SOURCES.map((s) => findMetricDef(s, metrics)).filter(
        (item): item is RecruitmentStageDef => item !== null
      ),
    [metrics]
  );

  const activeGoogleReview = useMemo(
    () => findMetricDef(GOOGLE_REVIEW_BONUS, metrics),
    [metrics]
  );

  const customMetrics = useMemo(() => {
    const starterIds = new Set(ALL_STARTER_METRICS.map((d) => d.id));
    const starterNames = new Set(ALL_STARTER_METRICS.map((d) => d.name.trim().toLowerCase()));
    return metrics
      .filter(
        (m) =>
          !starterIds.has(m.id) &&
          !starterNames.has(m.name.trim().toLowerCase())
      )
      .map((m) => ({
        id: m.id,
        name: m.name,
        points: Math.round(m.defaultPoints * m.multiplier * 100) / 100,
        description: m.description,
      }));
  }, [metrics]);

  const stageBundle = useMemo(
    () =>
      calculateItemizedBundle({
        quantities,
        stages: activeStages,
        sources: [...activeSources, ...customMetrics],
        googleReview: activeGoogleReview,
        policy: scoringPolicy,
      }),
    [activeGoogleReview, activeSources, activeStages, customMetrics, quantities, scoringPolicy]
  );

  const availableSingleMetrics: BoardMetric[] = useMemo(() => [...metrics], [metrics]);

  useEffect(() => {
    if (editingEntry) {
      setLoggerMode('custom');
      setSelectedMemberId(editingEntry.memberId);
      const matchedMetric = metrics.find((m) => m.id === editingEntry.metricId);
      setSelectedMetricId(matchedMetric ? matchedMetric.id : 'custom');
      if (!matchedMetric) {
        setCustomMetricName(editingEntry.metricName);
      }
      setBasePoints(String(editingEntry.basePoints));
      setMultiplier(String(editingEntry.multiplier));
      setNote(editingEntry.note);
      return;
    }

    if (!isAdmin) {
      setSelectedMemberId(ownMemberId);
      return;
    }

    if (initialMemberId) {
      setSelectedMemberId(initialMemberId);
    } else if (!selectedMemberId && members.length > 0) {
      setSelectedMemberId(members[0].id);
    }
  }, [editingEntry, initialMemberId, isAdmin, members, metrics, ownMemberId, selectedMemberId]);

  const handleSelectMetric = (metric: BoardMetric | 'custom') => {
    if (metric === 'custom') {
      setSelectedMetricId('custom');
      if (!isEditing) {
        setBasePoints('10');
        setMultiplier('1');
      }
      return;
    }
    setSelectedMetricId(metric.id);
    setBasePoints(String(metric.defaultPoints));
    setMultiplier(String(metric.multiplier));
  };

  const getQtyNum = (id: string): number => {
    const n = Number(quantities[id] ?? '0');
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const setItemQty = (id: string, raw: string) => {
    setQuantities((prev) => ({ ...prev, [id]: raw }));
  };

  const stepItemQty = (id: string, delta: number) => {
    const current = getQtyNum(id);
    const next = Math.max(0, Math.min(100, Math.round((current + delta) * 100) / 100));
    if (next !== current) {
      playScoreFeedback({ enabled: Boolean(soundEnabled), kind: 'step' });
    }
    setQuantities((prev) => ({ ...prev, [id]: next === 0 ? '' : String(next) }));
  };

  const applyStagePreset = (stageIds: string[]) => {
    setQuantities((prev) => {
      const next = { ...prev };
      for (const id of stageIds) {
        const cur = Number(next[id] ?? '0');
        if (!Number.isFinite(cur) || cur <= 0) {
          next[id] = '1';
        }
      }
      return next;
    });
  };

  const parsedBase = Number(basePoints);
  const parsedMult = Number(multiplier);
  const validBase = Number.isFinite(parsedBase)
    ? Math.max(
        VALIDATION_LIMITS.MIN_BASE_POINTS,
        Math.min(VALIDATION_LIMITS.MAX_BASE_POINTS, parsedBase)
      )
    : 0;
  const validMult =
    Number.isFinite(parsedMult) && parsedMult > 0
      ? Math.max(
          VALIDATION_LIMITS.MIN_MULTIPLIER,
          Math.min(VALIDATION_LIMITS.MAX_MULTIPLIER, parsedMult)
        )
      : 1;
  const calculatedTotal = Math.round(validBase * validMult * 100) / 100;

  const handleCreateInlineMember = async () => {
    if (!isAdmin) return;
    const cleanName = newMemberName.trim();
    if (!cleanName) {
      setErrorMsg('Enter a teammate name before adding.');
      return;
    }
    setAddingMember(true);
    setErrorMsg(null);
    try {
      const created = await onAddMember(cleanName, newMemberRole.trim());
      setSelectedMemberId(created.id);
      setNewMemberName('');
      setNewMemberRole('');
      setShowNewMember(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to add teammate.');
    } finally {
      setAddingMember(false);
    }
  };

  const selectedExistingMetric = availableSingleMetrics.find((m) => m.id === selectedMetricId);
  const isSelectedRuleModified = Boolean(
    isAdmin &&
      !isEditing &&
      selectedExistingMetric &&
      (validBase !== selectedExistingMetric.defaultPoints ||
        validMult !== selectedExistingMetric.multiplier)
  );
  const isCustomCategorySelected = !isEditing && selectedMetricId === 'custom';

  const handleDeleteCategory = async (metricId: string) => {
    if (!isAdmin || !onDeleteMetric) return;
    setDeletingMetricId(metricId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await onDeleteMetric(metricId);
      setConfirmDeleteMetricId(null);
      if (selectedMetricId === metricId) {
        const nextMetric = availableSingleMetrics.find((m) => m.id !== metricId);
        if (nextMetric) {
          handleSelectMetric(nextMetric);
        } else {
          handleSelectMetric('custom');
        }
      }
      setSuccessMsg('Point option removed for everyone on this board.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove point option.');
    } finally {
      setDeletingMetricId(null);
    }
  };

  const handleSaveRuleOnly = async () => {
    if (!isAdmin || isEditing) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!Number.isFinite(parsedBase)) {
      setErrorMsg('Please enter a valid number for base points.');
      return;
    }
    if (!Number.isFinite(parsedMult) || parsedMult <= 0) {
      setErrorMsg('Multiplier must be greater than 0.');
      return;
    }

    setSavingRuleOnly(true);
    try {
      if (selectedExistingMetric && onUpdateMetric) {
        await onUpdateMetric({
          metricId: selectedExistingMetric.id,
          name: selectedExistingMetric.name,
          defaultPoints: validBase,
          multiplier: validMult,
          description: selectedExistingMetric.description,
        });
        setSuccessMsg(
          `Updated default for "${selectedExistingMetric.name}" to ${
            validBase >= 0 ? `+${validBase}` : validBase
          } pts (${validMult}x) for everyone.`
        );
      } else if (isCustomCategorySelected && onAddMetric) {
        const cleanCustomName = customMetricName.trim();
        if (!cleanCustomName) {
          setErrorMsg('Enter a category name to save as a board rule.');
          setSavingRuleOnly(false);
          return;
        }
        const created = await onAddMetric({
          name: cleanCustomName,
          defaultPoints: validBase,
          multiplier: validMult,
          description: note.trim(),
        });
        if (created && 'id' in created) {
          setSelectedMetricId(created.id);
        }
        setSuccessMsg(
          `Saved "${cleanCustomName}" (${
            validBase >= 0 ? `+${validBase}` : validBase
          } pts) as a board rule for everyone.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save board rule.');
    } finally {
      setSavingRuleOnly(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isEditing && loggerMode === 'stages') {
      if (!stageBundle.hasSelection) {
        setErrorMsg('Enter a count for at least one stage, source, or Google Review.');
        return;
      }
      const effectiveMemberId = isAdmin ? selectedMemberId : ownMemberId;
      const targetMember = members.find((m) => m.id === effectiveMemberId);
      if (!targetMember) {
        setErrorMsg('Please select or add a teammate to score.');
        return;
      }

      const cleanNote = batchNote.trim();
      setSubmitting(true);
      try {
        if (onSubmitBatch) {
          await onSubmitBatch({
            memberId: targetMember.id,
            memberName: targetMember.name,
            items: stageBundle.lines.map((line) => ({
              metricId: line.id,
              metricName: line.name,
              basePoints: line.unitPoints,
              multiplier: line.quantity,
              note: cleanNote,
            })),
          });
        } else {
          for (const line of stageBundle.lines) {
            await onSubmitScore({
              memberId: targetMember.id,
              memberName: targetMember.name,
              metricId: line.id,
              metricName: line.name,
              basePoints: line.unitPoints,
              multiplier: line.quantity,
              note: cleanNote,
            });
          }
        }
        setBatchNote('');
        setQuantities({});
        setSuccessMsg(
          `Logged ${stageBundle.totalPoints >= 0 ? `+${stageBundle.totalPoints}` : stageBundle.totalPoints} pts (${stageBundle.lines.length} ${
            stageBundle.lines.length === 1 ? 'item' : 'items'
          }) for ${targetMember.name}.`
        );
        scheduleClose(400);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to save score.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!Number.isFinite(parsedBase)) {
      setErrorMsg('Please enter a valid number for base points.');
      return;
    }
    if (!Number.isFinite(parsedMult) || parsedMult <= 0) {
      setErrorMsg('Multiplier must be greater than 0.');
      return;
    }

    const activeMetric = availableSingleMetrics.find((m) => m.id === selectedMetricId);
    let metricId = activeMetric ? activeMetric.id : 'custom';
    let metricName = activeMetric
      ? activeMetric.name
      : customMetricName.trim() || 'Custom Points';

    setSubmitting(true);
    try {
      if (editingEntry && onUpdateScore) {
        await onUpdateScore({
          entryId: editingEntry.id,
          metricId,
          metricName,
          basePoints: validBase,
          multiplier: validMult,
          note: note.trim(),
        });
        setSuccessMsg(`Updated score entry for ${editingEntry.memberName}.`);
        scheduleClose(350);
      } else {
        const effectiveMemberId = isAdmin ? selectedMemberId : ownMemberId;
        const targetMember = members.find((m) => m.id === effectiveMemberId);
        if (!targetMember) {
          setErrorMsg('Please select or add a teammate to score.');
          setSubmitting(false);
          return;
        }

        let ruleUpdatedMsg = '';
        if (isAdmin) {
          if (
            activeMetric &&
            onUpdateMetric &&
            saveEditedAsDefault &&
            (validBase !== activeMetric.defaultPoints || validMult !== activeMetric.multiplier)
          ) {
            await onUpdateMetric({
              metricId: activeMetric.id,
              name: activeMetric.name,
              defaultPoints: validBase,
              multiplier: validMult,
              description: activeMetric.description,
            });
            ruleUpdatedMsg = ' Default updated for everyone.';
          } else if (
            !activeMetric &&
            onAddMetric &&
            saveCustomAsRule &&
            customMetricName.trim() &&
            customMetricName.trim().toLowerCase() !== 'custom points'
          ) {
            const created = await onAddMetric({
              name: customMetricName.trim(),
              defaultPoints: validBase,
              multiplier: validMult,
              description: note.trim(),
            });
            if (created && 'id' in created) {
              metricId = created.id;
              metricName = created.name;
              setSelectedMetricId(created.id);
            }
            ruleUpdatedMsg = ' Saved as new default rule for everyone.';
          }
        }

        await onSubmitScore({
          memberId: targetMember.id,
          memberName: targetMember.name,
          metricId,
          metricName,
          basePoints: validBase,
          multiplier: validMult,
          note: note.trim(),
        });
        setNote('');
        setSuccessMsg(
          `Logged ${calculatedTotal >= 0 ? '+' : ''}${calculatedTotal} pts for ${targetMember.name}.${ruleUpdatedMsg}`
        );
        scheduleClose(450);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save score.');
    } finally {
      setSubmitting(false);
    }
  };

  const ownMember = members.find((m) => m.id === ownMemberId);

  return (
    <motion.div
      initial={isModal ? { opacity: 0, y: 14, scale: 0.98 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={
        isModal
          ? {
              opacity: 0,
              y: 10,
              scale: 0.985,
              transition: { duration: EA_DURATION.micro, ease: EA_EASE },
            }
          : undefined
      }
      transition={isModal ? EA_SPRING.drawer : { duration: EA_DURATION.standard, ease: EA_EASE }}
      className={`ea-card p-4 sm:p-6 space-y-4 sm:space-y-5 ${
        isModal ? 'rounded-t-2xl sm:rounded-2xl pb-safe ea-shadow-float' : 'rounded-2xl'
      }`}
    >
      <div className="flex items-start justify-between gap-4 pb-3 border-b border-[var(--color-ea-border)]">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--color-ea-navy-soft)] border border-[var(--color-ea-navy)]/15 flex items-center justify-center shrink-0 mt-0.5">
            {isEditing ? (
              <Save className="w-4 h-4 text-[var(--color-ea-navy)]" />
            ) : (
              <Calculator className="w-4 h-4 text-[var(--color-ea-navy)]" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold font-display text-[var(--color-ea-navy)] leading-tight">
              {isEditing ? 'Edit Score Entry' : 'Add Recruitment Score'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              {isEditing
                ? `Updating entry for ${editingEntry?.memberName}.`
                : isAdmin
                  ? 'Signed in as Score Admin — you can manage point options, save defaults for everyone, and score any teammate.'
                  : (
                    <>
                      {currentUserEmail ? `Signed in as ${currentUserEmail}. ` : ''}
                      Only <span className="font-mono text-slate-700">{ADMIN_EMAIL}</span> can edit
                      defaults or other teammates&apos; scores.
                      {onSwitchAccount && (
                        <>
                          {' '}
                          <button
                            type="button"
                            onClick={onSwitchAccount}
                            className="font-semibold text-[var(--color-ea-navy)] underline hover:text-[var(--color-ea-crimson)]"
                          >
                            Switch Account
                          </button>
                        </>
                      )}
                    </>
                  )}
            </p>
          </div>
        </div>
        {isModal && onClose && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            aria-label="Close score logger"
            onClick={onClose}
            className="p-2 -mr-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </motion.button>
        )}
      </div>

      {!isEditing && (
        <div
          role="group"
          aria-label="Score entry mode"
          className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-[var(--color-ea-silver-soft)] border border-[var(--color-ea-border)] rounded-xl"
        >
          <button
            type="button"
            onClick={() => setLoggerMode('stages')}
            className={`relative inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              loggerMode === 'stages'
                ? 'text-[var(--color-ea-navy)]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {loggerMode === 'stages' && (
              <motion.span
                layoutId="ea-logger-mode-pill"
                transition={EA_SPRING.snap}
                className="absolute inset-0 bg-white rounded-lg shadow-xs border border-[var(--color-ea-border)]/70"
              />
            )}
            <Layers className="relative z-10 w-3.5 h-3.5 shrink-0" />
            <span className="relative z-10 truncate">Candidate Stages</span>
          </button>
          <button
            type="button"
            onClick={() => setLoggerMode('custom')}
            className={`relative px-3.5 py-2 sm:py-1.5 text-xs font-semibold rounded-lg transition-colors truncate ${
              loggerMode === 'custom'
                ? 'text-[var(--color-ea-navy)]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {loggerMode === 'custom' && (
              <motion.span
                layoutId="ea-logger-mode-pill"
                transition={EA_SPRING.snap}
                className="absolute inset-0 bg-white rounded-lg shadow-xs border border-[var(--color-ea-border)]/70"
              />
            )}
            <span className="relative z-10 truncate">Single Rule / Custom</span>
          </button>
        </div>
      )}

      <AnimatePresence>
        {errorMsg && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="p-3 rounded-xl bg-[var(--color-ea-crimson-soft)] border border-red-200 text-xs font-medium text-red-800"
          >
            {errorMsg}
          </motion.div>
        )}

        {successMsg && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="p-3 rounded-xl bg-[var(--color-ea-emerald-soft)] border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0 text-[var(--color-ea-emerald)]" />
            <span>{successMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Teammate Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="score-member" className="text-xs font-semibold text-slate-700">
              Teammate
            </label>
            {isAdmin && !isEditing && (
              <button
                type="button"
                onClick={() => setShowNewMember(!showNewMember)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F2942] hover:text-[#C81E1E]"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{showNewMember ? 'Select Existing' : '+ Add New Teammate'}</span>
              </button>
            )}
          </div>

          {isEditing ? (
            <div className="px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-medium">
              {editingEntry?.memberName}
            </div>
          ) : !isAdmin ? (
            <div className="px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-medium">
              {ownMember
                ? `${ownMember.name}${ownMember.role ? ` — ${ownMember.role}` : ''}`
                : 'Your Teammate Profile'}
            </div>
          ) : !showNewMember ? (
            <select
              id="score-member"
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            >
              {members.length === 0 && <option value="">No teammates yet</option>}
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.role ? ` — ${m.role}` : ''}
                </option>
              ))}
            </select>
          ) : (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN}
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  placeholder="Teammate name *"
                  className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
                />
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.MAX_ROLE_LEN}
                  value={newMemberRole}
                  onChange={(e) => setNewMemberRole(e.target.value)}
                  placeholder="Desk / Role (optional)"
                  className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
                />
              </div>
              <div className="flex justify-end gap-2">
                {members.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowNewMember(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCreateInlineMember}
                  disabled={addingMember}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{addingMember ? 'Adding...' : 'Add & Select'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {!isEditing && loggerMode === 'stages' ? (
          <div className="space-y-4">
            {activeStages.length > 0 && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    1. Recruitment Stages (Set Count Each)
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeStages.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => applyStagePreset([activeStages[0].id, activeStages[1].id])}
                        className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded"
                      >
                        +1 {activeStages[0].name.split(' ')[0]} &amp; {activeStages[1].name.split(' ')[0]}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => applyStagePreset(activeStages.map((s) => s.id))}
                      className="px-2.5 py-1 text-[11px] font-medium text-[#0F2942] bg-slate-100 hover:bg-slate-200 rounded"
                    >
                      +1 All {activeStages.length}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeStages.map((stage, idx) => {
                    const qty = getQtyNum(stage.id);
                    const active = qty > 0;
                    const linePts = Math.round(stage.points * qty * 100) / 100;
                    return (
                      <motion.div
                        key={stage.id}
                        whileTap={{ scale: 0.97 }}
                        transition={EA_SPRING.pop}
                        onClick={() => {
                          if (qty === 0) {
                            playScoreFeedback({ enabled: Boolean(soundEnabled), kind: 'step' });
                            setItemQty(stage.id, '1');
                          }
                        }}
                        className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          active
                            ? 'border-[#0F2942] bg-[#0F2942]/5'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-900 leading-snug break-words">
                            {idx + 1}. {stage.name}
                          </p>
                          <p
                            key={`${stage.id}-${active ? linePts : 'idle'}`}
                            className={`text-[11px] font-mono tabular-nums font-semibold ${
                              stage.points < 0 ? 'text-[#C81E1E]' : 'text-emerald-700'
                            } ${active ? 'rk-pop-tick inline-block' : ''}`}
                          >
                            {stage.points >= 0 ? `+${stage.points}` : stage.points} each
                            {active ? ` · ${linePts >= 0 ? `+${linePts}` : linePts}` : ''}
                          </p>
                        </div>
                        <div
                          className="inline-flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            aria-label={`Decrease ${stage.name}`}
                            disabled={qty <= 0}
                            onClick={() => stepItemQty(stage.id, -1)}
                            className="w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--color-ea-border)] bg-white text-slate-600 hover:text-[var(--color-ea-navy)] hover:border-[var(--color-ea-border-strong)] disabled:opacity-40 transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                          </motion.button>
                          <input
                            type="number"
                            step="any"
                            min={0}
                            max={VALIDATION_LIMITS.MAX_MULTIPLIER}
                            aria-label={`${stage.name} count`}
                            value={quantities[stage.id] ?? ''}
                            placeholder="0"
                            onChange={(e) => setItemQty(stage.id, e.target.value)}
                            className="w-11 h-8 sm:h-7 text-center text-sm sm:text-xs font-mono tabular-nums font-bold text-slate-900 bg-white border border-[var(--color-ea-border-strong)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-ea-navy)]/30"
                          />
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            aria-label={`Increase ${stage.name}`}
                            onClick={() => stepItemQty(stage.id, 1)}
                            className="w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--color-ea-border)] bg-white text-slate-600 hover:text-[var(--color-ea-navy)] hover:border-[var(--color-ea-border-strong)] transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                          </motion.button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </>
            )}

            {(activeSources.length > 0 || activeGoogleReview) && (
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-700">
                  2. Candidate Source &amp; Google Review (Set Count Each)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    ...activeSources,
                    ...(activeGoogleReview ? [activeGoogleReview] : []),
                  ].map((item) => {
                    const isReview = Boolean(activeGoogleReview && item.id === activeGoogleReview.id);
                    const qty = getQtyNum(item.id);
                    const active = qty > 0;
                    const linePts = Math.round(item.points * qty * 100) / 100;
                    return (
                      <motion.div
                        key={item.id}
                        whileTap={{ scale: 0.97 }}
                        transition={EA_SPRING.pop}
                        onClick={() => {
                          if (qty === 0) {
                            playScoreFeedback({ enabled: Boolean(soundEnabled), kind: 'step' });
                            setItemQty(item.id, '1');
                          }
                        }}
                        className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          active
                            ? item.points < 0
                              ? 'border-[var(--color-ea-crimson)] bg-[var(--color-ea-crimson-soft)]/70'
                              : 'border-[var(--color-ea-emerald)] bg-[var(--color-ea-emerald-soft)]/70'
                            : item.points < 0
                              ? 'border-red-200/80 bg-red-50/15 hover:border-red-300'
                              : 'border-[var(--color-ea-border)] bg-white hover:border-[var(--color-ea-border-strong)]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-900 flex items-start gap-1 leading-snug">
                            {isReview && <Star className={`w-3 h-3 text-amber-500 shrink-0 mt-0.5 ${active ? 'rk-pop-tick' : ''}`} />}
                            <span className="break-words">
                              {isReview ? item.name : item.name.replace(/\s*Candidate$/i, '')}
                            </span>
                          </p>
                          <p
                            key={`${item.id}-${active ? linePts : 'idle'}`}
                            className={`text-[11px] font-mono tabular-nums font-semibold ${
                              item.points < 0 ? 'text-[var(--color-ea-crimson)]' : 'text-[var(--color-ea-emerald)]'
                            } ${active ? 'rk-pop-tick inline-block' : ''}`}
                          >
                            {item.points >= 0 ? `+${item.points}` : item.points} each
                            {active ? ` · ${linePts >= 0 ? `+${linePts}` : linePts}` : ''}
                          </p>
                        </div>
                        <div
                          className="inline-flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            aria-label={`Decrease ${item.name}`}
                            disabled={qty <= 0}
                            onClick={() => stepItemQty(item.id, -1)}
                            className="w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--color-ea-border)] bg-white text-slate-600 hover:text-[var(--color-ea-navy)] hover:border-[var(--color-ea-border-strong)] disabled:opacity-40 transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                          </motion.button>
                          <input
                            type="number"
                            step="any"
                            min={0}
                            max={VALIDATION_LIMITS.MAX_MULTIPLIER}
                            aria-label={`${item.name} count`}
                            value={quantities[item.id] ?? ''}
                            placeholder="0"
                            onChange={(e) => setItemQty(item.id, e.target.value)}
                            className="w-11 h-8 sm:h-7 text-center text-sm sm:text-xs font-mono tabular-nums font-bold text-slate-900 bg-white border border-[var(--color-ea-border-strong)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-ea-navy)]/30"
                          />
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            aria-label={`Increase ${item.name}`}
                            onClick={() => stepItemQty(item.id, 1)}
                            className="w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--color-ea-border)] bg-white text-slate-600 hover:text-[var(--color-ea-navy)] hover:border-[var(--color-ea-border-strong)] transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                          </motion.button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}

            {customMetrics.length > 0 && (
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-700">
                  3. Custom &amp; Negative Rules (Set Count Each)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {customMetrics.map((item) => {
                    const isNeg = item.points < 0;
                    const qty = getQtyNum(item.id);
                    const active = qty > 0;
                    const linePts = Math.round(item.points * qty * 100) / 100;
                    return (
                      <motion.div
                        key={item.id}
                        whileTap={{ scale: 0.97 }}
                        transition={EA_SPRING.pop}
                        onClick={() => {
                          if (qty === 0) {
                            playScoreFeedback({ enabled: Boolean(soundEnabled), kind: 'step' });
                            setItemQty(item.id, '1');
                          }
                        }}
                        className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          active
                            ? isNeg
                              ? 'border-[var(--color-ea-crimson)] bg-[var(--color-ea-crimson-soft)]/70'
                              : 'border-[var(--color-ea-navy)] bg-[var(--color-ea-navy-soft)]'
                            : isNeg
                              ? 'border-red-200/80 bg-red-50/15 hover:border-red-300'
                              : 'border-[var(--color-ea-border)] bg-white hover:border-[var(--color-ea-border-strong)]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-900 leading-snug break-words">
                            {item.name}
                          </p>
                          <p
                            key={`${item.id}-${active ? linePts : 'idle'}`}
                            className={`text-[11px] font-mono tabular-nums font-semibold ${
                              isNeg ? 'text-[var(--color-ea-crimson)]' : 'text-[var(--color-ea-emerald)]'
                            } ${active ? 'rk-pop-tick inline-block' : ''}`}
                          >
                            {item.points >= 0 ? `+${item.points}` : item.points} each
                            {active ? ` · ${linePts >= 0 ? `+${linePts}` : linePts}` : ''}
                          </p>
                        </div>
                        <div
                          className="inline-flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            aria-label={`Decrease ${item.name}`}
                            disabled={qty <= 0}
                            onClick={() => stepItemQty(item.id, -1)}
                            className="w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--color-ea-border)] bg-white text-slate-600 hover:text-[var(--color-ea-navy)] hover:border-[var(--color-ea-border-strong)] disabled:opacity-40 transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                          </motion.button>
                          <input
                            type="number"
                            step="any"
                            min={0}
                            max={VALIDATION_LIMITS.MAX_MULTIPLIER}
                            aria-label={`${item.name} count`}
                            value={quantities[item.id] ?? ''}
                            placeholder="0"
                            onChange={(e) => setItemQty(item.id, e.target.value)}
                            className="w-11 h-8 sm:h-7 text-center text-sm sm:text-xs font-mono tabular-nums font-bold text-slate-900 bg-white border border-[var(--color-ea-border-strong)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-ea-navy)]/30"
                          />
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            aria-label={`Increase ${item.name}`}
                            onClick={() => stepItemQty(item.id, 1)}
                            className="w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--color-ea-border)] bg-white text-slate-600 hover:text-[var(--color-ea-navy)] hover:border-[var(--color-ea-border-strong)] transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                          </motion.button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="candidate-label"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Note / Mandate <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="candidate-label"
                type="text"
                maxLength={VALIDATION_LIMITS.MAX_NOTE_LEN}
                value={batchNote}
                onChange={(e) => setBatchNote(e.target.value)}
                placeholder="e.g. Today's sourcing & 4 Google reviews"
                className="w-full px-3 py-2.5 text-sm bg-white border border-[var(--color-ea-border-strong)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-ea-navy)]/30"
              />
            </div>

            {/* Clear Itemized XP Total Preview */}
            <div className="ea-card-elevated rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-slate-600 flex items-center gap-1.5 font-medium">
                  <Calculator className="w-3.5 h-3.5 text-[var(--color-ea-navy)] shrink-0" />
                  <span>
                    {!stageBundle.hasSelection
                      ? 'Enter counts above to auto-calculate XP'
                      : `${stageBundle.lines.length} ${
                          stageBundle.lines.length === 1 ? 'category' : 'categories'
                        } · ${stageBundle.totalQuantity} total qty`}
                  </span>
                </span>
                <span
                  key={stageBundle.hasSelection ? `bundle-total-${stageBundle.totalPoints}` : 'bundle-empty'}
                  className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-sm sm:text-base font-bold font-mono tabular-nums shrink-0 ${
                    stageBundle.hasSelection ? 'rk-pop-tick ' : ''
                  }${
                    stageBundle.totalPoints < 0
                      ? 'bg-[var(--color-ea-crimson-soft)] border-red-200 text-[var(--color-ea-crimson)]'
                      : stageBundle.hasSelection
                        ? 'bg-[var(--color-ea-emerald-soft)] border-emerald-200 text-[var(--color-ea-emerald)]'
                        : 'bg-white border-[var(--color-ea-border)] text-slate-500'
                  }`}
                >
                  {stageBundle.totalPoints >= 0
                    ? `+${stageBundle.totalPoints}`
                    : stageBundle.totalPoints}{' '}
                  pts
                </span>
              </div>

              <div
                className="rk-panel-collapse"
                data-open={stageBundle.hasSelection ? 'true' : 'false'}
                aria-hidden={!stageBundle.hasSelection}
              >
                <div className="rk-panel-collapse-inner">
                  <div className="pt-2 border-t border-[var(--color-ea-border)] flex flex-wrap gap-1.5">
                    {stageBundle.lines.map((line) => {
                      const lineTotal = Math.round(line.unitPoints * line.quantity * 100) / 100;
                      return (
                        <span
                          key={line.id}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono tabular-nums ${
                            lineTotal < 0
                              ? 'bg-[var(--color-ea-crimson-soft)] border-red-200/80 text-[var(--color-ea-crimson)]'
                              : 'bg-white border-[var(--color-ea-border)] text-slate-700'
                          }`}
                        >
                          <span className="font-sans font-medium truncate max-w-36">{line.name}</span>
                          <span className="text-slate-400">×{line.quantity}</span>
                          <span className="font-bold">
                            {lineTotal >= 0 ? `+${lineTotal}` : lineTotal}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="block text-xs font-semibold text-slate-700">Scoring Category</span>
                {isAdmin && !isEditing && onDeleteMetric && availableSingleMetrics.length > 0 && (
                  <span className="text-[11px] text-slate-400">
                    Tap trash on any option to remove it for all
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-0.5">
                {availableSingleMetrics.map((metric) => {
                  const active = selectedMetricId === metric.id;
                  const isConfirmingDel = confirmDeleteMetricId === metric.id;
                  const isDeletingThis = deletingMetricId === metric.id;
                  return (
                    <div
                      key={metric.id}
                      onClick={() => handleSelectMetric(metric)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectMetric(metric);
                        }
                      }}
                      className={`text-left px-3 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                        active
                          ? 'border-[#0F2942] bg-[#0F2942]/5 text-slate-900'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="text-xs font-medium leading-snug break-words min-w-0 flex-1">
                        {metric.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`font-mono tabular-nums text-xs font-semibold ${
                            metric.defaultPoints < 0 ? 'text-[#C81E1E]' : 'text-emerald-700'
                          }`}
                        >
                          {metric.defaultPoints >= 0
                            ? `+${metric.defaultPoints}`
                            : metric.defaultPoints}
                          {metric.multiplier !== 1 ? ` × ${metric.multiplier}` : ''}
                        </span>
                        {isAdmin && !isEditing && onDeleteMetric && (
                          <div
                            className="inline-flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isConfirmingDel ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isDeletingThis}
                                  aria-label={`Confirm remove ${metric.name}`}
                                  onClick={() => handleDeleteCategory(metric.id)}
                                  className="px-1.5 py-0.5 text-[10px] font-semibold text-white bg-[#C81E1E] rounded hover:bg-[#A61717]"
                                >
                                  {isDeletingThis ? '...' : 'Del'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeletingThis}
                                  aria-label="Cancel remove"
                                  onClick={() => setConfirmDeleteMetricId(null)}
                                  className="px-1 py-0.5 text-[10px] text-slate-600 bg-slate-100 rounded hover:bg-slate-200"
                                >
                                  ✕
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Remove ${metric.name} option`}
                                title={`Remove ${metric.name}`}
                                onClick={() => setConfirmDeleteMetricId(metric.id)}
                                className="p-1 text-slate-400 hover:text-[#C81E1E] hover:bg-red-50 rounded transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => handleSelectMetric('custom')}
                  className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                    selectedMetricId === 'custom'
                      ? 'border-[#0F2942] bg-[#0F2942]/5 text-slate-900'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="text-xs font-medium">Custom Category</span>
                  <span className="font-mono text-xs text-slate-500">Manual</span>
                </button>
              </div>

              {selectedMetricId === 'custom' && (
                <div className="space-y-2 mt-2">
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.MAX_METRIC_NAME_LEN}
                    value={customMetricName}
                    onChange={(e) => setCustomMetricName(e.target.value)}
                    placeholder="Category name (e.g. Executive Closure, Offer Backout)"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
                  />
                  {isAdmin && !isEditing && onAddMetric && (
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={saveCustomAsRule}
                        onChange={(e) => setSaveCustomAsRule(e.target.checked)}
                        className="rounded border-slate-300 text-[#0F2942] focus:ring-[#0F2942]"
                      />
                      <span>
                        Save &ldquo;{customMetricName.trim() || 'new rule'}&rdquo; as a permanent
                        default option for everyone
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
              <div className="sm:col-span-4">
                <label
                  htmlFor="base-points"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Base Points (+ / −)
                </label>
                <div className="flex items-center gap-1.5">
                  <div
                    role="group"
                    aria-label="Base point sign"
                    className="inline-flex rounded-lg border border-slate-300 overflow-hidden shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setBasePoints(String(Math.abs(Number.isFinite(parsedBase) && parsedBase !== 0 ? parsedBase : 10)))
                      }
                      aria-label="Positive points"
                      className={`px-2 py-2.5 text-xs font-bold transition-colors ${
                        !Number.isFinite(parsedBase) || parsedBase >= 0
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBasePoints(String(-Math.abs(Number.isFinite(parsedBase) && parsedBase !== 0 ? parsedBase : 10)))
                      }
                      aria-label="Negative points"
                      className={`px-2 py-2.5 text-xs font-bold transition-colors ${
                        Number.isFinite(parsedBase) && parsedBase < 0
                          ? 'bg-[#C81E1E] text-white'
                          : 'bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      −
                    </button>
                  </div>
                  <input
                    id="base-points"
                    type="number"
                    step="any"
                    min={VALIDATION_LIMITS.MIN_BASE_POINTS}
                    max={VALIDATION_LIMITS.MAX_BASE_POINTS}
                    value={basePoints}
                    onChange={(e) => setBasePoints(e.target.value)}
                    className="w-full min-w-0 px-2.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
                  />
                </div>
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="multiplier"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Multiplier
                </label>
                <input
                  id="multiplier"
                  type="number"
                  step="any"
                  min={VALIDATION_LIMITS.MIN_MULTIPLIER}
                  max={VALIDATION_LIMITS.MAX_MULTIPLIER}
                  value={multiplier}
                  onChange={(e) => setMultiplier(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
                />
              </div>

              <div className="sm:col-span-4">
                <div className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <span className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Total</span>
                  </span>
                  <span
                    key={`custom-total-${calculatedTotal}`}
                    className={`text-base font-bold font-mono tabular-nums rk-pop-tick inline-block ${
                      calculatedTotal >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {calculatedTotal >= 0 ? `+${calculatedTotal}` : calculatedTotal} pts
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 mr-1">Quick multiplier:</span>
              {QUICK_MULTIPLIERS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMultiplier(String(m))}
                  className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md border transition-colors ${
                    Number(multiplier) === m
                      ? 'border-[#0F2942] bg-[#0F2942]/10 text-[#0F2942] font-semibold'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {m}x
                </button>
              ))}
            </div>

            {isSelectedRuleModified && onUpdateMetric && selectedExistingMetric && (
              <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 space-y-2">
                <label className="flex items-start gap-2 text-xs text-amber-950 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={saveEditedAsDefault}
                    onChange={(e) => setSaveEditedAsDefault(e.target.checked)}
                    className="mt-0.5 rounded border-amber-400 text-[#0F2942] focus:ring-[#0F2942]"
                  />
                  <span>
                    Save{' '}
                    <strong className="font-mono">
                      {validBase >= 0 ? `+${validBase}` : validBase} pts ({validMult}x)
                    </strong>{' '}
                    as the new default for <strong>{selectedExistingMetric.name}</strong> (applies
                    for everyone)
                  </span>
                </label>
              </div>
            )}

            <div>
              <label
                htmlFor="score-note"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Note / Reason <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="score-note"
                type="text"
                maxLength={VALIDATION_LIMITS.MAX_NOTE_LEN}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Closed Senior Plant Head mandate ahead of target"
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
              />
            </div>
          </>
        )}

        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center sm:justify-end gap-2.5 border-t border-[var(--color-ea-border)]">
          {isModal && onClose && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-[var(--color-ea-border-strong)] rounded-xl hover:bg-[var(--color-ea-surface)] transition-colors"
            >
              Cancel
            </motion.button>
          )}
          {!isEditing &&
            loggerMode === 'custom' &&
            isAdmin &&
            ((isSelectedRuleModified && onUpdateMetric) ||
              (isCustomCategorySelected &&
                onAddMetric &&
                customMetricName.trim().length > 0 &&
                customMetricName.trim().toLowerCase() !== 'custom points')) && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={savingRuleOnly || submitting}
                onClick={handleSaveRuleOnly}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[var(--color-ea-navy)] bg-[var(--color-ea-navy-soft)] border border-[var(--color-ea-navy)]/20 rounded-xl hover:bg-slate-200/70 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingRuleOnly ? 'Saving Rule...' : 'Save Default Only'}</span>
              </motion.button>
            )}
          <motion.button
            type="submit"
            whileTap={{ scale: 0.96 }}
            disabled={
              submitting ||
              savingRuleOnly ||
              (!isEditing && !isAdmin && !ownMember) ||
              (!isEditing && loggerMode === 'stages' && !stageBundle.hasSelection)
            }
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[var(--color-ea-crimson)] rounded-xl hover:bg-[#a61717] disabled:opacity-60 shadow-xs transition-colors whitespace-nowrap"
          >
            {isEditing ? (
              <Save className="w-4 h-4" />
            ) : (loggerMode === 'stages' ? stageBundle.totalPoints : calculatedTotal) < 0 ? (
              <Minus className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span
              key={
                submitting
                  ? 'submitting'
                  : isEditing
                    ? 'editing'
                    : loggerMode === 'stages'
                      ? `stage-btn-${stageBundle.totalPoints}`
                      : `custom-btn-${calculatedTotal}`
              }
              className={
                !submitting &&
                ((loggerMode === 'stages' && stageBundle.hasSelection) ||
                  (loggerMode === 'custom' && calculatedTotal !== 0))
                  ? 'rk-pop-tick inline-block tabular-nums'
                  : 'tabular-nums'
              }
            >
              {submitting
                ? isEditing
                  ? 'Saving...'
                  : 'Recording...'
                : isEditing
                  ? 'Save Changes'
                  : loggerMode === 'stages'
                    ? `Record ${
                        stageBundle.totalPoints >= 0
                          ? `+${stageBundle.totalPoints}`
                          : stageBundle.totalPoints
                      } pts`
                    : `Record ${calculatedTotal >= 0 ? `+${calculatedTotal}` : calculatedTotal} pts`}
            </span>
          </motion.button>
        </div>
      </form>
    </motion.div>
  );
};
