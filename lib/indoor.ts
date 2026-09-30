export type IndoorProgram = {id:string;academy_id:string;academy_name:string;address:string;public_phone:string;refund_policy:string;title:string;description:string;duration_minutes:number;price:number;review_count:number;rating:number|null}
export type IndoorBooking = {id:string;lesson_date:string;start_time:string;duration_minutes:number;amount:number;program_title:string;academy_name:string;address:string;public_phone:string;refund_policy:string;contact_phone:string;status:'requested'|'confirmed'|'completed'|'cancelled';cancellation_requested:boolean;resolution_note:string;review_rating:number|null;review_comment:string|null}
export const indoorStatus = {requested:'지점 확인 중',confirmed:'예약 확정',completed:'이용 완료',cancelled:'취소'}
export function indoorError(message:string){
 if(message.includes('ACADEMY_UNAVAILABLE')||message.includes('PROGRAM_UNAVAILABLE'))return '현재 예약을 받지 않는 지점·프로그램이거나 계약 기간을 지난 일정입니다. 목록을 새로고침해주세요.'
 if(message.includes('duplicate')||message.includes('23505'))return '같은 프로그램·시간의 예약 요청이 이미 있습니다. 내 실내 예약을 확인해주세요.'
 if(message.includes('PROGRAM_CHANGED'))return '프로그램 가격 또는 이용 시간이 변경되었습니다. 창을 닫고 목록을 새로고침한 뒤 확인해주세요.'
 if(message.includes('REQUEST_LIMIT'))return '진행 중인 요청이 많습니다. 내 실내 예약을 확인한 후 다시 요청해주세요.'
 if(message.includes('COMPLETION_NOT_ALLOWED'))return '이용 시간이 끝나고 취소 요청이 해결된 예약만 완료할 수 있습니다.'
 if(message.includes('INVALID_REQUEST')||message.includes('PAST_SLOT'))return '연락처와 희망 일정을 확인해주세요. 앞으로 90일 이내의 시간을 선택할 수 있습니다.'
 if(message.includes('NOTE_REQUIRED'))return '고객에게 안내할 거절·취소 사유를 2자 이상 입력해주세요.'
 return '처리 결과를 확인하지 못했습니다. 새로고침하여 현재 상태를 확인한 뒤 다시 시도해주세요.'
}
