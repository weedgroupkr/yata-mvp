export type Notice = {
  id:string;day:string;starts:string;topic:string;status:'requested'|'confirmed'|'cancelled'|'completed'
  audience:'learner'|'teacher';delayed:boolean;assigned:boolean;soon:boolean
}
export const periods={any:'시간 무관',weekday_am:'평일 오전',weekday_pm:'평일 오후·저녁',weekend:'주말'}
export const privacyKinds={access:'개인정보 열람',erasure:'개인정보 삭제',closure:'회원 탈퇴'}
export const outcomes={retained:'분리 보관',processed:'처리 완료'}
export function dateTime(value:string) {
  return new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
}
export function describe(n:Notice) {
  if(n.status==='cancelled')return '예약이 취소됐습니다.'
  if(n.status==='completed')return '수업을 완료했습니다.'
  if(n.status==='confirmed')return n.soon?'24시간 안에 수업이 시작됩니다.':'예약이 확정됐습니다.'
  return (n.delayed?'확인 필요 · ':'')+(n.assigned?'차량 배정 완료 · 교관 확정 대기':'차량 임시 확보 · 학원 배차 대기')
}

type Timing={status:string;created_at?:string;lesson_date:string;start_time:string}
export function delayedRequest(b:Timing,now:number) {
  if(b.status!=='requested')return ''
  const start=Date.parse(b.lesson_date+'T'+b.start_time+'+09:00')
  if(start<=now)return '시작 시각 경과 · 요청 처리 필요'
  if(start-now<=2*3600000)return '수업 시작까지 2시간 이하 · 확인 필요'
  if(b.created_at && now-Date.parse(b.created_at)>=24*3600000)return '요청 후 24시간 경과 · 확인 필요'
  return ''
}
