import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { CheckCircle2, LogOut, ShieldCheck } from 'lucide-react';
import { logOut } from '../lib/firebase';
import {
  createUserProfile,
  fetchResellerPolicy,
  findPendingWorkerInvite,
} from '../lib/dbService';
import { BiText, LanguageSwitcher, useLang } from '../lib/i18n';
import { ThemeSwitcher } from '../lib/theme';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  DEFAULT_POLICY,
  isSafeHttpUrl,
  validateBangladeshiPhone,
} from '../lib/utils';
import type { PolicyConfig, UserProfile, WorkerInvite } from '../types';

interface ResellerOnboardingProps {
  authUser: User;
  onCompleted: (profile: UserProfile) => void;
}

export const ResellerOnboarding: React.FC<ResellerOnboardingProps> = ({
  authUser,
  onCompleted,
}) => {
  const { t } = useLang();
  const [name, setName] = useState(authUser.displayName || '');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [facebookPageLink, setFacebookPageLink] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | ''>('');
  const [currentClass, setCurrentClass] = useState('');
  const [currentAddress, setCurrentAddress] = useState('');
  const [policyAccepted, setPolicyAccepted] = useState(false);

  const [policy, setPolicy] = useState<PolicyConfig>({
    ...DEFAULT_POLICY,
    updatedBy: 'system',
    updatedAt: null,
  });
  const [pendingInvite, setPendingInvite] = useState<WorkerInvite | null>(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isBootstrapAdmin =
    (authUser.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      try {
        const [pol, inv] = await Promise.all([
          fetchResellerPolicy(),
          authUser.email ? findPendingWorkerInvite(authUser.email) : Promise.resolve(null),
        ]);
        if (!active) return;
        setPolicy(pol);
        setPendingInvite(inv);
        if (inv?.name && !name) setName(inv.name);
        if (inv?.phone && !phone) setPhone(inv.phone);
      } catch (err) {
        console.error('Onboarding init error:', err);
      } finally {
        if (active) setLoadingInit(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, [authUser.email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg(t('অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।', 'Please enter your full name.'));
      return;
    }

    if (!isBootstrapAdmin && !pendingInvite) {
      const phoneCheck = validateBangladeshiPhone(phone);
      if (!phoneCheck.valid) {
        setErrorMsg(
          t('সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন।', 'Enter a valid 11-digit BD mobile number.')
        );
        return;
      }

      if (whatsapp.trim() && !validateBangladeshiPhone(whatsapp).valid) {
        setErrorMsg(
          t('সঠিক ১১ সংখ্যার WhatsApp নম্বর দিন অথবা খালি রাখুন।', 'Enter a valid WhatsApp number or leave blank.')
        );
        return;
      }

      if (facebookPageLink.trim() && !isSafeHttpUrl(facebookPageLink)) {
        setErrorMsg(t('সঠিক Facebook পেজ লিংক (https://...) দিন।', 'Enter a valid Facebook page URL.'));
        return;
      }

      if (!gender) {
        setErrorMsg(t('অনুগ্রহ করে লিঙ্গ নির্বাচন করুন।', 'Please select gender.'));
        return;
      }

      if (!currentClass.trim()) {
        setErrorMsg(t('বর্তমান শ্রেণি বা পেশা লিখুন।', 'Please enter current class or occupation.'));
        return;
      }

      if (!currentAddress.trim()) {
        setErrorMsg(t('বর্তমান ঠিকানা লিখুন।', 'Please enter current address.'));
        return;
      }

      if (!policyAccepted) {
        setErrorMsg(
          t('নীতিমালায় সম্মতি দেওয়া বাধ্যতামূলক।', 'Policy consent is mandatory.')
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const normalizedPhone = phone.trim() ? validateBangladeshiPhone(phone).normalized : '';
      const normalizedWa = whatsapp.trim()
        ? validateBangladeshiPhone(whatsapp).normalized
        : normalizedPhone;

      const profile = await createUserProfile({
        uid: authUser.uid,
        email: authUser.email || '',
        name: name.trim(),
        phone: normalizedPhone,
        whatsapp: normalizedWa,
        facebookPageLink: facebookPageLink.trim(),
        gender,
        currentClass: currentClass.trim(),
        currentAddress: currentAddress.trim(),
        policyAccepted: true,
        policyVersion: policy.version || 1,
        invite: pendingInvite,
      });
      onCompleted(profile);
    } catch (err) {
      console.error(err);
      setErrorMsg(t('তথ্য সংরক্ষণ করা যায়নি।', 'Failed to save profile.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] p-4 dark:bg-slate-950">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          {t('আপনার প্রোফাইল ও নীতিমালা যাচাই করা হচ্ছে...', 'Loading profile & policy...')}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] px-3 py-4 text-slate-900 sm:px-6 sm:py-8 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 sm:pb-6">
          <div>
            <p className="text-xs font-medium text-emerald-900 dark:text-emerald-400">
              {t('হালাল উপার্জন', 'Halal Uparjon')} · {authUser.email}
            </p>
            <h1 className="mt-0.5 font-display text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
              {isBootstrapAdmin ? (
                <BiText bn="প্রধান অ্যাডমিন প্রোফাইল সক্রিয় করুন" en="Activate Primary Admin Profile" />
              ) : pendingInvite ? (
                <BiText bn="ওয়ার্কার অ্যাকাউন্ট নিশ্চিত করুন" en="Confirm Worker Account" />
              ) : (
                <BiText bn="রিসেলার নিবন্ধন ও নীতিমালায় সম্মতি" en="Reseller Registration & Policy Consent" />
              )}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeSwitcher />
            <button
              type="button"
              onClick={() => logOut()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t('বের হন', 'Sign Out')}</span>
            </button>
          </div>
        </div>

        {pendingInvite && !isBootstrapAdmin && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-5 w-5 text-emerald-800 dark:text-emerald-400" />
              <span>
                {t(
                  'অ্যাডমিন আপনাকে ওয়ার্কার হিসেবে আমন্ত্রণ জানিয়েছেন',
                  'Admin invited you as a Worker'
                )}
              </span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:rounded-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
              <BiText bn="ব্যক্তিগত ও যোগাযোগের তথ্য" en="Personal & Contact Information" />
            </h2>

            {errorMsg && (
              <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                {errorMsg}
              </div>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="ob-name" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
                  {t('পূর্ণ নাম *', 'Full Name *')}
                </label>
                <input
                  id="ob-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="ob-phone" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
                  {t('ফোন নম্বর', 'Phone Number')} {isBootstrapAdmin || pendingInvite ? '' : '*'}
                </label>
                <input
                  id="ob-phone"
                  type="tel"
                  required={!isBootstrapAdmin && !pendingInvite}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono-tabular text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="ob-wa" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
                  {t('WhatsApp নম্বর', 'WhatsApp Number')}
                </label>
                <input
                  id="ob-wa"
                  type="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono-tabular text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              {!isBootstrapAdmin && !pendingInvite && (
                <>
                  <div className="sm:col-span-2">
                    <label htmlFor="ob-fb" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
                      {t('Facebook পেজ লিংক', 'Facebook Page Link')}
                    </label>
                    <input
                      id="ob-fb"
                      type="url"
                      value={facebookPageLink}
                      onChange={(e) => setFacebookPageLink(e.target.value)}
                      placeholder="https://facebook.com/your-page"
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
                      {t('লিঙ্গ *', 'Gender *')}
                    </label>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setGender('male')}
                        className={`min-h-[42px] rounded-xl border px-3 text-sm font-medium transition ${
                          gender === 'male'
                            ? 'border-[#064E3B] bg-emerald-50 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {t('পুরুষ', 'Male')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setGender('female')}
                        className={`min-h-[42px] rounded-xl border px-3 text-sm font-medium transition ${
                          gender === 'female'
                            ? 'border-[#064E3B] bg-emerald-50 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {t('নারী', 'Female')}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ob-class" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
                      {t('বর্তমান শ্রেণি / পেশা *', 'Current Class / Occupation *')}
                    </label>
                    <input
                      id="ob-class"
                      type="text"
                      required
                      value={currentClass}
                      onChange={(e) => setCurrentClass(e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="ob-address" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
                      {t('বর্তমান ঠিকানা *', 'Current Address *')}
                    </label>
                    <textarea
                      id="ob-address"
                      rows={2}
                      required
                      value={currentAddress}
                      onChange={(e) => setCurrentAddress(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {!isBootstrapAdmin && !pendingInvite && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 sm:rounded-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#064E3B] dark:text-emerald-400" />
                  <h2 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">{policy.title}</h2>
                </div>
                <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                  v{policy.version}
                </span>
              </div>

              <div className="mt-3 space-y-3 divide-y divide-slate-100 text-xs leading-relaxed text-slate-700 sm:text-sm dark:divide-slate-800 dark:text-slate-300">
                <div className="pt-1">
                  <h3 className="font-semibold text-slate-900 dark:text-white">
                    {t('১. কমিশন কখন পাওয়া যাবে', '1. When Commission Is Earned')}
                  </h3>
                  <p className="mt-1">{policy.commissionRules}</p>
                </div>
                <div className="pt-2.5">
                  <h3 className="font-semibold text-slate-900 dark:text-white">
                    {t('২. কমিশন কখন বাতিল হবে', '2. When Commission Is Cancelled')}
                  </h3>
                  <p className="mt-1">{policy.cancellationRules}</p>
                </div>
                <div className="pt-2.5">
                  <h3 className="font-semibold text-slate-900 dark:text-white">
                    {t('৩. রিটার্নে ডেলিভারি চার্জ কে দেবে', '3. Return Delivery Charge Policy')}
                  </h3>
                  <p className="mt-1">{policy.returnDeliveryRules}</p>
                </div>
                {policy.generalTerms && (
                  <div className="pt-2.5">
                    <h3 className="font-semibold text-slate-900 dark:text-white">
                      {t('৪. সাধারণ নিয়মাবলি', '4. General Terms')}
                    </h3>
                    <p className="mt-1">{policy.generalTerms}</p>
                  </div>
                )}
              </div>

              <label className="mt-4 flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-[#FAF9F6] p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={(e) => setPolicyAccepted(e.target.checked)}
                  className="mt-0.5 h-5 w-5 rounded border-slate-300 text-[#064E3B] focus:ring-[#064E3B]"
                />
                <span className="text-xs font-medium text-slate-900 sm:text-sm dark:text-slate-100">
                  {t(
                    'আমি উপরের কমিশন, বাতিল ও রিটার্ন চার্জ সংক্রান্ত সম্পূর্ণ নীতিমালা পড়েছি এবং এতে সম্মত আছি।',
                    'I have read and agree to the commission, cancellation, and return delivery policy.'
                  )}
                </span>
              </label>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[46px] w-full rounded-xl bg-[#064E3B] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60 sm:text-base"
          >
            {submitting
              ? t('সংরক্ষণ করা হচ্ছে...', 'Saving...')
              : isBootstrapAdmin
                ? t('অ্যাডমিন ড্যাশবোর্ড চালু করুন', 'Open Admin Dashboard')
                : pendingInvite
                  ? t('ওয়ার্কার প্রোফাইল চালু করুন', 'Activate Worker Profile')
                  : t('নিবন্ধন সম্পন্ন করুন', 'Complete Registration')}
          </button>
        </form>
      </div>
    </div>
  );
};
