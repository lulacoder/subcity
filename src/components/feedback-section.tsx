import { useEffect, useRef, useState } from 'react'

import { feedbackCopy } from '@/lib/feedback-content'
import type { Language } from '@/lib/landing-content'
import { useLazyModule } from '@/lib/use-lazy-module'
import '@/feedback-section.css'

// Start loading well before the section scrolls into view
const LOAD_MARGIN = '1200px'

const loadPanel = () => import('@/components/feedback-panel')

// Lets every visitor leave feedback and watch new feedback arrive live
export function FeedbackSection({ language }: { language: Language }) {
  const copy = feedbackCopy[language]
  const sectionRef = useRef<HTMLElement>(null)
  const [near, setNear] = useState(false)
  const { module, failed, retry } = useLazyModule(loadPanel, near)

  // Connects to the backend only for visitors who get close to this section
  useEffect(() => {
    const section = sectionRef.current
    if (!section) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        setNear(true)
        observer.disconnect()
      },
      { rootMargin: LOAD_MARGIN },
    )
    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  return (
    <section
      className="civic-section feedback-section"
      id="feedback"
      lang={language}
      ref={sectionRef}
    >
      <div className="civic-shell">
        <header className="feedback-heading">
          <p className="civic-section-kicker">{copy.eyebrow}</p>
          <h2 className="civic-section-heading">{copy.title}</h2>
          <p>{copy.intro}</p>
        </header>
        {module ? (
          <module.FeedbackPanel language={language} />
        ) : (
          <div className="feedback-placeholder">
            {failed ? (
              <div className="feedback-feed-failure">
                <p className="feedback-feed-note" role="alert">
                  {copy.unavailable}
                </p>
                <button
                  type="button"
                  className="feedback-more"
                  onClick={retry}
                >
                  {copy.retry}
                </button>
              </div>
            ) : (
              <p className="feedback-feed-note" role="status">
                {copy.loading}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
