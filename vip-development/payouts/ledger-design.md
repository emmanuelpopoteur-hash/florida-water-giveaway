# Payout ledger candidate
Status: design only; no migration or payment execution authorized.

Reuse the existing VIP reward as the source entitlement. Store amounts as integer USD cents. Do not duplicate entitlement balances in a second authoritative ledger.

## Proposed records
- payout_claim: unique claim ID, tenant, source reward ID, currency, requested amount, state, revision.
- payout_allocation: claim ID, allocation ID, amount, method, catalog product ID if applicable.
- payout_approval: claim ID, approved revision, actor, timestamp.
- payout_attempt: allocation ID, stable unique external ID, provider, environment, provider order ID, state.
- payout_event: unique event ID, attempt ID, timestamp, actor, event type; no credentials or raw recipient data.

## Invariants
- One active claim per entitlement; allocations sum exactly to the approved amount.
- Approval binds immutable allocation details and revision. Changes invalidate approval.
- Sandbox and production records and credentials are isolated.
- Reserve each allocation atomically before dispatch; concurrent requests cannot create another reservation.
- Reuse the same external ID after ambiguous responses; reconcile with provider before retry.
- Unknown outcome blocks manual replacement or alternative payout until reconciled.
- Manual Zelle and physical fulfillment use the same entitlement reservation.
- Partial donations are separate allocations, not extra rewards.
- No automatic payout on installation, claim submission or webhook.
- Authenticate webhooks, deduplicate events, reconcile against provider, never trust client state.

## Next gate
Review existing reward schema and provider contract, then implement and test a disposable local SQLite model. Test concurrent reservation, duplicate claim, changed approval, partial donation, ambiguous provider response and manual payout collision. No production migration, real recipients or provider calls.
