import { useEffect, useState } from 'react'

const TYPING_PAUSE = 250

// Gives the search text once typing pauses, so each letter is not a query
export function useSettledSearch(search: string) {
  const [settled, setSettled] = useState(search)
  // Clearing the box or opening a folder shows the files at once
  if (!search && settled) setSettled('')

  useEffect(() => {
    if (search === settled) return
    const timer = setTimeout(() => setSettled(search), TYPING_PAUSE)
    return () => clearTimeout(timer)
  }, [search, settled])

  return search ? settled : ''
}
