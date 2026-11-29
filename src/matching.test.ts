import { describe, expect, it } from 'vitest'
import { parseNeed, people } from './domain'
import { rankMentors, scoreMatch } from './matching'
import { service } from './service'

const cases = [
  [
    'Besok kuis Basis Data, bingung JOIN dan subquery, bisa malam ini, online',
    {
      subject: 'Basis Data',
      topic: 'JOIN, subquery',
      slot: 'Malam',
      mode: 'Online',
      urgent: true,
    },
  ],
  [
    'Gue bingung basidata, abis magrib zoom aja',
    { subject: 'Basis Data', slot: 'Malam', mode: 'Online', urgent: false },
  ],
  [
    'Stastika probabilitas dong, sore ketemu',
    {
      subject: 'Statistika',
      topic: 'probabilitas',
      slot: 'Sore',
      mode: 'Tatap muka',
    },
  ],
  [
    'mau latihan algoritm sorting pagi via gmeet',
    { subject: 'Algoritma', topic: 'sorting', slot: 'Pagi', mode: 'Online' },
  ],
  [
    'akuntansi dasar tentang jurnal hari ini offline',
    {
      subject: 'Akuntansi Dasar',
      topic: 'jurnal',
      mode: 'Tatap muka',
      urgent: true,
    },
  ],
  [
    'Statistik regresi level menengah, besok pagi',
    {
      subject: 'Statistika',
      topic: 'regresi',
      slot: 'Pagi',
      level: 'Menengah',
      urgent: true,
    },
  ],
  [
    'bantu subquerry sql malem onlen pls',
    {
      subject: 'Basis Data',
      topic: 'subquery, SQL',
      slot: 'Malam',
      mode: 'Online',
    },
  ],
  [
    'pemrogaman web CSS tingkat lanjut',
    { subject: 'Pemrograman Web', topic: 'CSS', level: 'Mahir' },
  ],
  [
    'mau bahas kalkulus limit secepatnya secara tatap muka',
    { subject: 'Matematika', topic: 'limit', mode: 'Tatap muka', urgent: true },
  ],
  [
    'cari tutor aja, blm tau mau bahas apa',
    { subject: '', topic: '', level: '', slot: '', mode: '', urgent: false },
  ],
] as const

describe('Parser kebutuhan dan batas kandidat', () => {
  it.each(cases)('mengenali %s', (text, expected) => {
    const need = parseNeed(text)
    expect(need).toMatchObject(expected)
    for (const match of rankMentors(need)) {
      expect(
        people.find((candidate) => candidate.id === match.person.id),
      ).toEqual(match.person)
      expect(match.person).toMatchObject({ verified: true, role: 'mentor' })
    }
  })
  it('kembali ke parser lokal saat provider gagal', async () => {
    const provider = {
      parse: async () => {
        throw new Error('Provider tidak tersedia')
      },
    }
    await expect(
      service.understand('besok belajar SQL', provider),
    ).resolves.toMatchObject({
      fallback: true,
      need: { subject: 'Basis Data', urgent: true },
    })
  })
})

describe('Skor deterministik', () => {
  const need = {
    ...parseNeed(cases[0][0]),
    level: 'Pemula',
    program: 'Informatika',
  }
  it('menerapkan bobot default dan memberi alasan dari kriteria', () => {
    const result = scoreMatch(need, people[0])
    expect(result?.score).toBe(99)
    expect(result?.reasons).toContain('Satu prodi')
    expect(rankMentors(need).map((item) => item.person.id)).toEqual([
      'm1',
      'm2',
      'm3',
    ])
    expect(rankMentors(need, [...people].reverse())).toEqual(rankMentors(need))
  })
  it('menghormati bobot konfigurasi', () => {
    const config = { subject: 0, slot: 0, level: 0, program: 0, rating: 1 }
    expect(scoreMatch(need, people[0], config)?.score).toBe(96)
    expect(scoreMatch(need, people[0], config)?.reasons).toEqual([
      'Penilaian sesi baik (data contoh)',
    ])
  })
  it('menolak mentor yang belum terverifikasi dan rekan sebaya, serta menyaring format', () => {
    expect(
      scoreMatch(
        need,
        people.find((item) => item.id === 'm6')!,
      ),
    ).toBeNull()
    expect(
      scoreMatch(
        need,
        people.find((item) => item.id === 'p1')!,
      ),
    ).toBeNull()
    expect(
      rankMentors({ ...need, mode: 'Tatap muka' }).map(
        (item) => item.person.id,
      ),
    ).toEqual(['m1', 'm3'])
    expect(rankMentors(need, [])).toEqual([])
  })
})
