export type Terms = {
  name:string; address:string; public_phone:string; business_number:string; refund_policy:string
  mou_signed_on:string | null; expires_on:string | null; registration_checked:boolean; insurance_checked:boolean
}
export function activationIssues(a:Terms, today:string) {
  const issues: { field:keyof Terms; label:string }[] = []
  const text = (field:'name'|'address'|'public_phone'|'business_number'|'refund_policy',label:string)=>{
    if (!a[field]?.trim()) issues.push({field,label})
  }
  text('name','학원명')
  text('address','학원 주소')
  text('public_phone','고객용 전화번호')
  text('business_number','사업자등록번호')
  if (!a.mou_signed_on) issues.push({field:'mou_signed_on',label:'MOU 체결일'})
  else if (a.mou_signed_on>today) issues.push({field:'mou_signed_on',label:'미래 체결일 확인'})
  if (a.expires_on && (a.expires_on<today || (a.mou_signed_on && a.expires_on<a.mou_signed_on))) {
    issues.push({field:'expires_on',label:'계약 종료일 확인'})
  }
  text('refund_policy','취소·환불 안내')
  if (!a.registration_checked) issues.push({field:'registration_checked',label:'등록·교육 자격 확인'})
  if (!a.insurance_checked) issues.push({field:'insurance_checked',label:'차량·보험 확인'})
  return issues
}

export type PublishedTime = { instructor_id:string; lesson_date:string; start_time:string }
export function eligibleTimes<T extends PublishedTime>(rows:T[], ids:string[], terms:Terms) {
  const selected = new Set(ids)
  return rows.filter(slot=>selected.has(slot.instructor_id) &&
    !!terms.mou_signed_on && slot.lesson_date>=terms.mou_signed_on &&
    (!terms.expires_on || slot.lesson_date<=terms.expires_on))
    .sort((a,b)=>(a.lesson_date+a.start_time).localeCompare(b.lesson_date+b.start_time))
}
