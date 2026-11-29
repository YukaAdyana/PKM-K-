import { useEffect, useRef, useState } from 'react'
import { easeOut, observePlayback, reducedMotionQuery } from './motion'

const typingStart = 400
const letterDuration = 45
const processingDuration = 1_000
const scoreDuration = 500
const chipDelay = 150
const cycleDuration = 7_000

export function useHeroSequence(messageLength: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState<number | null>(null)
  const [available, setAvailable] = useState(false)
  const typingEnd = typingStart + messageLength * letterDuration
  const resultStart = typingEnd + processingDuration

  useEffect(() => {
    const element = ref.current
    if (!element || !('IntersectionObserver' in window)) return

    const preference = window.matchMedia(reducedMotionQuery)
    setAvailable(!preference.matches)

    let frame = 0
    let previousFrame: number | null = null
    let elapsed = 0
    let previousStep = -1
    let inView = false

    function advance(now: number) {
      if (previousFrame !== null) elapsed += now - previousFrame
      previousFrame = now
      elapsed %= cycleDuration

      // Discrete updates keep the idle portions of each loop from rerendering.
      let step = elapsed
      if (elapsed < typingEnd) {
        step = elapsed < typingStart
          ? 0
          : typingStart + Math.floor((elapsed - typingStart) / letterDuration) * letterDuration
      } else if (elapsed < resultStart) {
        step = typingEnd
      } else if (previousStep < resultStart && elapsed < resultStart + scoreDuration) {
        step = resultStart
      } else if (elapsed >= resultStart + scoreDuration) {
        const firstChip = resultStart + scoreDuration
        step = elapsed < firstChip + chipDelay ? firstChip : firstChip + chipDelay
      }

      if (step !== previousStep) {
        previousStep = step
        setTime(step)
      }
      frame = requestAnimationFrame(advance)
    }

    function sync() {
      const enabled = !paused && !preference.matches
      const active = enabled && inView
      setPlaying(active)
      cancelAnimationFrame(frame)
      previousFrame = null
      if (!enabled) {
        elapsed = 0
        previousStep = -1
        setTime(null)
      }
      if (active) frame = requestAnimationFrame(advance)
    }

    function onPreferenceChange() {
      setAvailable(!preference.matches)
      sync()
    }

    const stopObserving = observePlayback(element, (visible) => {
      inView = visible
      sync()
    })
    preference.addEventListener('change', onPreferenceChange)
    sync()
    return () => {
      cancelAnimationFrame(frame)
      stopObserving()
      preference.removeEventListener('change', onPreferenceChange)
    }
  }, [paused, resultStart, typingEnd])

  const typing = time !== null && time < typingEnd
  const letters = typing ? Math.max(0, Math.floor((time - typingStart) / letterDuration)) : messageLength
  const processing = time !== null && time >= typingEnd && time < resultStart
  const result = time === null || time >= resultStart
  const score = time === null ? 99 : Math.round(99 * easeOut(Math.max(0, time - resultStart) / scoreDuration))
  const firstChip = resultStart + scoreDuration
  const chips = time === null || time >= firstChip + chipDelay ? 2 : Number(time >= firstChip)

  return {
    ref, available, paused, setPaused, playing, typing, letters, processing, result, score, chips,
    phase: time === null ? 'static' : time < typingStart ? 'enter' : 'sequence',
  }
}
