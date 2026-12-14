export type UserRole = 'admin' | 'worker' | 'reseller';
export type UserStatus = 'active' | 'blocked' | 'removed';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  facebookPageLink?: string;
  gender?: 'male' | 'female' | '';
  currentClass?: string;
  currentAddress?: string;
  role: UserRole;
  status: UserStatus;
  policyAccepted: boolean;
  policyVersion: number;
  policyAcceptedAt?: unknown;
  inviteId?: string;
  totalOrders: number;
  totalCommission: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkerInvite {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: 'worker';
  status: 'pending' | 'accepted' | 'revoked';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PolicyConfig {
  id: string;
  title: string;
  commissionRules: string;
  cancellationRules: string;
  returnDeliveryRules: string;
  generalTerms?: string;
  version: number;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
}
