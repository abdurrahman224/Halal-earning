import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, LogIn, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import {
  registerWithEmail,
  resetPasswordByEmail,
  sendVerificationMail,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase';
import { BiText, LanguageSwitcher, useLang } from '../lib/i18n';
import { ThemeSwitcher } from '../lib/theme';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthViewProps {
  blockedNotice?: string | null;
  onClearBlockedNotice?: () => void;
}

type AuthTab = 'google' | 'login' | 'register' | 'reset';

export const AuthView: React.FC<AuthViewProps> = ({ blockedNotice, onClearBlockedNotice }) => {
  const { t } = useLang();
  const [tab, setTab] = useState<AuthTab>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [logoImgFailed, setLogoImgFailed] = useState(false);

  const checkRateLimit = async (identifier: string, action: 'check' | 'fail' | 'success') => {
    try {
      const res = await fetch('/api/auth/rate-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, action }),
      });
      return (await res.json()) as { allowed: boolean; message?: string };
    } catch {
      return { allowed: true };
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    onClearBlockedNotice?.();
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg(t('সাইন-ইন পপআপটি বন্ধ করা হয়েছে।', 'Sign-in popup was closed.'));
      } else {
        setErrorMsg(t('Google দিয়ে প্রবেশ করতে সমস্যা হয়েছে।', 'Failed to sign in with Google.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    onClearBlockedNotice?.();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg(t('অনুগ্রহ করে ইমেইল ও পাসওয়ার্ড দিন।', 'Please enter email and password.'));
      return;
    }

    setBusy(true);
    try {
      const rate = await checkRateLimit(trimmedEmail, 'check');
      if (!rate.allowed) {
        setErrorMsg(rate.message || t('অতিরিক্ত ভুল চেষ্টার কারণে লগইন সাময়িকভাবে বন্ধ।', 'Too many failed attempts.'));
        setBusy(false);
        return;
      }

      const cred = await signInWithEmail(trimmedEmail, password);
      await checkRateLimit(trimmedEmail, 'success');
      if (!cred.user.emailVerified) {
        await sendVerificationMail();
        setInfoMsg(
          t(
            'আপনার ইমেইলে ভেরিফিকেশন লিংক পাঠানো হয়েছে।',
            'Verification link sent to your email.'
          )
        );
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      await checkRateLimit(trimmedEmail, 'fail');
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          t(
            'ইমেইল ও পাসওয়ার্ড চালু করতে Firebase Console থেকে Email/Password সক্রিয় করুন অথবা Google দিয়ে প্রবেশ করুন।',
            'Enable Email/Password in Firebase Console or use Google Sign-In.'
          )
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setErrorMsg(t('ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।', 'Invalid email or password.'));
      } else {
        setErrorMsg(t('লগইন করা যায়নি। আবার চেষ্টা করুন।', 'Login failed. Please try again.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    onClearBlockedNotice?.();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || password.length < 6) {
      setErrorMsg(
        t('সঠিক ইমেইল এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।', 'Enter a valid email and 6+ character password.')
      );
      return;
    }

    setBusy(true);
    try {
      await registerWithEmail(trimmedEmail, password);
      await sendVerificationMail();
      setInfoMsg(
        t(
          'অ্যাকাউন্ট তৈরি হয়েছে এবং ভেরিফিকেশন লিংক পাঠানো হয়েছে।',
          'Account created and verification email sent.'
        )
      );
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          t(
            'Firebase Console থেকে Email/Password চালু করুন অথবা Google দিয়ে রেজিস্ট্রেশন করুন।',
            'Enable Email/Password in Firebase Console or register with Google.'
          )
        );
      } else if (code === 'auth/email-already-in-use') {
        setErrorMsg(t('এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে।', 'Email is already registered.'));
      } else {
        setErrorMsg(t('নিবন্ধন সম্পন্ন করা যায়নি।', 'Registration failed.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg(t('আপনার নিবন্ধিত ইমেইল দিন।', 'Enter your registered email.'));
      return;
    }
    setBusy(true);
    try {
      await resetPasswordByEmail(trimmedEmail);
      setInfoMsg(
        t(
          'পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।',
          'Password reset link sent to your email.'
        )
      );
    } catch {
      setErrorMsg(t('রিসেট লিংক পাঠানো যায়নি।', 'Could not send reset email.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2.5 sm:px-6 sm:py-3.5">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            {!logoImgFailed ? (
              <img
                src="/src/assets/images/brand_emblem_1797185366199.jpg"
                alt="হালাল উপার্জন প্রতীক"
                referrerPolicy="no-referrer"
                onError={() => setLogoImgFailed(true)}
                className="h-8 w-8 rounded-lg border border-slate-200 object-cover sm:h-9 sm:w-9 dark:border-slate-700"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#064E3B] text-sm font-bold text-white sm:h-9 sm:w-9">
                হা
              </div>
            )}
            <span className="font-display text-base font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white whitespace-nowrap shrink-0">
              {t('হালাল উপার্জন', 'Halal Uparjon')}
            </span>
          </div>

          <nav className="hidden items-center gap-5 text-sm font-medium text-slate-600 lg:flex dark:text-slate-300">
            <span className="whitespace-nowrap shrink-0">
              {t('বই ও ইসলামিক পণ্য', 'Books & Islamic Products')}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="whitespace-nowrap shrink-0">
              {t('রিসেলার ও ওয়ার্কার প্যানেল', 'Reseller & Worker Portal')}
            </span>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher />
            <ThemeSwitcher />
            <PWAInstallButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-8 lg:py-12">
        <div className="grid items-stretch gap-5 sm:gap-8 lg:grid-cols-12">
          <section className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white sm:rounded-2xl lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-emerald-950">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_islamic_books_1797185366651.jpg"
                  alt="হালাল উপার্জনের ইসলামিক বই ও ডায়েরি সংগ্রহ"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#064E3B] to-emerald-950 p-6 text-center text-white">
                  <p className="font-display text-xl font-bold sm:text-2xl">
                    {t('হালাল উপার্জন — ইসলামিক বই ও পণ্য', 'Halal Uparjon — Books & Islamic Products')}
                  </p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-4 text-white sm:p-6">
                <p className="text-[11px] font-medium text-amber-200 sm:text-xs">
                  {t('ইসলামিক বই · দোয়ার ডায়েরি · রমাদান প্ল্যানার', 'Islamic Books · Dua Diary · Ramadan Planner')}
                </p>
                <h1 className="mt-1 font-display text-lg font-bold leading-snug sm:text-3xl">
                  <BiText
                    bn="বিশ্বস্ত ইসলামিক বই ও পণ্যের সমন্বিত রিসেলিং প্ল্যাটফর্ম"
                    en="Unified Islamic Books & Lifestyle Reselling Platform"
                  />
                </h1>
              </div>
            </div>

            <div className="grid gap-3 p-4 sm:grid-cols-3 sm:gap-6 sm:p-6">
              <div>
                <h2 className="text-xs font-bold text-slate-900 sm:text-sm dark:text-white">
                  <BiText bn="রিসেলার প্যানেল" en="Reseller Portal" />
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:mt-1 sm:text-sm dark:text-slate-300">
                  {t(
                    'সহজ অর্ডার জমা, স্টক দেখা, ডেলিভারি ট্র্যাকিং ও স্বচ্ছ কমিশন হিসাব।',
                    'Order submission, live stock view, delivery tracking & commission wallet.'
                  )}
                </p>
              </div>
              <div>
                <h2 className="text-xs font-bold text-slate-900 sm:text-sm dark:text-white">
                  <BiText bn="ওয়ার্কার ও প্যাকেজিং" en="Worker Operations" />
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:mt-1 sm:text-sm dark:text-slate-300">
                  {t(
                    'দৈনিক পণ্য সংগ্রহ তালিকা, ইনভয়েস ও কুরিয়ার স্ট্যাটাস পরিচালনা।',
                    'Daily pick-list, invoice printing & courier CSV dispatch.'
                  )}
                </p>
              </div>
              <div>
                <h2 className="text-xs font-bold text-slate-900 sm:text-sm dark:text-white">
                  <BiText bn="অ্যাডমিন তদারকি" en="Admin Control" />
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:mt-1 sm:text-sm dark:text-slate-300">
                  {t(
                    'রোল নিয়ন্ত্রণ, নীতিমালা সম্পাদনা, অডিট লগ ও নির্ভুল আর্থিক হিসাব।',
                    'Role access control, policy editor, audit logs & net collection reports.'
                  )}
                </p>
              </div>
            </div>
          </section>

          <section className="flex flex-col justify-center rounded-xl border border-slate-200 bg-white p-4 sm:rounded-2xl sm:p-8 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-900 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{t('নিরাপদ প্রবেশ ও রোলভিত্তিক নিয়ন্ত্রণ', 'Secure Access & Role Control')}</span>
            </div>

            <h2 className="mt-1.5 font-display text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
              <BiText bn="আপনার অ্যাকাউন্টে প্রবেশ করুন" en="Sign In to Your Account" />
            </h2>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
              {t(
                'নতুন রিসেলার হলে প্রবেশের পর নীতিমালায় সম্মতি দিয়ে প্রোফাইল সম্পূর্ণ করুন।',
                'New resellers can complete registration & accept policy after signing in.'
              )}
            </p>

            {blockedNotice && (
              <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                {blockedNotice}
              </div>
            )}
            {errorMsg && (
              <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
                {infoMsg}
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:grid-cols-4 dark:bg-slate-800">
              {(
                [
                  { id: 'google', bn: 'দ্রুত প্রবেশ', en: 'Google' },
                  { id: 'login', bn: 'ইমেইল লগইন', en: 'Login' },
                  { id: 'register', bn: 'নিবন্ধন', en: 'Register' },
                  { id: 'reset', bn: 'রিসেট', en: 'Reset' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setErrorMsg(null);
                  }}
                  className={`min-h-[38px] rounded-lg px-2 py-1 text-[11px] font-medium transition whitespace-nowrap ${
                    tab === item.id
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {t(item.bn, item.en)}
                </button>
              ))}
            </div>

            {tab === 'google' && (
              <div className="mt-5 space-y-3">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={busy}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#064E3B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {busy
                      ? t('প্রবেশ করা হচ্ছে...', 'Signing in...')
                      : t('Google দিয়ে প্রবেশ করুন', 'Continue with Google')}
                  </span>
                </button>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {t(
                    'অ্যাডমিন, আমন্ত্রিত ওয়ার্কার এবং নতুন রিসেলার — সবাই এক ক্লিকে নিরাপদে প্রবেশ করতে পারবেন।',
                    'Admins, invited workers, and new resellers can sign in securely in one click.'
                  )}
                </p>
              </div>
            )}

            {tab === 'login' && (
              <form onSubmit={handleEmailLogin} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
                    {t('ইমেইল ঠিকানা', 'Email Address')}
                  </label>
                  <div className="relative mt-1">
                    <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
                    {t('পাসওয়ার্ড', 'Password')}
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-4 pr-11 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-1 top-1 flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      aria-label={t('পাসওয়ার্ড দেখুন/লুকান', 'Toggle password')}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[46px] w-full rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60"
                >
                  {busy ? t('যাচাই করা হচ্ছে...', 'Signing in...') : t('লগইন করুন', 'Sign In')}
                </button>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={handleEmailRegister} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="reg-email" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
                    {t('ইমেইল ঠিকানা', 'Email Address')}
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="reseller@example.com"
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="reg-password" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
                    {t('পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'Password (6+ chars)')}
                  </label>
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>{busy ? t('নিবন্ধন চলছে...', 'Creating...') : t('রিসেলার অ্যাকাউন্ট খুলুন', 'Create Reseller Account')}</span>
                </button>
              </form>
            )}

            {tab === 'reset' && (
              <form onSubmit={handleResetPassword} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="reset-email" className="block text-xs font-medium text-slate-800 sm:text-sm dark:text-slate-200">
                    {t('নিবন্ধিত ইমেইল ঠিকানা', 'Registered Email Address')}
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-700 dark:hover:bg-slate-600"
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  <span>{busy ? t('পাঠানো হচ্ছে...', 'Sending...') : t('রিসেট লিংক পাঠান', 'Send Reset Link')}</span>
                </button>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
