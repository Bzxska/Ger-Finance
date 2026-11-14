# Security Specification — Obsidian Finance

## 1. Data Invariants
1. **Strict Multi-User Isolation**: Every document in `/users/{userId}` and its subcollections (`accounts`, `categories`, `transactions`, `budgets`) can only be read or written by the authenticated, email-verified user whose `request.auth.uid == userId` and `data.uid == request.auth.uid`.
2. **Master Gate Integrity**: Subcollection writes require the parent `/users/{userId}` document to exist (or be created atomically in the same batch via `existsAfter`).
3. **Positive Transaction Amounts**: Every `Transaction` must have `amount > 0` and finite numeric bounds, and `type` in `['expense', 'income', 'transfer']`.
4. **Atomic Balance Sync**: Creating, updating, or deleting a `Transaction` must atomically include a write to the referenced `accountId` (and `toAccountId` for transfers) with `updatedAt == request.time`, verified via `existsAfter` and `getAfter`.
5. **Relational Integrity**: Every `Transaction` must reference an existing `accountId` (and distinct existing `toAccountId` for transfers, or existing `categoryId` for income/expense). Every `Budget` must reference an existing `categoryId` and have `limit > 0`.
6. **Immutable Ownership & Creation Timestamps**: `uid` and `createdAt` can never change on update; `createdAt` and `updatedAt` must equal `request.time`.
7. **Shadow Field & Resource Exhaustion Prevention**: `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, `isValidId()` on all document IDs, and strict `.size()` limits on every string field.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-Tenant Read/Write**: User B attempts to read or write `/users/userA/transactions/tx1`. Expected: `PERMISSION_DENIED`.
2. **UID Spoofing**: User A creates an account at `/users/userA/accounts/acc1` with `uid: "userB"`. Expected: `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creates a transaction. Expected: `PERMISSION_DENIED`.
4. **Zero or Negative Transaction Amount**: User A creates a transaction with `amount: 0` or `amount: -50`. Expected: `PERMISSION_DENIED`.
5. **Shadow Field Injection**: User A creates a budget with an extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
6. **ID Poisoning (1.5KB Document ID)**: User A creates a category with ID `'a'.repeat(1500)`. Expected: `PERMISSION_DENIED`.
7. **Orphaned Transaction (Missing Account)**: User A creates a transaction referencing a non-existent `accountId: "ghost_acc"`. Expected: `PERMISSION_DENIED`.
8. **Self-Transfer Loophole**: User A creates a `transfer` transaction where `accountId == toAccountId`. Expected: `PERMISSION_DENIED`.
9. **Desynced Transaction Write (No Account Update)**: User A creates a transaction without updating the referenced account in the same atomic batch/transaction (`updatedAt != request.time`). Expected: `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: User A updates a transaction attempting to alter `createdAt` or `uid`. Expected: `PERMISSION_DENIED`.
11. **Backdated Server Timestamp**: User A creates an account with a client-forged `createdAt` timestamp instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
12. **Blanket User List Scraping**: User A attempts `list` on `/users` collection to enumerate other users. Expected: `PERMISSION_DENIED`.
