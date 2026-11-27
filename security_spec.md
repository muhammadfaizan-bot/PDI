# Security Specification: LAAM Interactive Return Guide

## 1. Data Invariants

1. **Admin-Only Mutations**: Only verified, authorized admins (bootstrapped admin `muhammad.faizan@laam.pk` with `email_verified == true` or an entry in `/admins/{uid}` with `email_verified == true`) can create, update, or delete `steps`, update `guideSettings/main`, or view `draft` steps.
2. **Public Read Isolation**: Unauthenticated or non-admin visitors can ONLY read `steps` whose `status == 'published'` and the public configuration document `/guideSettings/main`. Draft steps and `/admins` records are strictly unreadable by non-admins.
3. **Strict Schema & Size Boundaries**: Every string, integer, and optional field is strictly type-checked and length-bounded (`screenshotUrl <= 750000` chars, `title <= 160` chars, `description <= 3000` chars). Ghost/shadow fields are rejected via `hasOnly`.
4. **Immutable Ownership & Server Timestamps**: `createdBy` and `createdAt` on `steps` are immutable after creation; `createdAt` and `updatedAt` must match `request.time`.
5. **Path Variable Hardening**: All document IDs (`stepId`, `settingId`, `adminId`) must satisfy `^[a-zA-Z0-9_\-]+$` and length `<= 128`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unauthenticated Step Creation**: Anonymous/unauthenticated user attempts `create` on `/steps/step_1` -> `PERMISSION_DENIED`.
2. **Non-Admin Authenticated Write**: Verified regular user (`customer@example.com`) attempts `create` or `update` on `/steps/step_1` -> `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: User with `email: "muhammad.faizan@laam.pk"` and `email_verified: false` attempts `create` on `/steps/step_1` -> `PERMISSION_DENIED`.
4. **Self-Assigned Admin Escalation**: Non-admin user attempts `create` on `/admins/{ownUid}` -> `PERMISSION_DENIED`.
5. **Public Draft Step Read (`get`)**: Public visitor attempts `get` on `/steps/draft_step` where `status == 'draft'` -> `PERMISSION_DENIED`.
6. **Public Draft Step Scrape (`list`)**: Public visitor runs unconstrained `list` on `/steps` without filtering `status == 'published'` -> `PERMISSION_DENIED`.
7. **Shadow / Ghost Field Injection**: Admin attempts `create` on `/steps/step_1` with an extra undeclared field `isFeatured: true` -> `PERMISSION_DENIED`.
8. **CreatedBy Spoofing**: Admin attempts `create` on `/steps/step_1` with `createdBy: "another_uid"` -> `PERMISSION_DENIED`.
9. **Immutable Field Tampering**: Admin attempts `update` on `/steps/step_1` modifying `createdAt` or `createdBy` -> `PERMISSION_DENIED`.
10. **Client-Side Timestamp Forgery**: Admin attempts `create` on `/steps/step_1` with a forged past `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
11. **Oversized Payload / ID Poisoning**: Admin attempts `create` on `/steps/invalid$id!with*badchars` or `title` > 160 chars -> `PERMISSION_DENIED`.
12. **GuideSettings Non-Main Doc Creation**: Admin attempts `create` on `/guideSettings/arbitrary` (not `main`) or `delete` on `/guideSettings/main` -> `PERMISSION_DENIED`.
