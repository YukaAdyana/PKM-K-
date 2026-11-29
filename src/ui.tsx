import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Clock3,
  GraduationCap,
  Star,
} from 'lucide-react'
import { cloneElement, useId, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Person } from './domain'
import { useCountUp } from './motion'

export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="STUDYMATE, beranda">
      <span className="brand-icon">
        <GraduationCap size={23} />
      </span>
      Study
      <span>
        mate<span className="brand-dot">.</span>
      </span>
    </Link>
  )
}

type FieldAttributes = { id?: string; 'aria-describedby'?: string }

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactElement<FieldAttributes>
}) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  return (
    <div className="field-group">
      <label htmlFor={id}>{label}</label>
      {hint && <small id={hintId}>{hint}</small>}
      {cloneElement(children, { id, 'aria-describedby': hintId })}
    </div>
  )
}

export function Select({
  value,
  onChange,
  options,
  placeholder,
  required,
  ...attributes
}: FieldAttributes & {
  value: string
  onChange: (value: string) => void
  options: string[]
  placeholder?: string
  required?: boolean
}) {
  return (
    <select
      {...attributes}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      required={required}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  )
}

export function Choices({
  options,
  values,
  onChange,
}: {
  options: string[]
  values: string[]
  onChange: (values: string[]) => void
}) {
  return (
    <div className="cluster">
      {options.map((option) => (
        <button
          type="button"
          key={option}
          className="choice"
          aria-pressed={values.includes(option)}
          onClick={() =>
            onChange(
              values.includes(option)
                ? values.filter((value) => value !== option)
                : [...values, option],
            )
          }
        >
          {option}
        </button>
      ))}
    </div>
  )
}

export function Avatar({ person }: { person: Person }) {
  return (
    <span className={`avatar avatar-${person.id}`} aria-hidden="true">
      {person.name
        .split(' ')
        .map((part) => part[0])
        .slice(0, 2)
        .join('')}
    </span>
  )
}

export function MotionDots() {
  return (
    <span className="motion-dots" aria-hidden="true">
      <span /><span /><span />
    </span>
  )
}

export function CountedValue({ value, current, unit = '' }: {
  value: number
  current: number
  unit?: string
}) {
  return (
    <span className="motion-value">
      <span className={current !== value ? 'motion-space' : undefined}>
        {value.toLocaleString('id-ID')}{unit}
      </span>
      {current !== value && (
        <span className="motion-counter" aria-hidden="true">
          {current.toLocaleString('id-ID')}{unit}
        </span>
      )}
    </span>
  )
}

function MatchScore({ score }: { score: number }) {
  const { ref, progress } = useCountUp<HTMLElement>(score)
  return (
    <strong ref={ref}>
      <CountedValue value={score} current={Math.round(score * (progress ?? 1))} unit="% cocok" />
    </strong>
  )
}

export function PersonCard({
  person,
  ownProgram,
  score,
  reasons,
  entranceDelay,
  children,
}: {
  person: Person
  ownProgram?: string
  score?: number
  reasons?: string[]
  entranceDelay?: number
  children?: ReactNode
}) {
  return (
    <article
      className="card person-card"
      style={entranceDelay === undefined ? undefined : { '--result-delay': `${entranceDelay}ms` } as CSSProperties}
    >
      <div className="spread align-start">
        <Avatar person={person} />
        <span className="pill demo">Contoh</span>
      </div>
      <h3>{person.name}</h3>
      <p className="muted">
        {person.program} · Angkatan {person.year}
      </p>
      <div className="cluster">
        {person.role === 'mentor' && (
          <span className="pill success">
            <BadgeCheck size={15} /> Terverifikasi (demo)
          </span>
        )}
        {ownProgram && ownProgram !== person.program && (
          <span className="pill">Lintas prodi</span>
        )}
      </div>
      <div className="cluster person-meta">
        {person.rating > 0 && (
          <span>
            <Star size={16} /> {person.rating.toLocaleString('id-ID')} / 5 ·
            Rating contoh
          </span>
        )}
        <span>
          <Clock3 size={16} />
          {person.slots.join(', ')}
        </span>
      </div>
      <p className="subject-list">
        <BookOpen size={17} /> {person.subjects.join(', ')}
      </p>
      {score !== undefined && (
        <div className="match-reasons">
          <MatchScore score={score} />
          <h4>Kenapa cocok?</h4>
          {reasons?.length ? (
            <ul>
              {reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          ) : (
            <p>Belum ada kriteria yang cocok.</p>
          )}
        </div>
      )}
      {children}
      <Link className="btn outline person-link" to={`/app/teman/${person.id}`}>
        Lihat profil <ArrowRight size={17} />
      </Link>
    </article>
  )
}

export function Heading({
  tag,
  title,
  children,
}: {
  tag?: string
  title: string
  children?: ReactNode
}) {
  return (
    <header className="page-heading">
      {tag && <p className="eyebrow">{tag}</p>}
      <h1>{title}</h1>
      {children && <p className="muted">{children}</p>}
    </header>
  )
}
