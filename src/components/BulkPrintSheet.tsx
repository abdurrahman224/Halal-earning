import React from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import type { OrderStatus, PreviewOrder } from '../data/previewData';
import { useLang } from '../lib/i18n';
import { toBengaliDigits } from '../lib/utils';

interface BulkPrintSheetProps {
  orders: PreviewOrder[];
  onBack: () => void;
}

const statusLabels: Record<OrderStatus, string> = {
  pending: 'Pending',
  packaging: 'Packaging',
  shipping: 'Shipping',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

export const BulkPrintSheet: React.FC<BulkPrintSheetProps> = ({ orders, onBack }) => {
  const { t, lang } = useLang();
  const num = (val: number | string) => (lang === 'en' ? String(val) : toBengaliDigits(val));
  const enMoney = (amount: number) =>
    `৳${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount || 0)}`;

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* টপ নেভিগেশন (শুধু ব্যাক আইকন ও প্রিন্ট বাটন; প্রিন্টে লুকানো) */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900 print:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label={t('ফিরুন', 'Back')}
            title={t('ফিরুন', 'Back')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
            {num(orders.length)} {t('টি ইনভয়েস', 'Invoices')}
          </span>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-900 dark:bg-emerald-700"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>{t('সব প্রিন্ট করুন', 'Print All')}</span>
        </button>
      </div>

      {/* প্রতি অর্ডার আলাদা ইনভয়েস পেইজ হিসেবে প্রিন্ট হবে */}
      <div className="space-y-4 print:space-y-0">
        {orders.map((order, orderIndex) => {
          const booksSubtotal = order.items.reduce((acc, it) => acc + it.qty * it.unitPrice, 0);
          const isLast = orderIndex === orders.length - 1;
          return (
            <section
              key={order.id}
              className={`rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 print:rounded-none print:border-0 print:p-2 print:text-black sm:rounded-2xl sm:p-6 ${
                isLast ? '' : 'print:break-after-page'
              }`}
            >
              {/* ইনভয়েস হেডার */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800 print:border-slate-300">
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={order.resellerAvatar}
                    alt={order.resellerPageNameEn}
                    className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700 print:border-slate-400"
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
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200 print:text-black">
                    Status: {statusLabels[order.status]}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-700">
                    {order.dateEn}
                  </p>
                </div>
              </div>

              {/* কাস্টমার বিবরণ */}
              <div className="border-b border-slate-200 py-3 dark:border-slate-800 print:border-slate-300">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-slate-900 dark:text-white print:text-black">
                    Customer: {order.customerNameEn}
                  </p>
                  <span className="font-mono-tabular font-semibold text-[#064E3B] dark:text-emerald-400 print:text-black">
                    {order.customerPhone}
                  </span>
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

              {/* বই ও পণ্যের টেবিল */}
              <div className="overflow-x-auto py-2.5">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400 print:border-slate-300 print:text-black">
                      <th className="w-10 py-1.5 pr-2">SL</th>
                      <th className="py-1.5 pr-2">Item</th>
                      <th className="py-1.5 px-2 text-right">Qty</th>
                      <th className="py-1.5 px-2 text-right">Price</th>
                      <th className="py-1.5 pl-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 print:divide-slate-200">
                    {order.items.map((item, idx) => (
                      <tr key={item.productId}>
                        <td className="py-2 pr-2 font-mono-tabular font-semibold text-slate-500 dark:text-slate-400 print:text-black">
                          {idx + 1}
                        </td>
                        <td className="py-2 pr-2 font-semibold text-slate-900 dark:text-slate-100 print:text-black">
                          {item.titleEn}
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-700 dark:text-slate-300 print:text-black">
                          {item.qty}
                        </td>
                        <td className="py-2 px-2 text-right font-mono-tabular text-slate-700 dark:text-slate-300 print:text-black">
                          {enMoney(item.unitPrice)}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono-tabular font-bold text-slate-900 dark:text-white print:text-black">
                          {enMoney(item.qty * item.unitPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* পেমেন্ট সারসংক্ষেপ */}
              <div className="space-y-1 border-t border-slate-200 pt-2.5 dark:border-slate-800 print:border-slate-300">
                <div className="flex justify-between text-slate-600 dark:text-slate-300 print:text-black">
                  <span>Subtotal</span>
                  <span className="font-mono-tabular">{enMoney(booksSubtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-300 print:text-black">
                  <span>Delivery Charge</span>
                  <span className="font-mono-tabular">{enMoney(order.deliveryCharge)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1 font-bold text-slate-900 dark:border-slate-800 dark:text-white print:border-slate-200 print:text-black">
                  <span>Total Bill</span>
                  <span className="font-mono-tabular">{enMoney(order.totalAmount)}</span>
                </div>
                {order.advancePaid > 0 && (
                  <div className="flex justify-between text-slate-700 dark:text-slate-200 print:text-black">
                    <span>
                      Advance ({order.advanceMethod} · {order.advanceTrxId})
                    </span>
                    <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400 print:text-black">
                      -{enMoney(order.advancePaid)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-[#064E3B] dark:border-slate-800 dark:text-emerald-400 print:border-slate-400 print:text-black">
                  <span>COD Payable</span>
                  <span className="font-mono-tabular">{enMoney(order.codDue)}</span>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
