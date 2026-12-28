// Original single-answer exercises. IDs are persistent, retire rather than reuse them.
export const topics = {
  pedestrian: '횡단보도와 보행자',
  distance: '안전거리와 차로 변경',
  junction: '교차로와 앞지르기',
  daily: '승차와 정차 안전',
} as const
export type Topic = keyof typeof topics
export type Question = {
  id: string
  topic: Topic
  article: number
  rule: string
  prompt: string
  choices: [string, string, string]
  answer: number
  explanation: string
}
export const trafficLaw = (article: number) => 'https://www.law.go.kr/법령/도로교통법/제' + article + '조'

export const questions: Question[] = [
  {
    id: 'cross', topic: 'pedestrian', article: 27,
    rule: '횡단보도를 건너려는 사람도 보호 대상입니다.',
    prompt: '신호등 없는 횡단보도 앞에서 사람이 길을 건너려고 합니다. 정지선이 있다면 어떻게 할까요?',
    choices: ['횡단보도 바로 위에서 멈춘다', '정지선 앞에 일시정지한다', '보행자가 첫발을 내딛을 때까지 천천히 간다'],
    answer: 1,
    explanation: '횡단을 시작하기 전에도 건너려는 사람이 있으면 멈춰야 합니다. 정지선 앞에서 기다리고 보행자가 안전하게 건넌 뒤 출발하세요.',
  },
  {
    id: 'school', topic: 'pedestrian', article: 27,
    rule: '어린이 보호구역의 신호등 없는 횡단보도 앞에서는 항상 일시정지합니다.',
    prompt: '어린이 보호구역의 신호기 없는 횡단보도입니다. 주변에 사람이 보이지 않을 때의 행동은?',
    choices: ['먼저 완전히 멈추고 주변을 살핀다', '제한속도 이내로 그대로 간다', '등하교 시간이 지났다면 서행만 한다'],
    answer: 0,
    explanation: '이 장소에서는 보행자가 보이지 않아도 일단 멈춥니다. 주차된 차나 시설물에 가려진 어린이가 없는지도 살펴야 합니다.',
  },
  {
    id: 'cycle', topic: 'pedestrian', article: 27,
    rule: '자전거에서 내려 끌고 건너는 사람도 보행자로 보호합니다.',
    prompt: '자전거에서 내린 사람이 자전거를 끌고 횡단보도를 건너고 있습니다. 어떻게 해야 할까요?',
    choices: ['맞은편 차로로 피해 지나간다', '자전거가 있으므로 차가 먼저 지나간다', '횡단보도 앞에 멈춰 안전하게 건너도록 한다'],
    answer: 2,
    explanation: '자전거를 끌고 걷는 사람은 보행자에 포함됩니다. 정지선이 있으면 그 앞에 멈추고 횡단을 방해하지 마세요.',
  },
  {
    id: 'space', topic: 'distance', article: 19,
    rule: '앞차가 갑자기 멈춰도 충돌을 피할 수 있는 거리를 둡니다.',
    prompt: '같은 방향의 앞차를 따라가는 중입니다. 안전거리를 정할 때 가장 중요한 기준은?',
    choices: ['뒤차가 바짝 붙었는지', '앞차의 급정지에도 충돌을 피할 수 있는지', '주변 차들이 보통 얼마나 붙어 가는지'],
    answer: 1,
    explanation: '운전자가 반응하는 동안에도 차는 이동합니다. 속도와 노면 상태를 고려해 멈출 공간을 미리 남겨 두세요.',
  },
  {
    id: 'lane', topic: 'distance', article: 19,
    rule: '옆 차로의 정상적인 흐름을 방해할 우려가 있다면 진로를 바꾸지 않습니다.',
    prompt: '차로를 바꾸려고 방향지시등을 켰는데 옆 차로 뒤차가 빠르게 다가옵니다. 지금 들어가면 뒤차가 급히 제동해야 합니다.',
    choices: ['방향지시등을 켰으니 바로 진입한다', '차 앞부분부터 밀어 넣는다', '현재 차로를 유지하며 안전한 간격을 기다린다'],
    answer: 2,
    explanation: '방향지시등은 의사를 알리는 신호입니다. 뒤차의 정상적인 통행에 지장이 있으면 변경을 미루고 사각지대까지 다시 확인하세요.',
  },
  {
    id: 'brake', topic: 'distance', article: 19,
    rule: '위험 방지 등 불가피한 사유 없이 급제동하지 않습니다.',
    prompt: '뒤차가 너무 가까이 따라오지만 앞쪽에는 위험이 없습니다. 적절한 행동은?',
    choices: ['주변을 살피고 필요하면 안전한 곳에서 양보한다', '제동등을 보여 주려고 급제동한다', '뒤차와 거리를 벌리려고 제한속도를 넘긴다'],
    answer: 0,
    explanation: '뒤차에 경고할 목적으로 급제동하면 추돌 위험이 커집니다. 앞차와의 여유를 확보하고 예측 가능한 움직임을 유지하세요.',
  },
  {
    id: 'gridlock', topic: 'junction', article: 25,
    rule: '녹색 신호여도 교차로 안에 멈춰 다른 차량을 막게 된다면 진입하지 않습니다.',
    prompt: '직진 신호가 녹색입니다. 건너편 차로가 꽉 차 교차로 중앙에서 멈춰 다른 차를 막을 것 같습니다.',
    choices: ['정지선 앞에서 건너편 공간이 생길 때까지 기다린다', '녹색이니 앞차를 붙어서 따라간다', '교차로 안에 들어가 비상등을 켠다'],
    answer: 0,
    explanation: '진입하기 전에 교차로를 빠져나갈 공간까지 살핍니다. 공간이 생겨도 현재 신호를 다시 확인한 후 이동하세요.',
  },
  {
    id: 'tunnel', topic: 'junction', article: 22,
    rule: '교차로, 터널 안, 다리 위는 앞지르기 금지 장소입니다.',
    prompt: '터널에서 앞차가 느리게 갑니다. 옆 차로에 차가 없을 때 앞지르기는?',
    choices: ['옆 차로가 비면 할 수 있다', '경음기를 울린 뒤 할 수 있다', '터널 안에서는 하지 않는다'],
    answer: 2,
    explanation: '옆 차로가 비었는지와 별개로 터널 안에서는 앞지르기가 금지됩니다. 안전거리를 두고 통행하세요.',
  },
  {
    id: 'overtake', topic: 'junction', article: 22,
    rule: '위험을 피하려고 멈추거나 서행하는 차를 앞지르지 않습니다.',
    prompt: '앞차가 도로 위의 위험을 피하려고 갑자기 속도를 낮췄습니다. 뒤따르던 차의 행동은?',
    choices: ['반대 차로로 넘어가 재빨리 통과한다', '앞지르지 않고 감속하며 위험을 확인한다', '앞차가 완전히 정지하기 전에 앞지른다'],
    answer: 1,
    explanation: '앞차가 피하려는 위험이 내 시야에서는 가려질 수 있습니다. 위험을 막기 위해 멈추거나 서행하는 차를 앞지르면 안 됩니다.',
  },
  {
    id: 'belt', topic: 'daily', article: 50,
    rule: '일반 승용차에서는 뒷좌석을 포함해 모두 안전띠를 맵니다.',
    prompt: '성인 친구 두 명을 태우고 승용차로 가까운 마트에 갑니다. 안전띠 착용이 어려운 특별한 사정은 없습니다.',
    choices: ['운전자만 착용한다', '운전자와 조수석만 착용한다', '뒷좌석을 포함해 모두 착용하고 출발한다'],
    answer: 2,
    explanation: '이동 거리가 짧아도 운전자는 본인과 모든 좌석 동승자의 안전띠 착용을 확인해야 합니다.',
  },
  {
    id: 'phone', topic: 'daily', article: 49,
    rule: '운전 중 손에 든 휴대전화로 메시지를 확인하거나 입력하지 않습니다.',
    prompt: '차가 주행 중일 때 일상적인 채팅 알림이 왔습니다. 안전한 대처는?',
    choices: ['주차가 허용된 안전한 곳에 주차한 뒤 확인한다', '속도를 조금 낮추고 바로 답장을 쓴다', '직선 구간에서 휴대전화를 들어 읽는다'],
    answer: 0,
    explanation: '메시지를 확인하면 시선과 주의가 도로를 벗어납니다. 운전 중 휴대전화를 손으로 조작하지 말고 안전하게 주차한 뒤 사용하세요.',
  },
  {
    id: 'pickup', topic: 'daily', article: 32,
    rule: '횡단보도로부터 10m 이내에서는 원칙적으로 정차와 주차가 모두 금지됩니다.',
    prompt: '친구를 태우려 합니다. 횡단보도에서 5m 떨어진 곳에 승용차를 세워도 될까요? 별도 허용 표시는 없습니다.',
    choices: ['비상등을 켜면 된다', '정차가 허용되는 다른 장소로 간다', '1분 이내로 태우면 된다'],
    answer: 1,
    explanation: '횡단보도에서 10m 이내는 잠깐의 승하차도 원칙적으로 금지됩니다. 보행자와 운전자 모두의 시야를 확보해야 합니다.',
  },
]

export function updateMistakes(mistakes: string[], id: string, correct: boolean) {
  if (correct) return mistakes.filter(value => value !== id)
  return mistakes.includes(id) ? mistakes : [...mistakes, id]
}

export type Practice = { ids: string[]; index: number; picks: number[]; review: boolean }

// Only persist question IDs and the answers the learner actually selected.
export function readPractice(raw: string | null): Practice | null {
  if (!raw) return null
  try {
    const r: Practice = JSON.parse(raw)
    if (!Array.isArray(r?.ids) || !r.ids.length || r.ids.length > questions.length ||
      new Set(r.ids).size !== r.ids.length || typeof r.review !== 'boolean' ||
      !Number.isInteger(r.index) || r.index < 0 || r.index >= r.ids.length ||
      !Array.isArray(r.picks) || ![r.index, r.index + 1].includes(r.picks.length)) return null
    const list = r.ids.map(id => questions.find(q => q.id === id))
    if (list.includes(undefined) || r.picks.some((n,i) => !Number.isInteger(n) || !list[i]?.choices[n])) return null
    return r
  } catch { return null }
}
