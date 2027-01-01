import { useCallback, useEffect, useState } from 'react'

// Downloads a part of the page once it is wanted, and lets a failure be retried
// A failed React.lazy import would replace the whole page with an error instead
export function useLazyModule<T>(load: () => Promise<T>, wanted: boolean) {
  const [module, setModule] = useState<T | null>(null)
  const [failed, setFailed] = useState(false)

  // Callers pass a function defined outside their component, so it is stable
  useEffect(() => {
    if (!wanted || module || failed) return
    let active = true
    load().then(
      (loaded) => {
        if (active) setModule(loaded)
      },
      () => {
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [load, wanted, module, failed])

  const retry = useCallback(() => setFailed(false), [])
  return { module, failed, retry }
}
