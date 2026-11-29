import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  GraduationCap,
  Handshake,
  Menu,
  MessageCircle,
  NotebookPen,
  Search,
  Sparkles,
  Star,
  UserRoundPlus,
  UsersRound,
  X,
} from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Brand, CountedValue, MotionDots } from './ui'
import { useHeroSequence } from './useHeroSequence'
import { useReveal } from './useReveal'

const revealDelay = (index: number) => ({ '--reveal-delay': `${index * 80}ms` }) as CSSProperties

const steps = [
  ['Daftar', 'Pakai email mahasiswa UMS.', UserRoundPlus],
  ['Isi profil', 'Pilih mata kuliah dan waktu belajar.', NotebookPen],
  ['Cari teman', 'Gunakan filter atau coba Match AI.', Search],
  ['Mulai sesi', 'Sepakati waktu dan cara bertemu.', CalendarDays],
  ['Beri penilaian', 'Bagikan masukan setelah belajar.', Star],
] as const

const features = [
  [
    'Tulis kebutuhanmu',
    'Match AI mengubah ceritamu jadi kriteria yang bisa kamu edit. Lihat skor dan alasan di setiap rekomendasi.',
    Sparkles,
    'lilac',
  ],
  [
    'Bertemu lintas prodi',
    'Cari kakak tingkat atau rekan sebaya berdasarkan mata kuliah yang sama, termasuk dari prodi lain.',
    UsersRound,
    'peach',
  ],
  [
    'Atur waktu yang pas',
    'Ajukan sesi online atau tatap muka, lalu lihat statusnya sebelum mulai belajar.',
    CalendarDays,
    'mint',
  ],
] as const

const audiences = [
  [
    'Mahasiswa baru',
    'Cari kakak tingkat untuk berdiskusi saat beradaptasi dengan perkuliahan.',
    GraduationCap,
  ],
  [
    'Semester menengah',
    'Cari teman untuk membahas materi kuliah atau latihan menjelang kuis.',
    BookOpen,
  ],
  [
    'Calon mentor',
    'Bantu adik tingkat memahami materi dan bangun reputasi lewat umpan balik.',
    Handshake,
  ],
] as const

const questions = [
  [
    'Siapa yang bisa daftar?',
    'Uji awal ditujukan untuk mahasiswa aktif D3, D4, dan S1 UMS. Pendaftaran menggunakan alamat email kampus UMS.',
  ],
  [
    'Bagaimana Match AI menentukan rekomendasi?',
    'Skor dihitung dari mata kuliah, jadwal, tingkat kemampuan, program studi, dan rating. Kamu bisa mengedit kriteria dan memilih mentor sendiri.',
  ],
  [
    'Bisa belajar dengan teman dari prodi lain?',
    'Bisa. Buka Cari teman belajar dan gunakan filter lintas prodi.',
  ],
  [
    'Apakah saya perlu membayar?',
    'Alur inti prototipe dapat dicoba gratis. Rp20.000 per bulan untuk Premium adalah asumsi uji harga.',
  ],
]

const previewMessage = 'Besok kuis Basis Data, bisa belajar JOIN malam ini?'

function HeroPreview() {
  const sequence = useHeroSequence(previewMessage.length)
  return (
    <div
      ref={sequence.ref}
      className="hero-preview"
      aria-label="Contoh rekomendasi Match AI"
      data-phase={sequence.phase}
      data-playing={sequence.playing}
    >
      <div className="preview-orbit orbit-one" />
      <div className="preview-orbit orbit-two" />
      <span className="preview-spark spark-one">
        <Sparkles size={30} />
      </span>
      <span className="preview-spark spark-two">
        <Star size={22} />
      </span>
      <article className="preview-window">
        <div className="preview-title">
          <span className="tile lilac">
            <Sparkles size={20} />
          </span>
          <strong>Match AI</strong>
          <span className="pill demo">Contoh</span>
        </div>
        <div className="preview-message">
          <MessageCircle size={17} />
          <span className="preview-type">
            <span data-typing={sequence.typing}>{previewMessage}</span>
            {sequence.typing && (
              <span className="preview-typed" aria-hidden="true">
                {previewMessage.slice(0, sequence.letters)}
                <span className="preview-caret" />
                <span className="preview-remainder" data-remainder={previewMessage.slice(sequence.letters)} />
              </span>
            )}
          </span>
        </div>
        <div className="preview-answer">
          {sequence.processing && (
            <MotionDots />
          )}
          <div className="preview-result" data-shown={sequence.result}>
            <span className="avatar avatar-m1" aria-hidden="true">
              AP
            </span>
            <div>
              <strong>Alya Putri</strong>
              <small>
                <BadgeCheck size={13} /> Mentor · Informatika
              </small>
            </div>
            <span className="preview-score">
              <strong>
                <CountedValue value={99} current={sequence.score} unit="%" />
              </strong>
              <small>cocok</small>
            </span>
          </div>
        </div>
        <div className="preview-tags">
          <span className="pill" data-shown={sequence.chips >= 1}>Basis Data</span>
          <span className="pill" data-shown={sequence.chips >= 2}>Malam</span>
        </div>
      </article>
      <span className="preview-float">
        <CalendarDays size={18} /> Malam · Online
      </span>
      {sequence.available && (
        <button
          type="button"
          className="preview-motion-toggle"
          onClick={() => sequence.setPaused(!sequence.paused)}
        >
          {sequence.paused ? 'Putar animasi' : 'Jeda animasi'}
        </button>
      )}
    </div>
  )
}

export default function Landing() {
  const [menu, setMenu] = useState(false)
  const reveal = useReveal<HTMLElement>()
  return (
    <>
      <header className="landing-nav">
        <div className="wrap nav-inner">
          <Brand />
          <nav
            aria-label="Navigasi utama"
            className={`landing-links ${menu ? 'is-open' : ''}`}
          >
            <a href="#cara" onClick={() => setMenu(false)}>
              Cara kerja
            </a>
            <a href="#fitur" onClick={() => setMenu(false)}>
              Fitur
            </a>
            <a href="#paket" onClick={() => setMenu(false)}>
              Paket
            </a>
            <a href="#faq" onClick={() => setMenu(false)}>
              FAQ
            </a>
            <Link
              to="/masuk"
              className="mobile-login"
              onClick={() => setMenu(false)}
            >
              Masuk
            </Link>
          </nav>
          <div className="cluster nav-actions">
            <Link className="text-link login-link" to="/masuk">
              Masuk
            </Link>
            <Link className="btn primary compact" to="/daftar">
              Daftar gratis <ArrowRight size={16} />
            </Link>
            <button
              className="icon-btn menu-toggle"
              type="button"
              onClick={() => setMenu(!menu)}
              aria-label={menu ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={menu}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>

      <main id="main" ref={reveal}>
        <section className="hero">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <span className="pill campus">
                <GraduationCap size={17} /> Untuk mahasiswa UMS
              </span>
              <h1>
                Belajar bareng,
                <br />
                <em>lebih nyambung.</em>
              </h1>
              <p>
                Temukan mentor atau teman belajar yang cocok dengan mata kuliah,
                tingkat kemampuan, dan jadwalmu.
              </p>
              <div className="cluster hero-actions">
                <Link className="btn orange" to="/masuk">
                  Masuk sebagai Mahasiswa <ArrowRight size={20} />
                </Link>
                <Link className="btn outline" to="/mentor/daftar">
                  Jadi Mentor
                </Link>
              </div>
            </div>
            <HeroPreview />
          </div>
        </section>

        <section className="insight" aria-labelledby="insight-title">
          <div className="wrap insight-grid">
            <div>
              <p className="eyebrow">Survei awal</p>
              <h2 id="insight-title">
                Kalau materinya susah,
                <br className="desktop-only" /> kamu nggak sendiri.
              </h2>
              <p>
                Kalau bingung mau tanya siapa, mulai dari satu topik dan cari
                teman yang bisa membahasnya bareng.
              </p>
            </div>
            <div className="survey">
              <strong>
                24 dari 30 <span>(80%)</span>
              </strong>
              <p>
                Kadang-kadang sampai sangat sering kesulitan memahami mata
                kuliah.
              </p>
            </div>
            <div className="survey">
              <strong>19 dari 30</strong>
              <p>Tertarik atau sangat tertarik memakai platform pencocokan.</p>
            </div>
            <small>
              Survei awal tim STUDYMATE, 30 responden, belum mewakili seluruh
              mahasiswa
            </small>
          </div>
        </section>

        <section className="section wrap" id="cara">
          <header className="section-heading">
            <p className="eyebrow">Cara kerja</p>
            <h2 data-reveal>Dari cari teman sampai belajar bareng</h2>
          </header>
          <ol className="steps">
            {steps.map(([title, detail, Icon], index) => (
              <li key={title} data-reveal style={revealDelay(index)}>
                <span className="step-icon">
                  <Icon size={23} />
                  <b>{index + 1}</b>
                </span>
                <h3>{title}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="section feature-section" id="fitur">
          <div className="wrap">
            <header className="section-heading">
              <p className="eyebrow">Fitur utama</p>
              <h2 data-reveal>Mulai dari yang perlu kamu pelajari</h2>
            </header>
            <div className="grid-three">
              {features.map(([title, detail, Icon, tone], index) => (
                <article className="card feature" key={title} data-reveal style={revealDelay(index)}>
                  <span className={`tile ${tone}`}>
                    <Icon size={24} />
                  </span>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section wrap">
          <header className="section-heading">
            <h2 data-reveal>Teman belajar di setiap semester</h2>
          </header>
          <div className="grid-three">
            {audiences.map(([title, detail, Icon]) => (
              <article className="audience" key={title} data-reveal>
                <Icon size={26} />
                <h3>{title}</h3>
                <p>{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section feature-section" id="paket">
          <div className="wrap">
            <header className="section-heading">
              <p className="eyebrow">Paket</p>
              <h2 data-reveal>Mulai dengan Gratis</h2>
            </header>
            <div className="grid-two narrow">
              <article className="card feature" data-reveal>
                <h3>Gratis</h3>
                <p className="price">Rp0</p>
                <p>
                  Coba pencarian, Match AI, dan pengajuan sesi dalam prototipe.
                </p>
                <Link className="btn primary compact" to="/daftar">
                  Daftar gratis <ArrowRight size={17} />
                </Link>
              </article>
              <article className="card feature premium" data-reveal style={revealDelay(1)}>
                <span className="pill demo">Asumsi uji harga</span>
                <h3>Premium</h3>
                <p className="price">
                  Rp20.000 <small>/ bulan</small>
                </p>
                <p>
                  Pembagian fitur dan harga final ditetapkan setelah uji calon
                  pengguna.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="section wrap narrow" id="faq">
          <header className="section-heading">
            <CircleHelp size={28} />
            <h2 data-reveal>Pertanyaan umum</h2>
          </header>
          <div className="stack">
            {questions.map(([question, answer]) => (
              <details className="faq" key={question}>
                <summary>
                  {question}
                  <ChevronDown size={20} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="footer">
        <div className="wrap spread">
          <div>
            <Brand />
            <p>Prototipe PKM-K 2026 · UMS</p>
          </div>
          <a className="text-link" href="#main">
            Kembali ke atas <ArrowDown className="rotate-180" size={17} />
          </a>
        </div>
      </footer>
    </>
  )
}
