export type Need = {
  subject: string
  topic: string
  level: string
  slot: string
  mode: string
  urgent: boolean
  program: string
}
export type Person = {
  id: string
  name: string
  program: string
  year: number
  subjects: string[]
  topics: string[]
  slots: string[]
  modes: string[]
  level: string
  rating: number
  verified: boolean
  role: 'mentor' | 'peer'
  bio: string
}
export const people: Person[] = [
  {
    id: 'm1',
    name: 'Alya Putri',
    program: 'Informatika',
    year: 2022,
    subjects: ['Basis Data', 'Algoritma'],
    topics: ['JOIN', 'subquery'],
    slots: ['Malam', 'Sore'],
    modes: ['Online', 'Tatap muka'],
    level: 'Mahir',
    rating: 4.8,
    verified: true,
    role: 'mentor',
    bio: 'Suka menjelaskan SQL lewat contoh kecil.',
  },
  {
    id: 'm2',
    name: 'Rafi Pratama',
    program: 'Sistem Informasi',
    year: 2021,
    subjects: ['Basis Data', 'Statistika'],
    topics: ['JOIN', 'normalisasi'],
    slots: ['Malam', 'Pagi'],
    modes: ['Online'],
    level: 'Mahir',
    rating: 4.7,
    verified: true,
    role: 'mentor',
    bio: 'Fokus pada latihan soal langkah demi langkah.',
  },
  {
    id: 'm3',
    name: 'Nadia Salsabila',
    program: 'Informatika',
    year: 2023,
    subjects: ['Basis Data', 'Pemrograman Web'],
    topics: ['subquery', 'SQL'],
    slots: ['Sore', 'Pagi'],
    modes: ['Online', 'Tatap muka'],
    level: 'Menengah',
    rating: 4.5,
    verified: true,
    role: 'mentor',
    bio: 'Senang belajar lewat proyek kecil.',
  },
  {
    id: 'm4',
    name: 'Dimas Ardi',
    program: 'Teknik Industri',
    year: 2022,
    subjects: ['Statistika', 'Matematika'],
    topics: ['regresi'],
    slots: ['Malam'],
    modes: ['Online'],
    level: 'Mahir',
    rating: 4.9,
    verified: true,
    role: 'mentor',
    bio: 'Membantu memahami konsep sebelum rumus.',
  },
  {
    id: 'm5',
    name: 'Sita Rahma',
    program: 'Akuntansi',
    year: 2022,
    subjects: ['Akuntansi Dasar', 'Statistika'],
    topics: ['jurnal'],
    slots: ['Sore'],
    modes: ['Tatap muka'],
    level: 'Mahir',
    rating: 4.6,
    verified: true,
    role: 'mentor',
    bio: 'Belajar dengan kasus sehari-hari.',
  },
  {
    id: 'm6',
    name: 'Bima Yoga',
    program: 'Informatika',
    year: 2023,
    subjects: ['Basis Data'],
    topics: ['SQL'],
    slots: ['Malam'],
    modes: ['Online'],
    level: 'Menengah',
    rating: 0,
    verified: false,
    role: 'mentor',
    bio: 'Pendaftaran sedang diverifikasi.',
  },
  {
    id: 'p1',
    name: 'Caca Amalia',
    program: 'Sistem Informasi',
    year: 2024,
    subjects: ['Basis Data', 'Statistika'],
    topics: ['JOIN'],
    slots: ['Malam'],
    modes: ['Online'],
    level: 'Pemula',
    rating: 0,
    verified: true,
    role: 'peer',
    bio: 'Ingin latihan kuis bersama.',
  },
  {
    id: 'p2',
    name: 'Fajar Ilham',
    program: 'Manajemen',
    year: 2024,
    subjects: ['Statistika'],
    topics: ['regresi'],
    slots: ['Sore'],
    modes: ['Tatap muka'],
    level: 'Menengah',
    rating: 0,
    verified: true,
    role: 'peer',
    bio: 'Mencari teman belajar lintas prodi.',
  },
]

const subjectRules = [
  [
    'Basis Data',
    /ba[sz]is?\s*data|database|\bsql\b|\bjoin\b|subquer|normalisasi/,
  ],
  ['Statistika', /stati|stastik|regresi|probabilitas/],
  ['Akuntansi Dasar', /akunt|neraca|jurnal/],
  ['Algoritma', /algorit|sorting/],
  ['Pemrograman Web', /pemrogr?aman web|html|\bcss\b/],
  ['Matematika', /matematika|kalkulus|limit/],
] as const
const topicRules = [
  ['JOIN', /\bjoin\b/],
  ['subquery', /subquer/],
  ['SQL', /\bsql\b/],
  ['normalisasi', /normalisasi/],
  ['regresi', /regresi/],
  ['probabilitas', /probabilitas/],
  ['jurnal', /jurnal/],
  ['neraca', /neraca/],
  ['sorting', /sorting/],
  ['CSS', /\bcss\b/],
  ['HTML', /\bhtml\b/],
  ['limit', /limit/],
] as const

export function parseNeed(input: string): Need {
  const text = input.toLowerCase().normalize('NFKC')
  return {
    subject: subjectRules.find(([, rule]) => rule.test(text))?.[0] ?? '',
    topic: topicRules
      .filter(([, rule]) => rule.test(text))
      .map(([topic]) => topic)
      .join(', '),
    level: /mahir|lanjut/.test(text)
      ? 'Mahir'
      : /menengah/.test(text)
        ? 'Menengah'
        : /pemula|baru mulai|dasar banget/.test(text)
          ? 'Pemula'
          : '',
    slot: /mal[ae]m|magrib/.test(text)
      ? 'Malam'
      : /sore/.test(text)
        ? 'Sore'
        : /pagi/.test(text)
          ? 'Pagi'
          : '',
    mode: /tatap|ketemu|offline/.test(text)
      ? 'Tatap muka'
      : /online|onlen|zoom|gmeet/.test(text)
        ? 'Online'
        : '',
    urgent: /besok|bsk|hari ini|segera|secepat|urgent|kuis/.test(text),
    program: '',
  }
}
