import { useEffect, useRef } from 'react'
import { reducedMotionQuery } from './motion'

export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null)

  useEffect(() => {
    const root = ref.current
    if (!root || !('IntersectionObserver' in window) || window.matchMedia(reducedMotionQuery).matches) return

    const elements = root.querySelectorAll<HTMLElement>('[data-reveal]')
    const observer = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        target.setAttribute('data-reveal', 'shown')
        observer.unobserve(target)
      }
    })

    for (const element of elements) {
      observer.observe(element)
      element.dataset.reveal = 'pending'
    }
    return () => {
      observer.disconnect()
      observer.takeRecords()
      for (const element of elements) element.dataset.reveal = ''
    }
  }, [])

  return ref
}
