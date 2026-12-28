// Korea, ordinary class 1 and 2, first-time test center applicants.
// Recheck dates, fees and thresholds against the linked notices before each update.
export const checkedOn = '2026. 12. 28.'
export const bankEffective = '2026. 11. 30.'
const portal = 'https://www.safedriving.or.kr/'
const guide = portal + 'dtGuide/selectDtGuide'
const bank = portal + 'subExamBoard/selectSubExamBoard'

export const sources = {
  order: guide + '01.do?menuCd=MN-PO-1111',
  papers: guide + '17.do?menuCode=MN-PO-1117',
  education: guide + '06.do?menuCd=MN-PO-1113',
  schedule: portal + 'applyTfcSftEdu/selectApplyTfcSftEduSchedule.do?menuCd=MN-PO-1121',
  category: guide + '16.do?menuCd=MN-PO-1116',
  written: guide + '08.do?menuCd=MN-PO-1114',
  subjects: 'https://www.easylaw.go.kr/CSP/CnpClsMain.laf?csmSeq=668&ccfNo=2&cciNo=2&cnpClsNo=1',
  course: guide + '09.do?menuCd=MN-PO-1115',
  road: guide + '11.do',
  korean: bank + 'Kor.do?bbscttSn=1955&menuCd=MN-PO-1151',
  editions: bank + 'KorList.do?menuCd=MN-PO-1151',
  koreanPdf: 'https://www.koroad.or.kr/file/FileDown.do?atchFileId=FID00143753&fileSn=0',
  data: 'https://www.data.go.kr/data/15054986/fileData.do',
  video: bank + 'MovieList.do',
  translations: bank + 'EngList.do',
  options: 'https://www.easylaw.go.kr/CSP/csp1/lifeLawDetail/getLifeLawDetail.do?csmfldSeq=668&itrfldNo=2&itritmNo=2&itrrlNo=1',
  permit: 'https://www.law.go.kr/법령/도로교통법시행규칙/제55조',
  validity: 'https://www.law.go.kr/법령/도로교통법/제81조',
} as const

export const categories = {
  second: { title: '2종 보통', passing: 60, seats: 10 },
  first: { title: '1종 보통', passing: 70, seats: 15 },
} as const
export type Category = keyof typeof categories
export const writtenExam = { count: 40, minutes: 40, maxScore: 100 } as const

export const steps = [
  {
    id: 'safety', title: '응시 전 교통안전교육', fee: 0, hint: '학과시험 전 1시간',
    detail: '시험장과 교육 일정을 먼저 고르세요. 처음 면허를 따는 경우 학과시험 전에 시청각 교육을 받습니다. 전문학원에 다닌다면 학원에서 이수하는 교육과 면제 여부를 먼저 확인하세요.',
    bring: '본인 확인이 가능한 신분증',
    source: sources.schedule, link: '교육 일정 확인',
  },
  {
    id: 'health', title: '신체검사와 응시원서 준비', fee: 7000, hint: '시험장 내 검사 기준',
    detail: '신체검사실이 없는 시험장도 있습니다. 방문 전에 검사 가능 여부와 기존 건강검진 결과를 활용할 수 있는지 확인하세요. 병원 검사 비용은 다를 수 있습니다.',
    bring: '신분증, 최근 6개월 이내 촬영한 3.5 × 4.5cm 여권용 컬러사진 3매',
    source: sources.papers, link: '검사 장소와 준비물',
  },
  {
    id: 'written', title: '학과시험(필기)', fee: 10000, hint: '객관식',
    detail: '응시원서를 접수하고 컴퓨터로 문제를 풉니다. 결과는 시험 직후 확인할 수 있습니다. 최초 응시일부터 1년 안에 학과시험에 합격해야 합니다. 합격 표시가 있는 원서를 보관하세요.',
    bring: '신체검사 확인이 끝난 응시원서, 신분증, 앞 단계에서 준비한 사진 3매',
    source: sources.written, link: '학과시험 응시 안내',
  },
  {
    id: 'course', title: '장내기능시험', fee: 25000, hint: '80점 이상 합격',
    detail: '학과 합격일로부터 1년 안에 기능시험에 합격하세요. 운전 장치 조작, 경사로, 직각 주차와 신호교차로 등을 평가합니다. 안전띠 미착용 등 실격 사유도 확인하세요.',
    bring: '응시원서와 신분증',
    source: sources.course, link: '기능시험 코스와 실격 기준',
  },
  {
    id: 'permit', title: '연습면허 발급', fee: 4000, hint: '유효기간 1년',
    detail: '학과와 기능에 합격하면 연습면허를 발급받으세요. 도로 연습은 혼자 할 수 없습니다. 해당 차를 운전할 수 있는 면허를 받은 지 2년이 지났고 면허가 정지 중이 아닌 사람의 동승 지도를 받아야 합니다. 규정에 맞는 주행연습 표지를 붙이고 연습 목적에만 사용하세요.',
    bring: '응시원서와 신분증. 연습 전 차량 사용 조건과 보험 적용 범위도 확인하세요.',
    source: sources.permit, link: '도로 연습 준수사항',
  },
  {
    id: 'road', title: '도로주행시험', fee: 30000, hint: '70점 이상 합격',
    detail: '연습면허 유효기간 안에 시험을 치르세요. 시험장 코스 중 하나를 추첨해 실제 도로에서 신호 준수, 안전거리, 보행자 보호 등을 평가합니다. 기능과 도로주행은 각각 불합격한 날로부터 3일이 지나야 다시 응시할 수 있습니다.',
    bring: '연습면허가 부착된 응시원서와 신분증',
    source: sources.road, link: '도로주행 평가 항목',
  },
  {
    id: 'issue', title: '운전면허증 발급', fee: 10000, hint: '일반 면허증 기준',
    detail: '최종 합격 후 시험장 발급 창구에서 면허증을 신청합니다. 본인이 수령하고 이름, 면허 종류, 운전 조건을 확인하세요. 모바일 IC 면허증을 선택하면 발급 수수료가 달라집니다.',
    bring: '합격한 응시원서, 신분증, 최근 6개월 이내 촬영한 3.5 × 4.5cm 컬러사진 1매',
    source: sources.papers, link: '발급 방법과 사진 규격',
  },
] as const

export const totalFee = steps.reduce((sum, step) => sum + step.fee, 0)
export const mobileIssueFee = 15000
export const mobileTotal = totalFee - steps.find(step => step.id === 'issue')!.fee + mobileIssueFee
export const won = (value: number) => value ? value.toLocaleString('ko-KR') + '원' : '무료'
