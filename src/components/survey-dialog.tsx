import { useState } from 'react'

import { SurveyForm } from '@/components/survey-form'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Language } from '@/lib/landing-content'
import { surveyCopy } from '@/lib/surveys'
import type { PublicSurvey } from '@/lib/surveys'
import '@/survey.css'

// Shows the floating button and opens the featured survey in a dialog
export function SurveyDialog({
  survey,
  language,
}: {
  survey: PublicSurvey
  language: Language
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button className="feedback-fab" onClick={() => setOpen(true)}>
        <span aria-hidden="true">✦</span>
        {surveyCopy[language].button}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="survey-panel"
          aria-describedby="survey-panel-description"
        >
          <DialogTitle className="sr-only">{survey.title}</DialogTitle>
          <DialogDescription id="survey-panel-description" className="sr-only">
            {survey.description ?? surveyCopy[language].networkNote}
          </DialogDescription>
          <SurveyForm survey={survey} language={language} />
        </DialogContent>
      </Dialog>
    </>
  )
}
