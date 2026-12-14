import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, Edit3, Plus, Sparkles, Trash2 } from 'lucide-react';
import avatarDarulKitab from '../assets/images/avatar_darul_kitab_clean_1797227192500.jpg';
import {
  PREVIEW_PRODUCTS,
  type PreviewOrder,
  type PreviewOrderItem,
  type PreviewProduct,
} from '../data/previewData';
import { useLang } from '../lib/i18n';
import { formatTaka, toBengaliDigits } from '../lib/utils';
import type { UserProfile, UserRole } from '../types';

interface DraftOrderRow {
  rowKey: string;
  idInput: string;
  product: PreviewProduct | null;
  qty: number;
}

interface NewOrderPageProps {
  currentUser: UserProfile;
  effectiveRole: UserRole;
  existingOrderNos: string[];
  onCancel: () => void;
  onSubmitOrder: (order: PreviewOrder) => void;
}

function detectProductByInput(raw: string): PreviewProduct | null {
  const q = raw.trim().toLowerCase().replace(/^#/, '');
  if (!q) return null;
  return (
    PREVIEW_PRODUCTS.find(
      (p) =>
        p.code.toLowerCase() === q ||
        p.id.toLowerCase() === q ||
        p.titleEn.toLowerCase() === q ||
        p.titleBn.toLowerCase() === q
    ) || null
  );
}

export const NewOrderPage: React.FC<NewOrderPageProps> = ({
  currentUser,
  effectiveRole,
  existingOrderNos,
  onCancel,
  onSubmitOrder,
}) => {
  const { t, lang } = useLang();
  const isReseller = effectiveRole === 'reseller';

  const [step, setStep] = useState<'form' | 'review'>('form');
  const [quickIdText, setQuickIdText] = useState('');
  const [rows, setRows] = useState<DraftOrderRow[]>([
    { rowKey: 'row-1', idInput: '101', product: PREVIEW_PRODUCTS[0], qty: 1 },
  ]);

  const [resellerName, setResellerName] = useState(
    isReseller ? currentUser.name : 'আব্দুল্লাহ আল মামুন'
  );
  const [resellerPageName, setResellerPageName] = useState(
    isReseller ? currentUser.name : 'দারুল কিতাব বিডি'
  );
  const [resellerPhone, setResellerPhone] = useState(currentUser.phone || '01711000001');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [deliveryCharge, setDeliveryCharge] = useState<number>(60);
  const [advancePaid, setAdvancePaid] = useState<string>('');
  const [advanceMethod, setAdvanceMethod] = useState<string>('bKash');
  const [advanceTrxId, setAdvanceTrxId] = useState<string>('');
  const [formError, setFormError] = useState('');

  const num = (val: number | string) => (lang === 'en' ? String(val) : toBengaliDigits(val));
  const money = (amount: number) => {
    if (lang === 'en') {
      return `৳${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount || 0)}`;
    }
    return formatTaka(amount);
  };

  const handleRowIdChange = (rowKey: string, value: string) => {
    const matched = detectProductByInput(value);
    setRows((prev) =>
      prev.map((r) => (r.rowKey === rowKey ? { ...r, idInput: value, product: matched } : r))
    );
  };

  const handleRowSelectProduct = (rowKey: string, productId: string) => {
    const found = PREVIEW_PRODUCTS.find((p) => p.id === productId) || null;
    setRows((prev) =>
      prev.map((r) =>
        r.rowKey === rowKey ? { ...r, idInput: found ? found.code : '', product: found } : r
      )
    );
  };

  const handleRowQtyChange = (rowKey: string, nextQty: number) => {
    setRows((prev) =>
      prev.map((r) => (r.rowKey === rowKey ? { ...r, qty: Math.max(1, nextQty) } : r))
    );
  };

  const addRow = (product?: PreviewProduct) => {
    const key = `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setRows((prev) => [
      ...prev,
      {
        rowKey: key,
        idInput: product ? product.code : '',
        product: product || null,
        qty: 1,
      },
    ]);
  };

  const removeRow = (rowKey: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.rowKey !== rowKey) : prev));
  };

  // একসাথে একাধিক আইডি যেমন "101:2, 103:1" বা "101 x 2, 102" দিলে অটো-ডিটেক্ট করে বসিয়ে দেওয়া
  const handleQuickDetectApply = () => {
    const tokens = quickIdText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    const detected: DraftOrderRow[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const tk = tokens[i];
      const matchQty = tk.match(/^([a-zA-Z0-9-]+)\s*(?:[:*xX×]|\s+)\s*(\d+)$/);
      const idPart = matchQty ? matchQty[1] : tk;
      const qtyPart = matchQty ? Math.max(1, Number(matchQty[2]) || 1) : 1;
      const prod = detectProductByInput(idPart);
      if (prod) {
        detected.push({
          rowKey: `quick-${Date.now()}-${i}`,
          idInput: prod.code,
          product: prod,
          qty: qtyPart,
        });
      }
    }

    if (detected.length > 0) {
      setRows(detected);
      setQuickIdText('');
      setFormError('');
    } else {
      setFormError(
        t(
          'সঠিক বইয়ের আইডি (যেমন: 101, 102, 103) পাওয়া যায়নি।',
          'No valid product IDs detected (e.g. 101:2, 103:1).'
        )
      );
    }
  };

  const validItems = useMemo(
    () => rows.filter((r): r is DraftOrderRow & { product: PreviewProduct } => r.product !== null),
    [rows]
  );

  const booksSubtotal = useMemo(
    () => validItems.reduce((sum, r) => sum + r.product.sellingPrice * r.qty, 0),
    [validItems]
  );
  const totalBill = booksSubtotal + (Number(deliveryCharge) || 0);
  const advAmount = Math.max(0, Math.round(Number(advancePaid) || 0));
  const codDue = Math.max(0, totalBill - advAmount);

  const nextOrderNo = useMemo(() => {
    const maxNum = existingOrderNos.reduce((max, no) => {
      const n = Number(no.replace(/\D/g, '')) || 0;
      return n > max ? n : max;
    }, 1042);
    return `HU-${maxNum + 1}`;
  }, [existingOrderNos]);

  const handleGoToReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (validItems.length === 0) {
      setFormError(t('কমপক্ষে একটি বইয়ের আইডি দিন।', 'Please detect at least one valid book ID.'));
      return;
    }
    if (!customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      setFormError(
        t('কাস্টমারের নাম, ফোন নম্বর ও ঠিকানা পূরণ করুন।', 'Please fill customer name, phone, and address.')
      );
      return;
    }
    setFormError('');
    setStep('review');
  };

  const handleFinalConfirm = () => {
    const nowTime = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date());

    // ডুপ্লিকেট প্রোডাক্ট আইডি থাকলে পরিমাণ একত্রিত করা
    const mergedMap = new Map<string, PreviewOrderItem>();
    for (const r of validItems) {
      const existing = mergedMap.get(r.product.id);
      if (existing) {
        existing.qty += r.qty;
      } else {
        mergedMap.set(r.product.id, {
          productId: r.product.id,
          titleBn: r.product.titleBn,
          titleEn: r.product.titleEn,
          qty: r.qty,
          unitPrice: r.product.sellingPrice,
          unitCommission: 0,
          commission: 0,
        });
      }
    }

    const newOrder: PreviewOrder = {
      id: `ord-${Date.now()}`,
      orderNo: nextOrderNo,
      dateBn: `আজ, ${nowTime}`,
      dateEn: `Today, ${nowTime}`,
      deliveryDateBn: 'আজ',
      deliveryDateEn: 'Today',
      resellerNameBn: resellerName.trim() || currentUser.name,
      resellerNameEn: resellerName.trim() || currentUser.name,
      resellerPageNameBn: resellerPageName.trim() || resellerName.trim() || 'Darul Kitab BD',
      resellerPageNameEn: resellerPageName.trim() || resellerName.trim() || 'Darul Kitab BD',
      resellerPhone: resellerPhone.trim() || '01711000001',
      resellerAvatar: avatarDarulKitab,
      customerNameBn: customerName.trim(),
      customerNameEn: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddressBn: customerAddress.trim(),
      customerAddressEn: customerAddress.trim(),
      items: Array.from(mergedMap.values()),
      deliveryCharge: Number(deliveryCharge) || 0,
      totalAmount: totalBill,
      advancePaid: advAmount,
      advanceMethod: advAmount > 0 ? advanceMethod : '',
      advanceTrxId: advAmount > 0 ? advanceTrxId.trim() : '',
      advanceVerified: false,
      codDue,
      totalCommission: 0,
      commissionStatus: 'pending',
      status: 'pending',
      courierTimeline: [
        {
          status: 'Order Placed',
          time: `Today, ${nowTime}`,
          note: `Submitted by ${resellerName.trim()} (${resellerPageName.trim()})`,
        },
      ],
    };

    onSubmitOrder(newOrder);
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* টপ নেভিগেশন ও স্টেপ নির্দেশক */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={step === 'review' ? () => setStep('form') : onCancel}
          aria-label={step === 'review' ? t('তথ্য সংশোধন', 'Back to Edit') : t('ফিরুন', 'Back')}
          title={step === 'review' ? t('তথ্য সংশোধন', 'Back to Edit') : t('ফিরুন', 'Back')}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 text-[11px] font-semibold">
          <span
            className={
              step === 'form'
                ? 'text-[#064E3B] dark:text-emerald-400'
                : 'text-slate-400 dark:text-slate-500'
            }
          >
            ১. {t('ফর্ম পূরণ', 'Order Form')}
          </span>
          <span className="text-slate-300 dark:text-slate-700">/</span>
          <span
            className={
              step === 'review'
                ? 'text-[#064E3B] dark:text-emerald-400'
                : 'text-slate-400 dark:text-slate-500'
            }
          >
            ২. {t('যাচাই ও জমা', 'Review & Confirm')}
          </span>
        </div>
      </div>

      {step === 'form' ? (
        <form onSubmit={handleGoToReview} className="space-y-3 sm:space-y-4">
          {/* ১. বইয়ের আইডি অনুযায়ী অটো-ডিটেক্ট সেকশন */}
          <section className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                  {t('বই নির্বাচন (আইডি দিয়ে অটো-ডিটেক্ট)', 'Books (Auto-Detect by ID)')}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t(
                    'আইডি লিখলে বা নিচের আইডিতে ট্যাপ করলে বইয়ের নাম ও দাম অটো চলে আসবে',
                    'Enter or tap a Product ID to auto-fill name & price'
                  )}
                </p>
              </div>
            </div>

            {/* প্রোডাক্ট আইডি রেফারেন্স চিপস */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {PREVIEW_PRODUCTS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    const emptyRow = rows.find((r) => !r.product);
                    if (emptyRow) {
                      handleRowSelectProduct(emptyRow.rowKey, p.id);
                    } else {
                      addRow(p);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#FAF9F6] px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:border-[#064E3B] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span className="font-mono-tabular font-bold text-[#064E3B] dark:text-emerald-400">
                    #{p.code}
                  </span>
                  <span>{t(p.titleBn, p.titleEn)}</span>
                  <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                    ({money(p.sellingPrice)})
                  </span>
                </button>
              ))}
            </div>

            {/* একসাথে একাধিক আইডি পেস্ট/ইনপুট বক্স */}
            <div className="mt-3 flex flex-col gap-2 rounded-xl border border-slate-200 bg-[#FAF9F6] p-2.5 dark:border-slate-800 dark:bg-slate-800/45 sm:flex-row sm:items-center">
              <input
                type="text"
                value={quickIdText}
                onChange={(e) => setQuickIdText(e.target.value)}
                placeholder={t(
                  'একসাথে আইডি দিন: যেমন 101:2, 103:1',
                  'Quick multi-ID paste: e.g. 101:2, 103:1'
                )}
                className="min-h-[36px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={handleQuickDetectApply}
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1 rounded-lg bg-[#064E3B] px-3 text-xs font-semibold text-white transition hover:bg-emerald-900 dark:bg-emerald-700"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t('আইডি ডিটেক্ট করুন', 'Detect IDs')}</span>
              </button>
            </div>

            {/* লাইন-বাই-লাইন বই তালিকা */}
            <div className="mt-3 space-y-2">
              {rows.map((row) => (
                <div
                  key={row.rowKey}
                  className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900"
                >
                  {/* আইডি ইনপুট */}
                  <div className="col-span-4 sm:col-span-2">
                    <label className="mb-0.5 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {t('বইয়ের আইডি', 'Book ID')}
                    </label>
                    <input
                      type="text"
                      value={row.idInput}
                      onChange={(e) => handleRowIdChange(row.rowKey, e.target.value)}
                      placeholder="101"
                      className="min-h-[36px] w-full rounded-lg border border-slate-200 bg-[#FAF9F6] px-2 font-mono-tabular text-xs font-bold text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  {/* অটো-ডিটেক্টেড নাম বা ড্রপডাউন */}
                  <div className="col-span-8 sm:col-span-5">
                    <label className="mb-0.5 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {t('বইয়ের নাম (অটো)', 'Book Name (Auto)')}
                    </label>
                    <select
                      value={row.product?.id || ''}
                      onChange={(e) => handleRowSelectProduct(row.rowKey, e.target.value)}
                      className={`min-h-[36px] w-full rounded-lg border px-2 text-xs font-semibold focus:border-[#064E3B] focus:outline-none dark:bg-slate-800 ${
                        row.product
                          ? 'border-emerald-300 bg-emerald-50/40 text-slate-900 dark:border-emerald-800 dark:text-white'
                          : 'border-amber-300 bg-amber-50/40 text-amber-800 dark:border-amber-800 dark:text-amber-300'
                      }`}
                    >
                      <option value="">
                        {row.idInput.trim()
                          ? t('আইডি মেলেনি — বই বাছুন', 'ID not found — choose')
                          : t('বই নির্বাচন করুন...', 'Select a book...')}
                      </option>
                      {PREVIEW_PRODUCTS.map((p) => (
                        <option key={p.id} value={p.id}>
                          #{p.code} · {t(p.titleBn, p.titleEn)} ({money(p.sellingPrice)})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* পরিমাণ */}
                  <div className="col-span-5 sm:col-span-2">
                    <label className="mb-0.5 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {t('পরিমাণ', 'Qty')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={row.qty}
                      onChange={(e) => handleRowQtyChange(row.rowKey, Number(e.target.value) || 1)}
                      className="min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-2 text-center font-mono-tabular text-xs font-bold text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  {/* সাবটোটাল ও রিমুভ */}
                  <div className="col-span-7 flex items-end justify-end gap-2 sm:col-span-3">
                    <div className="text-right">
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {t('দাম', 'Subtotal')}
                      </p>
                      <p className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-white">
                        {row.product ? money(row.product.sellingPrice * row.qty) : '—'}
                      </p>
                    </div>
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(row.rowKey)}
                        aria-label={t('সারি মুছুন', 'Remove item')}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 dark:border-slate-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => addRow()}
              className="mt-2.5 inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t('আরও বই যোগ করুন', 'Add Another Book')}</span>
            </button>
          </section>

          {/* ২. কাস্টমার, রিসেলার ও পেমেন্ট তথ্য */}
          <section className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-5">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-base">
              {t('কাস্টমার ও ডেলিভারি তথ্য', 'Customer & Delivery Details')}
            </h2>

            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('কাস্টমারের নাম *', 'Customer Name *')}
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t('যেমন: তানভীর আহমেদ', 'e.g. Tanvir Ahmed')}
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('কাস্টমারের মোবাইল *', 'Customer Phone *')}
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono-tabular text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('সম্পূর্ণ ডেলিভারি ঠিকানা *', 'Full Delivery Address *')}
                </label>
                <input
                  type="text"
                  required
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder={t('বাড়ি, রোড, এলাকা, জেলা', 'House, Road, Area, District')}
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('রিসেলার / পেইজের নাম', 'Reseller Page Name')}
                </label>
                <input
                  type="text"
                  value={resellerPageName}
                  onChange={(e) => setResellerPageName(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('ডেলিভারি চার্জ', 'Delivery Charge')}
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDeliveryCharge(60)}
                    className={`min-h-[38px] flex-1 rounded-xl border px-2 text-xs font-semibold transition ${
                      deliveryCharge === 60
                        ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-emerald-600 dark:bg-emerald-700'
                        : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {t('ঢাকা ৳৬০', 'Dhaka ৳60')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryCharge(110)}
                    className={`min-h-[38px] flex-1 rounded-xl border px-2 text-xs font-semibold transition ${
                      deliveryCharge === 110
                        ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-emerald-600 dark:bg-emerald-700'
                        : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {t('বাইরে ৳১১০', 'Outside ৳110')}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('অ্যাডভান্স টাকা (যদি থাকে)', 'Advance Paid (Optional)')}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={0}
                    value={advancePaid}
                    onChange={(e) => setAdvancePaid(e.target.value)}
                    placeholder="0"
                    className="min-h-[38px] w-28 rounded-xl border border-slate-200 bg-white px-3 font-mono-tabular text-xs font-semibold text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <select
                    value={advanceMethod}
                    onChange={(e) => setAdvanceMethod(e.target.value)}
                    className="min-h-[38px] flex-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="Rocket">Rocket</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('রিসেলার নাম ও ফোন / TrxID', 'TrxID / Reseller Info')}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={advanceTrxId}
                    onChange={(e) => setAdvanceTrxId(e.target.value)}
                    placeholder="TrxID"
                    className="min-h-[38px] flex-1 rounded-xl border border-slate-200 bg-white px-3 font-mono-tabular text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <input
                    type="text"
                    value={resellerName}
                    onChange={(e) => setResellerName(e.target.value)}
                    placeholder={t('রিসেলার নাম', 'Reseller')}
                    className="min-h-[38px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>
            </div>

            {formError && (
              <p className="mt-3 text-xs font-semibold text-rose-700 dark:text-rose-400">
                {formError}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  {t('মোট বিল:', 'Total Bill:')}{' '}
                </span>
                <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                  {money(totalBill)}
                </span>
                <span className="mx-1.5 text-slate-300 dark:text-slate-700">·</span>
                <span className="text-slate-500 dark:text-slate-400">COD: </span>
                <span className="font-mono-tabular font-bold text-[#064E3B] dark:text-emerald-400">
                  {money(codDue)}
                </span>
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-900 dark:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{t('যাচাইয়ের জন্য দেখুন', 'Review Order')}</span>
              </button>
            </div>
          </section>
        </form>
      ) : (
        /* ধাপ ২: কাস্টমার ও রিসেলারের জন্য চূড়ান্ত যাচাই (রিভিউ) স্ক্রিন */
        <section className="space-y-4 rounded-xl border border-emerald-200 bg-white p-4 dark:border-emerald-900/60 dark:bg-slate-900 sm:rounded-2xl sm:p-6">
          <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg">
              {t('অর্ডার জমা দেওয়ার আগে যাচাই করুন', 'Verify Order Details Before Submitting')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t(
                'সব তথ্য সঠিক আছে কি না দেখে নিন। প্রয়োজন হলে সংশোধন করে তারপর জমা দিন।',
                'Double-check customer info, detected books, and total payable amount before confirming.'
              )}
            </p>
          </div>

          <div className="grid gap-3 rounded-xl border border-slate-200 bg-[#FAF9F6] p-3 text-xs dark:border-slate-800 dark:bg-slate-800/45 sm:grid-cols-2 sm:p-4">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t('কাস্টমারের তথ্য', 'Customer')}
              </p>
              <p className="mt-1 font-bold text-slate-900 dark:text-white">{customerName}</p>
              <p className="font-mono-tabular text-slate-700 dark:text-slate-300">{customerPhone}</p>
              <p className="mt-0.5 text-slate-600 dark:text-slate-400">{customerAddress}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t('অর্ডার নং ও রিসেলার', 'Order & Reseller')}
              </p>
              <p className="mt-1 font-mono-tabular font-bold text-[#064E3B] dark:text-emerald-400">
                #{nextOrderNo}
              </p>
              <p className="font-semibold text-slate-800 dark:text-slate-200">{resellerPageName}</p>
              <p className="text-slate-500 dark:text-slate-400">
                {resellerName} · {resellerPhone}
              </p>
            </div>
          </div>

          {/* বইয়ের তালিকা টেবিল */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-2">ID</th>
                  <th className="py-2 pr-2">{t('বইয়ের নাম', 'Book')}</th>
                  <th className="py-2 px-2 text-right">{t('পরিমাণ', 'Qty')}</th>
                  <th className="py-2 px-2 text-right">{t('দাম', 'Price')}</th>
                  <th className="py-2 pl-2 text-right">{t('মোট', 'Total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {validItems.map((r) => (
                  <tr key={r.rowKey}>
                    <td className="py-2 pr-2 font-mono-tabular font-bold text-[#064E3B] dark:text-emerald-400">
                      #{r.product.code}
                    </td>
                    <td className="py-2 pr-2 font-semibold text-slate-900 dark:text-white">
                      {t(r.product.titleBn, r.product.titleEn)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-tabular">{num(r.qty)}</td>
                    <td className="py-2 px-2 text-right font-mono-tabular">
                      {money(r.product.sellingPrice)}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {money(r.product.sellingPrice * r.qty)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* বিল হিসাব */}
          <div className="space-y-1.5 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>{t('বইয়ের মূল্য', 'Books Subtotal')}</span>
              <span className="font-mono-tabular">{money(booksSubtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>{t('ডেলিভারি চার্জ', 'Delivery Charge')}</span>
              <span className="font-mono-tabular">{money(deliveryCharge)}</span>
            </div>
            {advAmount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span>
                  {t('অ্যাডভান্স', 'Advance')} ({advanceMethod}
                  {advanceTrxId ? ` · ${advanceTrxId}` : ''})
                </span>
                <span className="font-mono-tabular">-{money(advAmount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#064E3B] dark:border-slate-800 dark:text-emerald-400">
              <span>{t('ক্যাশ অন ডেলিভারি (COD)', 'COD Payable')}</span>
              <span className="font-mono-tabular">{money(codDue)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setStep('form')}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Edit3 className="h-4 w-4" />
              <span>{t('সংশোধন করুন', 'Edit Details')}</span>
            </button>
            <button
              type="button"
              onClick={handleFinalConfirm}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-900 dark:bg-emerald-700"
            >
              <Check className="h-4 w-4" />
              <span>{t('নিশ্চিত করে অর্ডার জমা দিন', 'Confirm & Submit Order')}</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
