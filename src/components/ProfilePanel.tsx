import React, { useState } from 'react';
import { Save, User } from 'lucide-react';
import { updateOwnProfile } from '../lib/dbService';
import { BiText, useLang } from '../lib/i18n';
import {
  isSafeHttpUrl,
  toBengaliDigits,
  validateBangladeshiPhone,
} from '../lib/utils';
import type { UserProfile } from '../types';

interface ProfilePanelProps {
  currentUser: UserProfile;
  onUpdated: () => void;
}

export const ProfilePanel: React.FC<ProfilePanelProps> = ({ currentUser, onUpdated }) => {
  const { t, lang } = useLang();
  const [name, setName] = useState(currentUser.name);
  const [phone, setPhone] = useState(currentUser.phone || '');
  const [whatsapp, setWhatsapp] = useState(currentUser.whatsapp || '');
  const [facebookPageLink, setFacebookPageLink] = useState(currentUser.facebookPageLink || '');
  const [gender, setGender] = useState<'male' | 'female' | ''>(currentUser.gender || '');
  const [currentClass, setCurrentClass] = useState(currentUser.currentClass || '');
  const [currentAddress, setCurrentAddress] = useState(currentUser.currentAddress || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const roleLabel =
    currentUser.role === 'admin'
      ? t('অ্যাডমিন', 'Admin')
      : currentUser.role === 'worker'
        ? t('ওয়ার্কার', 'Worker')
        : t('রিসেলার', 'Reseller');

  const statusLabel =
    currentUser.status === 'active'
      ? t('সক্রিয়', 'Active')
      : currentUser.status === 'blocked'
        ? t('ব্লকড', 'Blocked')
        : t('রিমুভড', 'Removed');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!name.trim()) {
      setErrorMsg(t('নাম খালি রাখা যাবে না।', 'Name cannot be empty.'));
      return;
    }

    let normalizedPhone = '';
    if (phone.trim()) {
      const check = validateBangladeshiPhone(phone);
      if (!check.valid) {
        setErrorMsg(t('সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন।', 'Enter a valid 11-digit Bangladeshi mobile number.'));
        return;
      }
      normalizedPhone = check.normalized;
    }

    let normalizedWa = '';
    if (whatsapp.trim()) {
      const check = validateBangladeshiPhone(whatsapp);
      if (!check.valid) {
        setErrorMsg(t('সঠিক ১১ সংখ্যার WhatsApp নম্বর দিন।', 'Enter a valid 11-digit WhatsApp number.'));
        return;
      }
      normalizedWa = check.normalized;
    }

    if (facebookPageLink.trim() && !isSafeHttpUrl(facebookPageLink)) {
      setErrorMsg(t('সঠিক Facebook পেজ লিংক (https://...) দিন।', 'Enter a valid Facebook page URL (https://...).'));
      return;
    }

    setSaving(true);
    try {
      await updateOwnProfile(currentUser.uid, currentUser.role, {
        name: name.trim(),
        phone: normalizedPhone,
        whatsapp: normalizedWa,
        facebookPageLink: facebookPageLink.trim(),
        gender,
        currentClass: currentClass.trim(),
        currentAddress: currentAddress.trim(),
        policyVersion: currentUser.policyVersion,
      });
      setSuccessMsg(t('আপনার প্রোফাইল তথ্য সফলভাবে হালনাগাদ হয়েছে।', 'Your profile has been updated.'));
      onUpdated();
    } catch {
      setErrorMsg(t('তথ্য হালনাগাদ করা যায়নি।', 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 sm:rounded-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <User className="h-4 w-4 text-[#064E3B] sm:h-5 sm:w-5 dark:text-emerald-400" />
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 sm:text-xl dark:text-white">
              <BiText bn="আমার প্রোফাইল" en="My Profile" inline />
            </h2>
            <p className="text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
              {currentUser.email} · {roleLabel} · {statusLabel} ·{' '}
              {t('নীতিমালা সংস্করণ', 'Policy v')}
              {lang === 'en' ? currentUser.policyVersion : toBengaliDigits(currentUser.policyVersion)}
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4">
        <div className="sm:col-span-2">
          <label htmlFor="prof-name" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
            <BiText bn="পূর্ণ নাম" en="Full Name" inline />
          </label>
          <input
            id="prof-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div>
          <label htmlFor="prof-phone" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
            <BiText bn="ফোন নম্বর" en="Phone Number" inline />
          </label>
          <input
            id="prof-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono-tabular text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div>
          <label htmlFor="prof-wa" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
            <BiText bn="WhatsApp নম্বর" en="WhatsApp Number" inline />
          </label>
          <input
            id="prof-wa"
            type="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono-tabular text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="prof-fb" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
            <BiText bn="Facebook পেজ লিংক" en="Facebook Page Link" inline />
          </label>
          <input
            id="prof-fb"
            type="url"
            value={facebookPageLink}
            onChange={(e) => setFacebookPageLink(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div>
          <label htmlFor="prof-gender" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
            <BiText bn="লিঙ্গ" en="Gender" inline />
          </label>
          <select
            id="prof-gender"
            value={gender}
            onChange={(e) => setGender(e.target.value as 'male' | 'female' | '')}
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="">{t('নির্বাচন করুন', 'Select')}</option>
            <option value="male">{t('পুরুষ', 'Male')}</option>
            <option value="female">{t('নারী', 'Female')}</option>
          </select>
        </div>

        <div>
          <label htmlFor="prof-class" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
            <BiText bn="বর্তমান শ্রেণি / পেশা" en="Class / Occupation" inline />
          </label>
          <input
            id="prof-class"
            type="text"
            value={currentClass}
            onChange={(e) => setCurrentClass(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="prof-addr" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
            <BiText bn="বর্তমান ঠিকানা" en="Current Address" inline />
          </label>
          <textarea
            id="prof-addr"
            rows={2}
            value={currentAddress}
            onChange={(e) => setCurrentAddress(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#064E3B] px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>
              {saving
                ? t('সংরক্ষণ হচ্ছে...', 'Saving...')
                : t('প্রোফাইল সংরক্ষণ করুন', 'Save Profile')}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
