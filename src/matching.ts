import { people, type Need, type Person } from './domain'

export type MatchWeights = Record<
  'subject' | 'slot' | 'level' | 'program' | 'rating',
  number
>
export const weights: Readonly<MatchWeights> = {
  subject: 35,
  slot: 25,
  level: 15,
  program: 10,
  rating: 15,
}
const levels = ['Pemula', 'Menengah', 'Mahir']

export function scoreMatch(
  need: Need,
  person: Person,
  config: Readonly<MatchWeights> = weights,
) {
  if (!person.verified || person.role !== 'mentor') return null
  const level = levels.indexOf(need.level)
  const rating = Math.min(5, Math.max(0, person.rating)) / 5
  const criteria: { weight: number; fit: number; reason: string }[] = [
    {
      weight: need.subject ? config.subject : 0,
      fit: Number(person.subjects.includes(need.subject)),
      reason: `Menguasai ${need.subject}`,
    },
    {
      weight: need.slot ? config.slot : 0,
      fit: Number(person.slots.includes(need.slot)),
      reason: `Slot ${need.slot.toLowerCase()} cocok`,
    },
    {
      weight: level >= 0 ? config.level : 0,
      fit: Number(levels.indexOf(person.level) >= level),
      reason: 'Tingkat kemampuan sesuai',
    },
    {
      weight: need.program ? config.program : 0,
      fit: Number(person.program === need.program),
      reason: 'Satu prodi',
    },
    {
      weight: config.rating,
      fit: rating,
      reason: rating >= 0.8 ? 'Penilaian sesi baik (data contoh)' : '',
    },
  ].filter((item) => item.weight > 0 && Number.isFinite(item.weight))
  const total = criteria.reduce((sum, item) => sum + item.weight, 0)
  const earned = criteria.reduce((sum, item) => sum + item.weight * item.fit, 0)
  const reasons = criteria
    .filter((item) => item.fit > 0 && item.reason)
    .map((item) => item.reason)
  return {
    person,
    score: total ? Math.round((100 * earned) / total) : 0,
    reasons,
  }
}

export function rankMentors(
  need: Need,
  catalogue: readonly Person[] = people,
  config: Readonly<MatchWeights> = weights,
) {
  return catalogue
    .filter(
      (person) =>
        (!need.subject || person.subjects.includes(need.subject)) &&
        (!need.mode || person.modes.includes(need.mode)),
    )
    .flatMap((person) => scoreMatch(need, person, config) ?? [])
    .sort((a, b) => b.score - a.score || a.person.id.localeCompare(b.person.id))
    .slice(0, 5)
}
