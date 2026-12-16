# Security Specification — PointLedger Firestore Rules

## 1. Data Invariants
1. **Zero Plaintext PII**: Plaintext email addresses are never stored in Firestore. Accounts use a deterministic SHA-256 `emailHash` (64 hex chars) as identity key and store only `name`, `department`, and `joinedBoardIds`.
2. **Public Board Readability**: Visitors with a board link can view `boards/{boardId}` and its `metrics`, `members`, and `entries` without logging in, with explicit `resource.data` filtering on `list` queries.
3. **Teammate Isolation vs. Score Admin (`hello@rkhrm.com`)**:
   - Regular teammates can only create and update score entries targeting their own member record (`memberId == 'member-' + submittedByAccountId` and `lastEditedByAccountId == existing().submittedByAccountId`).
   - Only the designated Score Admin account (`hello@rkhrm.com`, deterministic `accountId == 'acct-03e7a334817970f5dbb6893ef12e665e'`, regardless of display name) can create or update score entries for other teammates.
4. **Strict Schema & Bounds**: Every write validates exact required/allowed keys (`hasAll` + `hasOnly`), string `.size()` bounds, numeric point/multiplier bounds (`-10000 <= basePoints <= 10000`, `0 < multiplier <= 100`), bounded arrays (`joinedBoardIds.size() <= 20`), and ID regex `^[a-zA-Z0-9_\-]+$`.
5. **Referential Integrity (Master Gate)**: Subcollection writes under `/boards/{boardId}` require `boards/{boardId}` to exist with `status == 'active'`. Score entries require the target `memberId` to exist in `/boards/{boardId}/members/{memberId}`.
6. **Temporal Integrity**: `createdAt == request.time` on create and immutable on update; `updatedAt == request.time` on create and update.
7. **Board Cleanup**: Scoreboards and their subcollections (`metrics`, `members`, `entries`) require valid IDs (`^[a-zA-Z0-9_\-]+$`) for deletion so admins can delete old or newly created boards cleanly.
