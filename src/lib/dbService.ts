import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ActivityLog,
  PolicyConfig,
  UserProfile,
  UserRole,
  UserStatus,
  WorkerInvite,
} from '../types';
import { BOOTSTRAP_ADMIN_EMAIL, DEFAULT_POLICY, sanitizeDocId } from './utils';

export async function fetchResellerPolicy(): Promise<PolicyConfig> {
  const path = 'policies/reseller_terms';
  try {
    const snap = await getDoc(doc(db, 'policies', 'reseller_terms'));
    if (snap.exists()) {
      return snap.data() as PolicyConfig;
    }
    return {
      ...DEFAULT_POLICY,
      updatedBy: 'system',
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function seedDefaultPolicyIfMissing(adminUid: string): Promise<void> {
  const path = 'policies/reseller_terms';
  try {
    const ref = doc(db, 'policies', 'reseller_terms');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: 'reseller_terms',
        title: DEFAULT_POLICY.title,
        commissionRules: DEFAULT_POLICY.commissionRules,
        cancellationRules: DEFAULT_POLICY.cancellationRules,
        returnDeliveryRules: DEFAULT_POLICY.returnDeliveryRules,
        generalTerms: DEFAULT_POLICY.generalTerms,
        version: 1,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function findPendingWorkerInvite(email: string): Promise<WorkerInvite | null> {
  const path = 'workerInvites';
  try {
    const q = query(
      collection(db, path),
      where('email', '==', email.trim()),
      where('status', '==', 'pending'),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].data() as WorkerInvite;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserProfile(params: {
  uid: string;
  email: string;
  name: string;
  phone: string;
  whatsapp: string;
  facebookPageLink: string;
  gender: 'male' | 'female' | '';
  currentClass: string;
  currentAddress: string;
  policyAccepted: boolean;
  policyVersion: number;
  invite?: WorkerInvite | null;
}): Promise<UserProfile> {
  const isBootstrap = params.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
  const role: UserRole = isBootstrap
    ? 'admin'
    : params.invite
      ? 'worker'
      : 'reseller';

  const basePayload: Record<string, unknown> = {
    uid: params.uid,
    name: params.name.trim().slice(0, 120),
    email: params.email.trim().slice(0, 160),
    phone: params.phone.trim().slice(0, 20),
    whatsapp: params.whatsapp.trim().slice(0, 20),
    facebookPageLink: params.facebookPageLink.trim().slice(0, 300),
    gender: params.gender,
    currentClass: params.currentClass.trim().slice(0, 120),
    currentAddress: params.currentAddress.trim().slice(0, 300),
    role,
    status: 'active',
    policyAccepted: true,
    policyVersion: Math.max(1, params.policyVersion),
    policyAcceptedAt: serverTimestamp(),
    totalOrders: 0,
    totalCommission: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.invite) {
    basePayload.inviteId = params.invite.id;
  }

  const userRef = doc(db, 'users', params.uid);
  const logId = sanitizeDocId('log');
  const logRef = doc(db, 'activityLogs', logId);

  try {
    const batch = writeBatch(db);
    batch.set(userRef, basePayload);
    if (params.invite) {
      batch.update(doc(db, 'workerInvites', params.invite.id), {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(logRef, {
      id: logId,
      actorUid: params.uid,
      actorName: params.name.trim().slice(0, 120),
      actorRole: role,
      action: role === 'worker' ? 'worker_joined' : 'reseller_registered',
      targetType: 'user',
      targetId: params.uid,
      details:
        role === 'admin'
          ? 'প্রধান অ্যাডমিন অ্যাকাউন্ট সক্রিয় হয়েছে।'
          : role === 'worker'
            ? `আমন্ত্রণের মাধ্যমে ওয়ার্কার হিসেবে যুক্ত হয়েছেন (${params.email})।`
            : `নীতিমালা (সংস্করণ ${params.policyVersion}) মেনে রিসেলার নিবন্ধন সম্পন্ন করেছেন।`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    const freshSnap = await getDoc(userRef);
    return freshSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function updateOwnProfile(
  uid: string,
  role: UserRole,
  updates: {
    name: string;
    phone: string;
    whatsapp: string;
    facebookPageLink: string;
    gender: 'male' | 'female' | '';
    currentClass: string;
    currentAddress: string;
    policyVersion: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      name: updates.name.trim().slice(0, 120),
      phone: updates.phone.trim().slice(0, 20),
      whatsapp: updates.whatsapp.trim().slice(0, 20),
      facebookPageLink: updates.facebookPageLink.trim().slice(0, 300),
      gender: updates.gender,
      currentClass: updates.currentClass.trim().slice(0, 120),
      currentAddress: updates.currentAddress.trim().slice(0, 300),
      policyAccepted: true,
      policyVersion: updates.policyVersion,
      policyAcceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const logId = sanitizeDocId('log');
    batch.set(doc(db, 'activityLogs', logId), {
      id: logId,
      actorUid: uid,
      actorName: updates.name.trim().slice(0, 120),
      actorRole: role,
      action: 'profile_updated',
      targetType: 'user',
      targetId: uid,
      details: 'নিজস্ব প্রোফাইল ও যোগাযোগের তথ্য হালনাগাদ করেছেন।',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminFetchUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFetchWorkerInvites(): Promise<WorkerInvite[]> {
  const path = 'workerInvites';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WorkerInvite);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminCreateWorkerInvite(params: {
  adminUid: string;
  adminName: string;
  name: string;
  email: string;
  phone: string;
}): Promise<WorkerInvite> {
  const id = sanitizeDocId('inv');
  const payload = {
    id,
    email: params.email.trim().toLowerCase().slice(0, 160),
    name: params.name.trim().slice(0, 120),
    phone: params.phone.trim().slice(0, 20),
    role: 'worker' as const,
    status: 'pending' as const,
    createdBy: params.adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'workerInvites', id), payload);
    const logId = sanitizeDocId('log');
    batch.set(doc(db, 'activityLogs', logId), {
      id: logId,
      actorUid: params.adminUid,
      actorName: params.adminName,
      actorRole: 'admin',
      action: 'worker_invited',
      targetType: 'workerInvite',
      targetId: id,
      details: `নতুন ওয়ার্কার আমন্ত্রণ তৈরি করা হয়েছে: ${payload.name} (${payload.email})`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { ...payload, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workerInvites/${id}`);
  }
}

export async function adminRevokeWorkerInvite(params: {
  inviteId: string;
  adminUid: string;
  adminName: string;
  email: string;
}): Promise<void> {
  const path = `workerInvites/${params.inviteId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'workerInvites', params.inviteId), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
    const logId = sanitizeDocId('log');
    batch.set(doc(db, 'activityLogs', logId), {
      id: logId,
      actorUid: params.adminUid,
      actorName: params.adminName,
      actorRole: 'admin',
      action: 'worker_invite_revoked',
      targetType: 'workerInvite',
      targetId: params.inviteId,
      details: `ওয়ার্কার আমন্ত্রণ বাতিল করা হয়েছে (${params.email})।`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateUserRoleOrStatus(params: {
  targetUser: UserProfile;
  adminUid: string;
  adminName: string;
  newRole?: UserRole;
  newStatus?: UserStatus;
  reasonDetails: string;
}): Promise<void> {
  const path = `users/${params.targetUser.uid}`;
  try {
    const batch = writeBatch(db);
    const updateData: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (params.newRole) updateData.role = params.newRole;
    if (params.newStatus) updateData.status = params.newStatus;

    batch.update(doc(db, 'users', params.targetUser.uid), updateData);

    const logId = sanitizeDocId('log');
    batch.set(doc(db, 'activityLogs', logId), {
      id: logId,
      actorUid: params.adminUid,
      actorName: params.adminName,
      actorRole: 'admin',
      action: params.newStatus
        ? `user_status_${params.newStatus}`
        : `user_role_${params.newRole}`,
      targetType: 'user',
      targetId: params.targetUser.uid,
      details: params.reasonDetails.slice(0, 500),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdatePolicy(params: {
  adminUid: string;
  adminName: string;
  currentVersion: number;
  title: string;
  commissionRules: string;
  cancellationRules: string;
  returnDeliveryRules: string;
  generalTerms: string;
}): Promise<PolicyConfig> {
  const nextVersion = Math.max(1, params.currentVersion + 1);
  const path = 'policies/reseller_terms';
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'policies', 'reseller_terms'), {
      id: 'reseller_terms',
      title: params.title.trim().slice(0, 160),
      commissionRules: params.commissionRules.trim().slice(0, 2000),
      cancellationRules: params.cancellationRules.trim().slice(0, 2000),
      returnDeliveryRules: params.returnDeliveryRules.trim().slice(0, 2000),
      generalTerms: params.generalTerms.trim().slice(0, 3000),
      version: nextVersion,
      updatedBy: params.adminUid,
      updatedAt: serverTimestamp(),
    });
    const logId = sanitizeDocId('log');
    batch.set(doc(db, 'activityLogs', logId), {
      id: logId,
      actorUid: params.adminUid,
      actorName: params.adminName,
      actorRole: 'admin',
      action: 'policy_updated',
      targetType: 'policy',
      targetId: 'reseller_terms',
      details: `রিসেলার নীতিমালা সংস্করণ ${nextVersion}-এ হালনাগাদ করা হয়েছে।`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      id: 'reseller_terms',
      title: params.title.trim(),
      commissionRules: params.commissionRules.trim(),
      cancellationRules: params.cancellationRules.trim(),
      returnDeliveryRules: params.returnDeliveryRules.trim(),
      generalTerms: params.generalTerms.trim(),
      version: nextVersion,
      updatedBy: params.adminUid,
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminFetchActivityLogs(): Promise<ActivityLog[]> {
  const path = 'activityLogs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ActivityLog);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
