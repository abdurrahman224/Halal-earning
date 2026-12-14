import React, { useEffect, useMemo, useState } from 'react';
import { Search, ShieldBan, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import {
  adminCreateWorkerInvite,
  adminFetchUsers,
  adminFetchWorkerInvites,
  adminRevokeWorkerInvite,
  adminUpdateUserRoleOrStatus,
} from '../lib/dbService';
import { BiText, useLang } from '../lib/i18n';
import {
  formatDhakaDateTime,
  formatTaka,
  ROLE_LABELS,
  STATUS_LABELS,
  toBengaliDigits,
  validateBangladeshiPhone,
} from '../lib/utils';
import type { UserProfile, UserRole, UserStatus, WorkerInvite } from '../types';
import { ConfirmModal } from './ConfirmModal';

interface AdminUsersPanelProps {
  currentUser: UserProfile;
  liveCommissionByReseller?: Record<string, number>;
}

type PendingAction =
  | { type: 'status'; user: UserProfile; nextStatus: UserStatus; title: string; desc: string }
  | { type: 'role'; user: UserProfile; nextRole: UserRole; title: string; desc: string }
  | { type: 'revokeInvite'; invite: WorkerInvite; title: string; desc: string }
  | null;

export const AdminUsersPanel: React.FC<AdminUsersPanelProps> = ({
  currentUser,
  liveCommissionByReseller = {},
}) => {
  const { t, lang } = useLang();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invites, setInvites] = useState<WorkerInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | UserStatus>('active');

  // নতুন ওয়ার্কার আমন্ত্রণ ফর্ম
  const [workerName, setWorkerName] = useState('');
  const [workerEmail, setWorkerEmail] = useState('');
  const [workerPhone, setWorkerPhone] = useState('');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const roleText = (role: UserRole) =>
    role === 'admin'
      ? t('অ্যাডমিন', 'Admin')
      : role === 'worker'
        ? t('ওয়ার্কার', 'Worker')
        : t('রিসেলার', 'Reseller');

  const statusText = (status: UserStatus) =>
    status === 'active'
      ? t('সক্রিয়', 'Active')
      : status === 'blocked'
        ? t('ব্লকড', 'Blocked')
        : t('রিমুভড', 'Removed');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [u, inv] = await Promise.all([adminFetchUsers(), adminFetchWorkerInvites()]);
      setUsers(u);
      setInvites(inv);
    } catch (err) {
      console.error(err);
      setErrorMsg(t('ইউজার তালিকা লোড করা যায়নি।', 'Failed to load user list.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || '').includes(q)
      );
    });
  }, [users, searchTerm, roleFilter, statusFilter]);

  const handleCreateWorkerInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);

    if (!workerName.trim() || !workerEmail.trim()) {
      setErrorMsg(t('ওয়ার্কারের নাম ও ইমেইল দিন।', 'Enter worker name and email.'));
      return;
    }

    let normalizedPhone = '';
    if (workerPhone.trim()) {
      const check = validateBangladeshiPhone(workerPhone);
      if (!check.valid) {
        setErrorMsg(t('সঠিক ১১ সংখ্যার বাংলাদেশি ফোন নম্বর দিন।', 'Enter a valid 11-digit Bangladeshi phone number.'));
        return;
      }
      normalizedPhone = check.normalized;
    }

    setInviteBusy(true);
    try {
      await adminCreateWorkerInvite({
        adminUid: currentUser.uid,
        adminName: currentUser.name,
        name: workerName.trim(),
        email: workerEmail.trim(),
        phone: normalizedPhone,
      });
      setWorkerName('');
      setWorkerEmail('');
      setWorkerPhone('');
      setFeedbackMsg(
        t(
          'ওয়ার্কার আমন্ত্রণ তৈরি হয়েছে। এই ইমেইল দিয়ে প্রবেশ করলেই তিনি সরাসরি ওয়ার্কার রোল পাবেন।',
          'Worker invite created. Signing in with this email grants the Worker role automatically.'
        )
      );
      await loadAll();
    } catch {
      setErrorMsg(t('ওয়ার্কার আমন্ত্রণ তৈরি করা যায়নি।', 'Failed to create worker invite.'));
    } finally {
      setInviteBusy(false);
    }
  };

  const executePendingAction = async () => {
    if (!pendingAction) return;
    setActionBusy(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      if (pendingAction.type === 'status') {
        await adminUpdateUserRoleOrStatus({
          targetUser: pendingAction.user,
          adminUid: currentUser.uid,
          adminName: currentUser.name,
          newStatus: pendingAction.nextStatus,
          reasonDetails: `${pendingAction.user.name} (${pendingAction.user.email})-এর স্ট্যাটাস "${STATUS_LABELS[pendingAction.nextStatus]}" করা হয়েছে।`,
        });
        setFeedbackMsg(t('ইউজারের স্ট্যাটাস সফলভাবে পরিবর্তন করা হয়েছে।', 'User status updated successfully.'));
      } else if (pendingAction.type === 'role') {
        await adminUpdateUserRoleOrStatus({
          targetUser: pendingAction.user,
          adminUid: currentUser.uid,
          adminName: currentUser.name,
          newRole: pendingAction.nextRole,
          reasonDetails: `${pendingAction.user.name} (${pendingAction.user.email})-এর রোল "${ROLE_LABELS[pendingAction.nextRole]}" করা হয়েছে।`,
        });
        setFeedbackMsg(t('ইউজারের রোল সফলভাবে পরিবর্তন করা হয়েছে।', 'User role updated successfully.'));
      } else if (pendingAction.type === 'revokeInvite') {
        await adminRevokeWorkerInvite({
          inviteId: pendingAction.invite.id,
          adminUid: currentUser.uid,
          adminName: currentUser.name,
          email: pendingAction.invite.email,
        });
        setFeedbackMsg(t('ওয়ার্কার আমন্ত্রণ বাতিল করা হয়েছে।', 'Worker invite revoked.'));
      }
      setPendingAction(null);
      await loadAll();
    } catch {
      setErrorMsg(t('কাজটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।', 'Action failed. Please try again.'));
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* নতুন ওয়ার্কার তৈরি (শুধু অ্যাডমিন) */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:rounded-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-[#064E3B] sm:h-5 sm:w-5 dark:text-emerald-400" />
          <h2 className="font-display text-base font-bold text-slate-900 sm:text-xl dark:text-white">
            <BiText bn="নতুন ওয়ার্কার অ্যাকাউন্ট তৈরি করুন" en="Create Worker Account" inline />
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
          <BiText
            bn="পাবলিক রেজিস্ট্রেশনে শুধু রিসেলার যুক্ত হতে পারেন। ওয়ার্কারের ইমেইল এখানে যোগ করলে তিনি প্রবেশের সাথে সাথে ওয়ার্কার রোল পাবেন।"
            en="Public registration creates Resellers only. Add a worker email here to assign the Worker role on login."
            inline
          />
        </p>

        {errorMsg && (
          <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
            {errorMsg}
          </div>
        )}
        {feedbackMsg && (
          <div role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
            {feedbackMsg}
          </div>
        )}

        <form onSubmit={handleCreateWorkerInvite} className="mt-4 grid gap-2.5 sm:grid-cols-4 sm:gap-3">
          <input
            type="text"
            required
            value={workerName}
            onChange={(e) => setWorkerName(e.target.value)}
            placeholder={t('ওয়ার্কারের নাম *', 'Worker Name *')}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <input
            type="email"
            required
            value={workerEmail}
            onChange={(e) => setWorkerEmail(e.target.value)}
            placeholder={t('Google / লগইন ইমেইল *', 'Login Email *')}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <input
            type="tel"
            value={workerPhone}
            onChange={(e) => setWorkerPhone(e.target.value)}
            placeholder={t('ফোন নম্বর (ঐচ্ছিক)', 'Phone (Optional)')}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 font-mono-tabular text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="submit"
            disabled={inviteBusy}
            className="min-h-[42px] rounded-xl bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60"
          >
            {inviteBusy
              ? t('তৈরি হচ্ছে...', 'Creating...')
              : t('ওয়ার্কার যুক্ত করুন', 'Add Worker')}
          </button>
        </form>

        {invites.filter((i) => i.status === 'pending').length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              <BiText bn="অপেক্ষমাণ ওয়ার্কার আমন্ত্রণ" en="Pending Worker Invites" inline />
            </h3>
            <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
              {invites
                .filter((i) => i.status === 'pending')
                .map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs sm:text-sm"
                  >
                    <div>
                      <span className="font-medium text-slate-900 dark:text-white">{inv.name}</span>
                      <span className="mx-1.5 text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-slate-600 dark:text-slate-300">{inv.email}</span>
                      {inv.phone && (
                        <>
                          <span className="mx-1.5 text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-mono-tabular text-slate-600 dark:text-slate-300">{inv.phone}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingAction({
                          type: 'revokeInvite',
                          invite: inv,
                          title: t('আমন্ত্রণ বাতিল করবেন?', 'Revoke Worker Invite?'),
                          desc: t(
                            `${inv.name} (${inv.email})-এর ওয়ার্কার আমন্ত্রণ বাতিল করতে চান?`,
                            `Revoke worker invitation for ${inv.name} (${inv.email})?`
                          ),
                        })
                      }
                      className="min-h-[34px] rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/60"
                    >
                      {t('বাতিল করুন', 'Revoke')}
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* ইউজার লিস্ট ও নিয়ন্ত্রণ */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:rounded-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 sm:text-xl dark:text-white">
              <BiText bn="সকল ইউজার ও রোল নিয়ন্ত্রণ" en="Users & Access Control" inline /> (
              {lang === 'en' ? filteredUsers.length : toBengaliDigits(filteredUsers.length)})
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
              <BiText
                bn="ব্লক করলে সাথে সাথে সেশন বাতিল হবে। রিমুভ করলে সফট ডিলিট হবে এবং পুরোনো হিসাব সংরক্ষিত থাকবে।"
                en="Blocking revokes sessions immediately. Removing performs a soft delete preserving order history."
                inline
              />
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-52">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('নাম, ফোন বা ইমেইল...', 'Name, phone or email...')}
                className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">{t('সব রোল', 'All Roles')}</option>
              <option value="reseller">{t('রিসেলার', 'Reseller')}</option>
              <option value="worker">{t('ওয়ার্কার', 'Worker')}</option>
              <option value="admin">{t('অ্যাডমিন', 'Admin')}</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | UserStatus)}
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="active">{t('সক্রিয়', 'Active')}</option>
              <option value="blocked">{t('ব্লকড', 'Blocked')}</option>
              <option value="removed">{t('রিমুভড', 'Removed')}</option>
              <option value="all">{t('সব স্ট্যাটাস', 'All Status')}</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            {t('ইউজার তালিকা লোড হচ্ছে...', 'Loading users...')}
          </p>
        ) : filteredUsers.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            {t('কোনো ইউজার পাওয়া যায়নি।', 'No users found.')}
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {filteredUsers.map((u) => {
              const isSelf = u.uid === currentUser.uid;
              const liveCommission =
                liveCommissionByReseller[u.name] ||
                liveCommissionByReseller[u.email] ||
                0;
              const totalCommissionEarned = (u.totalCommission || 0) + liveCommission;
              const formattedComm =
                lang === 'en'
                  ? `৳${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(totalCommissionEarned)}`
                  : formatTaka(totalCommissionEarned);
              const formattedOrders =
                lang === 'en' ? String(u.totalOrders || 0) : toBengaliDigits(u.totalOrders || 0);

              return (
                <div
                  key={u.uid}
                  className="flex flex-col justify-between gap-3 py-3 lg:flex-row lg:items-center"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">{u.name}</span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-xs font-semibold text-[#064E3B] dark:text-emerald-400">
                        {roleText(u.role)}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span
                        className={`text-xs font-semibold ${
                          u.status === 'active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : u.status === 'blocked'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {statusText(u.status)}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {u.email}
                      {u.phone ? ` · ${u.phone}` : ''}
                      {u.currentClass ? ` · ${u.currentClass}` : ''}
                      {` · ${t('নীতিমালা সং-', 'Policy v')}${lang === 'en' ? u.policyVersion : toBengaliDigits(u.policyVersion)}`}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono-tabular font-semibold text-slate-700 dark:text-slate-300">
                        {t('অর্ডার:', 'Orders:')} {formattedOrders}
                      </span>
                      {u.role !== 'worker' && (
                        <>
                          {' · '}
                          <span className="font-mono-tabular font-bold text-[#064E3B] dark:text-emerald-400">
                            {t('মোট কমিশন:', 'Total Comm.:')} {formattedComm}
                          </span>
                        </>
                      )}
                      {' · '}
                      <span>
                        {t('যোগদান:', 'Joined:')} {formatDhakaDateTime(u.createdAt)}
                      </span>
                    </p>
                  </div>

                  {!isSelf && (
                    <div className="flex flex-wrap items-center gap-2">
                      {u.status !== 'removed' && (
                        <select
                          aria-label={t(`${u.name}-এর রোল পরিবর্তন`, `Change role for ${u.name}`)}
                          value={u.role}
                          onChange={(e) => {
                            const nextRole = e.target.value as UserRole;
                            if (nextRole === u.role) return;
                            setPendingAction({
                              type: 'role',
                              user: u,
                              nextRole,
                              title: t('রোল পরিবর্তন নিশ্চিত করুন', 'Confirm Role Change'),
                              desc: t(
                                `${u.name}-এর রোল "${roleText(u.role)}" থেকে "${roleText(nextRole)}" করতে চান?`,
                                `Change ${u.name}'s role from "${roleText(u.role)}" to "${roleText(nextRole)}"?`
                              ),
                            });
                          }}
                          className="min-h-[36px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <option value="reseller">{t('রিসেলার', 'Reseller')}</option>
                          <option value="worker">{t('ওয়ার্কার', 'Worker')}</option>
                          <option value="admin">{t('অ্যাডমিন', 'Admin')}</option>
                        </select>
                      )}

                      {u.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({
                              type: 'status',
                              user: u,
                              nextStatus: 'blocked',
                              title: t('ইউজারকে ব্লক করবেন?', 'Block User?'),
                              desc: t(
                                `${u.name}-কে ব্লক করলে তাঁর চলমান সেশন সাথে সাথে বাতিল হয়ে যাবে এবং তিনি প্রবেশ করতে পারবেন না।`,
                                `Blocking ${u.name} revokes their active session immediately and prevents login.`
                              ),
                            })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        >
                          <ShieldBan className="h-3.5 w-3.5" />
                          <span>{t('ব্লক', 'Block')}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({
                              type: 'status',
                              user: u,
                              nextStatus: 'active',
                              title: t('ইউজারকে সক্রিয় করবেন?', 'Activate User?'),
                              desc: t(
                                `${u.name}-কে পুনরায় সক্রিয় করলে তিনি প্ল্যাটফর্মে প্রবেশ করতে পারবেন।`,
                                `Re-activating ${u.name} allows them to access the platform again.`
                              ),
                            })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>{t('আনব্লক', 'Unblock')}</span>
                        </button>
                      )}

                      {u.status !== 'removed' && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({
                              type: 'status',
                              user: u,
                              nextStatus: 'removed',
                              title: t('ইউজার রিমুভ (সফট ডিলিট) করবেন?', 'Remove User (Soft Delete)?'),
                              desc: t(
                                `${u.name}-কে রিমুভ করলে তাঁর অ্যাকাউন্ট বন্ধ হবে, তবে পুরোনো সব অর্ডার ও কমিশনের হিসাব নিরাপদে সংরক্ষিত থাকবে।`,
                                `Removing ${u.name} disables access while safely preserving all historical orders and commissions.`
                              ),
                            })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{t('রিমুভ', 'Remove')}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        open={!!pendingAction}
        title={pendingAction?.title || ''}
        description={pendingAction?.desc || ''}
        confirmLabel={t('নিশ্চিত করুন', 'Confirm')}
        variant={
          pendingAction?.type === 'status' && pendingAction.nextStatus === 'active'
            ? 'primary'
            : 'danger'
        }
        busy={actionBusy}
        onConfirm={executePendingAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
};
