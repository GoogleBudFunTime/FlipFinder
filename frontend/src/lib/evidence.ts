export function isFreshEvidence(
  day: string | null | undefined,
  maximumDays: number,
  today = new Date(),
) {
  if (!day) return false
  const age =
    (Date.parse(today.toISOString().slice(0, 10)) - Date.parse(day)) / 86400000
  return age >= 0 && age <= maximumDays
}

export function canonicalListingUrl(value: string) {
  if (!value) return ''
  const url = new URL(value)
  return url.hostname.replace(/^www\./, '') + url.pathname.replace(/\/$/, '')
}
