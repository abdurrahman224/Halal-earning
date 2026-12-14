import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  CheckSquare,
  Coins,
  Download,
  FileText,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Truck,
  Upload,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  isTodayOrder,
  OrderStatus,
  PREVIEW_ORDERS,
  PREVIEW_PRODUCTS,
  PREVIEW_PUBLISHERS,
  PREVIEW_TEAM_SAMPLE,
  PREVIEW_WALLET_REQUESTS,
  PreviewOrder,
  PreviewOrderItem,
} from '../data/previewData';
import { adminFetchActivityLogs, adminFetchUsers } from '../lib/dbService';
import { logOut } from '../lib/firebase';
import { LanguageSwitcher, useLang } from '../lib/i18n';
import { exportOrdersToPathaoCsv, parseCourierCsvUpdates } from '../lib/pathaoCsv';
import { ThemeSwitcher } from '../lib/theme';
import { formatDhakaDateTime, formatTaka, toBengaliDigits } from '../lib/utils';
import type { ActivityLog, UserProfile, UserRole } from '../types';
import { ActivityLogPanel } from './ActivityLogPanel';
import { AdminUsersPanel } from './AdminUsersPanel';
import { BulkPrintSheet } from './BulkPrintSheet';
import { CommissionPanel, type SaveOrderCommissionPayload } from './CommissionPanel';
import { NewOrderPage } from './NewOrderPage';
import { OrderDetailPage } from './OrderDetailPage';
import { PolicyEditor } from './PolicyEditor';
import { ProfilePanel } from './ProfilePanel';
import { PWAInstallButton } from './PWAInstallButton';
import { StatusFilterStrip } from './StatusFilterStrip';

interface DashboardShellProps {
  currentUser: UserProfile;
  onProfileRefresh: () => void;
}

type NavTab =
  | 'overview'
  | 'orders'
  | 'commission'
  | 'products'
  | 'wallet'
  | 'users'
  | 'policy'
  | 'logs'
  | 'profile';

type OrderFilterTab =
  | 'all'
  | 'pending'
  | 'packaging'
  | 'shipping'
  | 'delivered'
  | 'commission_given'
  | 'cancelled'
  | 'returned';

export const DashboardShell: React.FC<DashboardShellProps> = ({
  currentUser,
  onProfileRefresh,
}) => {
  const { t, lang } = useLang();
  const isRealAdmin = currentUser.role === 'admin';

  // অ্যাডমিন যেন ৩টি রোলের ড্যাশবোর্ডই প্রিভিউ করতে পারেন
  const [previewRole, setPreviewRole] = useState<UserRole>(currentUser.role);
  const effectiveRole: UserRole = isRealAdmin ? previewRole : currentUser.role;
  const isAdmin = effectiveRole === 'admin';
  const isWorker = effectiveRole === 'worker';

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [timeframe, setTimeframe] = useState<'today' | 'month' | 'year' | 'all'>('today');
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [catalogView, setCatalogView] = useState<'products' | 'publishers'>('products');

  // অর্ডার স্টেট, নতুন অর্ডার পেইজ, সিলেক্টেড অর্ডার, বাল্ক রেঞ্জ, প্রিন্ট ও অটো-কমিশন স্টেট
  const [orders, setOrders] = useState<PreviewOrder[]>(PREVIEW_ORDERS);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [printBatchOrders, setPrintBatchOrders] = useState<PreviewOrder[] | null>(null);
  const [quickCommissionOrderId, setQuickCommissionOrderId] = useState<string | null>(null);
  const [quickEntryMode, setQuickEntryMode] = useState<'per_book' | 'lump_sum'>('per_book');
  const [quickUnitRates, setQuickUnitRates] = useState<Record<string, string>>({});
  const [quickLumpSum, setQuickLumpSum] = useState('');
  const [quickNote, setQuickNote] = useState('');
  const [quickRememberRates, setQuickRememberRates] = useState(true);
  const [autoCommissionEnabled, setAutoCommissionEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hu_auto_commission') !== 'false';
    } catch {
      return true;
    }
  });
  const [bookCommissionRates, setBookCommissionRates] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('hu_book_commission_rates');
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });
  const [bulkPanelOpen, setBulkPanelOpen] = useState(false);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [bulkTargetStatus, setBulkTargetStatus] = useState<OrderStatus>('packaging');
  const [rangeFromNo, setRangeFromNo] = useState<string>('');
  const [rangeToNo, setRangeToNo] = useState<string>('');
  const [bulkNotice, setBulkNotice] = useState<string>('');
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const [pickedIds, setPickedIds] = useState<Record<string, boolean>>({});

  // আসল Firestore ইউজার ও অ্যাক্টিভিটি লগ
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [recentLogs, setRecentLogs] = useState<ActivityLog[]>([]);

  useEffect(() => {
    if (!isRealAdmin) return;
    let active = true;
    Promise.all([adminFetchUsers(), adminFetchActivityLogs()])
      .then(([u, logs]) => {
        if (!active) return;
        setAdminUsers(u);
        setRecentLogs(logs.slice(0, 5));
      })
      .catch((err) => console.error(err));
    return () => {
      active = false;
    };
  }, [isRealAdmin, activeTab]);

  useEffect(() => {
    try {
      localStorage.setItem('hu_auto_commission', String(autoCommissionEnabled));
    } catch {
      // ignore storage errors
    }
  }, [autoCommissionEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('hu_book_commission_rates', JSON.stringify(bookCommissionRates));
    } catch {
      // ignore storage errors
    }
  }, [bookCommissionRates]);

  // রোল সুইচ করলে যদি বর্তমান ট্যাব ওই রোলে না থাকে, overview-এ নিয়ে যাওয়া
  useEffect(() => {
    if (!isAdmin && (activeTab === 'users' || activeTab === 'logs')) {
      setActiveTab('overview');
    }
    if (isWorker && (activeTab === 'wallet' || activeTab === 'commission')) {
      setActiveTab('overview');
    }
  }, [isAdmin, isWorker, activeTab]);

  const num = (val: number | string) => (lang === 'en' ? String(val) : toBengaliDigits(val));
  const money = (amount: number) => {
    if (lang === 'en') {
      return `৳${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount || 0)}`;
    }
    return formatTaka(amount);
  };

  const roleLabel = (role: UserRole) =>
    role === 'admin'
      ? t('অ্যাডমিন', 'Admin')
      : role === 'worker'
        ? t('ওয়ার্কার', 'Worker')
        : t('রিসেলার', 'Reseller');

  const statusMeta: Record<OrderStatus, { bn: string; en: string; textClass: string }> = {
    pending: {
      bn: 'পেন্ডিং',
      en: 'Pending',
      textClass: 'text-amber-700 dark:text-amber-400',
    },
    packaging: {
      bn: 'প্যাকেজিং',
      en: 'Packaging',
      textClass: 'text-sky-700 dark:text-sky-400',
    },
    shipping: {
      bn: 'শিপিং',
      en: 'Shipping',
      textClass: 'text-indigo-700 dark:text-indigo-400',
    },
    delivered: {
      bn: 'ডেলিভারি',
      en: 'Delivered',
      textClass: 'text-emerald-700 dark:text-emerald-400',
    },
    cancelled: {
      bn: 'বাতিল',
      en: 'Cancelled',
      textClass: 'text-slate-500 dark:text-slate-400',
    },
    returned: {
      bn: 'রিটার্ন',
      en: 'Returned',
      textClass: 'text-rose-700 dark:text-rose-400',
    },
  };

  const navItems: Array<{
    id: NavTab;
    bn: string;
    en: string;
    shortBn: string;
    shortEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = isAdmin
    ? [
        { id: 'overview', bn: 'ড্যাশবোর্ড', en: 'Dashboard', shortBn: 'হোম', shortEn: 'Home', icon: LayoutDashboard },
        { id: 'orders', bn: 'অর্ডারসমূহ', en: 'Orders', shortBn: 'অর্ডার', shortEn: 'Orders', icon: ShoppingBag },
        { id: 'commission', bn: 'কমিশন', en: 'Commission', shortBn: 'কমিশন', shortEn: 'Comm.', icon: Coins },
        { id: 'products', bn: 'পণ্য ও প্রকাশনী', en: 'Catalog & Stock', shortBn: 'স্টক', shortEn: 'Stock', icon: Package },
        { id: 'wallet', bn: 'কমিশন ওয়ালেট', en: 'Commission Wallet', shortBn: 'ওয়ালেট', shortEn: 'Wallet', icon: Wallet },
        { id: 'users', bn: 'ইউজার ও ওয়ার্কার', en: 'Users & Team', shortBn: 'ইউজার', shortEn: 'Users', icon: Users },
        { id: 'policy', bn: 'নীতিমালা', en: 'Policy', shortBn: 'নীতিমালা', shortEn: 'Policy', icon: FileText },
        { id: 'logs', bn: 'অ্যাক্টিভিটি লগ', en: 'Activity Log', shortBn: 'লগ', shortEn: 'Logs', icon: History },
        { id: 'profile', bn: 'প্রোফাইল', en: 'Profile', shortBn: 'প্রোফাইল', shortEn: 'Profile', icon: User },
      ]
    : isWorker
      ? [
          { id: 'overview', bn: 'ড্যাশবোর্ড', en: 'Dashboard', shortBn: 'হোম', shortEn: 'Home', icon: LayoutDashboard },
          { id: 'orders', bn: 'সব অর্ডার', en: 'All Orders', shortBn: 'অর্ডার', shortEn: 'Orders', icon: ShoppingBag },
          { id: 'products', bn: 'পণ্য ও স্টক', en: 'Products & Stock', shortBn: 'স্টক', shortEn: 'Stock', icon: Package },
          { id: 'policy', bn: 'নীতিমালা', en: 'Policy', shortBn: 'নীতিমালা', shortEn: 'Policy', icon: FileText },
          { id: 'profile', bn: 'প্রোফাইল', en: 'Profile', shortBn: 'প্রোফাইল', shortEn: 'Profile', icon: User },
        ]
      : [
          { id: 'overview', bn: 'ড্যাশবোর্ড', en: 'Dashboard', shortBn: 'হোম', shortEn: 'Home', icon: LayoutDashboard },
          { id: 'orders', bn: 'আমার অর্ডার', en: 'My Orders', shortBn: 'অর্ডার', shortEn: 'Orders', icon: ShoppingBag },
          { id: 'commission', bn: 'কমিশন', en: 'Commission', shortBn: 'কমিশন', shortEn: 'Comm.', icon: Coins },
          { id: 'products', bn: 'পণ্য ও স্টক', en: 'Products & Stock', shortBn: 'স্টক', shortEn: 'Stock', icon: Package },
          { id: 'wallet', bn: 'কমিশন ওয়ালেট', en: 'Commission Wallet', shortBn: 'ওয়ালেট', shortEn: 'Wallet', icon: Wallet },
          { id: 'policy', bn: 'নীতিমালা', en: 'Policy', shortBn: 'নীতিমালা', shortEn: 'Policy', icon: FileText },
          { id: 'profile', bn: 'প্রোফাইল', en: 'Profile', shortBn: 'প্রোফাইল', shortEn: 'Profile', icon: User },
        ];

  const mobileTabs = isAdmin
    ? navItems.filter((n) => ['overview', 'orders', 'commission', 'products', 'users'].includes(n.id))
    : isWorker
      ? navItems.filter((n) => ['overview', 'orders', 'products', 'profile'].includes(n.id))
      : navItems.filter((n) => ['overview', 'orders', 'commission', 'wallet', 'profile'].includes(n.id));

  const currentNav = navItems.find((n) => n.id === activeTab) || navItems[0];

  // ভূমিকা অনুযায়ী অর্ডার তালিকা
  const roleOrders = useMemo(() => {
    if (effectiveRole === 'reseller') {
      return orders.filter((o) => o.resellerNameEn === 'Abdullah Al Mamun');
    }
    return orders;
  }, [orders, effectiveRole]);

  const statusCounts = useMemo(() => {
    const counts: Record<OrderFilterTab, number> = {
      all: roleOrders.length,
      pending: 0,
      packaging: 0,
      shipping: 0,
      delivered: 0,
      commission_given: 0,
      cancelled: 0,
      returned: 0,
    };
    for (const o of roleOrders) {
      if (o.status === 'delivered') {
        if (o.totalCommission > 0) {
          counts.commission_given += 1;
        } else {
          counts.delivered += 1;
        }
      } else {
        counts[o.status] += 1;
      }
    }
    return counts;
  }, [roleOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roleOrders.filter((o) => {
      if (orderStatusFilter === 'delivered') {
        if (o.status !== 'delivered' || o.totalCommission > 0) return false;
      } else if (orderStatusFilter === 'commission_given') {
        if (o.status !== 'delivered' || o.totalCommission <= 0) return false;
      } else if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.orderNo.toLowerCase().includes(q) ||
        o.customerNameBn.toLowerCase().includes(q) ||
        o.customerNameEn.toLowerCase().includes(q) ||
        o.customerPhone.includes(q) ||
        o.resellerNameBn.toLowerCase().includes(q) ||
        o.resellerPageNameBn.toLowerCase().includes(q) ||
        o.resellerPageNameEn.toLowerCase().includes(q)
      );
    });
  }, [roleOrders, orderStatusFilter, searchQuery]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  const quickCommissionOrder = useMemo(
    () => orders.find((o) => o.id === quickCommissionOrderId) || null,
    [orders, quickCommissionOrderId]
  );

  // ডেলিভারি ও কমিশন যুক্ত হওয়া অর্ডার থেকে রিসেলার-ভিত্তিক লাইভ কমিশন যোগফল
  const liveCommissionByReseller = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ord of orders) {
      if (ord.status !== 'delivered' || ord.totalCommission <= 0) continue;
      map[ord.resellerNameEn] = (map[ord.resellerNameEn] || 0) + ord.totalCommission;
      if (ord.resellerNameBn) {
        map[ord.resellerNameBn] = (map[ord.resellerNameBn] || 0) + ord.totalCommission;
      }
    }
    return map;
  }, [orders]);

  const activeResellerLiveCommission = liveCommissionByReseller['Abdullah Al Mamun'] || 0;
  const resellerPaidOut = 2500;
  const resellerAvailableBalance = 1200 + activeResellerLiveCommission;
  const resellerTotalEarned =
    resellerPaidOut + resellerAvailableBalance + (currentUser.totalCommission || 0);

  const creditedOrdersForWallet = useMemo(
    () => roleOrders.filter((o) => o.status === 'delivered' && o.totalCommission > 0),
    [roleOrders]
  );

  const walletBookCommissionSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        productId: string;
        code: string;
        titleBn: string;
        titleEn: string;
        totalQty: number;
        totalCommission: number;
      }
    >();
    for (const ord of creditedOrdersForWallet) {
      for (const item of ord.items) {
        if (item.commission <= 0) continue;
        const prod = PREVIEW_PRODUCTS.find((p) => p.id === item.productId);
        const existing = map.get(item.productId);
        if (existing) {
          existing.totalQty += item.qty;
          existing.totalCommission += item.commission;
        } else {
          map.set(item.productId, {
            productId: item.productId,
            code: prod?.code || '—',
            titleBn: item.titleBn,
            titleEn: item.titleEn,
            totalQty: item.qty,
            totalCommission: item.commission,
          });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalCommission - a.totalCommission);
  }, [creditedOrdersForWallet]);

  // ওয়ার্কারের সংগ্রহ তালিকা (পেন্ডিং + প্যাকেজিং অর্ডার থেকে)
  const pickList = useMemo(() => {
    const map = new Map<
      string,
      {
        productId: string;
        titleBn: string;
        titleEn: string;
        qtyNeeded: number;
        stockCount: number;
        publisherBn: string;
        publisherEn: string;
      }
    >();
    for (const ord of orders) {
      if (ord.status !== 'pending' && ord.status !== 'packaging') continue;
      for (const item of ord.items) {
        const prod = PREVIEW_PRODUCTS.find((p) => p.id === item.productId);
        const existing = map.get(item.productId);
        if (existing) {
          existing.qtyNeeded += item.qty;
        } else {
          map.set(item.productId, {
            productId: item.productId,
            titleBn: item.titleBn,
            titleEn: item.titleEn,
            qtyNeeded: item.qty,
            stockCount: prod?.stockCount ?? 0,
            publisherBn: prod?.publisherBn ?? '',
            publisherEn: prod?.publisherEn ?? '',
          });
        }
      }
    }
    return Array.from(map.values());
  }, [orders]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return PREVIEW_PRODUCTS;
    return PREVIEW_PRODUCTS.filter(
      (p) =>
        p.titleBn.toLowerCase().includes(q) ||
        p.titleEn.toLowerCase().includes(q) ||
        p.publisherBn.toLowerCase().includes(q) ||
        p.publisherEn.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  // সময়কাল অনুযায়ী অ্যাডমিন KPI সারসংক্ষেপ
  const adminMetrics = useMemo(() => {
    const multiplier =
      timeframe === 'today' ? 1 : timeframe === 'month' ? 12 : timeframe === 'year' ? 84 : 140;
    const baseSales = orders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'returned')
      .reduce((acc, o) => acc + o.totalAmount, 0);
    const courierDue = orders
      .filter((o) => o.status === 'shipping' || o.status === 'packaging')
      .reduce((acc, o) => acc + o.codDue, 0);
    const courierReceived = orders
      .filter((o) => o.status === 'delivered')
      .reduce((acc, o) => acc + o.codDue, 0);
    const totalCommission = orders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'returned')
      .reduce((acc, o) => acc + o.totalCommission, 0);

    return {
      orderCount: orders.length * multiplier,
      salesTotal: baseSales * multiplier,
      courierDue: courierDue * multiplier,
      courierReceived: courierReceived * multiplier,
      totalCommission: totalCommission * multiplier,
      paidCommission: Math.round(totalCommission * multiplier * 0.65),
    };
  }, [orders, timeframe]);

  const activeResellersCount =
    adminUsers.filter((u) => u.role === 'reseller' && u.status === 'active').length +
    PREVIEW_TEAM_SAMPLE.filter((m) => m.role === 'reseller').length;
  const activeWorkersCount =
    adminUsers.filter((u) => u.role === 'worker' && u.status === 'active').length +
    PREVIEW_TEAM_SAMPLE.filter((m) => m.role === 'worker').length;

  const dhakaToday = new Intl.DateTimeFormat(lang === 'en' ? 'en-BD' : 'bn-BD', {
    timeZone: 'Asia/Dhaka',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const applyAutoCommissionToOrder = (
    ord: PreviewOrder,
    rates: Record<string, number>
  ): PreviewOrder => {
    if (ord.status !== 'delivered') return ord;
    if (ord.commissionStatus !== 'pending' || ord.totalCommission > 0) return ord;

    let anyMatched = false;
    let allMatched = true;
    const updatedItems = ord.items.map((it) => {
      const rate = rates[it.productId];
      if (rate && rate > 0) {
        anyMatched = true;
        return {
          ...it,
          unitCommission: rate,
          commission: Math.round(rate * it.qty),
        };
      }
      allMatched = false;
      return it;
    });

    if (!anyMatched) return ord;
    const total = updatedItems.reduce((sum, it) => sum + it.commission, 0);
    return {
      ...ord,
      items: updatedItems,
      totalCommission: total,
      commissionMode: 'per_book',
      commissionStatus: allMatched ? 'credited' : 'pending',
    };
  };

  const handleToggleAdvanceVerify = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, advanceVerified: !o.advanceVerified } : o))
    );
  };

  const handleUpdateOrderStatus = (orderId: string, nextStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        if (!isTodayOrder(o)) return o;
        const updated: PreviewOrder = { ...o, status: nextStatus };
        return autoCommissionEnabled && nextStatus === 'delivered'
          ? applyAutoCommissionToOrder(updated, bookCommissionRates)
          : updated;
      })
    );
  };

  const openQuickCommission = (ord: PreviewOrder) => {
    setQuickEntryMode(ord.commissionMode || 'per_book');
    const rates: Record<string, string> = {};
    for (const item of ord.items) {
      const existingRate =
        item.unitCommission && item.unitCommission > 0
          ? item.unitCommission
          : item.commission > 0 && item.qty > 0
            ? Math.round((item.commission / item.qty) * 100) / 100
            : 0;
      if (existingRate > 0) {
        rates[item.productId] = String(existingRate);
      } else if (autoCommissionEnabled && bookCommissionRates[item.productId] > 0) {
        rates[item.productId] = String(bookCommissionRates[item.productId]);
      } else {
        rates[item.productId] = '';
      }
    }
    setQuickUnitRates(rates);
    setQuickLumpSum(ord.totalCommission > 0 ? String(ord.totalCommission) : '');
    setQuickNote(ord.commissionNote || '');
    setQuickRememberRates(true);
    setQuickCommissionOrderId(ord.id);
  };

  const handleToggleAutoCommission = () => {
    setAutoCommissionEnabled((prev) => {
      const next = !prev;
      if (next) {
        setOrders((curr) =>
          curr.map((o) => applyAutoCommissionToOrder(o, bookCommissionRates))
        );
      }
      return next;
    });
  };

  const handleSaveCommissionFromPanel = (payload: SaveOrderCommissionPayload) => {
    let nextRates = { ...bookCommissionRates };
    if (payload.mode === 'per_book' && payload.rememberRates) {
      for (const item of payload.items) {
        if (item.unitCommission && item.unitCommission > 0) {
          nextRates[item.productId] = item.unitCommission;
        }
      }
      setBookCommissionRates(nextRates);
    }

    setOrders((prev) =>
      prev.map((o) => {
        if (o.id === payload.orderId) {
          return {
            ...o,
            items: payload.items,
            totalCommission: payload.totalCommission,
            commissionMode: payload.mode,
            commissionStatus: payload.totalCommission > 0 ? 'credited' : 'pending',
            commissionNote: payload.note,
          };
        }
        if (autoCommissionEnabled && payload.mode === 'per_book' && payload.rememberRates) {
          return applyAutoCommissionToOrder(o, nextRates);
        }
        return o;
      })
    );
  };

  const handleRemoveBookRate = (productId: string) => {
    setBookCommissionRates((prev) => {
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });
  };

  const handleSubmitNewOrder = (newOrder: PreviewOrder) => {
    setOrders((prev) => [newOrder, ...prev]);
    setNewOrderOpen(false);
    setActiveTab('orders');
    setOrderStatusFilter('all');
    showBulkNotice(
      t(
        `নতুন অর্ডার #${newOrder.orderNo} সফলভাবে জমা হয়েছে`,
        `Order #${newOrder.orderNo} submitted successfully`
      )
    );
  };

  const orderNumVal = (no: string) => Number(no.replace(/\D/g, '')) || 0;

  const sortedOrderNos = useMemo(
    () =>
      [...roleOrders]
        .sort((a, b) => orderNumVal(a.orderNo) - orderNumVal(b.orderNo))
        .map((o) => o.orderNo),
    [roleOrders]
  );

  useEffect(() => {
    if (sortedOrderNos.length > 0) {
      if (!rangeFromNo || !sortedOrderNos.includes(rangeFromNo)) {
        setRangeFromNo(sortedOrderNos[0]);
      }
      if (!rangeToNo || !sortedOrderNos.includes(rangeToNo)) {
        setRangeToNo(sortedOrderNos[sortedOrderNos.length - 1]);
      }
    }
  }, [sortedOrderNos, rangeFromNo, rangeToNo]);

  const showBulkNotice = (msg: string) => {
    setBulkNotice(msg);
    setTimeout(() => setBulkNotice(''), 3500);
  };

  const toggleSelectOrder = (id: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const todayOrderIds = useMemo(
    () => roleOrders.filter((o) => isTodayOrder(o)).map((o) => o.id),
    [roleOrders]
  );

  const allTodaySelected =
    todayOrderIds.length > 0 && todayOrderIds.every((id) => selectedOrderIds.includes(id));

  const filteredOrderIds = useMemo(() => filteredOrders.map((o) => o.id), [filteredOrders]);

  const allFilteredSelected =
    filteredOrderIds.length > 0 &&
    filteredOrderIds.every((id) => selectedOrderIds.includes(id));

  const toggleTodayOrders = () => {
    if (allTodaySelected) {
      setSelectedOrderIds((prev) => prev.filter((id) => !todayOrderIds.includes(id)));
      showBulkNotice(
        t('আজকের অর্ডার আনসিলেক্ট করা হয়েছে', "Unselected today's orders")
      );
      return;
    }
    setSelectedOrderIds(todayOrderIds);
    showBulkNotice(
      t(
        `আজকের ${num(todayOrderIds.length)}টি অর্ডার নির্বাচিত হয়েছে`,
        `Selected ${todayOrderIds.length} today's orders`
      )
    );
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedOrderIds((prev) => prev.filter((id) => !filteredOrderIds.includes(id)));
      showBulkNotice(
        t('সব অর্ডার আনসিলেক্ট করা হয়েছে', 'Unselected all orders')
      );
      return;
    }
    setSelectedOrderIds(filteredOrderIds);
    showBulkNotice(
      t(
        `তালিকার ${num(filteredOrderIds.length)}টি অর্ডার নির্বাচিত হয়েছে`,
        `Selected ${filteredOrderIds.length} orders`
      )
    );
  };

  const getRangeOrderIds = () => {
    if (!rangeFromNo || !rangeToNo) return [];
    const a = orderNumVal(rangeFromNo);
    const b = orderNumVal(rangeToNo);
    const min = Math.min(a, b);
    const max = Math.max(a, b);
    return roleOrders
      .filter((o) => {
        const v = orderNumVal(o.orderNo);
        return v >= min && v <= max;
      })
      .map((o) => o.id);
  };

  const selectRangeOrders = () => {
    const ids = getRangeOrderIds();
    setSelectedOrderIds(ids);
    showBulkNotice(
      t(
        `#${rangeFromNo} থেকে #${rangeToNo} পর্যন্ত ${num(ids.length)}টি অর্ডার নির্বাচিত হয়েছে`,
        `Selected ${ids.length} orders from #${rangeFromNo} to #${rangeToNo}`
      )
    );
  };

  const handleBulkApplyStatus = () => {
    const candidateIds = selectedOrderIds.length > 0 ? selectedOrderIds : getRangeOrderIds();
    if (candidateIds.length === 0) return;

    const eligibleIds = orders
      .filter((o) => candidateIds.includes(o.id) && isTodayOrder(o))
      .map((o) => o.id);
    const lockedCount = candidateIds.length - eligibleIds.length;

    if (eligibleIds.length === 0) {
      showBulkNotice(
        t(
          'শুধু আজকের অর্ডারের স্ট্যাটাস পরিবর্তন করা যাবে (আগের দিনের অর্ডার লক করা)',
          'Only today’s orders can change status (past-day orders are locked)'
        )
      );
      return;
    }

    setOrders((prev) =>
      prev.map((o) => {
        if (!eligibleIds.includes(o.id)) return o;
        const updated: PreviewOrder = { ...o, status: bulkTargetStatus };
        return autoCommissionEnabled && bulkTargetStatus === 'delivered'
          ? applyAutoCommissionToOrder(updated, bookCommissionRates)
          : updated;
      })
    );
    const label = t(statusMeta[bulkTargetStatus].bn, statusMeta[bulkTargetStatus].en);
    showBulkNotice(
      lockedCount > 0
        ? t(
            `আজকের ${num(eligibleIds.length)}টি অর্ডারের স্ট্যাটাস "${label}" হয়েছে (${num(lockedCount)}টি আগের দিনের লক ছিল)`,
            `Updated ${eligibleIds.length} today's orders to "${label}" (${lockedCount} past-day locked)`
          )
        : t(
            `আজকের ${num(eligibleIds.length)}টি অর্ডারের স্ট্যাটাস "${label}" করা হয়েছে`,
            `Updated ${eligibleIds.length} today's orders to "${label}"`
          )
    );
    setSelectedOrderIds([]);
  };

  const handleDownloadPathaoCsv = () => {
    const targetOrders =
      selectedOrderIds.length > 0
        ? roleOrders.filter((o) => selectedOrderIds.includes(o.id))
        : filteredOrders;
    if (targetOrders.length === 0) return;
    exportOrdersToPathaoCsv(targetOrders, lang);
    showBulkNotice(
      t(
        `${num(targetOrders.length)}টি অর্ডারের CSV ডাউনলোড হয়েছে`,
        `Downloaded CSV for ${targetOrders.length} orders`
      )
    );
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseCourierCsvUpdates(text);
      if (parsed.error === 'no_order_column') {
        showBulkNotice(
          t(
            'CSV ফাইলে OrderId বা MerchantOrderId কলাম পাওয়া যায়নি',
            'OrderId or MerchantOrderId column not found in CSV'
          )
        );
        return;
      }
      if (parsed.updates.length === 0) {
        showBulkNotice(
          t('CSV ফাইলে আপডেট করার মতো কোনো স্ট্যাটাস পাওয়া যায়নি', 'No valid status rows found in CSV')
        );
        return;
      }

      const updateMap = new Map(
        parsed.updates.map((u) => [u.orderNo.toLowerCase(), u])
      );
      let matchedCount = 0;

      setOrders((prev) =>
        prev.map((ord) => {
          const hit = updateMap.get(ord.orderNo.toLowerCase());
          if (!hit) return ord;
          matchedCount += 1;
          const nextStatus = hit.status ?? ord.status;
          const updated: PreviewOrder = {
            ...ord,
            status: nextStatus,
            consignmentId: hit.consignmentId ?? ord.consignmentId,
          };
          return autoCommissionEnabled && nextStatus === 'delivered'
            ? applyAutoCommissionToOrder(updated, bookCommissionRates)
            : updated;
        })
      );

      showBulkNotice(
        matchedCount > 0
          ? t(
              `CSV থেকে ${num(matchedCount)}টি অর্ডারের স্ট্যাটাস আপডেট হয়েছে`,
              `Updated ${matchedCount} orders from CSV`
            )
          : t(
              'CSV-এর অর্ডার নম্বরের সাথে কোনো অর্ডার মেলেনি',
              'No matching order IDs found in uploaded CSV'
            )
      );
    } catch {
      showBulkNotice(t('CSV ফাইল পড়া যায়নি', 'Could not read CSV file'));
    }
  };

  const handleBulkPrint = () => {
    const targetOrders =
      selectedOrderIds.length > 0
        ? roleOrders.filter((o) => selectedOrderIds.includes(o.id))
        : filteredOrders;
    if (targetOrders.length === 0) return;
    setPrintBatchOrders(targetOrders);
    setTimeout(() => window.print(), 150);
  };

  const statusTabs: Array<{ id: OrderFilterTab; bn: string; en: string }> = [
    { id: 'all', bn: 'সব', en: 'All' },
    { id: 'pending', bn: 'পেন্ডিং', en: 'Pending' },
    { id: 'packaging', bn: 'প্যাকেজিং', en: 'Packaging' },
    { id: 'shipping', bn: 'শিপিং', en: 'Shipping' },
    { id: 'delivered', bn: 'ডেলিভারি', en: 'Delivered' },
    { id: 'commission_given', bn: 'কমিশন দেওয়া হয়েছে', en: 'Commission Given' },
    { id: 'cancelled', bn: 'বাতিল', en: 'Cancelled' },
    { id: 'returned', bn: 'রিটার্ন', en: 'Returned' },
  ];

  // ক্লিন অর্ডার কার্ড: বামে প্রোফাইল ছবি, পাশে নাম + আইডি নম্বর ও নিচে প্রাইস, আর ডানে স্ট্যাটাস / কমিশন
  const renderOrderCard = (ord: PreviewOrder, showCheckbox = false) => {
    const st = statusMeta[ord.status];
    const isChecked = selectedOrderIds.includes(ord.id);
    const isCommissionGiven = ord.status === 'delivered' && ord.totalCommission > 0;

    return (
      <div
        key={ord.id}
        className={`flex items-center gap-2.5 rounded-xl border p-2.5 transition sm:p-3 ${
          isChecked
            ? 'border-[#064E3B] bg-emerald-50/40 dark:border-emerald-500 dark:bg-emerald-950/25'
            : 'border-slate-200 bg-[#FAF9F6]/70 hover:border-[#064E3B]/50 hover:bg-white dark:border-slate-800 dark:bg-slate-800/45 dark:hover:border-emerald-600/50 dark:hover:bg-slate-800/80'
        }`}
      >
        {showCheckbox && (
          <input
            type="checkbox"
            aria-label={`Select ${ord.orderNo}`}
            checked={isChecked}
            onChange={() => toggleSelectOrder(ord.id)}
            className="h-4 w-4 shrink-0 rounded border-slate-300 text-[#064E3B] focus:ring-[#064E3B] dark:border-slate-600 dark:bg-slate-800"
          />
        )}

        <button
          type="button"
          onClick={() => setSelectedOrderId(ord.id)}
          className="flex min-w-0 flex-1 items-center justify-between gap-2.5 text-left"
        >
          {/* বামে প্রোফাইল + পাশে নাম, তার নিচে অর্ডার আইডি, তার নিচে প্রাইস */}
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={ord.resellerAvatar}
              alt={t(ord.resellerPageNameBn, ord.resellerPageNameEn)}
              className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold leading-tight text-slate-900 dark:text-white sm:text-sm">
                {t(ord.customerNameBn, ord.customerNameEn)}
              </p>
              <p className="mt-0.5 font-mono-tabular text-[11px] font-semibold leading-tight text-slate-500 dark:text-slate-400">
                #{ord.orderNo}
              </p>
              <p className="mt-0.5 font-mono-tabular text-xs font-bold leading-tight text-slate-800 dark:text-slate-200">
                {money(ord.totalAmount)}
              </p>
            </div>
          </div>

          {/* ডানে স্ট্যাটাস (ডেলিভারি / কমিশন দেওয়া হয়েছে) ও দ্রুত কমিশন বাটন */}
          <div className="shrink-0 text-right">
            {isCommissionGiven ? (
              <>
                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  {t('কমিশন দেওয়া হয়েছে', 'Commission Given')}
                </p>
                {!isWorker && (
                  <p className="mt-0.5 font-mono-tabular text-xs font-bold text-[#064E3B] dark:text-emerald-400">
                    {money(ord.totalCommission)}
                  </p>
                )}
              </>
            ) : (
              <span className={`block text-xs font-bold ${st.textClass}`}>
                {t(st.bn, st.en)}
              </span>
            )}
          </div>
        </button>

        {(isAdmin || isWorker) && ord.status === 'delivered' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openQuickCommission(ord);
            }}
            aria-label={t('কমিশন যুক্ত করুন', 'Add Commission')}
            title={t('কমিশন যুক্ত/পরিবর্তন করুন', 'Add/Edit Commission')}
            className={`shrink-0 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
              ord.totalCommission > 0
                ? 'border-emerald-300 bg-emerald-50 text-[#064E3B] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-400'
                : 'border-[#064E3B] bg-[#064E3B] text-white dark:border-emerald-600 dark:bg-emerald-700'
            }`}
          >
            {ord.totalCommission > 0 ? t('সংশোধন', 'Edit') : t('+ কমিশন', '+ Comm.')}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex">
      {/* ডেস্কটপ সাইডবার */}
      <aside className="hidden print:hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white dark:lg:border-slate-800 dark:lg:bg-slate-900">
        <div className="flex h-14 items-center border-b border-slate-200 px-5 dark:border-slate-800">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setSelectedOrderId(null);
              setActiveTab('overview');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
          >
            {t('হালাল উপার্জন', 'Halal Uparjon')}
          </a>
        </div>

        <nav aria-label="Sidebar Navigation" className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !selectedOrder && !newOrderOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedOrderId(null);
                  setNewOrderOpen(false);
                  setPrintBatchOrders(null);
                  setActiveTab(item.id);
                }}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left text-sm font-medium transition ${
                  active
                    ? 'bg-[#064E3B] text-white dark:bg-emerald-700'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{t(item.bn, item.en)}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3">
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {currentUser.name}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {roleLabel(effectiveRole)} · {currentUser.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => logOut()}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t('লগআউট', 'Log out')}</span>
          </button>
        </div>
      </aside>

      {/* ডান পাশের মূল ড্যাশবোর্ড এরিয়া */}
      <div className="flex min-w-0 flex-1 flex-col pb-16 print:pb-0 lg:pb-6">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 print:hidden">
          <div className="flex h-12 items-center justify-between gap-2 px-3 sm:h-14 sm:px-6">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="font-display text-sm font-bold text-slate-900 dark:text-white lg:hidden whitespace-nowrap">
                {t('হালাল উপার্জন', 'Halal Uparjon')}
              </span>
              <span className="text-slate-300 dark:text-slate-700 lg:hidden" aria-hidden="true">
                ·
              </span>
              <h1 className="truncate font-display text-xs font-bold text-slate-700 dark:text-slate-200 sm:text-base">
                {printBatchOrders
                  ? t('ইনভয়েস প্রিন্ট', 'Print Invoices')
                  : newOrderOpen
                    ? t('নতুন অর্ডার জমা', 'New Order')
                    : selectedOrder
                      ? `#${selectedOrder.orderNo}`
                      : t(currentNav.bn, currentNav.en)}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="hidden text-xs text-slate-500 dark:text-slate-400 xl:inline whitespace-nowrap">
                {dhakaToday}
              </span>
              <ThemeSwitcher />
              <LanguageSwitcher />
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => logOut()}
                aria-label={t('লগআউট', 'Log out')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 lg:hidden"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-3 px-2.5 py-2.5 print:max-w-none print:p-0 sm:space-y-5 sm:px-6 sm:py-5">
          {printBatchOrders ? (
            <BulkPrintSheet
              orders={printBatchOrders}
              onBack={() => setPrintBatchOrders(null)}
            />
          ) : newOrderOpen ? (
            <NewOrderPage
              currentUser={currentUser}
              effectiveRole={effectiveRole}
              existingOrderNos={orders.map((o) => o.orderNo)}
              onCancel={() => setNewOrderOpen(false)}
              onSubmitOrder={handleSubmitNewOrder}
            />
          ) : selectedOrder ? (
            <OrderDetailPage
              order={selectedOrder}
              effectiveRole={effectiveRole}
              bookCommissionRates={bookCommissionRates}
              autoCommissionEnabled={autoCommissionEnabled}
              onBack={() => setSelectedOrderId(null)}
              onUpdateStatus={handleUpdateOrderStatus}
              onToggleAdvanceVerify={handleToggleAdvanceVerify}
              onSaveOrderCommission={handleSaveCommissionFromPanel}
            />
          ) : (
          <>
          {/* ওভারভিউ ট্যাব */}
          {activeTab === 'overview' && (
            <div className="space-y-3 sm:space-y-5">
              {/* স্বাগতম + রোল/সময়কাল কন্ট্রোল (মোবাইলে কমপ্যাক্ট) */}
              <div className="flex flex-col justify-between gap-2 md:flex-row md:items-center">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-medium text-slate-700 dark:text-slate-300 sm:text-sm">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {currentUser.name}
                    </span>{' '}
                    ·{' '}
                    <span className="font-semibold text-[#064E3B] dark:text-emerald-400">
                      {roleLabel(effectiveRole)}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isRealAdmin && (
                    <div
                      role="group"
                      aria-label={t('রোল প্রিভিউ সুইচার', 'Role Preview Switcher')}
                      className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      {(
                        [
                          { id: 'admin', bn: 'অ্যাডমিন', en: 'Admin' },
                          { id: 'worker', bn: 'ওয়ার্কার', en: 'Worker' },
                          { id: 'reseller', bn: 'রিসেলার', en: 'Reseller' },
                        ] as const
                      ).map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setPreviewRole(r.id)}
                          className={`min-h-[28px] rounded-md px-2 py-0.5 text-[11px] font-semibold transition whitespace-nowrap ${
                            effectiveRole === r.id
                              ? 'bg-[#064E3B] text-white dark:bg-emerald-700'
                              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                          }`}
                        >
                          {t(r.bn, r.en)}
                        </button>
                      ))}
                    </div>
                  )}

                  {isAdmin && (
                    <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-200/75 p-0.5 dark:bg-slate-800">
                      {(
                        [
                          { id: 'today', bn: 'আজ', en: 'Today' },
                          { id: 'month', bn: 'মাস', en: 'Month' },
                          { id: 'year', bn: 'বছর', en: 'Year' },
                          { id: 'all', bn: 'সব', en: 'All' },
                        ] as const
                      ).map((tf) => (
                        <button
                          key={tf.id}
                          type="button"
                          onClick={() => setTimeframe(tf.id)}
                          className={`min-h-[28px] rounded-md px-2 py-0.5 text-[11px] font-medium transition whitespace-nowrap ${
                            timeframe === tf.id
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          {t(tf.bn, tf.en)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* ৪-কলাম কমপ্যাক্ট KPI কার্ড সারি */}
              {isAdmin ? (
                <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t('মোট অর্ডার', 'Total Orders')}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white sm:mt-1 sm:text-2xl">
                      {num(adminMetrics.orderCount)}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400 sm:text-xs">
                      {t('বিক্রি', 'Sales')} {money(adminMetrics.salesTotal)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t('কুরিয়ার পাওনা', 'Courier Due')}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white sm:mt-1 sm:text-2xl">
                      {money(adminMetrics.courierDue)}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400 sm:text-xs">
                      {t('প্রাপ্ত', 'Recv')} {money(adminMetrics.courierReceived)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t('মোট কমিশন', 'Commission')}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white sm:mt-1 sm:text-2xl">
                      {money(adminMetrics.totalCommission)}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400 sm:text-xs">
                      {t('পরিশোধিত', 'Paid')} {money(adminMetrics.paidCommission)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t('সক্রিয় টিম', 'Active Team')}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold text-[#064E3B] dark:text-emerald-400 sm:mt-1 sm:text-2xl">
                      {num(activeResellersCount + activeWorkersCount)}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 sm:text-xs">
                      {t('রিসেলার', 'Res.')} {num(activeResellersCount)} · {t('ওয়ার্কার', 'Work.')}{' '}
                      {num(activeWorkersCount)}
                    </p>
                  </div>
                </section>
              ) : isWorker ? (
                <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t('পেন্ডিং অর্ডার', 'Pending Orders')}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold text-amber-700 dark:text-amber-400 sm:mt-1 sm:text-2xl">
                      {num(statusCounts.pending)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t('আজকের ডেলিভারি', 'Delivering Today')}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white sm:mt-1 sm:text-2xl">
                      {num(orders.filter((o) => o.deliveryDateEn === 'Today').length)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t('প্যাকেজিং চলছে', 'Packaging')}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold text-sky-700 dark:text-sky-400 sm:mt-1 sm:text-2xl">
                      {num(statusCounts.packaging)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t('সংগ্রহের বই', 'Pick-List Units')}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold text-[#064E3B] dark:text-emerald-400 sm:mt-1 sm:text-2xl">
                      {num(pickList.reduce((acc, p) => acc + p.qtyNeeded, 0))}
                    </p>
                  </div>
                </section>
              ) : (
                <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t('আজকের অর্ডার', "Today's Orders")}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white sm:mt-1 sm:text-2xl">
                      {num(roleOrders.filter((o) => o.dateEn.startsWith('Today')).length)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t('মোট অর্ডার', 'Total Orders')}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white sm:mt-1 sm:text-2xl">
                      {num(24 + currentUser.totalOrders)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t('পাওয়া কমিশন', 'Earned Comm.')}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold text-[#064E3B] dark:text-emerald-400 sm:mt-1 sm:text-2xl">
                      {money(resellerTotalEarned)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-4">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t('উত্তোলনযোগ্য ব্যালেন্স', 'Available Balance')}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold text-amber-700 dark:text-amber-400 sm:mt-1 sm:text-2xl">
                      {money(resellerAvailableBalance)}
                    </p>
                  </div>
                </section>
              )}

              {/* প্রধান ড্যাশবোর্ড গ্রিড */}
              <div className="grid gap-3 sm:gap-5 lg:grid-cols-12">
                {/* বাম কলাম: সাম্প্রতিক অর্ডার কার্ড তালিকা */}
                <section className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-5 lg:col-span-7">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-lg">
                      {t('সাম্প্রতিক অর্ডার', 'Recent Orders')}
                    </h2>
                    <div className="flex items-center gap-3">
                      {!isWorker && (
                        <button
                          type="button"
                          onClick={() => setNewOrderOpen(true)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#064E3B] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-900 dark:bg-emerald-700"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{t('নতুন অর্ডার', 'New Order')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="text-xs font-semibold text-[#064E3B] hover:underline dark:text-emerald-400"
                      >
                        {t('সব অর্ডার', 'View all')}
                      </button>
                    </div>
                  </div>

                  <StatusFilterStrip
                    items={statusTabs.map((st) => ({
                      id: st.id,
                      label: t(st.bn, st.en),
                      countLabel: num(statusCounts[st.id]),
                    }))}
                    activeId={orderStatusFilter}
                    onSelect={setOrderStatusFilter}
                    prevAriaLabel={t('বামে স্ক্রল করুন', 'Scroll left')}
                    nextAriaLabel={t('ডানে স্ক্রল করুন', 'Scroll right')}
                  />

                  <div className="mt-2.5 space-y-2">
                    {filteredOrders.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                        {t('এই স্ট্যাটাসে কোনো অর্ডার নেই।', 'No orders in this status.')}
                      </div>
                    ) : (
                      filteredOrders.map((ord) => renderOrderCard(ord, false))
                    )}
                  </div>
                </section>

                {/* ডান কলাম: রোল অনুযায়ী কার্যতালিকা / টিম / ওয়ালেট */}
                <section className="space-y-3 sm:space-y-5 lg:col-span-5">
                  {isAdmin ? (
                    <>
                      <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-5">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-lg">
                            {t('টিম সারসংক্ষেপ', 'Team Summary')}
                          </h2>
                          <button
                            type="button"
                            onClick={() => setActiveTab('users')}
                            className="text-xs font-semibold text-[#064E3B] hover:underline dark:text-emerald-400"
                          >
                            {t('পরিচালনা', 'Manage')}
                          </button>
                        </div>
                        <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                          {adminUsers.slice(0, 2).map((u) => {
                            const uLiveComm =
                              liveCommissionByReseller[u.name] ||
                              liveCommissionByReseller[u.email] ||
                              0;
                            const uTotalComm = (u.totalCommission || 0) + uLiveComm;
                            return (
                              <div
                                key={u.uid}
                                className="flex items-center justify-between gap-2 py-2 text-xs sm:text-sm"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-900 dark:text-white">
                                    {u.name}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                    {roleLabel(u.role)} · {u.phone || u.email}
                                  </p>
                                </div>
                                <div className="shrink-0 text-right">
                                  <p className="font-mono-tabular text-xs font-medium text-slate-700 dark:text-slate-300">
                                    {num(u.totalOrders)} {t('অর্ডার', 'orders')}
                                  </p>
                                  {u.role !== 'worker' && (
                                    <p className="font-mono-tabular text-[11px] font-semibold text-[#064E3B] dark:text-emerald-400">
                                      {money(uTotalComm)}
                                    </p>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                          {PREVIEW_TEAM_SAMPLE.map((m) => {
                            const sampleTotalComm =
                              m.earnedCommission + (liveCommissionByReseller[m.nameEn] || 0);
                            return (
                              <div
                                key={m.id}
                                className="flex items-center justify-between gap-2 py-2 text-xs sm:text-sm"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-900 dark:text-white">
                                    {t(m.nameBn, m.nameEn)}
                                  </p>
                                  <p className="truncate font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                                    {roleLabel(m.role)} · {m.phone}
                                  </p>
                                </div>
                                <div className="shrink-0 text-right">
                                  {m.role === 'reseller' ? (
                                    <>
                                      <p className="font-mono-tabular text-xs font-semibold text-slate-800 dark:text-slate-200">
                                        {num(m.ordersCount)} {t('অর্ডার', 'orders')}
                                      </p>
                                      <p className="font-mono-tabular text-[11px] text-[#064E3B] dark:text-emerald-400">
                                        {money(sampleTotalComm)}
                                      </p>
                                    </>
                                  ) : (
                                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                      {t('সক্রিয়', 'Active')}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-5">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-lg">
                            {t('সাম্প্রতিক অ্যাক্টিভিটি', 'Recent Activity')}
                          </h2>
                          <button
                            type="button"
                            onClick={() => setActiveTab('logs')}
                            className="text-xs font-semibold text-[#064E3B] hover:underline dark:text-emerald-400"
                          >
                            {t('সব দেখুন', 'View all')}
                          </button>
                        </div>

                        {recentLogs.length === 0 ? (
                          <div className="mt-2 divide-y divide-slate-100 text-xs dark:divide-slate-800 sm:text-sm">
                            <div className="py-2">
                              <p className="font-medium text-slate-900 dark:text-slate-100">
                                {t(
                                  'অর্ডার #HU-1041-এর অগ্রিম ৳৩০০ (Nagad) যাচাই করা হয়েছে।',
                                  'Verified ৳300 Nagad advance for order #HU-1041.'
                                )}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {t('তারেক রহমান · ওয়ার্কার', 'Tareq Rahman · Worker')}
                              </p>
                            </div>
                            <div className="py-2">
                              <p className="font-medium text-slate-900 dark:text-slate-100">
                                {t(
                                  'সহযাত্রী বইয়ের স্টক ৩টিতে নেমে এসেছে।',
                                  'Sohojatri book stock dropped to 3 units.'
                                )}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {t('সিস্টেম সতর্কতা', 'System Alert')}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                            {recentLogs.map((log) => (
                              <div key={log.id} className="py-2">
                                <p className="text-xs font-medium text-slate-900 dark:text-slate-100 sm:text-sm">
                                  {log.details}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  {log.actorName} · {formatDhakaDateTime(log.createdAt)}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  ) : isWorker ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-lg">
                            {t('আজ সংগ্রহ তালিকা', "Today's Pick-List")}
                          </h2>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t('পেন্ডিং ও প্যাকেজিং অর্ডারের বই', 'Items from pending & packaging orders')}
                          </p>
                        </div>
                        <span className="font-mono-tabular text-xs font-semibold text-[#064E3B] dark:text-emerald-400">
                          {num(Object.values(pickedIds).filter(Boolean).length)}/{num(pickList.length)}
                        </span>
                      </div>

                      <div className="mt-2.5 divide-y divide-slate-100 dark:divide-slate-800">
                        {pickList.map((item) => {
                          const checked = !!pickedIds[item.productId];
                          const lowStock = item.stockCount <= 5;
                          return (
                            <label
                              key={item.productId}
                              className="flex cursor-pointer items-center justify-between gap-2.5 py-2"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setPickedIds((prev) => ({
                                      ...prev,
                                      [item.productId]: !prev[item.productId],
                                    }))
                                  }
                                  className="h-4 w-4 rounded border-slate-300 text-[#064E3B] focus:ring-[#064E3B] dark:border-slate-600 dark:bg-slate-800"
                                />
                                <div className="min-w-0">
                                  <p
                                    className={`truncate text-xs font-semibold sm:text-sm ${
                                      checked
                                        ? 'line-through text-slate-400 dark:text-slate-500'
                                        : 'text-slate-900 dark:text-white'
                                    }`}
                                  >
                                    {t(item.titleBn, item.titleEn)}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                    {t(item.publisherBn, item.publisherEn)} ·{' '}
                                    <span className={lowStock ? 'font-semibold text-amber-700 dark:text-amber-400' : ''}>
                                      {t('স্টক', 'Stock')}: {num(item.stockCount)}
                                    </span>
                                  </p>
                                </div>
                              </div>

                              <span className="shrink-0 font-mono-tabular text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                                × {num(item.qtyNeeded)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-5">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-lg">
                            {t('কমিশন পেমেন্ট', 'Commission Payouts')}
                          </h2>
                          <button
                            type="button"
                            onClick={() => setActiveTab('wallet')}
                            className="text-xs font-semibold text-[#064E3B] hover:underline dark:text-emerald-400"
                          >
                            {t('ওয়ালেট', 'Wallet')}
                          </button>
                        </div>
                        <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                          {PREVIEW_WALLET_REQUESTS.map((w) => (
                            <div
                              key={w.id}
                              className="flex items-center justify-between gap-2 py-2 text-xs sm:text-sm"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-900 dark:text-white">
                                  {w.method} · <span className="font-mono-tabular">{w.accountNumber}</span>
                                </p>
                                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                  {t(w.dateBn, w.dateEn)}
                                  {w.trxId ? ` · TrxID: ${w.trxId}` : ''}
                                </p>
                              </div>
                              <div className="shrink-0 text-right">
                                <p className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                                  {money(w.amount)}
                                </p>
                                <p
                                  className={`text-[11px] font-semibold ${
                                    w.status === 'paid'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-amber-700 dark:text-amber-400'
                                  }`}
                                >
                                  {w.status === 'paid'
                                    ? t('পরিশোধিত', 'Paid')
                                    : t('অপেক্ষমাণ', 'Pending')}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-5">
                        <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-lg">
                          {t('অ্যাকাউন্ট ও নীতিমালা', 'Account & Policy')}
                        </h2>
                        <dl className="mt-2.5 space-y-2 text-xs sm:text-sm">
                          <div className="flex justify-between gap-3 border-b border-slate-100 pb-1.5 dark:border-slate-800">
                            <dt className="text-slate-500 dark:text-slate-400">{t('ফোন নম্বর', 'Phone')}</dt>
                            <dd className="font-mono-tabular font-medium text-slate-900 dark:text-white">
                              {currentUser.phone || '01711000001'}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3 border-b border-slate-100 pb-1.5 dark:border-slate-800">
                            <dt className="text-slate-500 dark:text-slate-400">{t('শ্রেণি / পেশা', 'Class / Role')}</dt>
                            <dd className="font-medium text-slate-900 dark:text-white">
                              {currentUser.currentClass || t('স্নাতক শিক্ষার্থী', 'University Student')}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt className="text-slate-500 dark:text-slate-400">{t('নীতিমালা সম্মতি', 'Policy Accepted')}</dt>
                            <dd className="font-medium text-emerald-800 dark:text-emerald-400">
                              {t('সংস্করণ', 'Version')} {num(currentUser.policyVersion)}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* অর্ডার ম্যানেজমেন্ট ট্যাব */}
          {activeTab === 'orders' && (
            <section className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-5">
              {/* উপরের সারি: বামে শিরোনাম, পাশে সাইজ-৯ টেক্সট-মুক্ত আইকন বাটন */}
              <div className="flex items-center justify-between gap-2">
                <h2 className="min-w-0 truncate font-display text-base font-bold text-slate-900 dark:text-white sm:text-xl">
                  {t('অর্ডার ম্যানেজমেন্ট', 'Order Management')}
                </h2>

                <div className="flex shrink-0 items-center gap-1.5">
                  {!isWorker && (
                    <button
                      type="button"
                      onClick={() => setNewOrderOpen(true)}
                      aria-label={t('নতুন অর্ডার', 'New Order')}
                      title={t('নতুন অর্ডার', 'New Order')}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#064E3B] text-white transition hover:bg-emerald-900 dark:bg-emerald-700"
                    >
                      <Plus className="h-5 w-5" aria-hidden="true" />
                    </button>
                  )}

                  {(isAdmin || isWorker) && (
                    <>
                      <button
                        type="button"
                        onClick={() => setBulkPanelOpen((prev) => !prev)}
                        aria-expanded={bulkPanelOpen}
                        aria-label={t('বাল্ক স্ট্যাটাস', 'Bulk Status')}
                        title={t('বাল্ক স্ট্যাটাস', 'Bulk Status')}
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition ${
                          bulkPanelOpen
                            ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-emerald-600 dark:bg-emerald-700'
                            : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <CheckSquare className="h-5 w-5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={handleBulkPrint}
                        aria-label={t('প্রিন্ট করুন', 'Print Selected Orders')}
                        title={t('প্রিন্ট করুন', 'Print Selected Orders')}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      >
                        <Printer className="h-5 w-5 text-slate-700 dark:text-slate-200" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadPathaoCsv}
                        aria-label={t('CSV ডাউনলোড', 'Download CSV')}
                        title={t('CSV ডাউনলোড', 'Download CSV')}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      >
                        <Download className="h-5 w-5 text-[#064E3B] dark:text-emerald-400" aria-hidden="true" />
                      </button>

                      <input
                        ref={csvInputRef}
                        type="file"
                        accept=".csv,text/csv"
                        onChange={handleCsvUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => csvInputRef.current?.click()}
                        aria-label={t('CSV আপলোড', 'Upload CSV')}
                        title={t('CSV আপলোড', 'Upload CSV')}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      >
                        <Upload className="h-5 w-5 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* সার্চের উপরে স্ট্যাটাস ফিল্টার ট্যাব (স্ক্রলবার ছাড়া, অ্যারো ও সোয়াইপসহ) */}
              <StatusFilterStrip
                items={statusTabs.map((st) => ({
                  id: st.id,
                  label: t(st.bn, st.en),
                  countLabel: num(statusCounts[st.id]),
                }))}
                activeId={orderStatusFilter}
                onSelect={setOrderStatusFilter}
                prevAriaLabel={t('বামে স্ক্রল করুন', 'Scroll left')}
                nextAriaLabel={t('ডানে স্ক্রল করুন', 'Scroll right')}
              />

              {/* ক্লিক করলে খুলবে: আজকের সব/আনসিলেক্ট, সব সিলেক্ট/আনসিলেক্ট, রেঞ্জ ও ১-ক্লিক স্ট্যাটাস */}
              {(isAdmin || isWorker) && bulkPanelOpen && (
                <div className="mt-2 space-y-2 rounded-xl border border-slate-200 bg-[#FAF9F6] p-2.5 dark:border-slate-800 dark:bg-slate-800/45">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={toggleTodayOrders}
                      className={`min-h-[30px] rounded-lg border px-2.5 font-semibold transition ${
                        allTodaySelected
                          ? 'border-[#064E3B] bg-[#064E3B]/10 text-[#064E3B] dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {allTodaySelected
                        ? t('আজকের আনসিলেক্ট', "Today's Unselect")
                        : t('আজকের সব', "Today's All")}
                    </button>
                    <button
                      type="button"
                      onClick={toggleSelectAllFiltered}
                      className={`min-h-[30px] rounded-lg border px-2.5 font-semibold transition ${
                        allFilteredSelected
                          ? 'border-[#064E3B] bg-[#064E3B]/10 text-[#064E3B] dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {allFilteredSelected
                        ? t('সব আনসিলেক্ট', 'Unselect All')
                        : t('সব সিলেক্ট', 'Select All')}
                    </button>
                    {selectedOrderIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedOrderIds([])}
                        className="min-h-[30px] rounded-lg px-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      >
                        {t('বাতিল', 'Clear')} ({num(selectedOrderIds.length)})
                      </button>
                    )}
                  </div>

                  {/* অর্ডার আইডি রেঞ্জ ও এক ক্লিকে স্ট্যাটাস পরিবর্তন */}
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 pt-2 text-[11px] dark:border-slate-700/80">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {t('রেঞ্জ:', 'Range:')}
                    </span>
                    <select
                      aria-label={t('শুরু অর্ডার', 'From Order')}
                      value={rangeFromNo}
                      onChange={(e) => setRangeFromNo(e.target.value)}
                      className="min-h-[30px] rounded-lg border border-slate-200 bg-white px-2 font-mono-tabular text-[11px] font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      {sortedOrderNos.map((no) => (
                        <option key={no} value={no}>
                          #{no}
                        </option>
                      ))}
                    </select>
                    <span className="text-slate-400">—</span>
                    <select
                      aria-label={t('শেষ অর্ডার', 'To Order')}
                      value={rangeToNo}
                      onChange={(e) => setRangeToNo(e.target.value)}
                      className="min-h-[30px] rounded-lg border border-slate-200 bg-white px-2 font-mono-tabular text-[11px] font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      {sortedOrderNos.map((no) => (
                        <option key={no} value={no}>
                          #{no}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={selectRangeOrders}
                      className="min-h-[30px] rounded-lg border border-slate-200 bg-white px-2 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {t('রেঞ্জ ধরুন', 'Select')}
                    </button>

                    <div className="ml-auto flex flex-wrap items-center gap-1.5">
                      <select
                        aria-label={t('নতুন স্ট্যাটাস', 'Target Status')}
                        value={bulkTargetStatus}
                        onChange={(e) => setBulkTargetStatus(e.target.value as OrderStatus)}
                        className="min-h-[30px] rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        {(
                          ['pending', 'packaging', 'shipping', 'delivered', 'cancelled', 'returned'] as OrderStatus[]
                        ).map((code) => (
                          <option key={code} value={code}>
                            {t(statusMeta[code].bn, statusMeta[code].en)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleBulkApplyStatus}
                        className="min-h-[30px] rounded-lg bg-[#064E3B] px-3 font-semibold text-white transition hover:bg-emerald-900 dark:bg-emerald-700"
                      >
                        {t('এক ক্লিকে স্ট্যাটাস বদলান', 'Apply Status')}
                      </button>
                      <button
                        type="button"
                        onClick={handleBulkPrint}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {t('প্রিন্ট', 'Print')} ({num(selectedOrderIds.length > 0 ? selectedOrderIds.length : filteredOrders.length)})
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* সার্চ বার (স্ট্যাটাস ও বাল্ক প্যানেলের নিচে) */}
              <div className="relative mt-2.5 w-full sm:max-w-sm">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('অর্ডার নং, পেজ বা নাম খুঁজুন...', 'Search Order ID, page or name...')}
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              {bulkNotice && (
                <p className="mt-2 text-[11px] font-semibold text-[#064E3B] dark:text-emerald-400">
                  {bulkNotice}
                </p>
              )}

              {/* ডেস্কটপ টেবিল (যেকোনো সারিতে ক্লিক করলে ইনভয়েস পেইজ খুলবে) */}
              <div className="mt-3 hidden overflow-x-auto md:block">
                <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      {(isAdmin || isWorker) && bulkPanelOpen && (
                        <th className="w-8 py-2 pr-2">
                          <input
                            type="checkbox"
                            aria-label={t('সব নির্বাচন', 'Select all')}
                            checked={
                              filteredOrders.length > 0 &&
                              filteredOrders.every((o) => selectedOrderIds.includes(o.id))
                            }
                            onChange={(e) =>
                              setSelectedOrderIds(
                                e.target.checked ? filteredOrders.map((o) => o.id) : []
                              )
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#064E3B] focus:ring-[#064E3B] dark:border-slate-600 dark:bg-slate-800"
                          />
                        </th>
                      )}
                      <th className="py-2 pr-3">{t('অর্ডার নং ও প্লেসার', 'Order & Placer')}</th>
                      <th className="py-2 pr-3">{t('কাস্টমার ও ঠিকানা', 'Customer & Address')}</th>
                      <th className="py-2 pr-3">{t('বইসমূহ', 'Books')}</th>
                      <th className="py-2 pr-3 text-right">{t('মোট / COD', 'Total / COD')}</th>
                      <th className="py-2 pr-3">{t('অগ্রিম', 'Advance')}</th>
                      {!isWorker && <th className="py-2 pr-3 text-right">{t('কমিশন', 'Commission')}</th>}
                      <th className="py-2">{t('স্ট্যাটাস', 'Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td
                          colSpan={
                            (isWorker ? 6 : 7) + ((isAdmin || isWorker) && bulkPanelOpen ? 1 : 0)
                          }
                          className="py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                        >
                          {t('কোনো অর্ডার পাওয়া যায়নি।', 'No matching orders found.')}
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((ord) => {
                        const st = statusMeta[ord.status];
                        const isChecked = selectedOrderIds.includes(ord.id);
                        return (
                          <tr
                            key={ord.id}
                            onClick={() => setSelectedOrderId(ord.id)}
                            className="cursor-pointer align-top transition hover:bg-[#FAF9F6] dark:hover:bg-slate-800/60"
                          >
                            {(isAdmin || isWorker) && bulkPanelOpen && (
                              <td
                                className="py-3 pr-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${ord.orderNo}`}
                                  checked={isChecked}
                                  onChange={() => toggleSelectOrder(ord.id)}
                                  className="h-4 w-4 rounded border-slate-300 text-[#064E3B] focus:ring-[#064E3B] dark:border-slate-600 dark:bg-slate-800"
                                />
                              </td>
                            )}
                            <td className="py-3 pr-3">
                              <p className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                                #{ord.orderNo}
                              </p>
                              <p className="mt-0.5 font-semibold text-[#064E3B] dark:text-emerald-400">
                                {t(ord.resellerPageNameBn, ord.resellerPageNameEn)}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {t(ord.resellerNameBn, ord.resellerNameEn)}
                              </p>
                            </td>
                            <td className="py-3 pr-3">
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {t(ord.customerNameBn, ord.customerNameEn)}
                              </p>
                              <p className="font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300">
                                {ord.customerPhone}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {t(ord.customerAddressBn, ord.customerAddressEn)}
                              </p>
                            </td>
                            <td className="py-3 pr-3">
                              {ord.items.map((it) => (
                                <p key={it.productId} className="text-slate-700 dark:text-slate-300">
                                  {t(it.titleBn, it.titleEn)} × <span className="font-mono-tabular">{num(it.qty)}</span>
                                </p>
                              ))}
                              {ord.consignmentId && (
                                <p className="mt-0.5 font-mono-tabular text-[11px] text-indigo-700 dark:text-indigo-400">
                                  <Truck className="mr-1 inline h-3 w-3" />
                                  {ord.consignmentId}
                                </p>
                              )}
                            </td>
                            <td className="py-3 pr-3 text-right font-mono-tabular">
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {money(ord.totalAmount)}
                              </p>
                              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                                COD {money(ord.codDue)}
                              </p>
                            </td>
                            <td
                              className="py-3 pr-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {ord.advancePaid > 0 ? (
                                <div className="space-y-0.5">
                                  <p className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                                    {money(ord.advancePaid)} · {ord.advanceMethod}
                                  </p>
                                  <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                                    {ord.advanceTrxId}
                                  </p>
                                  {isAdmin || isWorker ? (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleAdvanceVerify(ord.id)}
                                      className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                                        ord.advanceVerified
                                          ? 'text-emerald-700 dark:text-emerald-400'
                                          : 'text-amber-700 underline dark:text-amber-400'
                                      }`}
                                    >
                                      <CheckCircle2 className="h-3 w-3" />
                                      <span>
                                        {ord.advanceVerified
                                          ? t('যাচাইকৃত', 'Verified')
                                          : t('যাচাই করুন', 'Verify')}
                                      </span>
                                    </button>
                                  ) : (
                                    <span
                                      className={`text-[11px] font-semibold ${
                                        ord.advanceVerified
                                          ? 'text-emerald-700 dark:text-emerald-400'
                                          : 'text-amber-700 dark:text-amber-400'
                                      }`}
                                    >
                                      {ord.advanceVerified
                                        ? t('যাচাইকৃত', 'Verified')
                                        : t('যাচাই বাকি', 'Unverified')}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            {!isWorker && (
                              <td
                                className="py-3 pr-3 text-right font-mono-tabular font-semibold text-[#064E3B] dark:text-emerald-400"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {ord.status === 'delivered' && (isAdmin || isWorker) ? (
                                  <button
                                    type="button"
                                    onClick={() => openQuickCommission(ord)}
                                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold transition ${
                                      ord.totalCommission > 0
                                        ? 'bg-emerald-50 text-[#064E3B] hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-400'
                                        : 'bg-[#064E3B] text-white hover:bg-emerald-900 dark:bg-emerald-700'
                                    }`}
                                  >
                                    {ord.totalCommission > 0
                                      ? money(ord.totalCommission)
                                      : t('+ কমিশন', '+ Comm.')}
                                  </button>
                                ) : ord.totalCommission > 0 ? (
                                  money(ord.totalCommission)
                                ) : (
                                  '—'
                                )}
                              </td>
                            )}
                            <td
                              className="py-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {(isAdmin || isWorker) && isTodayOrder(ord) ? (
                                <div className="space-y-1">
                                  <select
                                    aria-label={t('স্ট্যাটাস পরিবর্তন', 'Change order status')}
                                    value={ord.status}
                                    onChange={(e) =>
                                      handleUpdateOrderStatus(ord.id, e.target.value as OrderStatus)
                                    }
                                    className={`min-h-[34px] rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 ${st.textClass}`}
                                  >
                                    {(
                                      ['pending', 'packaging', 'shipping', 'delivered', 'cancelled', 'returned'] as OrderStatus[]
                                    ).map((code) => (
                                      <option key={code} value={code}>
                                        {t(statusMeta[code].bn, statusMeta[code].en)}
                                      </option>
                                    ))}
                                  </select>
                                  {ord.status === 'delivered' && ord.totalCommission > 0 && (
                                    <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                      {t('কমিশন দেওয়া হয়েছে', 'Commission Given')}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className={`inline-flex items-center gap-1 font-bold ${st.textClass}`}>
                                  {ord.status === 'delivered' && ord.totalCommission > 0
                                    ? t('কমিশন দেওয়া হয়েছে', 'Commission Given')
                                    : t(st.bn, st.en)}
                                  {!isTodayOrder(ord) && (isAdmin || isWorker) && (
                                    <Lock className="h-3 w-3 text-slate-400" aria-label="Locked" />
                                  )}
                                </span>
                              )}
                              {ord.returnWarning && (
                                <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                                  <AlertTriangle className="h-3 w-3" />
                                  {t('রিটার্ন সতর্কতা', 'Return Alert')}
                                </p>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* মোবাইল অর্ডার কার্ড তালিকা (বাল্ক মোডে চেকবক্স দেখাবে) */}
              <div className="mt-3 space-y-2 md:hidden">
                {filteredOrders.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    {t('কোনো অর্ডার পাওয়া যায়নি।', 'No matching orders found.')}
                  </div>
                ) : (
                  filteredOrders.map((ord) =>
                    renderOrderCard(ord, (isAdmin || isWorker) && bulkPanelOpen)
                  )
                )}
              </div>
            </section>
          )}

          {/* পণ্য, স্টক ও প্রকাশনী ট্যাব */}
          {activeTab === 'products' && (
            <section className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-5">
              <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
                <div className="inline-flex self-start rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setCatalogView('products')}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                      catalogView === 'products'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{t('বই ও পণ্য', 'Books & Products')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatalogView('publishers')}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                      catalogView === 'publishers'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    <span>{t('প্রকাশনী', 'Publishers')}</span>
                  </button>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('বই বা প্রকাশনী খুঁজুন...', 'Search book or publisher...')}
                    className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              {catalogView === 'products' ? (
                <div className="mt-3 grid gap-2.5 sm:mt-5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                  {filteredProducts.map((p) => {
                    const lowStock = p.stockCount <= 5;
                    return (
                      <div
                        key={p.id}
                        className="flex gap-3 rounded-xl border border-slate-200 bg-[#FAF9F6] p-2.5 dark:border-slate-800 dark:bg-slate-800/50 sm:p-4"
                      >
                        {p.image ? (
                          <img
                            src={p.image}
                            alt={t(p.titleBn, p.titleEn)}
                            className="h-16 w-12 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700 sm:h-20 sm:w-16"
                          />
                        ) : (
                          <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900 sm:h-20 sm:w-16">
                            <BookOpen className="h-5 w-5" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-tabular text-[11px] font-bold text-[#064E3B] dark:text-emerald-400">
                              #{p.code}
                            </span>
                            <p className="truncate text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                              {t(p.titleBn, p.titleEn)}
                            </p>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {t(p.categoryBn, p.categoryEn)} · {t(p.publisherBn, p.publisherEn)}
                          </p>
                          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                              <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                                {money(p.sellingPrice)}
                              </span>
                              {isAdmin && (
                                <span className="ml-1.5 font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400">
                                  {t('ক্রয়', 'Cost')} {money(p.purchasePrice)}
                                </span>
                              )}
                            </div>
                            <span
                              className={`font-mono-tabular text-[11px] font-semibold ${
                                lowStock
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              {t('স্টক', 'Stock')}: {num(p.stockCount)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800 sm:mt-5">
                  {PREVIEW_PUBLISHERS.map((pub) => (
                    <div
                      key={pub.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 sm:py-3.5"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                          {t(pub.nameBn, pub.nameEn)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {t('মোট বই', 'Total books')}: {num(pub.productCount)}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-[#064E3B] dark:text-emerald-400 sm:text-sm">
                        {t('কমিশন', 'Commission')} {num(pub.commissionPercent)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* কমিশন ও ওয়ালেট ট্যাব */}
          {activeTab === 'wallet' && !isWorker && (
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-xl">
                  {t('কমিশন ও ওয়ালেট', 'Commission & Wallet')}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('commission')}
                  className="text-xs font-semibold text-[#064E3B] hover:underline dark:text-emerald-400"
                >
                  {t('কমিশন হিসাব দেখুন', 'View Commission Details')}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-2.5 dark:border-slate-800 dark:bg-slate-800/60 sm:p-4">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 sm:text-xs">
                    {t('মোট অর্জিত', 'Total Earned')}
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-sm font-bold text-slate-900 dark:text-white sm:text-2xl">
                    {money(resellerTotalEarned)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-2.5 dark:border-slate-800 dark:bg-slate-800/60 sm:p-4">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 sm:text-xs">
                    {t('পরিশোধিত', 'Paid Out')}
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-sm font-bold text-emerald-700 dark:text-emerald-400 sm:text-2xl">
                    {money(resellerPaidOut)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-2.5 dark:border-slate-800 dark:bg-slate-800/60 sm:p-4">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 sm:text-xs">
                    {t('বর্তমান ব্যালেন্স', 'Balance')}
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-sm font-bold text-amber-700 dark:text-amber-400 sm:text-2xl">
                    {money(resellerAvailableBalance)}
                  </p>
                </div>
              </div>

              {/* অর্ডার ও বইভিত্তিক কমিশন হিসাব (ব্যালেন্সে যোগ হওয়া ডেলিভারি অর্ডারসমূহ) */}
              <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                  {t('অর্ডার ও বইভিত্তিক কমিশন হিসাব', 'Commission by Order & Book')}
                </h3>
                {creditedOrdersForWallet.length === 0 ? (
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {t(
                      'নতুন ডেলিভারি অর্ডারে কমিশন যুক্ত হলে এখানে প্রতিটি অর্ডার ও বইয়ের হিসাব দেখাবে।',
                      'Credited commissions per order and book will appear here once delivered orders receive commission.'
                    )}
                  </p>
                ) : (
                  <div className="mt-2 space-y-2.5">
                    {walletBookCommissionSummary.length > 0 && (
                      <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                        <p className="text-[11px] font-bold text-[#064E3B] dark:text-emerald-400">
                          {t('বই অনুযায়ী মোট কমিশন', 'Total Commission by Book')}
                        </p>
                        <div className="mt-1.5 divide-y divide-emerald-100 dark:divide-emerald-900/40">
                          {walletBookCommissionSummary.map((b) => (
                            <div
                              key={b.productId}
                              className="flex items-center justify-between gap-2 py-1 text-xs"
                            >
                              <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                                #{b.code} {t(b.titleBn, b.titleEn)} ({num(b.totalQty)}{' '}
                                {t('টি', 'pcs')})
                              </span>
                              <span className="shrink-0 font-mono-tabular font-bold text-[#064E3B] dark:text-emerald-400">
                                {money(b.totalCommission)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {creditedOrdersForWallet.map((ord) => (
                        <div key={ord.id} className="py-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <p className="min-w-0 truncate font-semibold text-slate-900 dark:text-white">
                              <span className="font-mono-tabular">#{ord.orderNo}</span> ·{' '}
                              {t(ord.customerNameBn, ord.customerNameEn)}
                              {isAdmin && (
                                <span className="font-normal text-slate-500 dark:text-slate-400">
                                  {' '}
                                  ({t(ord.resellerNameBn, ord.resellerNameEn)})
                                </span>
                              )}
                            </p>
                            <span className="shrink-0 font-mono-tabular font-bold text-[#064E3B] dark:text-emerald-400">
                              +{money(ord.totalCommission)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                            {ord.items
                              .map((it) => {
                                const title = t(it.titleBn, it.titleEn);
                                return it.commission > 0
                                  ? `${title} × ${num(it.qty)}: ${money(it.commission)}`
                                  : `${title} × ${num(it.qty)}`;
                              })
                              .join(' · ')}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                  {t('উত্তোলনের অনুরোধসমূহ', 'Withdrawal Requests')}
                </h3>
                <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                  {PREVIEW_WALLET_REQUESTS.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs sm:text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">
                          {t(req.resellerNameBn, req.resellerNameEn)} · {req.method}{' '}
                          <span className="font-mono-tabular">({req.accountNumber})</span>
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {t(req.dateBn, req.dateEn)}
                          {req.trxId ? ` · TrxID: ${req.trxId}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                          {money(req.amount)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                            req.status === 'paid'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {req.status === 'paid' && <Check className="h-3 w-3" />}
                          {req.status === 'paid'
                            ? t('পরিশোধিত', 'Paid')
                            : t('অপেক্ষমাণ', 'Pending')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* কমিশন ট্যাব (শুধু ডেলিভারি হওয়া অর্ডার, প্রতি বই বা একবারে কমিশন + অটো কমিশন বাটন) */}
          {activeTab === 'commission' && !isWorker && (
            <CommissionPanel
              orders={orders}
              effectiveRole={effectiveRole}
              resellerAvailableBalance={resellerAvailableBalance}
              resellerTotalEarned={resellerTotalEarned}
              autoCommissionEnabled={autoCommissionEnabled}
              bookCommissionRates={bookCommissionRates}
              onToggleAutoCommission={handleToggleAutoCommission}
              onSaveOrderCommission={handleSaveCommissionFromPanel}
              onRemoveBookRate={handleRemoveBookRate}
            />
          )}

          {activeTab === 'users' && isAdmin && (
            <AdminUsersPanel
              currentUser={currentUser}
              liveCommissionByReseller={liveCommissionByReseller}
            />
          )}
          {activeTab === 'policy' && <PolicyEditor currentUser={currentUser} />}
          {activeTab === 'logs' && isAdmin && <ActivityLogPanel />}
          {activeTab === 'profile' && (
            <ProfilePanel currentUser={currentUser} onUpdated={onProfileRefresh} />
          )}
          </>
          )}
        </main>
      </div>

      {/* সরাসরি অল অর্ডার থেকেই কমিশন দেওয়ার দ্রুত মডাল */}
      {quickCommissionOrder && (isAdmin || isWorker) && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-2 sm:items-center sm:p-4 print:hidden"
          onClick={() => setQuickCommissionOrderId(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <div className="min-w-0">
                <p className="font-mono-tabular text-xs font-bold text-[#064E3B] dark:text-emerald-400">
                  #{quickCommissionOrder.orderNo}
                </p>
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                  {t(quickCommissionOrder.resellerNameBn, quickCommissionOrder.resellerNameEn)} ·{' '}
                  {t(quickCommissionOrder.customerNameBn, quickCommissionOrder.customerNameEn)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickCommissionOrderId(null)}
                aria-label={t('বন্ধ করুন', 'Close')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              className="mt-3 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (quickEntryMode === 'per_book') {
                  const updatedItems: PreviewOrderItem[] = quickCommissionOrder.items.map((item) => {
                    const rate = Math.max(0, Number(quickUnitRates[item.productId]) || 0);
                    return {
                      ...item,
                      unitCommission: rate,
                      commission: Math.round(rate * item.qty),
                    };
                  });
                  const total = updatedItems.reduce((sum, it) => sum + it.commission, 0);
                  handleSaveCommissionFromPanel({
                    orderId: quickCommissionOrder.id,
                    mode: 'per_book',
                    items: updatedItems,
                    totalCommission: total,
                    note: quickNote.trim(),
                    rememberRates: quickRememberRates,
                  });
                  showBulkNotice(
                    t(
                      `#${quickCommissionOrder.orderNo}-এ ${money(total)} কমিশন ব্যালেন্সে যোগ হয়েছে`,
                      `Credited ${money(total)} on #${quickCommissionOrder.orderNo}`
                    )
                  );
                } else {
                  const total = Math.max(0, Math.round(Number(quickLumpSum) || 0));
                  const updatedItems: PreviewOrderItem[] = quickCommissionOrder.items.map((item) => ({
                    ...item,
                    unitCommission: 0,
                    commission: 0,
                  }));
                  handleSaveCommissionFromPanel({
                    orderId: quickCommissionOrder.id,
                    mode: 'lump_sum',
                    items: updatedItems,
                    totalCommission: total,
                    note: quickNote.trim(),
                    rememberRates: false,
                  });
                  showBulkNotice(
                    t(
                      `#${quickCommissionOrder.orderNo}-এ ${money(total)} কমিশন ব্যালেন্সে যোগ হয়েছে`,
                      `Credited ${money(total)} on #${quickCommissionOrder.orderNo}`
                    )
                  );
                }
                setQuickCommissionOrderId(null);
              }}
            >
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setQuickEntryMode('per_book')}
                  className={`rounded-lg px-3 py-1 font-semibold transition ${
                    quickEntryMode === 'per_book'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t('প্রতি বই অনুযায়ী', 'Per Book')}
                </button>
                <button
                  type="button"
                  onClick={() => setQuickEntryMode('lump_sum')}
                  className={`rounded-lg px-3 py-1 font-semibold transition ${
                    quickEntryMode === 'lump_sum'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t('একবারে মোট', 'One-Time')}
                </button>
              </div>

              {quickEntryMode === 'per_book' ? (
                <div className="space-y-2">
                  {quickCommissionOrder.items.map((item) => {
                    const r = Math.max(0, Number(quickUnitRates[item.productId]) || 0);
                    return (
                      <div
                        key={item.productId}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#FAF9F6] p-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900 dark:text-white">
                            {t(item.titleBn, item.titleEn)}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            {num(item.qty)} × {money(item.unitPrice)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`${item.titleEn} rate`}
                            value={quickUnitRates[item.productId] ?? ''}
                            onChange={(e) =>
                              setQuickUnitRates((prev) => ({
                                ...prev,
                                [item.productId]: e.target.value,
                              }))
                            }
                            placeholder="0"
                            className="min-h-[34px] w-16 rounded-lg border border-slate-300 bg-white px-2 text-right font-mono-tabular text-xs font-bold text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                          <span className="w-14 text-right font-mono-tabular font-bold text-[#064E3B] dark:text-emerald-400">
                            {money(Math.round(r * item.qty))}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={quickRememberRates}
                      onChange={(e) => setQuickRememberRates(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#064E3B]"
                    />
                    <span>{t('বইয়ের রেট সংরক্ষণ করুন', 'Remember per-book rates')}</span>
                  </label>
                </div>
              ) : (
                <input
                  type="number"
                  min={0}
                  value={quickLumpSum}
                  onChange={(e) => setQuickLumpSum(e.target.value)}
                  placeholder={t('মোট কমিশন (৳)', 'Total Commission (৳)')}
                  className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono-tabular text-sm font-bold text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              )}

              <input
                type="text"
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                placeholder={t('মন্তব্য (ঐচ্ছিক)', 'Note (Optional)')}
                className="min-h-[36px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#064E3B] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />

              <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                <span className="font-mono-tabular text-sm font-bold text-[#064E3B] dark:text-emerald-400">
                  {t('মোট:', 'Total:')}{' '}
                  {money(
                    quickEntryMode === 'per_book'
                      ? quickCommissionOrder.items.reduce(
                          (s, it) =>
                            s + Math.round((Math.max(0, Number(quickUnitRates[it.productId]) || 0)) * it.qty),
                          0
                        )
                      : Math.max(0, Math.round(Number(quickLumpSum) || 0))
                  )}
                </span>
                <button
                  type="submit"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white transition hover:bg-emerald-900 dark:bg-emerald-700"
                >
                  <Check className="h-4 w-4" />
                  <span>{t('কমিশন যুক্ত করুন', 'Save Commission')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* মোবাইল বটম নেভিগেশন বার (কমপ্যাক্ট, উচ্চতা ৫৬ পিক্সেল) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 print:hidden lg:hidden"
      >
        <div
          className={`grid h-14 items-center pb-safe ${
            mobileTabs.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          {mobileTabs.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !selectedOrder && !newOrderOpen && !printBatchOrders;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedOrderId(null);
                  setNewOrderOpen(false);
                  setPrintBatchOrders(null);
                  setActiveTab(item.id);
                }}
                className={`flex min-h-[44px] flex-col items-center justify-center px-1 transition ${
                  active
                    ? 'text-[#064E3B] dark:text-emerald-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="mt-0.5 max-w-full truncate text-[10px] font-semibold">
                  {t(item.shortBn, item.shortEn)}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
