import { useQuery } from '@tanstack/react-query'

import type { Language } from '@/lib/landing-content'
import { fetchFeaturedSurvey } from '@/lib/surveys'
import { useLazyModule } from '@/lib/use-lazy-module'

const loadDialog = () => import('@/components/survey-dialog')

// Downloads the survey dialog only while a survey is featured
export function FeedbackWidget({ language }: { language: Language }) {
  const surveyQuery = useQuery({
    queryKey: ['featured-survey'],
    queryFn: fetchFeaturedSurvey,
  })
  const survey = surveyQuery.data
  const { module } = useLazyModule(loadDialog, Boolean(survey))
  if (!survey || !module) return null

  return <module.SurveyDialog survey={survey} language={language} />
}
