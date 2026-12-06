// Server-side adapter only. Never expose the eligibility registry to members.
export function createCustomerVerifier(db){
 if(!db?.prepare)throw new Error('Private database required');
 return async function verifyCustomer(customerId,householdAuthorizationId){
  if(typeof customerId!=='string'||!customerId||customerId.length>128)return null;
  if(householdAuthorizationId!=null&&(typeof householdAuthorizationId!=='string'||!householdAuthorizationId||householdAuthorizationId.length>128))return null;
  const row=await db.prepare("SELECT e.crm_lead_id,e.household_key,e.display_name,e.phone,e.evidence_ref,e.verification_type FROM vip_customer_eligibility e JOIN crm_leads l ON l.id=e.crm_lead_id WHERE e.id=? AND e.revoked_at IS NULL AND ((e.verification_type='installation' AND ? IS NULL) OR (e.verification_type='authorized_household' AND e.household_authorization_id=?))").bind(customerId,householdAuthorizationId??null,householdAuthorizationId??null).first();
  if(!row)return null;
  return {eligible:true,crmLeadId:row.crm_lead_id,householdKey:row.household_key,displayName:row.display_name,phone:row.phone,evidenceRef:row.evidence_ref,verificationType:row.verification_type};
 };
}
// Release blockers: atomic recheck at provisioning, trusted registry writes,
// revocation cascade, and integration tests.
