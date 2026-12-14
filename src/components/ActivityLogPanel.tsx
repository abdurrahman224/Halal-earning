import React, { useEffect, useState } from 'react';
import { History, RefreshCw } from 'lucide-react';
import { adminFetchActivityLogs } from '../lib/dbService';
import { BiText, useLang } from '../lib/i18n';
import { formatDhakaDateTime } from '../lib/utils';
import type { ActivityLog } from '../types';

export const ActivityLogPanel: React.FC = () => {
  const { t } = useLang();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const items = await adminFetchActivityLogs();
      setLogs(items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const roleLabel = (role: ActivityLog['actorRole']) => {
    if (role === 'admin') return t('অ্যাডমিন', 'Admin');
    if (role === 'worker') return t('ওয়ার্কার', 'Worker');
    return t('রিসেলার', 'Reseller');
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:rounded-2xl sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#064E3B] dark:text-emerald-400" />
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-white">
              <BiText bn="অ্যাক্টিভিটি লগ" en="Activity Log" inline />
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              <BiText
                bn="কে, কখন, কী করেছেন (Asia/Dhaka সময়)"
                en="Who did what & when (Asia/Dhaka)"
                inline
              />
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{t('রিফ্রেশ', 'Refresh')}</span>
        </button>
      </div>

      {loading ? (
        <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          {t('অ্যাক্টিভিটি লগ লোড হচ্ছে...', 'Loading activity logs...')}
        </p>
      ) : logs.length === 0 ? (
        <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          {t('এখনো কোনো কার্যক্রম রেকর্ড হয়নি।', 'No activity logs recorded yet.')}
        </p>
      ) : (
        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {logs.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-xs font-medium text-slate-900 sm:text-sm dark:text-slate-100">{item.details}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {item.actorName} · {roleLabel(item.actorRole)} ·{' '}
                  <span className="font-mono-tabular">{item.action}</span>
                </p>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {formatDhakaDateTime(item.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
