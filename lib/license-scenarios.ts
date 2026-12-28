// Original scenarios based on Road Traffic Act Enforcement Rule, annex 24 §2
// (ordinary licenses only) and annex 26. A null deduction means immediate failure.
type Example = {
  points: 5 | 7 | 10 | 15 | null
  ko: [string, string]
  en: [string, string]
}

export const examples: Record<'course' | 'road', Example[]> = {
  course: [
    {
      points: 10,
      ko: ['경사로에서 정지한 뒤 출발하다 차가 60cm 밀렸어요.', '50cm 이상 밀리면 10점 감점입니다. 1m 이상은 실격입니다. 출발 전에 발 위치와 브레이크 조작을 지도자와 연습하세요.'],
      en: ['The car rolled back 60 cm when I moved off after the hill stop.', 'Rollback of at least 50 cm costs 10 points. One metre or more ends the test. Rehearse brake control and foot placement with your instructor.'],
    },
    {
      points: null,
      ko: ['경사로에서 속도만 줄이고 정지하지 않은 채 지나갔어요.', '경사로 과제를 이행하지 않은 경우입니다. 정지 구역 안에서 완전히 멈추고 안내에 맞춰 출발하세요.'],
      en: ['I slowed on the hill but kept moving through the stopping zone.', 'Skipping the stop leaves a required task incomplete. Stop fully inside the marked zone and follow the instructions for moving off.'],
    },
    {
      points: 5,
      ko: ['정지 상태에서 지시받은 와이퍼를 작동하지 못했어요.', '기본 조작은 일부 항목을 무작위로 평가합니다. 와이퍼뿐 아니라 기어, 전조등과 방향지시등도 정차한 상태에서 익혀 두세요.'],
      en: ['While stopped, I could not turn on the wipers when instructed.', 'The examiner selects basic controls at random. Locate the wipers, gear selector, headlights and turn signals in a stationary test vehicle.'],
    },
    {
      points: null,
      ko: ['직각주차 칸에는 들어갔지만 확인선을 밟지 않고 나왔어요.', '주차 완료를 확인하는 선까지 도달하지 못하면 과제 미이행입니다. 바퀴가 닿으면 감점되는 옆 검지선과 구별하세요.'],
      en: ['I entered the parking bay but left without reaching the confirmation line.', 'The parking task is incomplete. Learn to distinguish the line that confirms your position from the side detection lines you must avoid.'],
    },
    {
      points: 10,
      ko: ['직각주차 확인선에 도달했지만 주차브레이크를 작동하지 않았어요.', '정지 위치만 맞춰서는 부족합니다. 주차브레이크 작동까지 연습하세요. 검지선 접촉과 지정 시간 120초 초과도 각각 감점 대상입니다.'],
      en: ['I reached the parking confirmation line but did not apply the parking brake.', 'Include the parking brake in your routine. Touching a detection line or exceeding the 120-second limit can also cost points.'],
    },
    {
      points: 10,
      ko: ['돌발등이 켜진 뒤 2초 안에 멈췄지만 4초 후에 비상등을 켰어요.', '시험에서는 돌발등이 켜지면 2초 안에 정지하고 정지 후 3초 안에 비상등을 켭니다. 다시 출발할 때는 끄세요.'],
      en: ['I stopped within two seconds of the hazard cue but waited four seconds to switch on the hazard lights.', 'In this test, stop within two seconds of the cue. Turn on the hazard lights within three seconds of stopping. Turn them off as you move off again.'],
    },
    {
      points: 15,
      ko: ['일반 주행 구간에서 바퀴 하나가 차선에 닿았어요. 연석에는 닿지 않았어요.', '차로 준수 항목입니다. 시선을 멀리 두고 차로 가운데를 유지하세요. 바퀴가 연석에 닿으면 실격입니다.'],
      en: ['A wheel touched a lane line on the ordinary driving section, clear of the curb.', 'This is a lane discipline deduction. Look ahead to stay centered. Touching the curb with a wheel ends the test.'],
    },
    {
      points: null,
      ko: ['신호교차로에서 정지할 때 앞 범퍼가 정지선을 넘었어요.', '장내 신호교차로에서는 앞 범퍼가 기준입니다. 앞바퀴가 선 뒤에 있어도 실격입니다. 운전석에서 보이는 정지 위치를 지도자와 확인하세요.'],
      en: ['At the signalized intersection, my front bumper crossed the stop line as I stopped.', 'The front bumper matters on this course, even if the tires are behind the line. Learn where the bumper sits from your driving position.'],
    },
  ],
  road: [
    {
      points: 7,
      ko: ['타기 전에도, 운전석에 앉은 뒤에도 차 주변을 확인하지 않았어요.', '승차 전에는 차 주위를 보고 승차 후에는 거울과 직접 눈으로 앞뒤와 좌우를 확인하세요. 시동을 걸기 전부터 평가를 준비합니다.'],
      en: ['I skipped the safety checks around the car both before and after getting in.', 'Walk around the vehicle first. From your seat, use the mirrors and look directly to check in front, behind and on both sides.'],
    },
    {
      points: 10,
      ko: ['주차브레이크를 풀지 않은 채 출발했어요.', '주차브레이크 표시와 해제 상태를 확인하세요. 출발 직전에 주변을 다시 확인하는 습관도 함께 들이세요.'],
      en: ['I moved off with the parking brake still engaged.', 'Check that the parking brake is released and check its indicator. Look around once more before moving.'],
    },
    {
      points: null,
      ko: ['어린이보호구역에서 표지에 적힌 최고속도를 시속 2km 넘겼어요.', '보호구역의 지정 최고속도 초과는 실격입니다. 구역 진입 전 표지를 보고 감속하세요. 노인·장애인 보호구역에도 적용됩니다.'],
      en: ['I drove 2 km/h above the posted limit in a school zone.', 'Exceeding the posted limit here ends the test. Read signs and slow down before entry. This also applies in designated zones for older people and people with disabilities.'],
    },
    {
      points: 10,
      ko: ['방향지시등은 켰지만 주변을 확인하지 않고 차로를 바꿨어요. 사고 위험은 발생하지 않았어요.', '방향지시등만으로는 안전 확인이 되지 않습니다. 거울로 뒤와 옆을 보고 사각지대도 직접 확인하세요. 안전한 간격이 없으면 기다리세요.'],
      en: ['I signaled but changed lanes without checking traffic. There was no immediate danger.', 'A signal does not establish that the lane is clear. Check the mirrors and blind spot and wait for a safe gap.'],
    },
    {
      points: 7,
      ko: ['차로 변경을 마치기 전에 방향지시등을 껐어요.', '일반도로 시험에서는 진로 변경 30m 전부터 신호를 보내고 변경이 끝날 때까지 유지한 뒤 끄세요.'],
      en: ['I turned off my signal before finishing a lane change.', 'On ordinary roads, start signaling 30 m before the maneuver. Keep signaling until the lane change is complete, then cancel.'],
    },
    {
      points: null,
      ko: ['횡단보도를 건너려는 보행자가 있는데도 멈추지 않고 지나갔어요.', '보행자 보호의무 위반입니다. 횡단 중이거나 건너려는 사람이 있으면 횡단보도 앞에서 일시정지하세요. 정지선이 있으면 그 앞에서 멈춥니다.'],
      en: ['I drove through a crosswalk without stopping for a pedestrian about to cross.', 'Failing to protect pedestrians ends the test. Stop before the crosswalk for people crossing or about to cross. Stop before the line if one is marked.'],
    },
    {
      points: 7,
      ko: ['녹색 신호에 출구가 막힌 교차로에 들어가 다른 차의 통행을 막았어요.', '신호가 녹색이어도 교차로 안에 갇힐 수 있다면 정지선 앞에서 기다리세요. 통과할 공간과 신호를 다시 확인한 뒤 진입하세요.'],
      en: ['The light was green, but the exit was blocked. I entered and obstructed cross traffic.', 'Wait behind the line when the intersection cannot be cleared. Check both the space ahead and the signal again before entering.'],
    },
    {
      points: null,
      ko: ['옆 차가 먼저 출발하는 것을 보고 적색 신호에 직진했어요.', '신호 위반은 실격입니다. 옆 차나 코스 안내에 의존하지 말고 본인 차로에 적용되는 신호를 확인하세요.'],
      en: ['I followed the car in the next lane straight ahead while my signal was red.', 'Running a red light ends the test. Check the signal for your lane even if nearby traffic moves or the route guidance says to go straight.'],
    },
  ],
}
