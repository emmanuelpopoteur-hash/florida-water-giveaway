-- Separate login identity from contact information. No automatic verification.
CREATE TABLE vip_login_identities (
 kind TEXT NOT NULL CHECK(kind IN ('phone','email')),
 normalized_value TEXT NOT NULL,
 member_id TEXT NOT NULL REFERENCES vip_members(id),
 verified_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(kind,normalized_value),
 UNIQUE(member_id,kind),
 CHECK(kind <> 'phone' OR (length(normalized_value)=12 AND substr(normalized_value,1,2)='+1' AND substr(normalized_value,3) NOT GLOB '*[^0-9]*' AND substr(normalized_value,3,1) BETWEEN '2' AND '9' AND substr(normalized_value,6,1) BETWEEN '2' AND '9'))
);
-- Populate only after verified ownership; never infer verification from CRM contact data.
