import { useEffect, useRef, useState } from 'react'

export const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

export function easeOut(progress: number) {
  return 1 - (1 - Math.min(progress, 1)) ** 3
}

export function observePlayback(element: Element, update: (playing: boolean) => void) {
  let visible = false
  const sync = () => update(visible && !document.hidden)
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  })

  observer.observe(element)
  document.addEventListener('visibilitychange', sync)
  return () => {
    observer.disconnect()
    observer.takeRecords()
    document.removeEventListener('visibilitychange', sync)
  }
}

export function useLoopPlayback<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!enabled || !element || !('IntersectionObserver' in window)) {
      setVisible(false)
      return
    }
    return observePlayback(element, setVisible)
  }, [enabled])

  return { ref, playing: enabled && visible }
}

const countDuration = 500

export function useCountUp<T extends HTMLElement>(value: number) {
  const ref = useRef<T>(null)
  const started = useRef(false)
  const [progress, setProgress] = useState<number | null>(null)

  useEffect(() => {
    const element = ref.current
    const preference = window.matchMedia(reducedMotionQuery)
    if (started.current || !value || !element || preference.matches || !('IntersectionObserver' in window)) {
      setProgress(null)
      return
    }

    let frame = 0
    let stopObserving: () => void
    function finish() {
      started.current = true
      cancelAnimationFrame(frame)
      stopObserving()
      preference.removeEventListener('change', onPreferenceChange)
      setProgress(null)
    }
    function onPreferenceChange() {
      if (preference.matches) finish()
    }

    stopObserving = observePlayback(element, (playing) => {
      if (!playing || started.current) return
      const start = performance.now()
      started.current = true
      setProgress(0)

      function tick(now: number) {
        const time = Math.max(0, now - start)
        if (time >= countDuration) {
          finish()
          return
        }
        setProgress(easeOut(time / countDuration))
        frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    })
    preference.addEventListener('change', onPreferenceChange)
    return () => {
      cancelAnimationFrame(frame)
      stopObserving()
      preference.removeEventListener('change', onPreferenceChange)
    }
  }, [value])

  return { ref, progress }
}
