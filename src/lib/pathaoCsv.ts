import type { OrderStatus, PreviewOrder } from '../data/previewData';

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const STATUS_EXPORT_LABEL: Record<OrderStatus, string> = {
  pending: 'Pending',
  packaging: 'Packaging',
  shipping: 'Shipping',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

export function exportOrdersToPathaoCsv(orders: PreviewOrder[], lang: 'bn' | 'en' = 'bn'): void {
  const headers = [
    'ItemType',
    'StoreName',
    'MerchantOrderId',
    'RecipientName',
    'RecipientPhone',
    'RecipientAddress',
    'AmountToCollect',
    'ItemQuantity',
    'ItemWeight',
    'ItemDesc',
    'SpecialInstruction',
    'ConsignmentId',
    'Status',
  ];

  const rows = orders.map((ord) => {
    const qty = ord.items.reduce((sum, it) => sum + it.qty, 0);
    const desc = ord.items
      .map((it) => `${lang === 'en' ? it.titleEn : it.titleBn} x${it.qty}`)
      .join('; ');
    const instruction =
      ord.advancePaid > 0
        ? `Advance ৳${ord.advancePaid} (${ord.advanceMethod}). Collect COD ৳${ord.codDue}.`
        : `Collect COD ৳${ord.codDue}.`;

    return [
      'Parcel',
      lang === 'en' ? ord.resellerPageNameEn : ord.resellerPageNameBn,
      ord.orderNo,
      lang === 'en' ? ord.customerNameEn : ord.customerNameBn,
      ord.customerPhone,
      lang === 'en' ? ord.customerAddressEn : ord.customerAddressBn,
      ord.codDue,
      qty,
      Math.max(0.5, Number((qty * 0.35).toFixed(2))),
      desc,
      instruction,
      ord.consignmentId || '',
      STATUS_EXPORT_LABEL[ord.status],
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `halal-uparjon-pathao-${today}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function parseCsvMatrix(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((v) => v !== '')) rows.push(row);
  }

  return rows;
}

export function normalizeCourierStatus(raw: string): OrderStatus | undefined {
  const v = raw.trim().toLowerCase();
  if (!v) return undefined;

  if (
    v === 'pending' ||
    v === 'পেন্ডিং' ||
    v.includes('pickup requested') ||
    v.includes('pickup pending') ||
    v === 'requested'
  ) {
    return 'pending';
  }
  if (
    v === 'packaging' ||
    v === 'প্যাকেজিং' ||
    v.includes('picked') ||
    v.includes('assigned for pickup') ||
    v.includes('packed')
  ) {
    return 'packaging';
  }
  if (
    v === 'shipping' ||
    v === 'শিপিং' ||
    v.includes('transit') ||
    v.includes('sorting') ||
    v.includes('on the way') ||
    v.includes('out for delivery') ||
    v.includes('assigned for delivery')
  ) {
    return 'shipping';
  }
  if (
    v === 'delivered' ||
    v === 'ডেলিভারি' ||
    v.includes('delivered') ||
    v === 'completed'
  ) {
    return 'delivered';
  }
  if (
    v === 'returned' ||
    v === 'রিটার্ন' ||
    v.includes('return') ||
    v.includes('failed') ||
    v.includes('hold')
  ) {
    return 'returned';
  }
  if (v === 'cancelled' || v === 'canceled' || v === 'বাতিল' || v.includes('cancel')) {
    return 'cancelled';
  }
  return undefined;
}

export interface CsvOrderUpdate {
  orderNo: string;
  status?: OrderStatus;
  consignmentId?: string;
}

export function parseCourierCsvUpdates(csvText: string): {
  updates: CsvOrderUpdate[];
  totalRows: number;
  error?: string;
} {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    return { updates: [], totalRows: 0, error: 'empty' };
  }

  const headerNorm = matrix[0].map((h) => h.toLowerCase().replace(/[\s_-]/g, ''));

  const orderIdx = headerNorm.findIndex((h) =>
    ['merchantorderid', 'orderid', 'orderno', 'ordernumber', 'invoice', 'id'].includes(h)
  );
  const statusIdx = headerNorm.findIndex((h) =>
    ['status', 'deliverystatus', 'orderstatus', 'courierstatus', 'parcelstatus'].includes(h)
  );
  const cnIdx = headerNorm.findIndex((h) =>
    ['consignmentid', 'trackingid', 'trackingcode', 'cn'].includes(h)
  );

  if (orderIdx === -1) {
    return { updates: [], totalRows: matrix.length - 1, error: 'no_order_column' };
  }

  const updates: CsvOrderUpdate[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const r = matrix[i];
    const rawOrder = (r[orderIdx] || '').replace(/^#/, '').trim();
    if (!rawOrder) continue;

    const rawStatus = statusIdx !== -1 ? r[statusIdx] || '' : '';
    const rawCn = cnIdx !== -1 ? (r[cnIdx] || '').trim() : '';
    const mappedStatus = normalizeCourierStatus(rawStatus);

    if (mappedStatus || rawCn) {
      updates.push({
        orderNo: rawOrder,
        status: mappedStatus,
        consignmentId: rawCn || undefined,
      });
    }
  }

  return { updates, totalRows: matrix.length - 1 };
}
