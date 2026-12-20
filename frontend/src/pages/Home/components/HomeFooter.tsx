import { Link } from 'react-router-dom'

const CONTACT_EMAIL = 'antajl@yandex.ru'
const DISCLAIMER =
  'Независимая статистика по открытым протоколам. Не является официальным рейтингом РКФ.'

export function HomeFooter() {
  return (
    <footer
      className="mt-1 rounded-2xl border border-old-money-200/80 bg-white/75 backdrop-blur-sm shadow-xs overflow-hidden text-center"
      data-home-reveal
    >
      <nav
        aria-label="Навигация в подвале"
        className="flex flex-wrap items-center justify-center gap-x-0 sm:gap-x-1 bg-cream-50/75 border-b border-old-money-200/70 px-1.5 sm:px-3"
      >
        <Link
          to="/breeds/"
          className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1.5 sm:px-2 text-[11px] sm:text-xs font-medium text-charcoal-800 transition-colors hover:text-camel-800 hover:underline underline-offset-2"
        >
          Каталог пород
        </Link>
        <span className="select-none text-[11px] sm:text-xs text-old-money-400" aria-hidden="true">
          ·
        </span>
        <Link
          to="/guide/"
          className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1.5 sm:px-2 text-[11px] sm:text-xs font-medium text-charcoal-800 transition-colors hover:text-camel-800 hover:underline underline-offset-2"
        >
          Справочник и правила
        </Link>
        <span className="select-none text-[11px] sm:text-xs text-old-money-400" aria-hidden="true">
          ·
        </span>
        <Link
          to="/about/"
          className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1.5 sm:px-2 text-[11px] sm:text-xs font-medium text-charcoal-800 transition-colors hover:text-camel-800 hover:underline underline-offset-2"
        >
          О проекте
        </Link>
        <span className="select-none text-[11px] sm:text-xs text-old-money-400" aria-hidden="true">
          ·
        </span>
        <Link
          to="/privacy/"
          className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1.5 sm:px-2 text-[11px] sm:text-xs font-medium text-charcoal-800 transition-colors hover:text-camel-800 hover:underline underline-offset-2"
        >
          Политика ПДн
        </Link>
      </nav>

      <div className="px-4 py-3">
        <p className="mx-auto max-w-[320px] sm:max-w-md text-[11px] leading-[1.45] text-charcoal-600 text-balance">
          {DISCLAIMER}
        </p>

        <p className="mt-2.5 pt-2.5 border-t border-old-money-200/60 text-[11.5px] leading-snug text-charcoal-600">
          Вопросы и правки данных:{' '}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="relative inline-flex items-center font-semibold text-camel-700 transition-colors hover:text-camel-800 hover:underline underline-offset-2 before:absolute before:-inset-x-2 before:-inset-y-2 before:content-['']"
          >
            {CONTACT_EMAIL}
          </a>
        </p>
      </div>
    </footer>
  )
}
