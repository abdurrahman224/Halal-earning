import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Search,
} from 'lucide-react';
import { PREVIEW_PRODUCTS, type PreviewOrder, type PreviewOrderItem } from '../data/previewData';
import { useLang } from '../lib/i18n';
import { formatTaka, toBengaliDigits } from '../lib/utils';
import type { UserRole } from '../types';

export interface SaveOrderCommissionPayload {
  orderId: string;
  mode: 'per_book' | 'lump_sum';
  items: PreviewOrderItem[];
  totalCommission: number;
  note: string;
  rememberRates: boolean;
}

interface CommissionPanelProps {
  orders: PreviewOrder[];
  effectiveRole: UserRole;
  resellerFilterNameEn?: string;
  resellerAvailableBalance?: number;
  resellerTotalEarned?: number;
  autoCommissionEnabled: boolean;
  bookCommissionRates: Record<string, number>;
  onToggleAutoCommission: () => void;
  onSaveOrderCommission: (payload: SaveOrderCommissionPayload) => void;
  onRemoveBookRate: (productId: string) => void;
}

export const CommissionPanel: React.FC<CommissionPanelProps> = ({
  orders,
  effectiveRole,
  resellerFilterNameEn = 'Abdullah Al Mamun',
  autoCommissionEnabled,
  bookCommissionRates,
  onToggleAutoCommission,
  onSaveOrderCommission,
}) => {
  const { t, lang } = useLang();
  const isAdmin = effectiveRole === 'admin';
  const isWorker = effectiveRole === 'worker';
  const canManage = isAdmin || isWorker;

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'pending' | 'credited' | 'all'>('pending');
  const [searchQuery, setSearchQuery] = useState('');

  // কমিশন এডিটর স্টেট (বই অনুযায়ী নাকি একবারে মোট)
  const [entryMode, setEntryMode] = useState<'per_book' | 'lump_sum'>('per_book');
  const [unitRates, setUnitRates] = useState<Record<string, string>>({});
  const [lumpSumInput, setLumpSumInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [rememberRates, setRememberRates] = useState(true);
  const [savedBanner, setSavedBanner] = useState('');

  const num = (val: number | string) => (lang === 'en' ? String(val) : toBengaliDigits(val));
  const money = (amount: number) => {
    if (lang === 'en') {
      return `৳${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount || 0)}`;
    }
    return formatTaka(amount);
  };

  // শুধু ডেলিভারি হওয়া অর্ডারগুলোই কমিশন তালিকায় আসবে
  const deliveredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.status !== 'delivered') return false;
      if (effectiveRole === 'reseller' && o.resellerNameEn !== resellerFilterNameEn) {
        return false;
      }
      return true;
    });
  }, [orders, effectiveRole, resellerFilterNameEn]);

  const counts = useMemo(() => {
    let pending = 0;
    let credited = 0;
    for (const o of deliveredOrders) {
      if (o.commissionStatus === 'pending' && o.totalCommission === 0) pending += 1;
      else credited += 1;
    }
    return { all: deliveredOrders.length, pending, credited };
  }, [deliveredOrders]);

  const filteredDelivered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deliveredOrders.filter((o) => {
      const isPending = o.commissionStatus === 'pending' && o.totalCommission === 0;
      if (filterMode === 'pending' && !isPending) return false;
      if (filterMode === 'credited' && isPending) return false;
      if (!q) return true;
      return (
        o.orderNo.toLowerCase().includes(q) ||
        o.resellerNameBn.toLowerCase().includes(q) ||
        o.resellerNameEn.toLowerCase().includes(q) ||
        o.resellerPageNameBn.toLowerCase().includes(q) ||
        o.resellerPageNameEn.toLowerCase().includes(q) ||
        o.customerNameBn.toLowerCase().includes(q) ||
        o.customerNameEn.toLowerCase().includes(q)
      );
    });
  }, [deliveredOrders, filterMode, searchQuery]);

  const selectedOrder = useMemo(
    () => deliveredOrders.find((o) => o.id === selectedOrderId) || null,
    [deliveredOrders, selectedOrderId]
  );

  // অর্ডার খুললে: অর্ডারের সংরক্ষিত বই-প্রতি রেট অথবা অটো কমিশন চালু থাকলে সেভ করা রেট বসিয়ে দেওয়া
  useEffect(() => {
    if (!selectedOrder) return;
    setEntryMode(selectedOrder.commissionMode || 'per_book');
    const nextRates: Record<string, string> = {};
    for (const item of selectedOrder.items) {
      const existingPerUnit =
        item.unitCommission && item.unitCommission > 0
          ? item.unitCommission
          : item.commission > 0 && item.qty > 0
            ? Math.round((item.commission / item.qty) * 100) / 100
            : 0;
      if (existingPerUnit > 0) {
        nextRates[item.productId] = String(existingPerUnit);
      } else if (autoCommissionEnabled && bookCommissionRates[item.productId] > 0) {
        nextRates[item.productId] = String(bookCommissionRates[item.productId]);
      } else {
        nextRates[item.productId] = '';
      }
    }
    setUnitRates(nextRates);
    setLumpSumInput(selectedOrder.totalCommission > 0 ? String(selectedOrder.totalCommission) : '');
    setNoteInput(selectedOrder.commissionNote || '');
    setRememberRates(true);
    setSavedBanner('');
  }, [selectedOrder, autoCommissionEnabled, bookCommissionRates]);

  const perBookComputedTotal = useMemo(() => {
    if (!selectedOrder) return 0;
    return selectedOrder.items.reduce((sum, item) => {
      const rate = Math.max(0, Number(unitRates[item.productId]) || 0);
      return sum + Math.round(rate * item.qty);
    }, 0);
  }, [selectedOrder, unitRates]);

  const productMetaMap = useMemo(() => {
    const m = new Map<string, (typeof PREVIEW_PRODUCTS)[number]>();
    for (const p of PREVIEW_PRODUCTS) m.set(p.id, p);
    return m;
  }, []);

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !canManage) return;

    const targetOrderNo = selectedOrder.orderNo;

    if (entryMode === 'per_book') {
      const updatedItems: PreviewOrderItem[] = selectedOrder.items.map((item) => {
        const rate = Math.max(0, Number(unitRates[item.productId]) || 0);
        const itemTotal = Math.round(rate * item.qty);
        return {
          ...item,
          unitCommission: rate,
          commission: itemTotal,
        };
      });
      const total = updatedItems.reduce((acc, it) => acc + it.commission, 0);
      onSaveOrderCommission({
        orderId: selectedOrder.id,
        mode: 'per_book',
        items: updatedItems,
        totalCommission: total,
        note: noteInput.trim(),
        rememberRates,
      });
      if (total > 0) {
        setSelectedOrderId(null);
        setSavedBanner(
          t(
            `#${targetOrderNo}-এ ${money(total)} কমিশন যুক্ত হয়ে অল অর্ডারে (কমিশন দেওয়া হয়েছে) গেছে।`,
            `Credited ${money(total)} on #${targetOrderNo} and moved to All Orders.`
          )
        );
      } else {
        setSavedBanner(
          t(
            `বই অনুযায়ী মোট ${money(total)} কমিশন সংরক্ষণ করা হয়েছে।`,
            `Saved ${money(total)} per-book commission.`
          )
        );
      }
    } else {
      const total = Math.max(0, Math.round(Number(lumpSumInput) || 0));
      const updatedItems: PreviewOrderItem[] = selectedOrder.items.map((item) => ({
        ...item,
        unitCommission: 0,
        commission: 0,
      }));
      onSaveOrderCommission({
        orderId: selectedOrder.id,
        mode: 'lump_sum',
        items: updatedItems,
        totalCommission: total,
        note: noteInput.trim(),
        rememberRates: false,
      });
      if (total > 0) {
        setSelectedOrderId(null);
        setSavedBanner(
          t(
            `#${targetOrderNo}-এ ${money(total)} কমিশন যুক্ত হয়ে অল অর্ডারে (কমিশন দেওয়া হয়েছে) গেছে।`,
            `Credited ${money(total)} on #${targetOrderNo} and moved to All Orders.`
          )
        );
      } else {
        setSavedBanner(
          t(
            `একবারে মোট ${money(total)} কমিশন সংরক্ষণ করা হয়েছে।`,
            `Saved ${money(total)} one-time commission.`
          )
        );
      }
    }
  };

  // ১. সিলেক্ট করা ডেলিভারি অর্ডারের কমিশন ডিটেইল পেইজ
  if (selectedOrder) {
    const totalToSave =
      entryMode === 'per_book'
        ? perBookComputedTotal
        : Math.max(0, Math.round(Number(lumpSumInput) || 0));

    return (
      <div className="space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setSelectedOrderId(null)}
            aria-label={t('ফিরুন', 'Back')}
            title={t('ফিরুন', 'Back')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          {canManage && (
            <button
              type="button"
              role="switch"
              aria-checked={autoCommissionEnabled}
              aria-label={t('অটো কমিশন', 'Auto Commission')}
              title={t('অটো কমিশন চালু/বন্ধ', 'Toggle Auto Commission')}
              onClick={onToggleAutoCommission}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                autoCommissionEnabled
                  ? 'bg-[#064E3B] dark:bg-emerald-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  autoCommissionEnabled ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          )}
        </div>

        {/* প্রোফাইল কার্ড হেডার */}
        <section className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-5">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src={selectedOrder.resellerAvatar}
                alt={t(selectedOrder.resellerPageNameBn, selectedOrder.resellerPageNameEn)}
                className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                  {t(selectedOrder.resellerNameBn, selectedOrder.resellerNameEn)} ·{' '}
                  <span className="text-[#064E3B] dark:text-emerald-400">
                    {t(selectedOrder.resellerPageNameBn, selectedOrder.resellerPageNameEn)}
                  </span>
                </p>
                <p className="mt-0.5 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                  #{selectedOrder.orderNo} · {t(selectedOrder.customerNameBn, selectedOrder.customerNameEn)} ·{' '}
                  {money(selectedOrder.totalAmount)}
                </p>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {t('ডেলিভারি সম্পন্ন', 'Delivered')}
              </p>
              <p className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                {money(selectedOrder.totalCommission)}
              </p>
            </div>
          </div>

          {canManage ? (
            <form onSubmit={handleSaveSubmit} className="mt-4 space-y-4">
              {/* মোড সুইচার: বই অনুযায়ী নাকি একবারে মোট */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setEntryMode('per_book')}
                    className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition ${
                      entryMode === 'per_book'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {t('প্রতি বই অনুযায়ী', 'Per Book')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode('lump_sum')}
                    className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition ${
                      entryMode === 'lump_sum'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {t('একবারে মোট কমিশন', 'One-Time Total')}
                  </button>
                </div>

                {entryMode === 'per_book' && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('প্রতি পিস টাকা লিখলে কোয়ান্টিটি অনুযায়ী মোট বসে যাবে', 'Enter rate/pc — auto-multiplies by qty')}
                  </span>
                )}
              </div>

              {entryMode === 'per_book' ? (
                <div className="space-y-2.5">
                  {selectedOrder.items.map((item) => {
                    const meta = productMetaMap.get(item.productId);
                    const rateNum = Math.max(0, Number(unitRates[item.productId]) || 0);
                    const itemTotal = Math.round(rateNum * item.qty);
                    const hasSavedDefault = (bookCommissionRates[item.productId] || 0) > 0;

                    return (
                      <div
                        key={item.productId}
                        className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-200 bg-[#FAF9F6] p-3 dark:border-slate-800 dark:bg-slate-800/50 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono-tabular text-[11px] font-bold text-[#064E3B] dark:text-emerald-400">
                              #{meta?.code || item.productId}
                            </span>
                            <p className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                              {t(item.titleBn, item.titleEn)}
                            </p>
                            {autoCommissionEnabled && hasSavedDefault && (
                              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                · {t('অটো রেট', 'Auto rate')} ({money(bookCommissionRates[item.productId])})
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            {t('পরিমাণ', 'Qty')}: {num(item.qty)} × {money(item.unitPrice)}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-3 sm:justify-end">
                          <div className="flex items-center gap-1.5">
                            <label
                              htmlFor={`rate-${item.productId}`}
                              className="text-[11px] font-medium text-slate-600 dark:text-slate-300"
                            >
                              {t('প্রতি পিস ৳', 'Rate/pc ৳')}
                            </label>
                            <input
                              id={`rate-${item.productId}`}
                              type="number"
                              min={0}
                              step="any"
                              value={unitRates[item.productId] ?? ''}
                              onChange={(e) =>
                                setUnitRates((prev) => ({
                                  ...prev,
                                  [item.productId]: e.target.value,
                                }))
                              }
                              placeholder="0"
                              className="min-h-[36px] w-20 rounded-lg border border-slate-300 bg-white px-2.5 text-right font-mono-tabular text-xs font-bold text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                          </div>

                          <div className="min-w-[84px] text-right">
                            <p className="font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400">
                              {num(rateNum)} × {num(item.qty)}
                            </p>
                            <p className="font-mono-tabular text-sm font-bold text-[#064E3B] dark:text-emerald-400">
                              {money(itemTotal)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={rememberRates}
                      onChange={(e) => setRememberRates(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#064E3B] focus:ring-[#064E3B] dark:border-slate-600 dark:bg-slate-800"
                    />
                    <span>
                      {t(
                        'এই বইগুলোর প্রতি-পিস কমিশন রেট সংরক্ষণ করুন (পরবর্তী অর্ডারে অটো বসবে)',
                        'Remember per-book commission rates for future orders'
                      )}
                    </span>
                  </label>
                </div>
              ) : (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-[#FAF9F6] p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t('পুরো অর্ডারের একবারে মোট কমিশন (৳)', 'One-Time Order Commission (৳)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={lumpSumInput}
                    onChange={(e) => setLumpSumInput(e.target.value)}
                    placeholder={t('যেমন: ১৫০', 'e.g. 150')}
                    className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono-tabular text-sm font-bold text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:max-w-xs"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t(
                      'অর্ডারের সব বই মিলিয়ে একবারে একটি নির্দিষ্ট কমিশন বসবে।',
                      'Sets a single combined commission for all items in this order.'
                    )}
                  </p>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('মন্তব্য (ঐচ্ছিক)', 'Note (Optional)')}
                </label>
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={t('যেমন: বিশেষ বোনাস বা সংশোধিত রেট', 'e.g. Updated book rate')}
                  className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('চূড়ান্ত কমিশন (রিসেলারের ব্যালেন্সে যোগ হবে)', 'Final Commission (Credits reseller balance)')}
                  </p>
                  <p className="font-mono-tabular text-lg font-bold text-[#064E3B] dark:text-emerald-400">
                    {money(totalToSave)}
                  </p>
                </div>

                <button
                  type="submit"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-900 dark:bg-emerald-700"
                >
                  <Check className="h-4 w-4" />
                  <span>{t('কমিশন সংরক্ষণ করুন', 'Save Commission')}</span>
                </button>
              </div>

              {savedBanner && (
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {savedBanner}
                </p>
              )}
            </form>
          ) : (
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {t('বই অনুযায়ী প্রাপ্ত কমিশন', 'Commission Breakdown by Book')}
                </span>
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {selectedOrder.totalCommission > 0
                    ? t('ব্যালেন্সে যোগ হয়েছে', 'Added to balance')
                    : t('কমিশন নির্ধারণ বাকি', 'Pending assignment')}
                </span>
              </div>
              {selectedOrder.items.map((item) => {
                const meta = productMetaMap.get(item.productId);
                return (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between border-b border-slate-100 py-2 text-xs last:border-0 dark:border-slate-800"
                  >
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        <span className="mr-1 font-mono-tabular text-[11px] text-[#064E3B] dark:text-emerald-400">
                          #{meta?.code || item.productId}
                        </span>
                        {t(item.titleBn, item.titleEn)} × {num(item.qty)}
                      </p>
                      {item.unitCommission && item.unitCommission > 0 ? (
                        <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          {money(item.unitCommission)} × {num(item.qty)}
                        </p>
                      ) : null}
                    </div>
                    <span className="font-mono-tabular font-bold text-[#064E3B] dark:text-emerald-400">
                      {item.commission > 0 ? money(item.commission) : '—'}
                    </span>
                  </div>
                );
              })}
              <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-xs font-bold dark:border-slate-800">
                <span className="text-slate-900 dark:text-white">
                  {t('এই অর্ডারে মোট কমিশন', 'Total Order Commission')}
                </span>
                <span className="font-mono-tabular text-sm text-[#064E3B] dark:text-emerald-400">
                  {money(selectedOrder.totalCommission)}
                </span>
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  // ২. ডেলিভারি হওয়া অর্ডারের কমিশন প্রোফাইল তালিকা (অতিরিক্ত লেখা ছাড়াই)
  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:space-y-4 sm:rounded-2xl sm:p-5">
      {/* উপরের শিরোনাম ও শুধু অটো-কমিশন টগল সুইচ */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-xl">
          {t('কমিশন', 'Commission')}
        </h2>

        {canManage && (
          <button
            type="button"
            role="switch"
            aria-checked={autoCommissionEnabled}
            aria-label={t('অটো কমিশন', 'Auto Commission')}
            title={t('অটো কমিশন চালু/বন্ধ', 'Toggle Auto Commission')}
            onClick={onToggleAutoCommission}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              autoCommissionEnabled
                ? 'bg-[#064E3B] dark:bg-emerald-600'
                : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                autoCommissionEnabled ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        )}
      </div>

      {savedBanner && (
        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          {savedBanner}
        </p>
      )}

      {/* ফিল্টার ও সার্চ */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div className="inline-flex self-start rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
          {(
            [
              { id: 'pending', bn: 'ডেলিভারি', en: 'Delivered', count: counts.pending },
              { id: 'credited', bn: 'কমিশন দেওয়া হয়েছে', en: 'Commission Given', count: counts.credited },
              { id: 'all', bn: 'সব', en: 'All', count: counts.all },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`min-h-[32px] rounded-lg px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap ${
                filterMode === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {t(tab.bn, tab.en)} ({num(tab.count)})
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('অর্ডার নং বা রিসেলার খুঁজুন...', 'Search order or reseller...')}
            className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </div>

      {/* ডেলিভারি হওয়া অর্ডারগুলোর প্রোফাইল কার্ড তালিকা */}
      <div className="space-y-2">
        {filteredDelivered.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            {t(
              'এই তালিকায় কোনো অর্ডার নেই।',
              'No orders in this list.'
            )}
          </div>
        ) : (
          filteredDelivered.map((ord) => {
            const hasCommission = ord.totalCommission > 0 || ord.commissionStatus !== 'pending';
            const totalUnits = ord.items.reduce((acc, it) => acc + it.qty, 0);

            return (
              <button
                key={ord.id}
                type="button"
                onClick={() => setSelectedOrderId(ord.id)}
                className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-[#FAF9F6]/70 p-2.5 text-left transition hover:border-[#064E3B]/50 hover:bg-white dark:border-slate-800 dark:bg-slate-800/45 dark:hover:border-emerald-600/50 dark:hover:bg-slate-800/80 sm:p-3"
              >
                {/* বামে প্রোফাইল ছবি + রিসেলার/কাস্টমার নাম, আইডি নম্বর ও বিল/বই */}
                <div className="flex min-w-0 items-center gap-2.5">
                  <img
                    src={ord.resellerAvatar}
                    alt={t(ord.resellerPageNameBn, ord.resellerPageNameEn)}
                    className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold leading-tight text-slate-900 dark:text-white sm:text-sm">
                      {t(ord.resellerPageNameBn, ord.resellerPageNameEn)} ·{' '}
                      <span className="font-medium text-slate-600 dark:text-slate-300">
                        {t(ord.resellerNameBn, ord.resellerNameEn)}
                      </span>
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-[11px] font-semibold leading-tight text-slate-500 dark:text-slate-400">
                      #{ord.orderNo} · {t(ord.customerNameBn, ord.customerNameEn)}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-xs font-bold leading-tight text-slate-800 dark:text-slate-200">
                      {money(ord.totalAmount)} · {num(totalUnits)} {t('টি বই', 'pcs')}
                    </p>
                  </div>
                </div>

                {/* ডানে স্ট্যাটাস: অ্যাসাইন না থাকলে "ডেলিভারি", দেওয়া হলে "কমিশন দেওয়া হয়েছে" */}
                <div className="shrink-0 text-right">
                  {hasCommission ? (
                    <>
                      <p className="font-mono-tabular text-xs font-bold text-[#064E3B] dark:text-emerald-400 sm:text-sm">
                        {money(ord.totalCommission)}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>{t('কমিশন দেওয়া হয়েছে', 'Commission Given')}</span>
                      </p>
                    </>
                  ) : (
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      {t('ডেলিভারি', 'Delivered')}
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
};
