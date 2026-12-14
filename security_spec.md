# Security Specification — হালাল উপার্জন (ধাপ ১ ও ২)

## ১. Data Invariants
1. কোনো সাধারণ ব্যবহারকারী নিজেকে `admin` বা `worker` রোল দিতে পারবে না; সেলফ-রেজিস্ট্রেশনে রোল অবশ্যই `reseller` হতে হবে এবং `policyAccepted == true` থাকতে হবে।
2. `worker` অ্যাকাউন্ট শুধু `admin` কর্তৃক তৈরি `workerInvites` (ভেরিফায়েড ইমেইল ম্যাচসহ) বা অ্যাডমিনের সরাসরি রোল পরিবর্তনের মাধ্যমেই হতে পারবে।
3. কোনো ব্যবহারকারীর `status` যদি `blocked` বা `removed` হয়, তবে সে নিজের প্রোফাইল ছাড়া কোনো ডাটা পড়তে বা লিখতে পারবে না (তাৎক্ষণিক সেশন বাতিল)।
4. ব্যবহারকারীর ব্যক্তিগত তথ্য (PII: `email`, `phone`, `whatsapp`, `currentAddress`) অন্য কোনো রিসেলার বা ওয়ার্কার দেখতে পারবে না—শুধুমাত্র মালিক নিজে অথবা অ্যাডমিন।
5. `users` ডকুমেন্ট হার্ড ডিলিট করা যাবে না (`allow delete: if false`); শুধুমাত্র `status: 'removed'` দ্বারা সফট ডিলিট করা হবে।
6. নীতিমালা (`policies`), পুরোনো ডাটা মাইগ্রেশন (`migrationBatches`), এবং পূর্ণ অ্যাক্টিভিটি লগ (`activityLogs` পড়া) শুধুমাত্র অ্যাডমিনের জন্য সংরক্ষিত।
7. প্রতিটি ডকুমেন্টের `createdAt` এবং `updatedAt` অবশ্যই সার্ভার টাইমস্ট্যাম্প (`request.time`) হতে হবে এবং `uid` / `createdAt` পরিবর্তনের অযোগ্য।

## ২. Dirty Dozen Adversarial Payloads
1. **Self-Admin Escalation**: `POST /users/{uid}` with `role: 'admin'` by non-bootstrap email -> `PERMISSION_DENIED`.
2. **Self-Worker Escalation**: `POST /users/{uid}` with `role: 'worker'` without matching pending `workerInvites` -> `PERMISSION_DENIED`.
3. **Unverified Email Spoofing**: `POST /users/{uid}` with admin email but `email_verified: false` -> `PERMISSION_DENIED`.
4. **Shadow Ghost Field Injection**: `POST /users/{uid}` including unexpected field `isVerified: true` -> `PERMISSION_DENIED`.
5. **Policy Consent Bypass**: `POST /users/{uid}` as reseller with `policyAccepted: false` -> `PERMISSION_DENIED`.
6. **Blocked User Write**: `PATCH /users/{uid}` when `existing().status == 'blocked'` -> `PERMISSION_DENIED`.
7. **PII Cross-User Read**: `GET /users/{otherUid}` or `LIST /users` by a reseller -> `PERMISSION_DENIED`.
8. **Hard Delete Attempt**: `DELETE /users/{uid}` even by admin -> `PERMISSION_DENIED`.
9. **Reseller Editing Own Role**: `PATCH /users/{uid}` changing `role` from `'reseller'` to `'admin'` -> `PERMISSION_DENIED`.
10. **Non-Admin Policy Tampering**: `PATCH /policies/reseller_terms` by reseller or worker -> `PERMISSION_DENIED`.
11. **Non-Admin Migration Read/Write**: `LIST /migrationBatches` or `POST /migrationBatches/{id}` by worker -> `PERMISSION_DENIED`.
12. **ID Poisoning**: `GET /users/<1500-char string>` or `POST /activityLogs/bad$id` -> `PERMISSION_DENIED`.
