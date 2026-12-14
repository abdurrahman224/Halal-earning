import avatarDarulKitab from '../assets/images/avatar_darul_kitab_clean_1797227192500.jpg';
import avatarSunnahBooks from '../assets/images/avatar_sunnah_books_1797227181768.jpg';
import avatarAlorPoth from '../assets/images/brand_emblem_1797185366199.jpg';

export type OrderStatus =
  | 'pending'
  | 'packaging'
  | 'shipping'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export interface PreviewPublisher {
  id: string;
  nameBn: string;
  nameEn: string;
  commissionPercent: number;
  productCount: number;
}

export interface PreviewProduct {
  id: string;
  code: string;
  titleBn: string;
  titleEn: string;
  categoryBn: string;
  categoryEn: string;
  publisherBn: string;
  publisherEn: string;
  purchasePrice: number;
  sellingPrice: number;
  stockCount: number;
  image?: string;
}

export interface PreviewOrderItem {
  productId: string;
  titleBn: string;
  titleEn: string;
  qty: number;
  unitPrice: number;
  unitCommission?: number;
  commission: number;
}

export interface CourierTimelineEvent {
  status: string;
  time: string;
  note: string;
}

export interface PreviewOrder {
  id: string;
  orderNo: string;
  dateBn: string;
  dateEn: string;
  deliveryDateBn: string;
  deliveryDateEn: string;
  resellerNameBn: string;
  resellerNameEn: string;
  resellerPageNameBn: string;
  resellerPageNameEn: string;
  resellerPhone: string;
  resellerAvatar: string;
  customerNameBn: string;
  customerNameEn: string;
  customerPhone: string;
  customerAddressBn: string;
  customerAddressEn: string;
  items: PreviewOrderItem[];
  deliveryCharge: number;
  totalAmount: number;
  advancePaid: number;
  advanceMethod: string;
  advanceTrxId: string;
  advanceVerified: boolean;
  codDue: number;
  totalCommission: number;
  commissionStatus: 'pending' | 'credited' | 'paid';
  commissionMode?: 'per_book' | 'lump_sum';
  commissionNote?: string;
  status: OrderStatus;
  consignmentId?: string;
  returnWarning?: boolean;
  courierTimeline?: CourierTimelineEvent[];
}

export function isTodayOrder(order: Pick<PreviewOrder, 'dateEn'>): boolean {
  return order.dateEn.startsWith('Today');
}

export interface PreviewWalletRequest {
  id: string;
  resellerNameBn: string;
  resellerNameEn: string;
  amount: number;
  method: string;
  accountNumber: string;
  trxId?: string;
  status: 'pending' | 'paid';
  dateBn: string;
  dateEn: string;
}

export interface PreviewTeamMember {
  id: string;
  nameBn: string;
  nameEn: string;
  phone: string;
  role: 'reseller' | 'worker';
  ordersCount: number;
  earnedCommission: number;
  status: 'active' | 'blocked';
}

export const PREVIEW_PUBLISHERS: PreviewPublisher[] = [
  {
    id: 'pub-1',
    nameBn: 'সিয়ান পাবলিকেশন',
    nameEn: 'Siyan Publication',
    commissionPercent: 35,
    productCount: 18,
  },
  {
    id: 'pub-2',
    nameBn: 'সমকালীন প্রকাশন',
    nameEn: 'Somokalin Prokashon',
    commissionPercent: 32,
    productCount: 24,
  },
  {
    id: 'pub-3',
    nameBn: 'গার্ডিয়ান পাবলিকেশন্স',
    nameEn: 'Guardian Publications',
    commissionPercent: 30,
    productCount: 15,
  },
];

export const PREVIEW_PRODUCTS: PreviewProduct[] = [
  {
    id: 'prod-1',
    code: '101',
    titleBn: 'দোয়ার ডায়েরি',
    titleEn: 'Dua Diary',
    categoryBn: 'ইসলামিক ডায়েরি',
    categoryEn: 'Islamic Diary',
    publisherBn: 'সিয়ান পাবলিকেশন',
    publisherEn: 'Siyan Publication',
    purchasePrice: 210,
    sellingPrice: 350,
    stockCount: 42,
    image: '/src/assets/images/product_dua_diary_1797185367580.jpg',
  },
  {
    id: 'prod-2',
    code: '102',
    titleBn: 'রমাদান প্ল্যানার',
    titleEn: 'Ramadan Planner',
    categoryBn: 'প্ল্যানার',
    categoryEn: 'Planner',
    publisherBn: 'সমকালীন প্রকাশন',
    publisherEn: 'Somokalin Prokashon',
    purchasePrice: 175,
    sellingPrice: 290,
    stockCount: 28,
    image: '/src/assets/images/product_ramadan_planner_1797185366803.jpg',
  },
  {
    id: 'prod-3',
    code: '103',
    titleBn: 'সহযাত্রী',
    titleEn: 'Sohojatri',
    categoryBn: 'বই',
    categoryEn: 'Book',
    publisherBn: 'সমকালীন প্রকাশন',
    publisherEn: 'Somokalin Prokashon',
    purchasePrice: 160,
    sellingPrice: 260,
    stockCount: 3, // কম স্টক উদাহরণ
  },
  {
    id: 'prod-4',
    code: '104',
    titleBn: 'কাউন্টার',
    titleEn: 'Counter',
    categoryBn: 'তাসবিহ ও পণ্য',
    categoryEn: 'Islamic Item',
    publisherBn: 'গার্ডিয়ান পাবলিকেশন্স',
    publisherEn: 'Guardian Publications',
    purchasePrice: 85,
    sellingPrice: 150,
    stockCount: 19,
  },
  {
    id: 'prod-5',
    code: '105',
    titleBn: 'আর-রাহীকুল মাখতূম',
    titleEn: 'Ar-Raheequl Makhtum',
    categoryBn: 'সীরাত বই',
    categoryEn: 'Seerah Book',
    publisherBn: 'সিয়ান পাবলিকেশন',
    publisherEn: 'Siyan Publication',
    purchasePrice: 340,
    sellingPrice: 540,
    stockCount: 14,
  },
];

export const PREVIEW_ORDERS: PreviewOrder[] = [
  {
    id: 'ord-1001',
    orderNo: 'HU-1042',
    dateBn: 'আজ, ১০:১৫ AM',
    dateEn: 'Today, 10:15 AM',
    deliveryDateBn: 'আজ',
    deliveryDateEn: 'Today',
    resellerNameBn: 'আব্দুল্লাহ আল মামুন',
    resellerNameEn: 'Abdullah Al Mamun',
    resellerPageNameBn: 'দারুল কিতাব বিডি',
    resellerPageNameEn: 'Darul Kitab BD',
    resellerPhone: '01711000001',
    resellerAvatar: avatarDarulKitab,
    customerNameBn: 'রাশেদুল ইসলাম',
    customerNameEn: 'Rashedul Islam',
    customerPhone: '01712345678',
    customerAddressBn: 'বাড়ি ১২, রোড ৪, মিরপুর ১০, ঢাকা',
    customerAddressEn: 'House 12, Road 4, Mirpur 10, Dhaka',
    items: [
      { productId: 'prod-3', titleBn: 'সহযাত্রী', titleEn: 'Sohojatri', qty: 3, unitPrice: 260, commission: 90 },
      { productId: 'prod-1', titleBn: 'দোয়ার ডায়েরি', titleEn: 'Dua Diary', qty: 1, unitPrice: 350, commission: 50 },
    ],
    deliveryCharge: 60,
    totalAmount: 1190,
    advancePaid: 200,
    advanceMethod: 'bKash',
    advanceTrxId: 'BKH9X21K88',
    advanceVerified: false,
    codDue: 990,
    totalCommission: 140,
    commissionStatus: 'pending',
    status: 'pending',
    courierTimeline: [
      { status: 'Order Placed', time: 'Today, 10:15 AM', note: 'Submitted by Abdullah Al Mamun (Darul Kitab BD)' },
      { status: 'Pending Verification', time: 'Today, 10:16 AM', note: 'Waiting for bKash TrxID verification & packaging' },
    ],
  },
  {
    id: 'ord-1002',
    orderNo: 'HU-1041',
    dateBn: 'আজ, ০৯:৩০ AM',
    dateEn: 'Today, 09:30 AM',
    deliveryDateBn: 'আগামীকাল',
    deliveryDateEn: 'Tomorrow',
    resellerNameBn: 'ফাতিমা তুজ জোহরা',
    resellerNameEn: 'Fatima Tuz Johra',
    resellerPageNameBn: 'সুন্নাহ বুক শপ',
    resellerPageNameEn: 'Sunnah Book Shop',
    resellerPhone: '01811000002',
    resellerAvatar: avatarSunnahBooks,
    customerNameBn: 'নুসরাত জাহান',
    customerNameEn: 'Nusrat Jahan',
    customerPhone: '01819876543',
    customerAddressBn: 'চকবাজার, চট্টগ্রাম',
    customerAddressEn: 'Chawkbazar, Chattogram',
    items: [
      { productId: 'prod-2', titleBn: 'রমাদান প্ল্যানার', titleEn: 'Ramadan Planner', qty: 2, unitPrice: 290, commission: 80 },
      { productId: 'prod-4', titleBn: 'কাউন্টার', titleEn: 'Counter', qty: 5, unitPrice: 150, commission: 75 },
    ],
    deliveryCharge: 110,
    totalAmount: 1440,
    advancePaid: 300,
    advanceMethod: 'Nagad',
    advanceTrxId: 'NGD77P102A',
    advanceVerified: true,
    codDue: 1140,
    totalCommission: 155,
    commissionStatus: 'pending',
    status: 'packaging',
    courierTimeline: [
      { status: 'Order Placed', time: 'Today, 09:30 AM', note: 'Submitted by Fatima Tuz Johra (Sunnah Book Shop)' },
      { status: 'Advance Verified', time: 'Today, 09:42 AM', note: 'Nagad TrxID NGD77P102A verified' },
      { status: 'Packaging', time: 'Today, 10:05 AM', note: 'Books picked and being packed for Pathao pickup' },
    ],
  },
  {
    id: 'ord-1003',
    orderNo: 'HU-1040',
    dateBn: 'গতকাল, ০৪:২০ PM',
    dateEn: 'Yesterday, 04:20 PM',
    deliveryDateBn: 'আজ',
    deliveryDateEn: 'Today',
    resellerNameBn: 'আব্দুল্লাহ আল মামুন',
    resellerNameEn: 'Abdullah Al Mamun',
    resellerPageNameBn: 'দারুল কিতাব বিডি',
    resellerPageNameEn: 'Darul Kitab BD',
    resellerPhone: '01711000001',
    resellerAvatar: avatarDarulKitab,
    customerNameBn: 'তানভীর আহমেদ',
    customerNameEn: 'Tanvir Ahmed',
    customerPhone: '01911223344',
    customerAddressBn: 'জিন্দাবাজার, সিলেট',
    customerAddressEn: 'Zindabazar, Sylhet',
    items: [
      { productId: 'prod-5', titleBn: 'আর-রাহীকুল মাখতূম', titleEn: 'Ar-Raheequl Makhtum', qty: 1, unitPrice: 540, commission: 70 },
    ],
    deliveryCharge: 110,
    totalAmount: 650,
    advancePaid: 0,
    advanceMethod: '',
    advanceTrxId: '',
    advanceVerified: false,
    codDue: 650,
    totalCommission: 70,
    commissionStatus: 'pending',
    status: 'shipping',
    consignmentId: 'DA-8834210',
    courierTimeline: [
      { status: 'Order Placed', time: 'Yesterday, 04:20 PM', note: 'Submitted by Abdullah Al Mamun (Darul Kitab BD)' },
      { status: 'Picked by Pathao', time: 'Yesterday, 06:40 PM', note: 'Consignment DA-8834210 created' },
      { status: 'In Transit', time: 'Today, 08:15 AM', note: 'Parcel arrived at Sylhet Hub (Zindabazar)' },
    ],
  },
  {
    id: 'ord-1007',
    orderNo: 'HU-1039',
    dateBn: 'গতকাল, ১১:১০ AM',
    dateEn: 'Yesterday, 11:10 AM',
    deliveryDateBn: 'আজ',
    deliveryDateEn: 'Today',
    resellerNameBn: 'আব্দুল্লাহ আল মামুন',
    resellerNameEn: 'Abdullah Al Mamun',
    resellerPageNameBn: 'দারুল কিতাব বিডি',
    resellerPageNameEn: 'Darul Kitab BD',
    resellerPhone: '01711000001',
    resellerAvatar: avatarDarulKitab,
    customerNameBn: 'কামরুল হাসান',
    customerNameEn: 'Kamrul Hasan',
    customerPhone: '01755667788',
    customerAddressBn: 'আগ্রাবাদ, চট্টগ্রাম',
    customerAddressEn: 'Agrabad, Chattogram',
    items: [
      { productId: 'prod-1', titleBn: 'দোয়ার ডায়েরি', titleEn: 'Dua Diary', qty: 2, unitPrice: 350, unitCommission: 0, commission: 0 },
      { productId: 'prod-3', titleBn: 'সহযাত্রী', titleEn: 'Sohojatri', qty: 1, unitPrice: 260, unitCommission: 0, commission: 0 },
    ],
    deliveryCharge: 110,
    totalAmount: 1070,
    advancePaid: 110,
    advanceMethod: 'Nagad',
    advanceTrxId: 'NGD20K410P',
    advanceVerified: true,
    codDue: 960,
    totalCommission: 0,
    commissionStatus: 'pending',
    status: 'delivered',
    consignmentId: 'DA-8833912',
    courierTimeline: [
      { status: 'Order Placed', time: 'Yesterday, 11:10 AM', note: 'Submitted by Abdullah Al Mamun (Darul Kitab BD)' },
      { status: 'In Transit', time: 'Today, 09:00 AM', note: 'Out for delivery in Agrabad Hub' },
      { status: 'Delivered', time: 'Today, 02:15 PM', note: 'Delivered & COD ৳960 collected' },
    ],
  },
  {
    id: 'ord-1004',
    orderNo: 'HU-1038',
    dateBn: '২ দিন আগে',
    dateEn: '2 days ago',
    deliveryDateBn: 'গতকাল',
    deliveryDateEn: 'Yesterday',
    resellerNameBn: 'সাদমান সাকিব',
    resellerNameEn: 'Sadman Sakib',
    resellerPageNameBn: 'আলোর পথ প্রকাশন',
    resellerPageNameEn: 'Alor Poth Books',
    resellerPhone: '01611000004',
    resellerAvatar: avatarAlorPoth,
    customerNameBn: 'মাহমুদুল হাসান',
    customerNameEn: 'Mahmudul Hasan',
    customerPhone: '01611445566',
    customerAddressBn: 'উত্তরা সেক্টর ৭, ঢাকা',
    customerAddressEn: 'Uttara Sector 7, Dhaka',
    items: [
      { productId: 'prod-1', titleBn: 'দোয়ার ডায়েরি', titleEn: 'Dua Diary', qty: 2, unitPrice: 350, unitCommission: 0, commission: 0 },
    ],
    deliveryCharge: 60,
    totalAmount: 760,
    advancePaid: 100,
    advanceMethod: 'bKash',
    advanceTrxId: 'BKH55L901C',
    advanceVerified: true,
    codDue: 660,
    totalCommission: 0,
    commissionStatus: 'pending',
    status: 'delivered',
    consignmentId: 'DA-8833104',
    courierTimeline: [
      { status: 'Order Placed', time: '2 days ago', note: 'Submitted by Sadman Sakib (Alor Poth Books)' },
      { status: 'In Transit', time: 'Yesterday, 09:00 AM', note: 'Out for delivery in Uttara Hub' },
      { status: 'Delivered', time: 'Yesterday, 03:45 PM', note: 'Delivered & COD ৳660 collected' },
    ],
  },
  {
    id: 'ord-1005',
    orderNo: 'HU-1036',
    dateBn: '৩ দিন আগে',
    dateEn: '3 days ago',
    deliveryDateBn: '২ দিন আগে',
    deliveryDateEn: '2 days ago',
    resellerNameBn: 'ফাতিমা তুজ জোহরা',
    resellerNameEn: 'Fatima Tuz Johra',
    resellerPageNameBn: 'সুন্নাহ বুক শপ',
    resellerPageNameEn: 'Sunnah Book Shop',
    resellerPhone: '01811000002',
    resellerAvatar: avatarSunnahBooks,
    customerNameBn: 'সাইফুল ইসলাম',
    customerNameEn: 'Saiful Islam',
    customerPhone: '01511778899',
    customerAddressBn: 'সাহেব বাজার, রাজশাহী',
    customerAddressEn: 'Shaheb Bazar, Rajshahi',
    items: [
      { productId: 'prod-3', titleBn: 'সহযাত্রী', titleEn: 'Sohojatri', qty: 2, unitPrice: 260, commission: 60 },
    ],
    deliveryCharge: 110,
    totalAmount: 630,
    advancePaid: 0,
    advanceMethod: '',
    advanceTrxId: '',
    advanceVerified: false,
    codDue: 630,
    totalCommission: 0,
    commissionStatus: 'pending',
    status: 'returned',
    consignmentId: 'DA-8831099',
    returnWarning: true,
    courierTimeline: [
      { status: 'Order Placed', time: '3 days ago', note: 'Submitted by Fatima Tuz Johra (Sunnah Book Shop)' },
      { status: 'Delivery Attempted', time: '2 days ago', note: 'Customer phone unreachable at Shaheb Bazar' },
      { status: 'Returned', time: 'Yesterday', note: 'Returned to merchant warehouse via Pathao' },
    ],
  },
  {
    id: 'ord-1006',
    orderNo: 'HU-1035',
    dateBn: '৪ দিন আগে',
    dateEn: '4 days ago',
    deliveryDateBn: '—',
    deliveryDateEn: '—',
    resellerNameBn: 'সাদমান সাকিব',
    resellerNameEn: 'Sadman Sakib',
    resellerPageNameBn: 'আলোর পথ প্রকাশন',
    resellerPageNameEn: 'Alor Poth Books',
    resellerPhone: '01611000004',
    resellerAvatar: avatarAlorPoth,
    customerNameBn: 'জাহিদুল হক',
    customerNameEn: 'Jahidul Haque',
    customerPhone: '01311990011',
    customerAddressBn: 'ধানমন্ডি ১৫, ঢাকা',
    customerAddressEn: 'Dhanmondi 15, Dhaka',
    items: [
      { productId: 'prod-2', titleBn: 'রমাদান প্ল্যানার', titleEn: 'Ramadan Planner', qty: 1, unitPrice: 290, commission: 40 },
    ],
    deliveryCharge: 60,
    totalAmount: 350,
    advancePaid: 0,
    advanceMethod: '',
    advanceTrxId: '',
    advanceVerified: false,
    codDue: 350,
    totalCommission: 0,
    commissionStatus: 'pending',
    status: 'cancelled',
    courierTimeline: [
      { status: 'Order Placed', time: '4 days ago', note: 'Submitted by Sadman Sakib (Alor Poth Books)' },
      { status: 'Cancelled', time: '4 days ago', note: 'Cancelled before courier handover' },
    ],
  },
];

export const PREVIEW_WALLET_REQUESTS: PreviewWalletRequest[] = [
  {
    id: 'wal-1',
    resellerNameBn: 'আব্দুল্লাহ আল মামুন',
    resellerNameEn: 'Abdullah Al Mamun',
    amount: 1200,
    method: 'bKash',
    accountNumber: '01711000001',
    status: 'pending',
    dateBn: 'আজ, ১১:০০ AM',
    dateEn: 'Today, 11:00 AM',
  },
  {
    id: 'wal-2',
    resellerNameBn: 'ফাতিমা তুজ জোহরা',
    resellerNameEn: 'Fatima Tuz Johra',
    amount: 2500,
    method: 'Nagad',
    accountNumber: '01811000002',
    trxId: 'NGD99012K',
    status: 'paid',
    dateBn: 'গতকাল',
    dateEn: 'Yesterday',
  },
];

export const PREVIEW_TEAM_SAMPLE: PreviewTeamMember[] = [
  {
    id: 'tm-1',
    nameBn: 'আব্দুল্লাহ আল মামুন',
    nameEn: 'Abdullah Al Mamun',
    phone: '01711000001',
    role: 'reseller',
    ordersCount: 24,
    earnedCommission: 3450,
    status: 'active',
  },
  {
    id: 'tm-2',
    nameBn: 'ফাতিমা তুজ জোহরা',
    nameEn: 'Fatima Tuz Johra',
    phone: '01811000002',
    role: 'reseller',
    ordersCount: 19,
    earnedCommission: 2800,
    status: 'active',
  },
  {
    id: 'tm-3',
    nameBn: 'তারেক রহমান (প্যাকেজিং)',
    nameEn: 'Tareq Rahman (Packaging)',
    phone: '01911000003',
    role: 'worker',
    ordersCount: 0,
    earnedCommission: 0,
    status: 'active',
  },
];
