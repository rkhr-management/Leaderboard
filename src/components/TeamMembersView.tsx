import React, { useState } from 'react';
import { Copy, Check, Plus, Shield, Trash2, UserPlus } from 'lucide-react';
import { ADMIN_EMAIL, BoardMember, VALIDATION_LIMITS } from '../types';

interface TeamMembersViewProps {
  members: BoardMember[];
  currentAccountId: string | null;
  isAdmin: boolean;
  shareUrl: string;
  onAddMember: (name: string, role: string) => Promise<BoardMember>;
  onDeleteMember: (memberId: string) => Promise<void>;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const TeamMembersView: React.FC<TeamMembersViewProps> = ({
  members,
  currentAccountId,
  isAdmin,
  shareUrl,
  onAddMember,
  onDeleteMember,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [adding, setAdding] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMsg('Please enter a teammate name.');
      return;
    }
    setAdding(true);
    setErrorMsg(null);
    try {
      await onAddMember(cleanName, role.trim());
      setName('');
      setRole('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to add teammate.');
    } finally {
      setAdding(false);
    }
  };

  const handleConfirmDelete = async (memberId: string) => {
    setRemovingId(memberId);
    setErrorMsg(null);
    try {
      await onDeleteMember(memberId);
      setConfirmRemoveId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove teammate.');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Board Teammates ({members.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Teammates join automatically when they sign in with their email and name.
          </p>
        </div>

        {errorMsg && !adding && (
          <div
            role="alert"
            className="mx-5 mt-4 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
          >
            {errorMsg}
          </div>
        )}

        {members.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No teammates listed yet. Share the link so teammates can sign in and join.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {members.map((member) => {
              const canDelete = isAdmin;
              const isConfirming = confirmRemoveId === member.id;
              const isRemoving = removingId === member.id;
              return (
                <div
                  key={member.id}
                  className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50/70"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold text-white shrink-0"
                      style={{ backgroundColor: member.avatarColor || '#0F2942' }}
                    >
                      {getInitials(member.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {member.name}
                        {currentAccountId && member.linkedAccountId === currentAccountId && (
                          <span className="ml-2 text-xs font-medium text-[#C81E1E]">· You</span>
                        )}
                      </p>
                      {member.role && (
                        <p className="text-xs text-slate-500 truncate">{member.role}</p>
                      )}
                    </div>
                  </div>
                  {canDelete && (
                    isConfirming ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isRemoving}
                          onClick={() => setConfirmRemoveId(null)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isRemoving}
                          onClick={() => handleConfirmDelete(member.id)}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-[#C81E1E] rounded-md hover:bg-[#A61717] disabled:opacity-60"
                        >
                          {isRemoving ? 'Removing...' : 'Confirm Remove'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Remove ${member.name}`}
                        onClick={() => setConfirmRemoveId(member.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-md transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-6">
        {isAdmin ? (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0F2942]" />
              <h3 className="text-base font-semibold text-slate-900">Add Teammate (Admin)</h3>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}

            <div>
              <label htmlFor="team-member-name" className="block text-xs font-medium text-slate-700 mb-1">
                Teammate Name <span className="text-red-600">*</span>
              </label>
              <input
                id="team-member-name"
                type="text"
                required
                maxLength={VALIDATION_LIMITS.MAX_DISPLAY_NAME_LEN}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rohan Mehta"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
              />
            </div>

            <div>
              <label htmlFor="team-member-role" className="block text-xs font-medium text-slate-700 mb-1">
                Desk or Role <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="team-member-role"
                type="text"
                maxLength={VALIDATION_LIMITS.MAX_ROLE_LEN}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Executive Search, Pharma & GCC Desk"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
              />
            </div>

            <button
              type="submit"
              disabled={adding}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] disabled:opacity-60 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{adding ? 'Adding...' : 'Add to Board'}</span>
            </button>
          </form>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-slate-900">
              <Shield className="w-4 h-4 text-slate-500" />
              <h3 className="text-sm font-semibold">Team Permissions</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Teammates are added automatically when they sign in with their email and name.
              Only <span className="font-mono text-slate-900">{ADMIN_EMAIL}</span> can manage other
              teammates or edit another teammate&apos;s scores.
            </p>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Share Board Link</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Anyone with this link can view the live leaderboard, top 3 rankings, and day-wise
            scores immediately—and sign in with their name and email to track their own score.
          </p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label="Shareable board URL"
              className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
