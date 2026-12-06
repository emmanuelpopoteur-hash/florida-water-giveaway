# VIP account activation

- Existing verified customers only; no public signup.
- Administrator selects a verified customer and sends a single-use welcome link through an independently verified contact channel.
- CRM contact information alone is not proof of ownership. Bind a normalized login identity only after ownership verification.
- Customer chooses a password using a password-manager-compatible form. Never send passwords through messaging.
- Atomically consume activation token, bind unique verified identity and activate account. Conflicts must fail without partial activation.
- Recovery requires independently verified delivery, single-use expiring token and revocation of existing sessions after password reset.
- Generic login and recovery responses, rate limiting by account and IP, no raw token or password logging.
- Benchmark password hashing on target runtime before enabling; do not weaken hashing to meet runtime limits.
- Persistent sessions require explicit opt-in, bounded expiration and server-side revocation.
- Release gates: identity constraints, ownership verification, replay/concurrency, session isolation, recovery, runtime and mobile end-to-end tests. VIP-064 remains unvalidated. No production deployment or real customer onboarding before gates pass.
