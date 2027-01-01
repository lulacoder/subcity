import { ArrowLeft02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import { BrandLogo } from '@/components/brand-logo'
import { LanguageMenu } from '@/components/language-menu'
import { Photo } from '@/components/photo'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { authClient } from '@/lib/auth-client'
import type { Language } from '@/lib/landing-content'
import '@/admin-login.css'

export const Route = createFileRoute('/admin_/login')({
  component: AdminLogin,
})

const loginCopy: Record<
  Language,
  {
    backToPublic: string
    title: string
    subtitle: string
    emailLabel: string
    passwordLabel: string
    submitButton: string
    submitting: string
    showPassword: string
    hidePassword: string
    fallbackError: string
  }
> = {
  am: {
    backToPublic: 'ወደ ዋናው ገጽ',
    title: 'የአስተዳደር መግቢያ',
    subtitle: 'አቃቂ ቃሊቲ ክፍለ ከተማ',
    emailLabel: 'ኢሜይል',
    passwordLabel: 'የይለፍ ቃል',
    submitButton: 'ይግቡ',
    submitting: 'በማረጋገጥ ላይ…',
    showPassword: 'የይለፍ ቃል አሳይ',
    hidePassword: 'የይለፍ ቃል ደብቅ',
    fallbackError: 'መግባት አልተቻለም። እባክዎ ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ።',
  },
  om: {
    backToPublic: 'Gara fuula duraatti',
    title: 'Karra Bulchiinsaa',
    subtitle: 'Kutaa Magaalaa Aqaaqii Qaallittii',
    emailLabel: 'Imeelii',
    passwordLabel: 'Jecha icciitii',
    submitButton: 'Seenaa',
    submitting: 'Mirkaneessaa jira…',
    showPassword: 'Jecha icciitii agarsiisi',
    hidePassword: 'Jecha icciitii dhoksi',
    fallbackError:
      'Seenuun hin danda’amne. Maaloo qunnamtii keessan mirkaneessaa ammas yaalaa.',
  },
  en: {
    backToPublic: 'Back to public site',
    title: 'Admin sign in',
    subtitle: 'Akaki Kality Administration',
    emailLabel: 'Email',
    passwordLabel: 'Password',
    submitButton: 'Sign in',
    submitting: 'Signing in…',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    fallbackError:
      'Could not sign in. Please check your connection and try again.',
  },
}

function EyeIcon({ hidden }: { hidden: boolean }) {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M2.7 12s3.4-5.5 9.3-5.5S21.3 12 21.3 12 17.9 17.5 12 17.5 2.7 12 2.7 12Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="12"
        cy="12"
        r="2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      {hidden && (
        <path
          d="m4 4 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}

function AdminLogin() {
  const navigate = useNavigate()
  const session = authClient.useSession()
  const [language, setLanguage] = useState<Language>('am')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const copy = loginCopy[language]

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  useEffect(() => {
    if (session.data?.user) void navigate({ to: '/admin' })
  }, [navigate, session.data?.user])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    const formData = new FormData(event.currentTarget)

    try {
      const result = await authClient.signIn.email({
        email: String(formData.get('email') ?? '').trim(),
        password: String(formData.get('password') ?? ''),
      })

      if (result.error) {
        setError(result.error.message ?? 'Could not sign in.')
        return
      }

      await navigate({ to: '/admin' })
    } catch (signInError) {
      setError(
        signInError instanceof Error ? signInError.message : copy.fallbackError,
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="admin-login-page">
      <div className="admin-login-panel">
        <header className="admin-login-topbar">
          <Link className="admin-login-back" to="/">
            <HugeiconsIcon icon={ArrowLeft02Icon} size={18} />
            <span>{copy.backToPublic}</span>
          </Link>
          <LanguageMenu value={language} onChange={setLanguage} />
        </header>

        <div className="admin-login-body">
          {/* The name is written right below, so the logo needs no text */}
          <BrandLogo className="admin-login-logo" alt="" />
          <h1>{copy.title}</h1>
          <p className="admin-login-subtitle">{copy.subtitle}</p>

          <form onSubmit={handleSubmit}>
            <FieldGroup className="gap-5">
              <Field className="gap-2">
                <FieldLabel htmlFor="email" className="admin-login-label">
                  {copy.emailLabel}
                </FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="admin-login-input"
                />
              </Field>

              <Field className="gap-2">
                <FieldLabel htmlFor="password" className="admin-login-label">
                  {copy.passwordLabel}
                </FieldLabel>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    minLength={8}
                    required
                    className="admin-login-input admin-login-input-password"
                  />
                  <button
                    type="button"
                    className="admin-login-password-toggle"
                    aria-label={
                      showPassword ? copy.hidePassword : copy.showPassword
                    }
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((current) => !current)}
                  >
                    <EyeIcon hidden={showPassword} />
                  </button>
                </div>
              </Field>

              {error && (
                <p className="admin-login-error" role="alert">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                className="admin-login-submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? copy.submitting : copy.submitButton}
              </Button>
            </FieldGroup>
          </form>
        </div>
      </div>

      {/* Hidden on small screens, where lazy loading also skips the download */}
      <div className="admin-login-photo">
        <Photo
          src="/images/subcity-office.webp"
          alt=""
          width={1080}
          height={720}
        />
      </div>
    </main>
  )
}
