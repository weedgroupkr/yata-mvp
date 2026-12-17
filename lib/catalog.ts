import { supabase } from './supabase'
import { bookableSlots, koreaToday } from './booking-time'

type Page<T> = { data: T[] | null; error: unknown }

// All callers supply a unique final ordering key. The range is inclusive.
export async function readPages<T>(
  read: (from: number, to: number) => PromiseLike<Page<T>>, signal: AbortSignal,
): Promise<T[]> {
  const rows: T[] = []
  const pageSize = 500
  for (;;) {
    signal.throwIfAborted()
    const { data, error } = await read(rows.length, rows.length + pageSize - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < pageSize) return rows
  }
}

export async function fetchSlots(signal: AbortSignal, instructorId?: string | string[]) {
  const day = koreaToday()
  const rows = await readPages<{ instructor_id: string; lesson_date: string; start_time: string }>(async (from, to) => {
    let query = supabase.rpc('bookable_lesson_times', {}, {get:true})
      .select('instructor_id,lesson_date,start_time').gte('lesson_date', day)
    if (Array.isArray(instructorId)) query = query.in('instructor_id', instructorId)
    else if (instructorId) query = query.eq('instructor_id', instructorId)
    const { data, error } = await query.order('lesson_date').order('start_time').order('instructor_id')
      .range(from, to).abortSignal(signal)
    if (error) throw error
    if (!Array.isArray(data)) throw Error('SCHEDULE_UNAVAILABLE')
    return {data,error:null}
  }, signal)
  return bookableSlots(rows)
}
