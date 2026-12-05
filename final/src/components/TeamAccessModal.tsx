import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Trash2, UserPlus, Users, X } from 'lucide-react';
import {
  addStaffMember,
  listStaffMembers,
  removeStaffMember,
  type StaffMemberRecord,
} from '../services/firestoreRentalService';

interface TeamAccessModalProps {
  open: boolean;
  currentUid: string;
  currentEmail: string;
  workspaceOwnerId: string;
  onClose: () => void;
}

const BRANCH_OPTIONS = [
  'Bharatpur-10, Balmandir Road (Nearby Aroma College)',
  'Gaindakot-4, Congress Chowk, Nawalpur (Bigmart Aagadi)',
];

export function TeamAccessModal({
  open,
  currentUid,
  currentEmail,
  workspaceOwnerId,
  onClose,
}: TeamAccessModalProps) {
  const [staff, setStaff] = useState<StaffMemberRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [staffUid, setStaffUid] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [branch, setBranch] = useState(BRANCH_OPTIONS[0]);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const isOwner = currentUid === workspaceOwnerId;

  const loadStaff = useCallback(async () => {
    if (!isOwner) return;
    setLoading(true);
    setError('');
    try {
      const items = await listStaffMembers(workspaceOwnerId);
      setStaff(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load staff list');
    } finally {
      setLoading(false);
    }
  }, [isOwner, workspaceOwnerId]);

  useEffect(() => {
    if (open && isOwner) {
      void loadStaff();
    }
  }, [open, isOwner, loadStaff]);

  if (!open) return null;

  async function handleCopyUid() {
    try {
      await navigator.clipboard.writeText(currentUid);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }

  async function handleAddStaff(e: FormEvent) {
    e.preventDefault();
    if (!staffUid.trim() || !displayName.trim()) {
      setError('Staff User ID and name are required.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await addStaffMember(workspaceOwnerId, currentUid, {
        uid: staffUid.trim(),
        displayName: displayName.trim(),
        branch,
      });
      setStaffUid('');
      setDisplayName('');
      await loadStaff();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not authorize staff account');
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(uid: string) {
    setError('');
    try {
      await removeStaffMember(uid);
      setStaff((prev) => prev.filter((item) => item.uid !== uid));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove staff member');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-teal-700" />
            <h3 id="team-modal-title" className="text-base font-semibold text-slate-900">
              Multi-Device &amp; Branch Staff Sync
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-2 text-sm">
            <p className="font-medium text-slate-900">Your Signed-In Account</p>
            <p className="text-xs text-slate-600">{currentEmail}</p>
            <div className="flex items-center justify-between gap-2 pt-1">
              <code className="text-xs font-mono text-slate-700 bg-white border border-slate-200 px-2.5 py-1.5 rounded truncate flex-1">
                {currentUid}
              </code>
              <button
                type="button"
                onClick={handleCopyUid}
                className="min-h-[32px] px-3 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md inline-flex items-center gap-1.5 shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy UID'}</span>
              </button>
            </div>
            <p className="text-xs text-slate-500 pt-1">
              Signing in with this same Google account on any phone, tablet, or computer syncs all fleet changes automatically in real time.
            </p>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-md">
              {error}
            </div>
          )}

          {isOwner ? (
            <>
              <form onSubmit={handleAddStaff} className="space-y-3 border-t border-slate-200 pt-4">
                <p className="text-sm font-semibold text-slate-900">
                  Link Another Staff Google Account
                </p>
                <p className="text-xs text-slate-500">
                  If a branch counter uses a separate Google login, ask them to sign in, copy their UID above, and add it here.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="staff-uid" className="block text-xs font-medium text-slate-700 mb-1">
                      Staff User ID (UID)
                    </label>
                    <input
                      id="staff-uid"
                      type="text"
                      value={staffUid}
                      onChange={(e) => setStaffUid(e.target.value)}
                      placeholder="Paste Firebase UID"
                      className="w-full min-h-[38px] px-3 py-1.5 text-xs font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="staff-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Staff Name
                    </label>
                    <input
                      id="staff-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Gaindakot Desk"
                      className="w-full min-h-[38px] px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                    />
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <select
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    aria-label="Staff Branch"
                    className="flex-1 min-h-[38px] px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                  >
                    {BRANCH_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[38px] px-4 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-md inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{saving ? 'Linking...' : 'Authorize Staff'}</span>
                  </button>
                </div>
              </form>

              <div className="border-t border-slate-200 pt-4 space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  Linked Branch Accounts ({staff.length})
                </p>
                {loading ? (
                  <p className="text-xs text-slate-500">Loading authorized staff...</p>
                ) : staff.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No separate staff accounts linked yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                    {staff.map((member) => (
                      <li
                        key={member.uid}
                        className="px-3 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">{member.displayName}</p>
                          <p className="text-slate-500 truncate">{member.branch}</p>
                          <p className="font-mono text-[11px] text-slate-400 truncate">{member.uid}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemove(member.uid)}
                          className="p-1.5 text-slate-400 hover:text-rose-700 rounded shrink-0"
                          aria-label={`Revoke ${member.displayName}`}
                          title="Revoke access"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-md text-xs text-teal-900">
              You are synced as an authorized branch staff member to workspace{' '}
              <span className="font-mono">{workspaceOwnerId}</span>.
            </div>
          )}

          <div className="flex justify-end pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-4 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
