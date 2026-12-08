# Security Specification — Snap-to-Study AI

## 1. Data Invariants
- Every `users/{userId}` document belongs exclusively to `request.auth.uid == userId`, with verified email (`request.auth.token.email_verified == true`), and cannot be listed or read by any other user (PII isolation).
- Every `flashcard_decks/{deckId}` document must have `userId == request.auth.uid` on creation and cannot transfer ownership (`incoming().userId == existing().userId`) or forge `createdAt`.
- Every `flashcard_decks/{deckId}/cards/{cardId}` document must verify parent deck existence and ownership via `get(/databases/$(database)/documents/flashcard_decks/$(deckId))` on create/update/delete, and match `deckId == deckId` and `userId == request.auth.uid`.
- Every `study_sessions/{sessionId}` document must verify that `deckId` exists in `flashcard_decks` and belongs to `request.auth.uid`, preventing orphaned or cross-user session writes.
- All document IDs (`userId`, `deckId`, `cardId`, `sessionId`) are validated with `isValidId()` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`), and all strings/numbers enforce strict type and range bounds.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. Unauthenticated read on `/flashcard_decks/{deckId}` -> `PERMISSION_DENIED`
2. Cross-user `get` on `/users/{otherUid}` -> `PERMISSION_DENIED`
3. Unfiltered `list` on `/users` -> `PERMISSION_DENIED`
4. Cross-user `list` on `/flashcard_decks` without matching `userId == request.auth.uid` -> `PERMISSION_DENIED`
5. Shadow field injection (`{ ...validDeck, isAdmin: true }`) -> `PERMISSION_DENIED`
6. Ownership spoofing on create (`userId: "victim_uid"`) -> `PERMISSION_DENIED`
7. Client-forged `createdAt` timestamp instead of `request.time` -> `PERMISSION_DENIED`
8. Oversized ID poisoning (`deckId` > 128 chars or invalid chars) -> `PERMISSION_DENIED`
9. Oversized string payload (`question` > 600 chars or `sourceThumbnail` > 120000 chars) -> `PERMISSION_DENIED`
10. Invalid enum value (`difficulty: "Impossible"` or `reviewStatus: "hacked"`) -> `PERMISSION_DENIED`
11. Modifying immutable fields (`createdAt`, `userId`, `deckId`) during `update` -> `PERMISSION_DENIED`
12. Unverified email user attempting write (`email_verified == false`) -> `PERMISSION_DENIED`
