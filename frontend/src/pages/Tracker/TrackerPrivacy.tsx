import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, Lock, Database, Bell, Globe } from 'lucide-react';
import { SectionFooter } from '../../components/SectionFooter';
import { SEO } from '../../components/SEO';

export default function TrackerPrivacy() {
  return (
    <div className="min-h-screen min-h-dvh flex flex-col">
      <SEO
        title="Политика конфиденциальности — РКФ Трекер"
        description="Порядок обработки данных браузерным расширением «CoursingStats • Заявки РКФ» и веб-интерфейсом РКФ Трекера на coursing-stats.ru."
        canonicalUrl="https://coursing-stats.ru/tracker/privacy/"
      />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/tracker/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-camel-800 hover:text-camel-950 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Вернуться в РКФ Трекер</span>
          </Link>
          <span className="text-[11px] font-mono text-charcoal-500">
            Редакция от 04.12.2026
          </span>
        </div>

        <section className="cs-glass-card bg-white rounded-2xl p-6 sm:p-8 space-y-6">
          <header className="space-y-2 border-b border-old-money-100 pb-5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-cream-100 border border-camel-200/80 text-[11px] font-semibold text-camel-900">
              <ShieldCheck className="w-3.5 h-3.5 text-camel-700" />
              <span>Privacy Policy • Chrome Web Store</span>
            </div>
            <h1 className="font-serif text-xl sm:text-2xl font-bold text-charcoal-900">
              Политика конфиденциальности расширения «CoursingStats • Заявки РКФ»
            </h1>
            <p className="text-xs sm:text-sm text-charcoal-600 leading-relaxed">
              Настоящая политика описывает порядок обработки данных браузерным расширением
              «CoursingStats • Заявки РКФ» и сопутствующим веб-интерфейсом на домене{' '}
              <span className="font-mono text-charcoal-800">coursing-stats.ru</span>. Расширение
              является неофициальным инструментом проекта CoursingStats и не аффилировано с РКФ.
            </p>
          </header>

          <div className="space-y-5 text-xs sm:text-sm text-charcoal-700 leading-relaxed">
            <div className="space-y-1.5">
              <h2 className="flex items-center gap-2 font-bold text-charcoal-900 text-sm sm:text-base">
                <Lock className="w-4 h-4 text-camel-700 shrink-0" />
                <span>1. Какие данные используются</span>
              </h2>
              <p>
                Для отображения статусов заявок и документов расширение считывает токен текущей
                авторизованной сессии (<code className="font-mono text-charcoal-900">apikey</code>)
                и публичный идентификатор профиля пользователя непосредственно из{' '}
                <code className="font-mono text-charcoal-900">localStorage</code> открытой вкладки{' '}
                <code className="font-mono text-charcoal-900">rkf.online</code>. Логин и пароль от
                личного кабинета РКФ Онлайн расширением не запрашиваются и не сохраняются.
              </p>
            </div>

            <div className="space-y-1.5">
              <h2 className="flex items-center gap-2 font-bold text-charcoal-900 text-sm sm:text-base">
                <Database className="w-4 h-4 text-camel-700 shrink-0" />
                <span>2. Где хранятся данные</span>
              </h2>
              <p>
                Токен сессии, кэш списка заявок, история смены статусов и пользовательские настройки
                хранятся исключительно локально в браузере пользователя (в{' '}
                <code className="font-mono text-charcoal-900">chrome.storage.local</code>). Передача
                токена на серверную инфраструктуру CoursingStats (Cloudflare Workers KV с шифрованием
                AES-GCM) происходит только по прямому нажатию кнопки «Подключить Telegram-бота» для
                активации уведомлений.
              </p>
            </div>

            <div className="space-y-1.5">
              <h2 className="flex items-center gap-2 font-bold text-charcoal-900 text-sm sm:text-base">
                <Globe className="w-4 h-4 text-camel-700 shrink-0" />
                <span>3. Сетевые запросы и передача третьим лицам</span>
              </h2>
              <p>
                Расширение не содержит трекеров рекламы, сторонней аналитики и не продаёт, не
                передаёт и не раскрывает данные пользователей третьим лицам. Сетевые обращения
                выполняются строго к официальному API <code className="font-mono text-charcoal-900">rkf.online</code>{' '}
                (для получения статусов ваших заявок) и к сервисам{' '}
                <code className="font-mono text-charcoal-900">coursing-stats.ru</code> (для
                синхронизации графика состязаний РКФ и авторизации в Telegram-боте по запросу).
              </p>
            </div>

            <div className="space-y-1.5">
              <h2 className="flex items-center gap-2 font-bold text-charcoal-900 text-sm sm:text-base">
                <Bell className="w-4 h-4 text-camel-700 shrink-0" />
                <span>4. Используемые разрешения браузера</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <code className="font-mono text-charcoal-900">storage</code> — локальное хранение
                  кэша заявок, истории статусов и настроек уведомлений.
                </li>
                <li>
                  <code className="font-mono text-charcoal-900">alarms</code> и{' '}
                  <code className="font-mono text-charcoal-900">notifications</code> — периодическая
                  фоновая проверка изменений статусов и показ системных уведомлений о готовности
                  дипломов.
                </li>
                <li>
                  <code className="font-mono text-charcoal-900">tabs</code> и{' '}
                  <code className="font-mono text-charcoal-900">scripting</code> — однократное
                  обнаружение уже открытой вкладки{' '}
                  <code className="font-mono text-charcoal-900">rkf.online</code> для бесшовной
                  авторизации без повторного ввода пароля.
                </li>
              </ul>
            </div>

            <div className="pt-3 border-t border-old-money-100 text-xs text-charcoal-500">
              Вы можете в любой момент очистить все сохранённые данные через кнопку «Выйти из
              профиля» в настройках расширения или удалив расширение из браузера. По вопросам
              конфиденциальности обращайтесь через{' '}
              <a
                href="https://t.me/coursing_stats_bot"
                target="_blank"
                rel="noopener noreferrer"
                className="text-camel-800 underline hover:text-camel-950"
              >
                @coursing_stats_bot
              </a>
              .
            </div>
          </div>
        </section>
      </main>

      <SectionFooter />
    </div>
  );
}
