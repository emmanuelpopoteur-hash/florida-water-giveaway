# VIP-001 access policy
Status: mandatory design contract; not yet enforced in deployed software.

- No public member registration. Only an authenticated, authorized administrator may create a membership after verifying an existing customer or authorized household member.
- A CRM lead or a won status alone is not proof of installation or customer eligibility. Record verification evidence and administrator identity privately.
- Public referral links may accept prospective leads but must never grant member access or expose member data.
- The public landing page may describe the program; product catalog, rewards, referrals and shipment details require an active member session.
- Every member query must derive member identity from the server-validated session, never a client-supplied member ID.
- Invitations must be random, hashed at rest, expiring, revocable and atomically consumed once. Activation must not create an unapproved member.
- Disabled members and revoked or expired sessions must be rejected on every protected request.
- Household authorization and referral ownership must be checked to prevent duplicate rewards.
- Never commit personal records, credentials or invitation tokens to this public repository.
- No production rollout until staging tests cover anonymous access, cross-member access, admin authorization, expired/replayed invitations, revoked sessions, rate limits and duplicate attribution.
- Existing public VIP preview must not expose the private catalog at production release.
