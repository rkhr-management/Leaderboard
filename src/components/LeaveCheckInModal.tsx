import React, { useEffect, useMemo, useState } from 'react';
import { CalendarCheck2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { CarryForwardReportedStatus, VALIDATION_LIMITS } from '../types';
import { MissedWorkingDay } from '../utils/carryForward';
import { EA_DURATION, EA_EASE, EA_SPRING } from '../utils/motion';
import { LeaveCheckInSubmissionItem } from '../services/boardService';

interface LeaveCheckInModalProps {
  memberName: string;
  missedDays: MissedWorkingDay[];
  fullDayTarget: number;
  halfDayTarget: number;
  onSubmit: (items: LeaveCheckInSubmissionItem[]) => Promise<void>;
  onSnooze: () => void;
}

interface DayDraft {
  reportedStatus: CarryForwardReportedStatus;
  doneCount: string;
  note: string;
}

export const LeaveCheckInModal: React.FC<LeaveCheckInModalProps> = ({
  memberName,
  missedDays,
  fullDayTarget,
  halfDayTarget,
  onSubmit,
  onSnooze,
}) => {
  const initialDrafts = useMemo(() => {
    const map: Record<string, DayDraft> = {};
    for (const day of missedDays) {
      map[day.dateKey] = {
        reportedStatus: 'leave',
        doneCount: '0',
        note: '',
      };
    }
    return map;
  }, [missedDays]);

  const [drafts, setDrafts] = useState<Record<string, DayDraft>>(initialDrafts);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onSnooze();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSnooze, submitting]);

  const updateDraft = (dateKey: string, patch: Partial<DayDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [dateKey]: {
        ...(prev[dateKey] || { reportedStatus: 'leave', doneCount: '0', note: '' }),
        ...patch,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const items: LeaveCheckInSubmissionItem[] = missedDays.map((day) => {
      const d = drafts[day.dateKey] || { reportedStatus: 'leave', doneCount: '0', note: '' };
      return {
        dateKey: day.dateKey,
        reportedStatus: d.reportedStatus,
        doneCount:
          d.reportedStatus === 'leave'
            ? 0
            : Math.max(0, Math.round(Number(d.doneCount) || 0)),
        note: d.note.trim(),
      };
    });

    setSubmitting(true);
    try {
      await onSubmit(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save check-in.');
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leave-checkin-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.97, transition: { duration: EA_DURATION.micro, ease: EA_EASE } }}
        transition={EA_SPRING.drawer}
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 bg-[#0F2942] px-5 py-4 text-white">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-lg bg-white/10 p-2">
              <CalendarCheck2 className="h-5 w-5" />
            </div>
            <div>
              <h2 id="leave-checkin-title" className="text-base font-bold">
                Welcome back, {memberName}
              </h2>
              <p className="mt-0.5 text-xs text-slate-200">
                We noticed {missedDays.length} blank working {missedDays.length === 1 ? 'day' : 'days'}. Were you on leave? Answers update your sheet immediately and notify admins.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onSnooze}
            className="rounded p-1 text-white/80 hover:text-white"
            aria-label="Remind me later"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
                {error}
              </div>
            )}

            {missedDays.map((day) => {
              const draft = drafts[day.dateKey] || {
                reportedStatus: 'leave' as CarryForwardReportedStatus,
                doneCount: '0',
                note: '',
              };
              return (
                <div
                  key={day.dateKey}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#0F2942] tabular-nums">
                      {day.dateLabel}
                    </span>
                    <div className="inline-flex rounded-md border border-slate-200 bg-white overflow-hidden text-xs">
                      <button
                        type="button"
                        onClick={() => updateDraft(day.dateKey, { reportedStatus: 'leave', doneCount: '0' })}
                        className={`px-2.5 py-1.5 font-semibold ${
                          draft.reportedStatus === 'leave'
                            ? 'bg-[#C81E1E] text-white'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Leave (L)
                      </button>
                      <button
                        type="button"
                        onClick={() => updateDraft(day.dateKey, { reportedStatus: 'half' })}
                        className={`px-2.5 py-1.5 font-semibold border-l border-slate-200 ${
                          draft.reportedStatus === 'half'
                            ? 'bg-amber-600 text-white'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Half ({halfDayTarget})
                      </button>
                      <button
                        type="button"
                        onClick={() => updateDraft(day.dateKey, { reportedStatus: 'full' })}
                        className={`px-2.5 py-1.5 font-semibold border-l border-slate-200 ${
                          draft.reportedStatus === 'full'
                            ? 'bg-[#0F2942] text-white'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Full ({fullDayTarget})
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {draft.reportedStatus !== 'leave' && (
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                        <span>CVs done:</span>
                        <input
                          type="number"
                          min={0}
                          max={VALIDATION_LIMITS.MAX_CF_TARGET}
                          value={draft.doneCount}
                          onChange={(e) =>
                            updateDraft(day.dateKey, { doneCount: e.target.value })
                          }
                          className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums focus:border-[#0F2942] focus:outline-none"
                          required
                        />
                      </label>
                    )}
                    <input
                      type="text"
                      maxLength={VALIDATION_LIMITS.MAX_CF_NOTE_LEN}
                      placeholder={
                        draft.reportedStatus === 'leave'
                          ? 'Optional reason (e.g. sick leave)…'
                          : 'Optional note…'
                      }
                      value={draft.note}
                      onChange={(e) => updateDraft(day.dateKey, { note: e.target.value })}
                      className="flex-1 min-w-[160px] rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs focus:border-[#0F2942] focus:outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onSnooze}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rk-press"
            >
              Remind Me Later
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0F2942] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163A5F] disabled:opacity-50 rk-press"
            >
              {submitting ? 'Saving…' : 'Save Check-In'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};
