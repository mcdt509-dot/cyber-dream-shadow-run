# Security Specification: CYBER-DREAM: SHADOW RUN

## Data Invariants
- A Character must belong to a valid Player Profile.
- A DungeonRun must be associated with the user's own character.
- Users can only read/write their own Profile and Characters.
- System-generated fields like `level` (in stats) or `credits` should theoretically be validated, but for this prototype, we'll focus on ownership.

## The Dirty Dozen Payloads (Rejection Tests)
1. **Identity Theft**: Attempting to create a profile with a different `userId`.
2. **Class Spoofing**: Setting a character class that doesn't exist.
3. **Credit Injection**: Trying to update `credits` directly without a "transaction" helper (though for now we check against ownership).
4. **Foreign Character Access**: Trying to read someone else's character stats.
5. **Dungeon Seed Tampering**: Attempting to modify a seed of an active run.
6. **Stat Overload**: Injecting ridiculously high numbers into equipment stats.
7. **Ghost Files**: Adding fields like `isAdmin: true` to a profile.
8. **Orphaned Character**: Creating a character for a profile that doesn't exist.
9. **Time Warp**: Manually setting `updatedAt` to the future.
10. **ID Poisoning**: Using a 2KB string as a character ID.
11. **Multi-Classing**: Setting an array of classes when only one is allowed.
12. **Negative Currency**: Setting `credits` to -1000000.

## Rules Draft
I will implement standard ownership rules with validation helpers.
