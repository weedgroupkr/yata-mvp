import { categories, writtenExam } from './license'

// Public Korean ordinary, large and special vehicle exam bank. IDs match the PDF.
export const edition = '20261130'
export const bankPath = '/bank/' + edition + '/'
export const moviePath = (id: number) => bankPath + 'mobile-v1/' + id + '.mp4'
export const bankSize = 1136
export const bankStorage = 'yata:bank:' + edition
export const types = ['문장형', '사진형', '일러스트형', '안전표지형', '동영상형'] as const
export type Kind = typeof types[number]
export type Figure = { file: string; width: number; height: number }
export type Item = {
  id: number; page: number; prompt: string; choices: string[]; answers: number[]
  explanation: string; context?: string[]; figure?: Figure; notes?: Figure[]
  table?: { caption: string; headers: string[]; rows: string[][] }
  video?: { post: number; file: string; part: number; format: 'MP4' | 'WMV' }
}
export function kind(id: number): Kind {
  if (id <= 680 || id > 1000) return types[0]
  if (id <= 780) return types[1]
  if (id <= 865) return types[2]
  if (id <= 965) return types[3]
  return types[4]
}

// The printed bank directs readers to a separate website. Here the film is inline.
export function promptText(q: Item) {
  return q.video ? q.prompt.replace(/\s*\(홈페이지\s*참조\)\s*/, ' ').trim() : q.prompt
}

// Practice layouts, not official per-format quotas. Both share one scoring key.
export const photoCounts = [6, 7] as const
export type PhotoCount = typeof photoCounts[number]
export const visualCount = 13
const formats = [
  { type: types[0], answers: 1, count: 17, points: 2 },
  { type: types[0], answers: 2, count: 4, points: 3 },
  { type: types[1], answers: 2, count: (photos: PhotoCount) => photos, points: 3 },
  { type: types[2], answers: 2, count: (photos: PhotoCount) => visualCount - photos, points: 3 },
  { type: types[3], answers: '1~2', count: 5, points: 2 },
  { type: types[4], answers: 1, count: 1, points: 5 },
] as const
export function examPlan(photos: PhotoCount) {
  return formats.map(format => ({
    format, count: typeof format.count === 'number' ? format.count : format.count(photos),
  }))
}

export function rule(q: Item) {
  const type = kind(q.id)
  // The PDF marks #931 as a two-answer sign. Both sign formats are worth 2 in YATA.
  return formats.find(s => s.type === type &&
    q.answers.length === (s.type === types[3] ? (q.id === 931 ? 2 : 1) : s.answers))
}

// YATA editorial tags for the 20261130 edition, not official per-item labels.
// Review the IDs on each bank update. Keep shared traffic rules in both classes.
const vehicleCare = new Set([
  39, 40, 41, 42, 43, 44, 45, 46, 47, 49,
  50, 51, 52, 54, 55, 57, 79, 419, 422, 446,
  448, 466, 467, 469, 475, 492, 494, 590, 591, 592,
  593, 594, 595, 596, 597, 598, 599, 601, 602, 603,
  604, 605, 606, 607, 608, 609, 610, 751, 907, 1009,
  1010, 1012, 1118, 1119,
])
// The published combined bank does not specify an ordinary-license exclusion list.
export const careWeights = [2, 3] as const
export function mockSubject(id: number) {
  return vehicleCare.has(id) ? 'care' : 'traffic'
}

export function validateBank(items: Item[]) {
  if (!Array.isArray(items) || items.length !== bankSize ||
    items.some((q,i) => q?.id !== i + 1 || !q.prompt || !Array.isArray(q.choices) ||
      !Number.isInteger(q.page) || q.page < 1 || q.page > 382 ||
      q.choices.length !== (q.id >= 681 && q.id <= 865 ? 5 : 4) ||
      q.choices.some(c => typeof c !== 'string' || !c.trim()) ||
      !Array.isArray(q.answers) || ![1,2].includes(q.answers.length) || !rule(q) ||
      new Set(q.answers).size !== q.answers.length ||
      typeof q.explanation !== 'string' || (!q.explanation.trim() && q.id !== 964) ||
      (q.notes?.length ?? 0) !== ([434,461,964].includes(q.id) ? 1 : q.id === 982 ? 2 : 0) ||
      (q.id === 921 && (!q.table?.caption || q.table.headers.length !== 3 || q.table.rows.length !== 5 ||
        q.table.rows.some(row => row.length !== 3 || row.some(cell => !cell.trim())))) ||
      q.answers.some(a => !Number.isInteger(a) || !q.choices[a - 1]))) {
    throw Error('Unexpected question bank')
  }
  return items
}

export function sample<T>(input: T[], count: number) {
  const pool = input.slice()
  for (let i = 0; i < Math.min(pool.length, count); i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i))
    const swap = pool[i]
    pool[i] = pool[j]
    pool[j] = swap
  }
  return pool.slice(0, count)
}

export function makeExam(items: Item[], photos: PhotoCount = photoCounts[0]) {
  // Reserve two questions worth five points, then fill the remaining slots
  // within each format. Shuffle the reserved questions into their sections.
  const care = items.filter(q => mockSubject(q.id) === 'care')
  const reserved = careWeights.map(points => {
    const [q] = sample(care.filter(item => rule(item)?.points === points), 1)
    if (!q) throw Error('Missing vehicle-care questions')
    return q
  })
  const traffic = items.filter(q => mockSubject(q.id) === 'traffic')
  return examPlan(photos).flatMap(({ format, count }) => {
    const chosen = reserved.filter(q => rule(q) === format)
    const others = sample(traffic.filter(q => rule(q) === format), count - chosen.length)
    const section = [...chosen, ...others]
    if (section.length !== count) throw Error('Incomplete exam section')
    return sample(section, count).map(q => q.id)
  })
}

// Infer the layout from the questions so legacy rounds need no migration.
export function examPhotos(ids: number[]): PhotoCount {
  const count = ids.filter(id => kind(id) === types[1]).length
  return photoCounts.find(n => n === count) ?? photoCounts[0]
}

// A learner without WMV playback can take a different five-point video question.
export function replaceMovie(items: Item[], r: Round): Round {
  const id = r.ids[r.index]
  const current = items[id - 1]
  if (r.done || !r.deadline || current?.video?.format !== 'WMV' || r.selections[id]?.length) return r
  const [next] = sample(items.filter(q => q.video?.format === 'MP4' && !r.ids.includes(q.id)), 1)
  if (!next) return r
  const selections = { ...r.selections }
  delete selections[id]
  return { ...r, ids: r.ids.map(n => n === id ? next.id : n), selections }
}

export function isAnswered(q: Item, r: Round) {
  return r.selections[q.id]?.length === q.answers.length
}

export function choose(current: number[], number: number, limit: number) {
  if (current.includes(number)) return current.filter(i => i !== number)
  if (limit === 1) return [number]
  return current.length < limit ? [...current, number] : current
}

export function matches(q: Item, choices: number[] = []) {
  return choices.length === q.answers.length && q.answers.every(n => choices.includes(n))
}

export type Round = {
  ids: number[]
  index: number
  selections: Record<number, number[]>
  checked: number[]
  deadline: number | null
  target: number
  done: boolean
  timedOut?: boolean
}
export type Progress = {
  last: Record<number, boolean>
  saved: number[]
  round: Round | null
  scores: { score: number; target: number }[]
}
export const emptyProgress: Progress = { last: {}, saved: [], round: null, scores: [] }

export function readProgress(raw: string | null, items: Item[]): Progress {
  if (!raw) return emptyProgress
  const value = JSON.parse(raw)
  const validId = (id: number) => Number.isInteger(id) && id >= 1 && id <= items.length
  const ids = (v: number[]) => Array.isArray(v) && v.every(validId) && new Set(v).size === v.length
  const validTarget = (v: number) => v === categories.second.passing || v === categories.first.passing
  const last: Record<number, boolean> = {}
  for (const item of items) {
    const status = value?.last?.[item.id]
    if (typeof status === 'boolean') last[item.id] = status
  }
  const saved = ids(value?.saved) ? value.saved : []
  const scores = Array.isArray(value?.scores) ? value.scores.filter((v: Progress['scores'][number]) =>
    Number.isInteger(v?.score) && v.score >= 0 && v.score <= writtenExam.maxScore && validTarget(v.target)).slice(-5) : []
  const r: Round = value?.round
  let round: Round | null = null
  if (r && ids(r.ids) && r.ids.length > 0 && r.ids.length <= writtenExam.count &&
    Number.isInteger(r.index) && validId(r.ids[r.index]) && typeof r.done === 'boolean' &&
    validTarget(r.target) && ids(r.checked) && r.checked.every(id => r.ids.includes(id)) &&
    (r.deadline === null || (r.ids.length === writtenExam.count && Number.isSafeInteger(r.deadline) && r.deadline > 0 &&
      r.checked.length === 0 && examPlan(examPhotos(r.ids)).every(({ format, count }) =>
        r.ids.filter(id => rule(items[id - 1]) === format).length === count))) &&
    r.selections && typeof r.selections === 'object' && r.ids.every(id => {
      const choices = r.selections[id] ?? []
      const q = items[id - 1]
      return Array.isArray(choices) && new Set(choices).size === choices.length &&
        (!r.checked.includes(id) || choices.length === q.answers.length) &&
        choices.length <= q.answers.length && choices.every(i => Number.isInteger(i) && q.choices[i - 1])
    })) round = r
  return { last, saved, round, scores }
}

export function summary(items: Item[], r: Round) {
  const questions = r.ids.map(id => items[id - 1])
  const wrong = questions.filter(q => !matches(q, r.selections[q.id]))
  const incomplete = wrong.filter(q => !isAnswered(q, r))
  const score = questions.reduce((sum, q) =>
    sum + (matches(q, r.selections[q.id]) ? (rule(q)?.points ?? 0) : 0), 0)
  return { questions, wrong, incomplete, score, correct: questions.length - wrong.length, passed: score >= r.target }
}

export function resultsByType(questions: Item[], r: Round) {
  return types.map(type => {
    const group = questions.filter(q => kind(q.id) === type)
    const retry = group.filter(q => !matches(q, r.selections[q.id])).map(q => q.id)
    const points = (q: Item) => rule(q)?.points ?? 0
    return {
      type, count: group.length, right: group.length - retry.length, retry,
      score: group.reduce((sum, q) => sum + (matches(q, r.selections[q.id]) ? points(q) : 0), 0),
      total: group.reduce((sum, q) => sum + points(q), 0),
    }
  })
}

export function finish(progress: Progress, items: Item[], timedOut = false): Progress {
  const r = progress.round
  if (!r || r.done) return progress
  const { questions, score } = summary(items, r)
  const last = { ...progress.last }
  // Blank / partial responses score zero in the mock, but don't erase an earlier
  // correct answer or count an unseen question as studied.
  for (const q of questions) {
    if (isAnswered(q, r)) last[q.id] = matches(q, r.selections[q.id])
  }
  return {
    ...progress,
    round: { ...r, done: true, timedOut },
    last,
    scores: r.deadline ? [...progress.scores, { score, target: r.target }].slice(-5) : progress.scores,
  }
}

export function search(items: Item[], text: string) {
  const query = text.trim().replace(/\s/g, '').toLowerCase()
  if (!query) return items
  if (/^\d+번?$/.test(query)) return items.filter(q => q.id === parseInt(query, 10))
  return items.filter(q => [promptText(q), ...q.choices, ...(q.context ?? [])].some(s =>
    s.replace(/\s/g, '').toLowerCase().includes(query)))
}
