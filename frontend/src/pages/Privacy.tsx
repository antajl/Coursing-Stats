import { Link } from 'react-router-dom'
import { ShieldCheck, Database, Cookie, Mail, ArrowLeft } from 'lucide-react'
import { SEO } from '../components/SEO'

const CONTACT_EMAIL = 'antajl@yandex.ru'

export default function Privacy() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-10">
      <SEO
        title="Политика обработки персональных данных"
        description="Политика обработки персональных данных и использования cookies на независимом портале Курсинг Статс (152-ФЗ)."
        canonicalUrl="https://coursing-stats.ru/privacy/"
      />

      <header className="rounded-2xl border border-old-money-200/80 bg-white/80 backdrop-blur-sm p-5 sm:p-6 shadow-xs">
        <Link
          to="/"
          className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 text-xs font-semibold text-camel-700 hover:text-camel-800 hover:underline underline-offset-2 mb-3 -mt-2 sm:mt-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          <span>На главную</span>
        </Link>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-old-money-200/80 bg-cream-50 text-camel-700">
            <ShieldCheck className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-charcoal-900 tracking-tight">
              Политика обработки персональных данных
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-charcoal-600">
              Редакция от 20 декабря 2026 года · Федеральный закон № 152-ФЗ
            </p>
          </div>
        </div>
      </header>

      <section className="rounded-2xl border border-old-money-200/80 bg-white/80 backdrop-blur-sm p-5 sm:p-6 shadow-xs space-y-3 text-sm leading-relaxed text-charcoal-700">
        <h2 className="text-base font-bold text-charcoal-900">1. Общие положения</h2>
        <p>
          Настоящая политика определяет порядок обработки и защиты информации о пользователях независимого
          некоммерческого портала <strong>Курсинг Статс</strong> (<code>https://coursing-stats.ru/</code>).
        </p>
        <p>
          Сайт публикует исключительно общедоступные спортивные и выставочные результаты собак из открытых
          протоколов. Персональные данные владельцев собак (телефоны, адреса, паспортные данные) не собираются и не
          публикуются.
        </p>
      </section>

      <section className="rounded-2xl border border-old-money-200/80 bg-white/80 backdrop-blur-sm p-5 sm:p-6 shadow-xs space-y-3 text-sm leading-relaxed text-charcoal-700">
        <div className="flex items-center gap-2">
          <Cookie className="h-4 w-4 text-camel-700 shrink-0" aria-hidden />
          <h2 className="text-base font-bold text-charcoal-900">2. Cookies и веб-аналитика</h2>
        </div>
        <p>
          Для оценки посещаемости и стабильности интерфейса на сайте используется сервис веб-аналитики{' '}
          <strong>Яндекс.Метрика</strong> (счётчик № 110619327), который обрабатывает обезличенные технические данные:
          тип устройства и браузера, IP-адрес, реферер, сведения о просмотренных страницах и файлы cookies.
        </p>
        <p>
          В браузере пользователя также сохраняются локальные настройки интерфейса (<code>localStorage</code>):
          выбранная тема, избранные собаки и статус закрытия уведомления о cookies. Эти данные не передаются третьим
          лицам. Вы можете отключить cookies или ограничить аналитику в настройках вашего браузера.
        </p>
      </section>

      <section className="rounded-2xl border border-old-money-200/80 bg-white/80 backdrop-blur-sm p-5 sm:p-6 shadow-xs space-y-3 text-sm leading-relaxed text-charcoal-700">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-camel-700 shrink-0" aria-hidden />
          <h2 className="text-base font-bold text-charcoal-900">3. Локализация и хранение данных</h2>
        </div>
        <p>
          Инфраструктура сайта и статические архивы размещены в Российской Федерации (<strong>Yandex Object Storage</strong>).
          Аналитика Яндекс.Метрики обрабатывается компанией ООО «ЯНДЕКС» на территории РФ. Сторонние зарубежные
          счётчики аналитики (включая Google Analytics) на сайте отключены.
        </p>
        <p>
          При использовании раздела «РКФ Трекер» авторизация происходит напрямую с сервисом{' '}
          <code>rkf.online</code> без сохранения паролей на стороне Курсинг Статс. Подробнее — в{' '}
          <Link to="/tracker/privacy/" className="font-medium text-camel-700 underline underline-offset-2 hover:text-camel-800">
            Политике конфиденциальности расширения РКФ Трекер
          </Link>
          .
        </p>
      </section>

      <section className="rounded-2xl border border-old-money-200/80 bg-white/80 backdrop-blur-sm p-5 sm:p-6 shadow-xs space-y-3 text-sm leading-relaxed text-charcoal-700">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-camel-700 shrink-0" aria-hidden />
          <h2 className="text-base font-bold text-charcoal-900">4. Права пользователей и контакты</h2>
        </div>
        <p>
          По вопросам обработки данных, удаления неточной информации или отзыва согласия вы можете связаться с
          администратором проекта по электронной почте:{' '}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-semibold text-camel-700 underline underline-offset-2 hover:text-camel-800"
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </section>
    </div>
  )
}
