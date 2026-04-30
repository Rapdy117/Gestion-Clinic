# Security Specification for Gestion Clinic

## Data Invariants
1. A Patient must have a firstName, lastName and gender.
2. A StockMouvement MUST have a medicamentId, type (IN/OUT), and quantity > 0.
3. A Consultation must be linked to an existing Patient.
4. Prices of Acts in a Consultation are snapshots and must not change after completion.

## The Dirty Dozen Payloads (Targeting PERMISSION_DENIED)

1. **Anonymous Write**: Attempt to create a patient without being authenticated.
2. **Invalid ID Poisoning**: Attempt to create a patient with a 2MB string as ID.
3. **Identity Spoofing**: User A attempts to delete a patient record created by the system/admin if roles were implemented (here we assume all authenticated staff can manage patients).
4. **Stock Injection**: Attempt to create a StockMouvement with a negative quantity.
5. **Role Escalation**: Attempt to set `isAdmin: true` on a user profile (system-only field).
6. **Orphaned Consultation**: Create a consultation for a non-existent `patientId`.
7. **Future Dating**: Create a consultation with a date in the year 3000.
8. **PII Leak**: Authenticated user attempts to read all fields of all users if private data exists (implementing split collection logic).
9. **Bulk Delete**: Attempt to delete the entire `medicaments` collection.
10. **Shadow Update**: Update a patient record with a field `verified: true` which is not in the schema.
11. **Price Manipulation**: Update a completed consultation's `snapshots` to lower the price.
12. **Mouvement Without Med**: Create a stock mouvement with a missing `medicamentId`.

## Test Runner (Logic Verification)
The test suite will verify that all above payloads return `PERMISSION_DENIED`.
