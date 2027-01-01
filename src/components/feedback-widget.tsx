import { useQuery } from '@tanstack/react-query'

import type { Language } from '@/lib/landing-content'
import { fetchFeaturedSurvey, surveyCopy } from '@/lib/surveys'
import { useLazyModule } from '@/lib/use-lazy-module'
import '@/feedback-widget.css'

const loadDialog = () => import('@/components/survey-dialog')

// Downloads the survey dialog only while a survey is featured
export function FeedbackWidget({ language }: { language: Language }) {
  const surveyQuery = useQuery({
    queryKey: ['featured-survey'],
    queryFn: fetchFeaturedSurvey,
  })
  const survey = surveyQuery.data
  const { module, failed } = useLazyModule(loadDialog, Boolean(survey))
  if (!survey) return null

  if (failed) {
    // A full page load also fetches new files after the site was updated
    return (
      <a
        className="feedback-fab"
        href={`/surveys/${encodeURIComponent(survey.slug)}`}
      >
        <span aria-hidden="true">✦</span>
        {surveyCopy[language].button}
      </a>
    )
  }
  if (!module) return null

  return <module.SurveyDialog survey={survey} language={language} />
}
