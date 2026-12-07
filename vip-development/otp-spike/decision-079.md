# VIP-079 decision

Miniflare candidate audits failed: runs 47737077907 (4 high), 47737221584 (5 high), 47737442978 (4 high). Functional OTP tests never ran. Better Auth standalone smoke run 47736131220 passed its high-severity audit threshold and imports.

Stop Miniflare version retries. Preserve failed evidence and audit gates. Evaluate native Workers runtime with a dedicated disposable D1 database, synthetic identities, no outbound delivery, no public routes, no CRM bindings and no production changes. Review bundle dependencies and execution mechanism before provisioning. Do not deploy vulnerable simulator dependencies or disable audit checks. Confirm free-tier capacity before creating resources. Test OTP replay, concurrent consumption, expiry, limits and membership authorization before release.
