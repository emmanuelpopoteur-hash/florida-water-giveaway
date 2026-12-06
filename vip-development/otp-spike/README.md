# VIP-070: Better Auth OTP spike

Candidate: stable patched Better Auth release with native D1 support (introduced in 1.5). Pin exact version and lockfile after dependency/security review. No external adapter required. Reference: https://better-auth.com/blog/1-5

Use local disposable D1 only, synthetic identities, no outbound delivery, no deployed routes, no production or CRM bindings. Generate and review schema before applying locally. Use a test-only delivery callback; never log actual customer codes. Disable public signup and password authentication. Existing VIP membership remains the authorization source; do not automatically link by unverified CRM contact. Require an approved identity mapping and active membership on every protected request.

Acceptance: known identity login, unknown identity generic response and no delivery, expiration, wrong-code limit, concurrent single-use consumption, resend invalidation, session revocation, disabled membership denial, no cross-member access. Verify native D1 behavior rather than assuming batch support guarantees OTP atomicity. Benchmark runtime and bundle size. Keep existing portal unchanged. VIP-064 identity tests remain pending. No real email/SMS until separate delivery configuration and approval.
