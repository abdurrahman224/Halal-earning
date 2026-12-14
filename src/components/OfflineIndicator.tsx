import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useLang } from '../lib/i18n';

export const OfflineIndicator: React.FC = () => {
  const { t } = useLang();
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 left-3 right-3 z-50 mx-auto flex max-w-md items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950 shadow-lg dark:border-amber-800 dark:bg-amber-950/95 dark:text-amber-200 md:bottom-4"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
      <span>
        {t(
          'ইন্টারনেট সংযোগ বিচ্ছিন্ন — সংরক্ষিত তথ্য দেখানো হচ্ছে।',
          'Offline — showing cached data.'
        )}
      </span>
    </div>
  );
};
