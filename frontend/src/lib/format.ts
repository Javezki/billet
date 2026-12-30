/** Pure formatting helpers for contact inputs. No React, no I/O — unit-tested. */

/** Split on commas, newlines, and semicolons; trim; drop empties; dedupe case-insensitively. */
export function parseListField(raw: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of raw.split(/[,;\n]/)) {
    const v = part.trim()
    if (v && !seen.has(v.toLowerCase())) {
      seen.add(v.toLowerCase())
      out.push(v)
    }
  }
  return out
}

/** Format a phone number as-you-type, preserving a leading `+`. */
export function formatPhone(raw: string): string {
  const hasPlus = raw.trimStart().startsWith('+')
  const digits = raw.replace(/\D/g, '')
  if (!digits) return hasPlus ? '+' : ''

  if (hasPlus) {
    // International: first group up to 3, then groups of 3.
    const groups: string[] = []
    let rest = digits
    if (rest.length > 3) {
      groups.push(rest.slice(0, 3))
      rest = rest.slice(3)
    } else {
      groups.push(rest)
      rest = ''
    }
    while (rest.length > 3) {
      groups.push(rest.slice(0, 3))
      rest = rest.slice(3)
    }
    if (rest) groups.push(rest)
    return `+${groups.join(' ')}`
  }

  // US-style: (555) 123-4567, degrading gracefully while typing.
  if (digits.length <= 3) return digits
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
  if (digits.length <= 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
  }
  // Longer than 10 digits without a `+`: keep the first 10 formatted, append the rest.
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}${digits.slice(10)}`
}

/** True when the phone input looks complete enough to save (or is empty). */
export function isPhoneComplete(value: string | null | undefined): boolean {
  const digits = (value ?? '').replace(/\D/g, '')
  if (!digits) return true
  return digits.length >= 7 && digits.length <= 15
}
