import React, { useEffect, useState } from 'react';
import { FileText, Save } from 'lucide-react';
import { adminUpdatePolicy, fetchResellerPolicy } from '../lib/dbService';
import { BiText, useLang } from '../lib/i18n';
import { DEFAULT_POLICY, formatDhakaDateTime, toBengaliDigits } from '../lib/utils';
import type { PolicyConfig, UserProfile } from '../types';
import { ConfirmModal } from './ConfirmModal';

interface PolicyEditorProps {
  currentUser: UserProfile;
}

export const PolicyEditor: React.FC<PolicyEditorProps> = ({ currentUser }) => {
  const { t, lang } = useLang();
  const isAdmin = currentUser.role === 'admin';
  const [policy, setPolicy] = useState<PolicyConfig>({
    ...DEFAULT_POLICY,
    updatedBy: 'system',
    updatedAt: null,
  });
  const [title, setTitle] = useState(DEFAULT_POLICY.title);
  const [commissionRules, setCommissionRules] = useState(DEFAULT_POLICY.commissionRules);
  const [cancellationRules, setCancellationRules] = useState(DEFAULT_POLICY.cancellationRules);
  const [returnDeliveryRules, setReturnDeliveryRules] = useState(DEFAULT_POLICY.returnDeliveryRules);
  const [generalTerms, setGeneralTerms] = useState(DEFAULT_POLICY.generalTerms);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchResellerPolicy()
      .then((pol) => {
        if (!active) return;
        setPolicy(pol);
        setTitle(pol.title);
        setCommissionRules(pol.commissionRules);
        setCancellationRules(pol.cancellationRules);
        setReturnDeliveryRules(pol.returnDeliveryRules);
        setGeneralTerms(pol.generalTerms || '');
      })
      .catch(() => {
        if (active) setErrorMsg(t('নীতিমালা লোড করা যায়নি।', 'Failed to load policy.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const updated = await adminUpdatePolicy({
        adminUid: currentUser.uid,
        adminName: currentUser.name,
        currentVersion: policy.version || 1,
        title,
        commissionRules,
        cancellationRules,
        returnDeliveryRules,
        generalTerms,
      });
      setPolicy(updated);
      setFeedback(
        t(
          `নীতিমালা সংস্করণ ${toBengaliDigits(updated.version)} সফলভাবে সংরক্ষণ করা হয়েছে।`,
          `Policy version ${updated.version} saved successfully.`
        )
      );
      setConfirmOpen(false);
    } catch {
      setErrorMsg(t('নীতিমালা সংরক্ষণ করা যায়নি।', 'Failed to save policy.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500 sm:rounded-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        {t('নীতিমালা লোড হচ্ছে...', 'Loading policy...')}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 sm:rounded-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#064E3B] sm:h-5 sm:w-5 dark:text-emerald-400" />
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 sm:text-xl dark:text-white">
              {isAdmin ? (
                <BiText bn="রিসেলার নীতিমালা সম্পাদনা" en="Edit Reseller Policy" inline />
              ) : (
                policy.title
              )}
            </h2>
            <p className="text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
              {t('বর্তমান সংস্করণ:', 'Version:')}{' '}
              {lang === 'en' ? policy.version : toBengaliDigits(policy.version)} ·{' '}
              {t('সর্বশেষ হালনাগাদ:', 'Last Updated:')} {formatDhakaDateTime(policy.updatedAt)}
            </p>
          </div>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={saving}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-900 sm:text-sm whitespace-nowrap shrink-0"
          >
            <Save className="h-4 w-4" />
            <span>{t('নীতিমালা সংরক্ষণ করুন', 'Save Policy')}</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
          {errorMsg}
        </div>
      )}
      {feedback && (
        <div role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
          {feedback}
        </div>
      )}

      {isAdmin ? (
        <div className="mt-4 space-y-3 sm:mt-6 sm:space-y-4">
          <div>
            <label htmlFor="pol-title" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
              <BiText bn="নীতিমালার শিরোনাম" en="Policy Title" inline />
            </label>
            <input
              id="pol-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="pol-comm" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
              <BiText bn="১. কমিশন কখন পাওয়া যাবে" en="1. When Commission Is Earned" inline />
            </label>
            <textarea
              id="pol-comm"
              rows={3}
              value={commissionRules}
              onChange={(e) => setCommissionRules(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs leading-relaxed text-slate-900 focus:border-[#064E3B] focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="pol-cancel" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
              <BiText bn="২. কমিশন কখন বাতিল হবে" en="2. When Commission Is Cancelled" inline />
            </label>
            <textarea
              id="pol-cancel"
              rows={3}
              value={cancellationRules}
              onChange={(e) => setCancellationRules(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs leading-relaxed text-slate-900 focus:border-[#064E3B] focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="pol-return" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
              <BiText bn="৩. রিটার্নে ডেলিভারি চার্জ কে দেবে" en="3. Who Pays Return Delivery Charge" inline />
            </label>
            <textarea
              id="pol-return"
              rows={3}
              value={returnDeliveryRules}
              onChange={(e) => setReturnDeliveryRules(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs leading-relaxed text-slate-900 focus:border-[#064E3B] focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="pol-gen" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
              <BiText bn="৪. সাধারণ শর্তাবলি" en="4. General Terms" inline />
            </label>
            <textarea
              id="pol-gen"
              rows={3}
              value={generalTerms}
              onChange={(e) => setGeneralTerms(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs leading-relaxed text-slate-900 focus:border-[#064E3B] focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-3 divide-y divide-slate-100 text-xs leading-relaxed text-slate-700 sm:mt-6 sm:space-y-4 sm:text-sm dark:divide-slate-800 dark:text-slate-300">
          <div className="pt-1">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              <BiText bn="১. কমিশন কখন পাওয়া যাবে" en="1. When Commission Is Earned" inline />
            </h3>
            <p className="mt-1">{policy.commissionRules}</p>
          </div>
          <div className="pt-2.5">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              <BiText bn="২. কমিশন কখন বাতিল হবে" en="2. When Commission Is Cancelled" inline />
            </h3>
            <p className="mt-1">{policy.cancellationRules}</p>
          </div>
          <div className="pt-2.5">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              <BiText bn="৩. রিটার্নে ডেলিভারি চার্জ কে দেবে" en="3. Who Pays Return Delivery Charge" inline />
            </h3>
            <p className="mt-1">{policy.returnDeliveryRules}</p>
          </div>
          {policy.generalTerms && (
            <div className="pt-2.5">
              <h3 className="font-semibold text-slate-900 dark:text-white">
                <BiText bn="৪. সাধারণ শর্তাবলি" en="4. General Terms" inline />
              </h3>
              <p className="mt-1">{policy.generalTerms}</p>
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={confirmOpen}
        title={t('নীতিমালা হালনাগাদ করবেন?', 'Update Reseller Policy?')}
        description={t(
          'নীতিমালা পরিবর্তন করলে সংস্করণ নম্বর ১ ধাপ বাড়বে এবং নতুন নিবন্ধনকারীরা এই সংস্করণ অনুযায়ী সম্মতি দেবেন।',
          'Updating the policy increments the version number and new registrants will accept this updated version.'
        )}
        confirmLabel={t('হ্যাঁ, সংরক্ষণ করুন', 'Yes, Save Policy')}
        variant="primary"
        busy={saving}
        onConfirm={handleSave}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};
