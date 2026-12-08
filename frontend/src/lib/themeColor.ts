import { useEffect } from 'react'

/** Colors the browser's own bar to match the page while it's showing. */
export function useThemeColor(color: string) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) return
    const before = meta.content
    meta.content = color
    return () => {
      meta.content = before
    }
  }, [color])
}
