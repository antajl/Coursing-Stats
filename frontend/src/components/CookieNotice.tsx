import { useState } from 'react'
import { Link } from 'react-router-dom'

const STORAGE_KEY = 'cs:cookie-notice-v1'

export function CookieNotice() {
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) !== '1'
    } catch {
      return false
    }
  })

  if (!visible) return null

  const accept = () => {
    try {
      localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      /* ignore storage errors */
    }
    setVisible(false)
  }

  return (
    <aside
      aria-label="Уведомление об использовании cookies"
      className="fixed bottom-3 right-3 left-3 sm:left-auto sm:max-w-sm z-40 rounded-xl border border-old-money-200/90 bg-white/95 backdrop-blur-md shadow-md px-3.5 py-2.5 text-xs text-charcoal-700 print:hidden"
    >
      <div className="flex items-center gap-3">
        <p className="leading-snug flex-1">
          Сайт использует cookies и Яндекс.Метрику для анализа работы сервиса.{' '}
          <Link
            to="/privacy/"
            className="font-medium text-camel-700 underline underline-offset-2 hover:text-camel-800 whitespace-nowrap"
          >
            Подробнее
          </Link>
        </p>
        <button
          type="button"
          onClick={accept}
          className="shrink-0 inline-flex min-h-[36px] items-center justify-center rounded-lg border border-camel-600/30 bg-camel-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-camel-700 cursor-pointer"
        >
          Понятно
        </button>
      </div>
    </aside>
  )
}
