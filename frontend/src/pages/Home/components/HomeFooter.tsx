import { Link } from 'react-router-dom'

const CONTACT_EMAIL = 'antajl@yandex.ru'
const DISCLAIMER =
  'Независимая статистика по открытым протоколам. Не является официальным рейтингом РКФ.'

export function HomeFooter() {
  return (
    <footer
      className="mt-2.5 border-t border-old-money-200/80 pt-1 pb-1 text-center"
      data-home-reveal
    >
      <nav
        aria-label="Навигация в подвале"
        className="flex flex-wrap items-center justify-center gap-x-0.5 gap-y-0"
      >
        <Link
          to="/breeds/"
          className="inline-flex min-h-[44px] items-center px-1.5 text-xs font-medium text-charcoal-800 transition-colors hover:text-camel-800 hover:underline underline-offset-2"
        >
          Каталог пород
        </Link>
        <span className="select-none text-xs text-old-money-400" aria-hidden="true">
          ·
        </span>
        <Link
          to="/guide/"
          className="inline-flex min-h-[44px] items-center px-1.5 text-xs font-medium text-charcoal-800 transition-colors hover:text-camel-800 hover:underline underline-offset-2"
        >
          Справочник и правила
        </Link>
        <span className="select-none text-xs text-old-money-400" aria-hidden="true">
          ·
        </span>
        <Link
          to="/about/"
          className="inline-flex min-h-[44px] items-center px-1.5 text-xs font-medium text-charcoal-800 transition-colors hover:text-camel-800 hover:underline underline-offset-2"
        >
          О проекте
        </Link>
      </nav>

      <p className="mx-auto mt-0.5 max-w-[310px] sm:max-w-md text-[11px] leading-[1.45] text-charcoal-600 text-balance">
        {DISCLAIMER}
      </p>

      <p className="mt-2.5 text-[11.5px] leading-snug text-charcoal-600">
        Вопросы и правки данных:{' '}
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="relative inline-flex items-center font-semibold text-camel-700 transition-colors hover:text-camel-800 hover:underline underline-offset-2 before:absolute before:-inset-x-2 before:-inset-y-3 before:content-['']"
        >
          {CONTACT_EMAIL}
        </a>
      </p>
    </footer>
  )
}
