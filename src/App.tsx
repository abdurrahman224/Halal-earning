import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { AuthView } from './components/AuthView';
import { DashboardShell } from './components/DashboardShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ResellerOnboarding } from './components/ResellerOnboarding';
import { seedDefaultPolicyIfMissing } from './lib/dbService';
import { auth, db, handleFirestoreError, logOut, OperationType, sendVerificationMail } from './lib/firebase';
import { LanguageProvider, useLang } from './lib/i18n';
import { ThemeProvider } from './lib/theme';
import { BOOTSTRAP_ADMIN_EMAIL } from './lib/utils';
import type { UserProfile } from './types';

function MainApp() {
  const { t } = useLang();
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null | undefined>(undefined);
  const [blockedNotice, setBlockedNotice] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(undefined);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !authUser) return;
    if (!authUser.emailVerified) {
      setProfile(undefined);
      return;
    }

    const uid = authUser.uid;
    const path = `users/${uid}`;

    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) {
          setProfile(null);
          return;
        }
        const data = snap.data() as UserProfile;
        if (data.status === 'blocked' || data.status === 'removed') {
          setBlockedNotice(
            data.status === 'blocked'
              ? t(
                  'অ্যাডমিন আপনার অ্যাকাউন্টটি সাময়িকভাবে ব্লক করেছেন, তাই সেশন বাতিল করা হয়েছে।',
                  'Your account has been blocked by admin.'
                )
              : t(
                  'আপনার অ্যাকাউন্টটি সিস্টেম থেকে রিমুভ করা হয়েছে।',
                  'Your account has been removed.'
                )
          );
          setProfile(undefined);
          logOut();
          return;
        }
        setProfile(data);

        if (
          data.role === 'admin' ||
          (authUser.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
        ) {
          seedDefaultPolicyIfMissing(uid).catch((err) => console.error(err));
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, path);
      }
    );

    return unsub;
  }, [authReady, authUser]);

  const handleRefresh = useCallback(() => {}, []);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] p-4 dark:bg-slate-950">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          {t('হালাল উপার্জন লোড হচ্ছে...', 'Loading Halal Uparjon...')}
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <AuthView
        blockedNotice={blockedNotice}
        onClearBlockedNotice={() => setBlockedNotice(null)}
      />
    );
  }

  if (!authUser.emailVerified) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] p-4 dark:bg-slate-950">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-center dark:border-slate-800 dark:bg-slate-900">
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {t('ইমেইল যাচাইকরণ প্রয়োজন', 'Email Verification Required')}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t(
              `আপনার ${authUser.email} ঠিকানায় পাঠানো ভেরিফিকেশন লিংকে ক্লিক করুন।`,
              `Please click the verification link sent to ${authUser.email}.`
            )}
          </p>
          {verificationSent && (
            <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
              {t('পুনরায় ভেরিফিকেশন ইমেইল পাঠানো হয়েছে।', 'Verification email re-sent.')}
            </p>
          )}
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] rounded-xl bg-[#064E3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900"
            >
              {t('যাচাই করেছি — প্রবেশ করুন', 'Verified — Continue')}
            </button>
            <button
              type="button"
              onClick={async () => {
                await sendVerificationMail();
                setVerificationSent(true);
              }}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {t('আবার ভেরিফিকেশন লিংক পাঠান', 'Resend Verification Link')}
            </button>
            <button
              type="button"
              onClick={() => logOut()}
              className="min-h-[44px] rounded-xl text-sm font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              {t('অন্য অ্যাকাউন্ট ব্যবহার করুন', 'Use Another Account')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profile === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] p-4 dark:bg-slate-950">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          {t('আপনার প্রোফাইল ও অনুমতি যাচাই করা হচ্ছে...', 'Verifying your profile & permissions...')}
        </div>
      </div>
    );
  }

  if (profile === null) {
    return (
      <ResellerOnboarding
        authUser={authUser}
        onCompleted={(createdProfile) => setProfile(createdProfile)}
      />
    );
  }

  return <DashboardShell currentUser={profile} onProfileRefresh={handleRefresh} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <LanguageProvider>
          <MainApp />
          <OfflineIndicator />
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
