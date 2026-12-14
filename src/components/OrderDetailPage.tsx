import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Copy, Lock, Printer, Truck } from 'lucide-react';
import { isTodayOrder, type OrderStatus, type PreviewOrder, type PreviewOrderItem } from '../data/previewData';
import { useLang } from '../lib/i18n';
import type { UserRole } from '../types';
import type { SaveOrderCommissionPayload } from './CommissionPanel';

interface OrderDetailPageProps {
  order: PreviewOrder;
  effectiveRole: UserRole;
  bookCommissionRates?: Record<string, number>;
  autoCommissionEnabled?: boolean;
  onBack: () => void;
  onUpdateStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onToggleAdvanceVerify: (orderId: string) => void;
  onSaveOrderCommission: (payload: SaveOrderCommissionPayload) => void;
}

export const OrderDetailPage: React.FC<OrderDetailPageProps> = ({
  order,
  effectiveRole,
  bookCommissionRates = {},
  autoCommissionEnabled = false,
  onBack,
  onUpdateStatus,
  onToggleAdvanceVerify,
  onSaveOrderCommission,
}) => {
  const { t } = useLang();
  const [entryMode, setEntryMode] = useState<'per_book' | 'lump_sum'>('per_book');
  const [unitRates, setUnitRates] = useState<Record<string, string>>({});
  const [commissionInput, setCommissionInput] = useState('');
  const [commissionNote, setCommissionNote] = useState('');
  const [rememberRates, setRememberRates] = useState(true);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copied, setCopied] = useState(false);

  const isAdmin = effectiveRole === 'admin';
  const isWorker = effectiveRole === 'worker';
  const canEdit = isAdmin || isWorker;
  const editableToday = canEdit && isTodayOrder(order);

  useEffect(() => {
    setEntryMode(order.commissionMode || 'per_book');
    const nextRates: Record<string, string> = {};
    for (const item of order.items) {
      const existingRate =
        item.unitCommission && item.unitCommission > 0
          ? item.unitCommission
          : item.commission > 0 && item.qty > 0
            ? Math.round((item.commission / item.qty) * 100) / 100
            : 0;
      if (existingRate > 0) {
        nextRates[item.productId] = String(existingRate);
      } else if (autoCommissionEnabled && bookCommissionRates[item.productId] > 0) {
        nextRates[item.productId] = String(bookCommissionRates[item.productId]);
      } else {
        nextRates[item.productId] = '';
      }
    }
    setUnitRates(nextRates);
    setCommissionInput(order.totalCommission > 0 ? String(order.totalCommission) : '');
    setCommissionNote(order.commissionNote || '');
    setRememberRates(true);
    setSavedNotice(false);
    setCopied(false);
  }, [order, autoCommissionEnabled, bookCommissionRates]);

  const perBookTotal = useMemo(
    () =>
      order.items.reduce((sum, item) => {
        const rate = Math.max(0, Number(unitRates[item.productId]) || 0);
        return sum + Math.round(rate * item.qty);
      }, 0),
    [order.items, unitRates]
  );

  const enMoney = (amount: number) =>
    `৳${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount || 0)}`;

  const statusLabels: Record<OrderStatus, { label: string; cls: string }> = {
    pending: { label: 'Pending', cls: 'text-amber-700 dark:text-amber-400' },
    packaging: { label: 'Packaging', cls: 'text-sky-700 dark:text-sky-400' },
    shipping: { label: 'Shipping', cls: 'text-indigo-700 dark:text-indigo-400' },
    delivered: { label: 'Delivered', cls: 'text-emerald-700 dark:text-emerald-400' },
    cancelled: { label: 'Cancelled', cls: 'text-slate-500 dark:text-slate-400' },
    returned: { label: 'Returned', cls: 'text-rose-700 dark:text-rose-400' },
  };

  const st = statusLabels[order.status];
  const booksSubtotal = order.items.reduce((acc, it) => acc + it.qty * it.unitPrice, 0);

  const courierHistory = order.courierTimeline && order.courierTimeline.length > 0
    ? order.courierTimeline
    : [
        {
          status: 'Order Placed',
          time: order.dateEn,
          note: `Submitted by ${order.resellerNameEn} (${order.resellerPageNameEn})`,
        },
        ...(order.status !== 'pending'
          ? [
              {
                status: statusLabels[order.status].label,
                time: order.deliveryDateEn || 'Updated',
                note: order.consignmentId
                  ? `Consignment ID: ${order.consignmentId}`
                  : 'Order processing updated internally',
              },
            ]
          : []),
      ];

  const buildInvoiceText = (): string => {
    const lines = [
      `Order ID: #${order.orderNo}`,
      `Status: ${st.label}`,
      `Date: ${order.dateEn}`,
      `Reseller: ${order.resellerNameEn} (${order.resellerPageNameEn})`,
      `Reseller Phone: ${order.resellerPhone}`,
      '',
      `Customer: ${order.customerNameEn}`,
      `Phone: ${order.customerPhone}`,
      `Address: ${order.customerAddressEn}`,
      order.consignmentId ? `Consignment ID: ${order.consignmentId}` : '',
      '',
      'Order Items:',
      ...order.items.map(
        (it, idx) =>
          `${idx + 1}. ${it.titleEn} | Qty: ${it.qty} | Price: ${enMoney(it.unitPrice)} | Total: ${enMoney(
            it.qty * it.unitPrice
          )}`
      ),
      '',
      `Subtotal: ${enMoney(booksSubtotal)}`,
      `Delivery Charge: ${enMoney(order.deliveryCharge)}`,
      `Total Bill: ${enMoney(order.totalAmount)}`,
      order.advancePaid > 0
        ? `Advance (${order.advanceMethod} ${order.advanceTrxId}): ${enMoney(order.advancePaid)}`
        : '',
      `COD Payable: ${enMoney(order.codDue)}`,
    ].filter((line, i, arr) => !(line === '' && arr[i - 1] === ''));

    return lines.join('\n').trim();
  };

  const handleCopyInvoice = async () => {
    const text = buildInvoiceText();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleCommissionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (entryMode === 'per_book') {
      const updatedItems: PreviewOrderItem[] = order.items.map((item) => {
        const rate = Math.max(0, Number(unitRates[item.productId]) || 0);
        return {
          ...item,
          unitCommission: rate,
          commission: Math.round(rate * item.qty),
        };
      });
      const total = updatedItems.reduce((sum, it) => sum + it.commission, 0);
      onSaveOrderCommission({
        orderId: order.id,
        mode: 'per_book',
        items: updatedItems,
        totalCommission: total,
        note: commissionNote.trim(),
        rememberRates,
      });
    } else {
      const parsed = Math.max(0, Math.round(Number(commissionInput) || 0));
      const updatedItems: PreviewOrderItem[] = order.items.map((item) => ({
        ...item,
        unitCommission: 0,
        commission: 0,
      }));
      onSaveOrderCommission({
        orderId: order.id,
        mode: 'lump_sum',
        items: updatedItems,
        totalCommission: parsed,
        note: commissionNote.trim(),
        rememberRates: false,
      });
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* টপ নেভিগেশন (শুধু ব্যাক আইকন) ও কপি/প্রিন্ট বার (প্রিন্টে লুকানো) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900 print:hidden">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('ফিরুন', 'Back')}
          title={t('ফিরুন', 'Back')}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyInvoice}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#064E3B] px-3 py-1 text-xs font-semibold text-white transition hover:bg-emerald-900 dark:bg-emerald-700"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* মূল পেইজ গ্রিড: বামে ইনভয়েস (English), ডানে কুরিয়ার স্ট্যাটাস ও কমিশন */}
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-12">
        {/* ইনভয়েস পেইজ (সম্পূর্ণ ইংরেজিতে, শূন্য ইমোজি, প্রিন্টযোগ্য) */}
        <section className="select-text rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 print:col-span-12 print:border-0 print:p-0 print:text-black lg:col-span-8 sm:rounded-2xl sm:p-6">
          {/* ইনভয়েস হেডার */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800 print:border-slate-300">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={order.resellerAvatar}
                alt={order.resellerPageNameEn}
                className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700 print:border-slate-400"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white print:text-black">
                  Halal Uparjon
                </p>
                <p className="mt-0.5 truncate text-xs font-semibold text-slate-800 dark:text-slate-200 print:text-black">
                  Reseller: {order.resellerNameEn} · {order.resellerPageNameEn}
                </p>
                <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-700">
                  Phone: {order.resellerPhone}
                </p>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <p className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white print:text-black">
                #{order.orderNo}
              </p>
              <p className={`text-xs font-bold ${st.cls} print:text-black`}>
                Status: {st.label}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-700">
                {order.dateEn}
              </p>
            </div>
          </div>

          {/* কাস্টমার বিবরণ */}
          <div className="border-b border-slate-200 py-3.5 dark:border-slate-800 print:border-slate-300">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-slate-900 dark:text-white print:text-black">
                Customer: {order.customerNameEn}
              </p>
              <a
                href={`tel:${order.customerPhone}`}
                className="font-mono-tabular font-semibold text-[#064E3B] dark:text-emerald-400 print:text-black"
              >
                {order.customerPhone}
              </a>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300 print:text-black">
              Address: {order.customerAddressEn}
            </p>
            {order.consignmentId && (
              <p className="mt-1 font-mono-tabular text-[11px] font-semibold text-indigo-700 dark:text-indigo-400 print:text-black">
                Consignment ID: {order.consignmentId}
              </p>
            )}
          </div>

          {/* বই ও পণ্যের টেবিল (ক্রমিক: 1, 2, 3 — সম্পূর্ণ ইংরেজিতে) */}
          <div className="overflow-x-auto py-3">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400 print:border-slate-300 print:text-black">
                  <th className="w-10 py-2 pr-2">SL</th>
                  <th className="py-2 pr-2">Item</th>
                  <th className="py-2 px-2 text-right">Qty</th>
                  <th className="py-2 px-2 text-right">Price</th>
                  <th className="py-2 pl-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 print:divide-slate-200">
                {order.items.map((item, idx) => (
                  <tr key={item.productId}>
                    <td className="py-2.5 pr-2 font-mono-tabular font-semibold text-slate-500 dark:text-slate-400 print:text-black">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 pr-2 font-semibold text-slate-900 dark:text-slate-100 print:text-black">
                      {item.titleEn}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-tabular text-slate-700 dark:text-slate-300 print:text-black">
                      {item.qty}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-tabular text-slate-700 dark:text-slate-300 print:text-black">
                      {enMoney(item.unitPrice)}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono-tabular font-bold text-slate-900 dark:text-white print:text-black">
                      {enMoney(item.qty * item.unitPrice)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ইনভয়েস পেমেন্ট সারসংক্ষেপ */}
          <div className="space-y-1.5 border-t border-slate-200 pt-3 dark:border-slate-800 print:border-slate-300">
            <div className="flex justify-between text-slate-600 dark:text-slate-300 print:text-black">
              <span>Subtotal</span>
              <span className="font-mono-tabular">{enMoney(booksSubtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300 print:text-black">
              <span>Delivery Charge</span>
              <span className="font-mono-tabular">{enMoney(order.deliveryCharge)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-1.5 font-bold text-slate-900 dark:border-slate-800 dark:text-white print:border-slate-200 print:text-black">
              <span>Total Bill</span>
              <span className="font-mono-tabular">{enMoney(order.totalAmount)}</span>
            </div>

            {order.advancePaid > 0 && (
              <div className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200 print:text-black">
                <span>
                  Advance ({order.advanceMethod} ·{' '}
                  <span className="font-mono-tabular">{order.advanceTrxId}</span>)
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400 print:text-black">
                    -{enMoney(order.advancePaid)}
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onToggleAdvanceVerify(order.id)}
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold print:hidden ${
                        order.advanceVerified
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {order.advanceVerified ? 'Verified' : 'Verify'}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#064E3B] dark:border-slate-800 dark:text-emerald-400 print:border-slate-400 print:text-black">
              <span>COD Payable</span>
              <span className="font-mono-tabular">{enMoney(order.codDue)}</span>
            </div>
          </div>
        </section>

        {/* ডান কলাম: স্ট্যাটাস কন্ট্রোল (শুধু আজকের অর্ডার), কুরিয়ার টাইমলাইন ও কমিশন (প্রিন্টে লুকানো) */}
        <aside className="space-y-3 print:hidden lg:col-span-4">
          {/* অর্ডার স্ট্যাটাস পরিবর্তন (আজকের অর্ডার ছাড়া লক করা) */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Order Status
              </h3>
              <span className={`text-xs font-bold ${st.cls}`}>{st.label}</span>
            </div>

            {editableToday ? (
              <div className="mt-2.5">
                <select
                  aria-label="Order Status"
                  value={order.status}
                  onChange={(e) => onUpdateStatus(order.id, e.target.value as OrderStatus)}
                  className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-[#FAF9F6] px-3 text-xs font-semibold text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {(
                    ['pending', 'packaging', 'shipping', 'delivered', 'cancelled', 'returned'] as OrderStatus[]
                  ).map((code) => (
                    <option key={code} value={code}>
                      {statusLabels[code].label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Today's order — status can be updated.
                </p>
              </div>
            ) : (
              <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-slate-200 bg-[#FAF9F6] p-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>
                  {canEdit
                    ? 'Locked: Only today’s orders can change status.'
                    : `Current order status: ${st.label}`}
                </span>
              </div>
            )}
          </div>

          {/* কুরিয়ার স্ট্যাটাস ও ট্র্যাকিং তালিকা */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <Truck className="h-3.5 w-3.5 text-[#064E3B] dark:text-emerald-400" />
                <span>Courier Status History</span>
              </h3>
              {order.consignmentId && (
                <span className="font-mono-tabular text-[11px] font-semibold text-indigo-700 dark:text-indigo-400">
                  {order.consignmentId}
                </span>
              )}
            </div>

            <div className="mt-3 space-y-2.5">
              {courierHistory.map((ev, i) => (
                <div
                  key={`${ev.status}-${i}`}
                  className="border-b border-slate-100 pb-2 last:border-0 last:pb-0 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {ev.status}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      {ev.time}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    {ev.note}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* কমিশন নির্ধারণ / প্রদর্শন (অর্ডার ডিটেইলস থেকেই প্রতি বই বা মোট কমিশন দেওয়া যাবে) */}
          {canEdit ? (
            <form
              onSubmit={handleCommissionSubmit}
              className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/25 sm:rounded-2xl sm:p-4"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-950 dark:text-emerald-200">
                  {order.status === 'delivered' && order.totalCommission > 0
                    ? t('কমিশন দেওয়া হয়েছে', 'Commission Given')
                    : t('কমিশন যুক্ত করুন', 'Add Commission')}
                </span>
                <span className="font-mono-tabular font-bold text-[#064E3B] dark:text-emerald-400">
                  {enMoney(entryMode === 'per_book' ? perBookTotal : Math.max(0, Number(commissionInput) || 0))}
                </span>
              </div>

              <div className="inline-flex rounded-lg bg-white/80 p-0.5 text-[11px] dark:bg-slate-900/80">
                <button
                  type="button"
                  onClick={() => setEntryMode('per_book')}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    entryMode === 'per_book'
                      ? 'bg-[#064E3B] text-white dark:bg-emerald-700'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t('প্রতি বই', 'Per Book')}
                </button>
                <button
                  type="button"
                  onClick={() => setEntryMode('lump_sum')}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    entryMode === 'lump_sum'
                      ? 'bg-[#064E3B] text-white dark:bg-emerald-700'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t('একবারে মোট', 'One-Time')}
                </button>
              </div>

              {entryMode === 'per_book' ? (
                <div className="space-y-1.5 border-y border-emerald-200/70 py-2 text-[11px] dark:border-emerald-900/60">
                  {order.items.map((it) => {
                    const r = Math.max(0, Number(unitRates[it.productId]) || 0);
                    return (
                      <div key={it.productId} className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate font-medium text-slate-800 dark:text-slate-200">
                          {it.titleEn} × {it.qty}
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`${it.titleEn} rate`}
                            value={unitRates[it.productId] ?? ''}
                            onChange={(e) =>
                              setUnitRates((prev) => ({ ...prev, [it.productId]: e.target.value }))
                            }
                            placeholder="0"
                            className="min-h-[30px] w-16 rounded border border-slate-200 bg-white px-2 text-right font-mono-tabular text-xs font-bold text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                          <span className="w-12 text-right font-mono-tabular font-semibold text-[#064E3B] dark:text-emerald-400">
                            {enMoney(Math.round(r * it.qty))}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  <label className="flex cursor-pointer items-center gap-1.5 pt-1 text-[11px] text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={rememberRates}
                      onChange={(e) => setRememberRates(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#064E3B]"
                    />
                    <span>{t('বইয়ের রেট সেভ রাখুন', 'Remember book rates')}</span>
                  </label>
                </div>
              ) : (
                <input
                  aria-label="Commission Amount"
                  type="number"
                  min={0}
                  value={commissionInput}
                  onChange={(e) => setCommissionInput(e.target.value)}
                  placeholder="Commission (৳)"
                  className="min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-tabular text-xs font-semibold text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              )}

              <input
                aria-label="Commission Note"
                type="text"
                value={commissionNote}
                onChange={(e) => setCommissionNote(e.target.value)}
                placeholder="Note (Optional)"
                className="min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  {savedNotice ? 'Added to balance' : ''}
                </span>
                <button
                  type="submit"
                  className="min-h-[34px] rounded-lg bg-[#064E3B] px-3 py-1 text-xs font-semibold text-white transition hover:bg-emerald-900"
                >
                  Save
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Your Commission
                </span>
                <span className="font-mono-tabular text-sm font-bold text-[#064E3B] dark:text-emerald-400">
                  {enMoney(order.totalCommission)}
                </span>
              </div>

              <div className="space-y-1 border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800">
                {order.items.map((it) => (
                  <div key={it.productId} className="flex justify-between gap-2 text-slate-600 dark:text-slate-300">
                    <span className="truncate">
                      {it.titleEn} × {it.qty}
                      {it.unitCommission && it.unitCommission > 0 ? ` (${enMoney(it.unitCommission)}/pc)` : ''}
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                      {it.commission > 0 ? enMoney(it.commission) : '—'}
                    </span>
                  </div>
                ))}
              </div>

              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {order.status === 'delivered' && order.totalCommission > 0
                  ? 'Credited to your commission balance'
                  : order.status === 'delivered'
                    ? 'Delivered — awaiting commission assignment'
                    : 'Commission is credited once delivered'}
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
