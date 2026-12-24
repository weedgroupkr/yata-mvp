// A unique booking reference can be embedded as a single row by PostgREST.
// Older projections and fixtures also return lists.
export type RelatedRecord = { id: string } | { id: string }[] | null | undefined

export function hasRelatedRecord(record: RelatedRecord): boolean {
  return Array.isArray(record) ? record.some(row => !!row?.id) : !!record?.id
}
