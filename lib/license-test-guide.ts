import { sources } from './license'
import { prepLinks as links, type Stage } from './license-prep'

type Guide = {
  title: string
  summary: string
  steps: [string, string][]
  sources: [string, string][]
}

// These are study suggestions for first-time applicants. Legal thresholds refer
// to ordinary car licenses, not the large vehicle section at the top of annex 24.
export const materials: Record<'ko' | 'en', Record<Stage, Guide>> = {
  ko: {
    visit: {
      title: '첫 방문에 헛걸음 줄이기',
      summary: '만 18세 이상, 운전면허시험장에서 직접 응시하는 1·2종 보통 기준입니다. 전문학원 수강생은 교육 이수와 자체 검정 일정을 학원에 먼저 확인하세요.',
      steps: [
        ['교육 시간부터 정하기', '처음 면허를 딴다면 학과시험 전에 무료 교통안전교육 1시간을 이수하세요. 교육이 끝난 뒤 신체검사와 원서 접수 시간까지 남는지 확인하세요.'],
        ['신분증과 사진 챙기기', '인정되는 신분증 원본과 최근 6개월 안에 찍은 3.5 × 4.5cm 여권용 컬러사진 3매를 준비하세요. 최종 면허 발급용 사진 1매도 별도로 남겨 두세요.'],
        ['신체검사 장소 확인하기', '시험장 안에서 검사할 경우 보통면허는 7,000원입니다. 병원 비용은 다릅니다. 기존 건강검진 결과를 쓸 수 있는지 먼저 확인하면 중복 검사를 줄일 수 있어요.'],
        ['필기 접수 마감 확인하기', '평일에는 당일 현장 접수합니다. 공단 안내 시간은 09:00~17:00이며 12:00~13:00에는 시험을 중단합니다. 토요 특별시험은 시행 여부와 예약 조건을 공지에서 확인하세요.'],
      ],
      sources: [
        ['교육 일정 확인', sources.schedule], ['신체검사와 건강검진 인정', links.health],
        ['준비물·수수료', sources.papers], ['평일·토요 접수 구분', links.writtenVisits],
      ],
    },
    written: {
      title: '같은 문제를 또 틀리지 않으려면',
      summary: '40문항을 40분 안에 풉니다. 합격선은 1종 보통 70점, 2종 보통 60점입니다. 아래는 야타가 권하는 복습 순서입니다.',
      steps: [
        ['처음엔 시간을 재지 않기', '필기 핵심 요약을 읽고 문제은행에서 10문제씩 풀어 보세요. 틀린 문제는 오답 보기를 하나 골라 왜 위험한지 내 말로 설명해 보세요.'],
        ['사진과 영상은 위험부터 찾기', '신호와 표지, 보행자, 주차된 차에 가려진 곳을 먼저 찾으세요. 영상이 끝나면 위험이 처음 보인 순간과 그때 해야 할 행동을 짚어 보세요.'],
        ['40분 모의고사로 점검하기', '응시할 종별을 고른 뒤 모의고사를 끝까지 풀어 보세요. 제출 전 미응답과 두 개를 골라야 하는 문제를 확인하세요. 다음 공부는 오답부터 시작합니다.'],
        ['시험이 끝나면 원서 보관하기', '첫 응시일부터 1년 안에 필기를 통과해야 합니다. 합격하면 도장이 찍힌 원서를 보관하세요. 음성·수어 시험이 필요한 경우 대상과 접수 마감이 다르므로 사전에 문의하세요.'],
      ],
      sources: [
        ['필기 핵심 요약', '/license/written'], ['문제은행·모의고사', '/license/bank'],
        ['공단 최신 문제은행과 접근성 자료', sources.editions], ['시험 언어와 지원 안내', sources.written],
      ],
    },
    course: {
      title: '장내기능에서 놓치기 쉬운 순간',
      summary: '100점 중 80점 이상이 필요합니다. 실격 사유가 있으면 점수와 관계없이 종료됩니다. 필기 합격일부터 1년 안에 통과하세요.',
      steps: [
        ['탑승과 기본 조작', '안전띠를 처음부터 끝까지 착용하세요. 정차 상태에서 기어, 전조등, 방향지시등, 와이퍼 위치를 익히고 지시받은 조작만 합니다. 출발과 종료 시 방향지시등도 확인하세요.'],
        ['경사로와 돌발 신호', '경사로는 정지 구역에 완전히 멈춘 후 출발합니다. 30초 초과 또는 1m 이상 밀림은 실격입니다. 돌발등이 켜지면 2초 안에 정지하고, 멈춘 뒤 3초 안에 비상등을 켭니다. 재출발할 때는 끄세요.'],
        ['직각주차와 교차로', '직각주차는 120초 안에 확인선 도달과 주차브레이크 작동을 포함해 마칩니다. 신호교차로에서는 정지할 때 앞 범퍼가 정지선을 넘지 않도록 하세요. 연석에 바퀴가 닿으면 실격입니다.'],
        ['가속 구간과 마무리', '지정된 가속 구간에서만 안내에 따라 시속 20km를 넘기고 구간 안에서 감속하세요. 다른 구간에서는 시속 20km를 넘지 마세요. 변속 조작은 시험 차량과 안내에 맞춰 연습하세요.'],
      ],
      sources: [
        ['공단 기능시험 안내 영상·실격 기준', sources.course],
        ['기능 채점표 · 별표 24 제2호 (PDF 2~4쪽)', links.courseTable],
      ],
    },
    permit: {
      title: '도로에 나가기 전 네 가지 확인',
      summary: '필기와 기능을 모두 통과한 뒤 연습면허를 먼저 발급받으세요. 준비가 하나라도 불확실하면 도로 연습을 미루고 시험장에 확인하세요.',
      steps: [
        ['발급일과 유효기간', '연습면허는 발급일부터 1년간 유효합니다. 면허에 표시된 기한과 허용된 차종·변속기 조건을 확인하세요. 기능 합격만으로 도로에서 연습할 수는 없습니다.'],
        ['동승 지도자', '혼자 운전할 수 없습니다. 연습할 차를 운전할 수 있는 면허를 받은 지 2년이 지났고 그 면허가 정지 중이 아닌 사람이 동승해 지도해야 합니다.'],
        ['앞뒤 주행연습 표지', '가로 30cm, 세로 11cm의 청색 바탕에 노란 글씨입니다. 운전석 기준 앞유리 오른쪽 아래와 뒷유리 중앙 위에 붙이세요. 1종 보통 연습면허의 뒤쪽은 적재함 중앙이 기준이므로 적재함이 없는 차량은 시험장에 확인하세요.'],
        ['차량과 보험', '보험사에 연습운전자의 연령·운전자 범위와 해당 차량의 보장 여부를 확인하세요. 주행연습 목적으로만 운전하고 영업용 운행이나 일상 이동에 사용하지 마세요.'],
      ],
      sources: [
        ['연습면허 발급 안내', links.learner], ['동승·연습 의무 제55조', sources.permit],
        ['표지 규격과 위치 · 별표 21 (PDF)', links.sign], ['유효기간 제81조', sources.validity],
      ],
    },
    road: {
      title: '코스 영상으로 도로주행 준비하기',
      summary: '100점 중 70점 이상이 필요하며 실격 사유가 없어야 합니다. 연습면허 기한이 지나면 필기와 기능을 다시 치러야 합니다.',
      steps: [
        ['코스마다 세 곳 표시하기', '선택한 시험장의 코스 영상을 보면서 속도 제한이 바뀌는 지점, 횡단보도, 미리 차로를 정해야 하는 교차로를 찾아보세요. 영상 촬영 후 바뀐 구간은 공지를 확인하세요.'],
        ['타기 전부터 안전 확인', '차 주변을 먼저 살피고, 앉은 뒤 거울과 시선으로 앞뒤와 양옆을 확인하세요. 문 닫힘, 안전띠 착용, 주차브레이크 해제를 점검하고 안전할 때 출발하세요.'],
        ['차로 변경을 말로 예행연습', '일반도로에서 변경 30m 전부터 신호를 보내고 거울과 사각지대를 확인하세요. 안전한 간격이 생기면 이동하고 변경이 끝나면 신호를 끕니다. 길을 잘못 들어도 무리하게 끼어들지 마세요.'],
        ['신호와 보행자 먼저 보기', '보행자 보호의무 위반, 보호구역 지정 최고속도 초과, 신호 위반은 실격 사유입니다. 녹색 신호여도 출구가 막혀 있으면 정지선 앞에서 기다리세요.'],
      ],
      sources: [
        ['공단 도로주행 영상·실격 기준', sources.road], ['도로주행 채점표 · 별표 26 (PDF)', links.roadTable],
        ['보행자 보호 제27조', links.crossings],
      ],
    },
  },
  en: {
    visit: {
      title: 'Plan your first visit',
      summary: 'For first-time Class 1 and Class 2 ordinary applicants aged 18 or older at a Korean test center. Accredited schools may handle training and some tests separately.',
      steps: [
        ['Start with safety education', 'Book the free one-hour class before the written test. Allow time afterward for the physical check and application. Ask your driving school which requirements you have already met.'],
        ['Bring original ID and photos', 'Foreign residents should bring their passport and residence card. Confirm acceptable documents if your status differs. Bring three recent 3.5 × 4.5 cm color passport photos taken within six months. Save another for the final card.'],
        ['Check the clinic', 'A physical check at a test center costs ₩7,000 for ordinary licenses. Some centers have no clinic. Ask whether an existing checkup is accepted before paying a hospital.'],
        ['Allow time for registration', 'Weekday registration is on site from 09:00 to 17:00. Testing pauses from noon to 13:00. Check local notices for changes and special Saturday sessions, which may require booking.'],
      ],
      sources: [
        ['Safety class schedule (Korean)', sources.schedule], ['Physical check (Korean)', links.health],
        ['Documents and fees (Korean)', sources.papers], ['Saturday rules (Korean)', links.writtenVisits],
      ],
    },
    written: {
      title: 'Study with the official English bank',
      summary: 'For 40 questions in 40 minutes, the pass score is 70 for Class 1 and 60 for Class 2. Ask for English when you register.',
      steps: [
        ['Start with ten questions', 'Hide the answer key in the English PDF. For each question, check whether you need one answer or two. Explain why an incorrect choice could put someone at risk.'],
        ['Review the pictures and videos', 'Identify signals, signs, pedestrians and areas hidden by parked vehicles. Match video numbers with the official video board. Replay each scene to find the first sign of danger.'],
        ['Check your timing', 'Pick 40 questions across the formats and set a 40-minute timer. Review missed items with the PDF page finder. This study exercise does not reproduce the official mix of questions.'],
        ['Keep your application', 'Pass within a year of your first attempt. Keep the stamped application after the test. For accessible test formats, confirm availability, language and earlier cutoffs with your center.'],
      ],
      sources: [
        ['English PDF and page finder', '/en/license/written'], ['Official video board (Korean)', sources.video],
        ['KoROAD written test', links.writtenEnglish], ['Accessible formats (Korean)', sources.written],
      ],
    },
    course: {
      title: 'Rehearse the closed-course test',
      summary: 'Pass within one year of passing the written test. You need at least 80 out of 100 with no disqualifying mistake. Ask for English voice and screen instructions.',
      steps: [
        ['Before moving', 'Keep your seat belt on throughout. While stationary, locate the gear selector, lights, turn signals and wipers. Follow the instructions. Remember the signals at the start and finish.'],
        ['Hill stop and hazard cue', 'Stop fully in the marked zone. Taking more than 30 seconds to clear it or rolling back a metre or more ends the test. At the hazard cue, stop within two seconds. Turn on the hazard lights within three seconds of stopping and turn them off when moving again.'],
        ['Parking and signals', 'Complete reverse bay parking within 120 seconds, reaching the confirmation line and applying the parking brake. Keep the front bumper behind the stop line when stopping at the intersection. Avoid all curb contact.'],
        ['Acceleration section', 'Only exceed 20 km/h in the marked acceleration section as instructed. Slow down inside the section. Practice gear changes for your test vehicle with an instructor.'],
      ],
      sources: [
        ['KoROAD skills test', links.courseEnglish], ['Instructions and English video (Korean page)', sources.course],
        ['Official scoring, annex 24 (Korean PDF, pp. 2–4)', links.courseTable],
      ],
    },
    permit: {
      title: 'Before driving on public roads',
      summary: 'Obtain a learner’s permit after passing both the written and closed-course tests. Resolve any uncertainty with your center before driving.',
      steps: [
        ['Permit and vehicle', 'A learner’s permit lasts up to one year from issue. Check the end date and vehicle or transmission restrictions printed on your permit. Passing the skills test alone does not authorize road practice.'],
        ['Qualified supervisor', 'Never practice alone. Your supervisor must ride with you, hold a valid license for the vehicle for at least two years and have no current suspension.'],
        ['Two learner signs', 'Use the official blue signs with yellow Korean lettering, 30 × 11 cm. Put one at the lower right of the windshield from the driver’s seat and one at the top center of the rear window. For a Class 1 ordinary permit the rear sign goes at the center of the cargo bed. Ask your center if the vehicle has no bed.'],
        ['Insurance and purpose', 'Have the insurer confirm that the learner and the vehicle are covered. Drive only for instructed practice. Avoid personal errands and commercial use.'],
      ],
      sources: [
        ['KoROAD learner’s permit', links.permitEnglish], ['Supervision rules (Korean)', sources.permit],
        ['Sign dimensions and placement (Korean PDF)', links.sign], ['Validity, article 81 (Korean)', sources.validity],
      ],
    },
    road: {
      title: 'Make the most of route videos',
      summary: 'You need 70 out of 100 or more and no disqualifying mistake. Pass before your learner’s permit expires or you will need to repeat both earlier tests. Ask about English voice guidance.',
      steps: [
        ['Mark three places on each route', 'Watch for new speed limits, crosswalks and junctions where lane choice matters. Check notices for any route changes since filming. Follow current signs and signals.'],
        ['Start before you get in', 'Check around the car, then check the view in every direction using mirrors and direct observation. Check doors, seat belt and parking brake release before moving off safely.'],
        ['Talk through a lane change', 'On ordinary roads, start signaling 30 m before the maneuver. Check mirrors and blind spots, move only into a safe gap and cancel the signal afterward. If you miss a turn, stay safe and follow examiner instructions.'],
        ['Check crossings and the exit', 'Failure to protect pedestrians, exceeding a posted school-zone limit or violating a signal can end the test. Wait before the line if the exit is blocked, even on green.'],
      ],
      sources: [
        ['KoROAD road test', links.roadEnglish], ['Road test video (Korean)', sources.road],
        ['Official scoring, annex 26 (Korean PDF)', links.roadTable], ['Pedestrian protection (Korean)', links.crossings],
      ],
    },
  },
}
