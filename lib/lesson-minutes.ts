export function teachingMinutes(reserved: number): number {
  return Math.floor(reserved * 50 / 60)
}

export function formatMinutes(total: number) {
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  if (hours === 0) return minutes + '분'
  return hours + '시간' + (minutes ? ' ' + minutes + '분' : '')
}

export function validMinutes(input: string, reserved: number): boolean {
  const n = Number(input)
  return /^\d+$/.test(input) && Number.isSafeInteger(n) && n > 0 && n <= reserved
}
