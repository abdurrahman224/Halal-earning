import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLang } from '../lib/i18n';

export const PWAInstallButton: React.FC = () => {
  const { t } = useLang();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-emerald-900/20 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-950 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60 whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">{t('অ্যাপ ইনস্টল', 'Install App')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{t('হোম স্ক্রিনে যোগ', 'Add to Home')}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {t('আইফোন / আইপ্যাডে ইনস্টল করুন', 'Install on iPhone / iPad')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  aria-label={t('বন্ধ করুন', 'Close')}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                <li>
                  {t(
                    '১. Safari ব্রাউজারের নিচের Share বাটনে ট্যাপ করুন।',
                    '1. Tap the Share button at the bottom of Safari.'
                  )}
                </li>
                <li>
                  {t(
                    '২. নিচে স্ক্রল করে "Add to Home Screen" নির্বাচন করুন।',
                    '2. Scroll down and select "Add to Home Screen".'
                  )}
                </li>
                <li>
                  {t(
                    '৩. ডান কোনায় "Add" চাপলেই অ্যাপটি যুক্ত হয়ে যাবে।',
                    '3. Tap "Add" at the top right to install.'
                  )}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 min-h-[42px] w-full rounded-xl bg-[#064E3B] px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-900"
              >
                {t('বুঝেছি', 'Got it')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
