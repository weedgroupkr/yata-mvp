// KoROAD official channel, A through D in order, keyed by test center office.
// Keep only verified IDs. The video board can contain old uploads and malformed query strings.
const routeIds: Record<number, [string, string, string, string]> = {
  75: ['VKMmgEs_1u0', 'ryQm0EO3yos', 'XrkQcnkqOO0', 'mbZadT27hu8'], // 강남
  74: ['Sh2U14jRV3o', 'nJsrQJSpwfA', 'z5rWad5g0u0', '4Sd7eO41DlI'], // 도봉
  76: ['_2i6Yoo6oAw', 'p-hKO2k0YcE', 'g6Jq7bh_QgA', 'UF3gO9uAM1k'], // 강서
  73: ['NRIah4wZNyE', 'RIBPNRfDo50', 'paX4o9es5QA', '9CuJpnyleVE'], // 서부
  78: ['bGMZORw4WJo', '_EIxPVW2bkU', 'RPJTbbJmghI', 'wOMeCqPqCO4'], // 부산북부
  77: ['wzfFADdICdA', 'VZxi6KFtW1Y', 'HyIbGT2jFnE', '9Lom3PoiuKw'], // 부산남부
  79: ['6PgUPAaUrJw', 'i8hN9AV_T0I', 'vpvntoavZi0', 'tganJ_lmhek'], // 대구
  80: ['PzaYpgpgoJk', 'scMyRzROT7w', 'fEkeyes0jSc', 'DH5i4LuUv6g'], // 인천
  91: ['VN4cphQMklI', 'Qv6E3SygE8o', 'bQGHm9NVghQ', 'Vt1gzCh_1ds'], // 대전
  98: ['kTIBhaDgWC4', 'ezLn1As2YEA', 'FrHdqN1-xWM', 'F_mmobnG59k'], // 울산
  81: ['nAwEpUVyR6Y', '2aBI2UogmdU', '9H2pDhyxoAM', 'tywOEWQdCAU'], // 용인
  82: ['xTbQEfqOhpU', '8VK7ZmnWmwo', 'O992KJsML48', 'pmmwp0qbNqI'], // 안산
  83: ['RTBOrIsiziI', 'Y2qZTTs14QM', 'JIsGQ2i4dBk', 'tvNxkOqvff0'], // 의정부
  84: ['WgjZXa8jv2Y', 'ok0xp5i355I', 'iFj6aNKF2a4', 'XZGi_FKnr9E'], // 춘천
  85: ['pyUE4yxt5N4', 'bsMmZ4coETQ', 'ji5ArCd84Dc', 'uClIJnPtReY'], // 강릉
  86: ['pKG-k6zZn-o', '0sOmdAo49WQ', 'OwmfRM3iajQ', 'QE9yIMtW2pM'], // 원주
  87: ['NieVBE1o4S4', '5I84IbVtBP0', 'nQ-GzfRvxlA', 'EuxPQAekBCQ'], // 태백
  88: ['6xycIsVYf3k', '4YdGCk9l8pc', 'oklo052E5n4', 'oorr6LuYT8Y'], // 청주
  89: ['DotMhPqxKXs', 'ofb5czpi9Qk', 'N017HQTIYPg', '_XPtyOcJOhc'], // 충주
  90: ['bGtCJrLhDNc', '7HBdRZ9dpzM', 'yiVRu45sKaE', 'oAix-cWz5PY'], // 예산
  92: ['R5s3rbTSfkE', 'oHg72nRURq0', 'ojJl36VIOps', 'WFjVvYp0lJE'], // 전북
  93: ['ifx68tCaI5g', '4x2dkyT248w', '_DNBiCeGv00', 'FmPXDzLqXDo'], // 전남
  94: ['ItsGzLiB4-Q', '7cZ2QXWAoZU', 'OtAjDdkiSro', 'y736w7BLDsI'], // 광양
  95: ['-tUX1b9rcJA', 'IwMFBd-EajI', 'AR7CGEV_wRI', 'ncehEjpcYHc'], // 문경
  96: ['NsvS73qNUtc', 'o728Kk8Lt1c', 'G08EsBd4Zm0', 'KgBcUokYrac'], // 포항
  97: ['4sGDMMHyVQw', 'QCiWZjUnZDY', 'oFPcXliFBv0', 'KcuY2JY94QU'], // 마산
  99: ['vxAm4vMQ3Nw', 'af0nXWkrpQk', 'dSDT4qSs87U', 'xymnOe_MNL4'], // 제주
}

// Keep editing notes tied to the specific upload when a course video changes.
const videoNotes: Partial<Record<string, string>> = {
  xTbQEfqOhpU: '공단 원본은 약 9분 39초부터 끝까지 검은 화면입니다. ‘감사합니다’가 나오면 다른 코스를 선택해도 됩니다.',
}

// KoROAD’s office directory, test center notices (board 9) and route videos (board 27).
// Board IDs are not in the same order as the directory. Keep the address in Korean for local map searches.
export const testCenters = [
  { ko: '강남', en: 'Gangnam', address: '서울 강남구 테헤란로114길 23', region: 61, office: 75 },
  { ko: '도봉', en: 'Dobong', address: '서울 노원구 동일로 1449', region: 61, office: 74 },
  { ko: '강서', en: 'Gangseo', address: '서울 강서구 남부순환로 171', region: 61, office: 76 },
  { ko: '서부', en: 'Seobu', address: '서울 마포구 월드컵로42길 13', region: 61, office: 73 },
  { ko: '부산북부', en: 'Busan Bukbu', address: '부산 사상구 사상로367번길 35', region: 62, office: 78 },
  { ko: '부산남부', en: 'Busan Nambu', address: '부산 남구 용호로 16', region: 62, office: 77 },
  { ko: '대구', en: 'Daegu', address: '대구 북구 태암남로 38', region: 63, office: 79 },
  { ko: '인천', en: 'Incheon', address: '인천 남동구 아암대로 1247', region: 64, office: 80 },
  { ko: '대전', en: 'Daejeon', address: '대전 동구 산서로1660번길 90', region: 68, office: 91 },
  { ko: '울산', en: 'Ulsan', address: '울산 울주군 상북면 봉화로 342', region: 71, office: 98 },
  { ko: '용인', en: 'Yongin', address: '경기 용인시 기흥구 용구대로 2267', region: 65, office: 81 },
  { ko: '안산', en: 'Ansan', address: '경기 안산시 단원구 순환로 352', region: 65, office: 82 },
  { ko: '의정부', en: 'Uijeongbu', address: '경기 의정부시 금오로109번길 55', region: 65, office: 83 },
  { ko: '춘천', en: 'Chuncheon', address: '강원 춘천시 신북읍 신북로 247', region: 66, office: 84 },
  { ko: '강릉', en: 'Gangneung', address: '강원 강릉시 사천면 중앙서로 464', region: 66, office: 85 },
  { ko: '원주', en: 'Wonju', address: '강원 원주시 호저면 사제로 596', region: 66, office: 86 },
  { ko: '태백', en: 'Taebaek', address: '강원 태백시 수아밭길 166', region: 66, office: 87 },
  { ko: '청주', en: 'Cheongju', address: '충북 청주시 상당구 가덕면 교육원로 131-20', region: 67, office: 88 },
  { ko: '충주', en: 'Chungju', address: '충북 충주시 대가주1길 16', region: 67, office: 89 },
  { ko: '예산', en: 'Yesan', address: '충남 예산군 오가면 국사봉로 500', region: 67, office: 90 },
  { ko: '전북', en: 'Jeonbuk', address: '전북 전주시 덕진구 팔복로 359', region: 69, office: 92 },
  { ko: '전남', en: 'Jeonnam', address: '전남 나주시 내영산2길 49', region: 69, office: 93 },
  { ko: '광양', en: 'Gwangyang', address: '전남 광양시 광양읍 대학로11', region: 69, office: 94 },
  { ko: '문경', en: 'Mungyeong', address: '경북 문경시 신기공단1길 12', region: 70, office: 95 },
  { ko: '포항', en: 'Pohang', address: '경북 포항시 남구 오천읍 냉천로 656', region: 70, office: 96 },
  { ko: '마산', en: 'Masan', address: '경남 창원시 마산합포구 진동면 진북산업로 90-1', region: 70, office: 97 },
  { ko: '제주', en: 'Jeju', address: '제주 제주시 애월읍 평화로 2072', region: 72, office: 99 },
].map(center => ({
  ...center,
  id: center.en.toLowerCase().replace(' ', '-'),
  routes: routeIds[center.office].map((key, i) => ({
    letter: 'ABCD'[i],
    url: 'https://www.youtube.com/watch?v=' + key,
    note: videoNotes[key],
  })),
  offsiteExam: ['강릉', '태백', '문경', '광양', '충주', '춘천'].includes(center.ko),
  notices: 'https://www.koroad.or.kr/main/board/9/board_list.do?bcstIdx1=' + center.region + '&bcstIdx2=' + center.office,
  videos: 'https://www.koroad.or.kr/main/board/27/board_list.do?sc=BD.BD_TITLE&sv=' + encodeURIComponent(center.ko.replace('부산', '')),
}))

export const prepLinks = {
  health: 'https://www.safedriving.or.kr/dtGuide/selectDtGuide07.do?menuCd=MN-PO-1113',
  courseEnglish: 'https://www.safedriving.or.kr/enGuide/selectEnGuide07.do',
  roadEnglish: 'https://www.safedriving.or.kr/enGuide/selectEnGuide10.do',
  permitEnglish: 'https://www.safedriving.or.kr/enGuide/selectEnGuide08.do',
  crossings: 'https://www.law.go.kr/법령/도로교통법/제27조',
  offices: 'https://www.safedriving.or.kr/etGuide/selectEtGuide05.do?menuCd=MN-PO-1713',
  dates: 'https://www.safedriving.or.kr/drvLicnsExam/selectDrvLicnsExamSchedule.do?menuCd=MN-PO-1131',
  registration: 'https://www.safedriving.or.kr/drvLicnsExam/selectDrvLicnsExamTerms.do?menuCd=MN-PO-1132',
  writtenVisits: 'https://www.safedriving.or.kr/dtGuide/selectDtGuide02Pop.do',
  writtenEnglish: 'https://www.safedriving.or.kr/enGuide/selectEnGuide05.do?language=en',
  courseTable: 'https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110201&flSeq=161794607#page=2',
  roadTable: 'https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110201&flSeq=161794629',
  sign: 'https://www.law.go.kr/LSW/flDownload.do?flSeq=172204731',
  learner: 'https://www.safedriving.or.kr/dtGuide/selectDtGuide10.do?menuCd=MN-PO-1114',
  videos: 'https://www.koroad.or.kr/main/board/27/board_list.do',
}

export const stages = [
  { id: 'visit', ko: '첫 방문', en: 'First visit' },
  { id: 'written', ko: '필기', en: 'Written' },
  { id: 'course', ko: '장내기능', en: 'Skills' },
  { id: 'permit', ko: '주행연습', en: 'Practice' },
  { id: 'road', ko: '도로주행', en: 'Road test' },
] as const

export type Stage = typeof stages[number]['id']

export function readPrepLocation(hash: string) {
  const [key, ...rest] = hash.split('-')
  const stage = stages.find(item => item.id === key)?.id ?? 'visit'
  const center = testCenters.find(item => item.id === rest.join('-'))
  return { stage, center }
}

// Calendar days in Korea. This does not represent an available appointment.
export function retakeDate(value: string, stage: 'written' | 'course' | 'road'): string | null {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(value + 'T00:00:00Z')
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null
  date.setUTCDate(date.getUTCDate() + (stage === 'written' ? 1 : 3))
  return date.toISOString().slice(0, 10)
}
