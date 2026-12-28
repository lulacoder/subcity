import { useEffect, useState } from 'react'

// Keep the header in view until the page has scrolled past its resting place
const ALWAYS_SHOWN_WITHIN = 160
// Ignore tiny movements so the header does not flicker under a resting finger
const MIN_SCROLL = 8

// Reports whether the header should be hidden: down hides it, up shows it
export function useHeaderHidden() {
  const [hidden, setHidden] = useState(false)

  // Compare each scroll position with the last one that counted
  useEffect(() => {
    let lastY = window.scrollY

    // Updates the header after a scroll in either direction
    function onScroll() {
      // Clamp the overscroll bounce on phones, which looks like a change of direction
      const maxY = document.documentElement.scrollHeight - window.innerHeight
      const y = Math.max(0, Math.min(window.scrollY, maxY))
      if (y <= ALWAYS_SHOWN_WITHIN) {
        lastY = y
        setHidden(false)
        return
      }
      if (Math.abs(y - lastY) < MIN_SCROLL) return
      setHidden(y > lastY)
      lastY = y
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return hidden
}
