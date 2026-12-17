export const lessonTypes = [
  ['장롱면허', '다시 운전대를 잡는 실전 연수', '🪪'],
  ['초보운전', '기본 조작부터 도심 주행까지', '🚦'],
  ['주차', '평행·후진·지하주차 연습', '🅿️'],
  ['차선변경', '차선 진입과 주변 차량 판단 연습', '↔️'],
  ['고속도로', '합류·차선변경·장거리 주행', '🛣️'],
  ['야간운전', '야간 시야와 도심 주행', '🌙'],
] as const

export function interestTopic(value?: string) {
  return lessonTypes.find(([topic]) => topic === value)?.[0] ?? ''
}

// A search such as 주차 can match several specific lessons. Only a unique
// match may be preselected for the learner when they start a request.
export function matchingSpecialties(specialties: string[] | null, purpose: string): string[] {
  if (!purpose || !specialties?.length) return []
  if (specialties.includes(purpose)) return [purpose]
  return specialties.filter(item => item && (item.includes(purpose) || purpose.includes(item)))
}
