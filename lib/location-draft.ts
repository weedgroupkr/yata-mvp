// A precise location stays in this tab until booking, logout or expiry.
// A new tab or disabled storage must never put it back into a URL.
type LocationDraft = { pickup: string; query: string; scope: string; expires: number; purpose?: string }
const key = 'yata:locations:v1'
const lifetime = 30 * 60_000
const memory = new Map<string, LocationDraft>()

function loadActive() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || '[]')
    if (Array.isArray(saved)) {
      for (const entry of saved) {
        if (!Array.isArray(entry)) continue
        const [id, value] = entry
        if (typeof id === 'string' && typeof value?.pickup === 'string' &&
            typeof value.query === 'string' && typeof value.scope === 'string' &&
            Number.isFinite(value.expires)) memory.set(id, value)
      }
    }
  } catch { /* Storage may be blocked. In-memory navigation still works. */ }
  memory.forEach((value, id) => { if (value.expires <= Date.now()) memory.delete(id) })
}

function persist() {
  try {
    if (memory.size) sessionStorage.setItem(key, JSON.stringify(Array.from(memory.entries())))
    else sessionStorage.removeItem(key)
  } catch { /* Memory only. */ }
}

export function saveLocation(scope: string, pickup: string, query = '', purpose?: string): string {
  loadActive()
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')
  memory.set(id, { scope, pickup, query, purpose, expires: Date.now() + lifetime })
  for (const old of Array.from(memory.keys()).slice(0, -12)) memory.delete(old)
  persist()
  return id
}

export function readLocation(scope: string, id: string) {
  loadActive()
  const value = memory.get(id)
  persist()
  return value?.scope === scope ? value : null
}

export function forgetLocation(id: string) {
  if (!id) return
  loadActive()
  memory.delete(id)
  persist()
}

export function clearLocations() {
  memory.clear()
  persist()
}
