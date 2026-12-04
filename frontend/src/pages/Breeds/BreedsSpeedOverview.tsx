import { ChevronDown } from 'lucide-react'

export const BREEDS_FAQS = [
  {
    question: 'Какая порода собак самая быстрая в бегах по реальным замерам?',
    answer:
      'По данным инструментальных замеров и протоколов бегов на Курсинг Статс лидируют уиппеты (до 65 км/ч в пике), грейхаунды (до 67–72 км/ч), русские псовые борзые и салюки (до 55–58 км/ч), а также басенджи, левретки и хортые борзые.',
  },
  {
    question: 'Как формируется рейтинг собак и пород в бегах и курсинге?',
    answer:
      'Сводный рейтинг строится автоматически на основе открытых протоколов состязаний РКФ и радарных замеров скорости с 2015 года. Учитываются пиковая скорость (км/ч), количество участников, число проведённых забегов и золотые медали.',
  },
  {
    question: 'Какие породы участвуют в собачьих бегах и курсинге в России?',
    answer:
      'В состязаниях участвуют не только борзые 10-й группы FCI (уиппет, салюки, РПБ, левретка, грейхаунд, афган), но и примитивные породы 5-й группы (басенджи, фараонова собака, чирнеко, поденко), а также родезийские риджбеки и спортивные породы в зачёте БЗМП.',
  },
  {
    question: 'Чем бега борзых (рейсинг) отличаются от курсинга?',
    answer:
      'В бегах (рейсинге) собаки стартуют из боксов по овальному треку, а победитель определяется по чистому времени и фотофинишу. В курсинге собаки бегут по пересечённой местности за механической приманкой, где судьи оценивают скорость, азарт, маневренность, выносливость и преследование.',
  },
]

export function BreedsFaqSection() {
  return (
    <section
      aria-labelledby="breeds-faq-heading"
      className="rounded-xl border border-old-money-200 bg-white overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-old-money-100 bg-old-money-50/40">
        <h2 id="breeds-faq-heading" className="text-sm sm:text-base font-bold text-charcoal-900">
          Частые вопросы о рейтинге собак в бегах
        </h2>
      </div>
      <div className="divide-y divide-old-money-100">
        {BREEDS_FAQS.map((faq) => (
          <details key={faq.question} className="group">
            <summary className="flex items-center justify-between gap-3 px-4 py-3 min-h-[44px] text-xs sm:text-sm font-semibold text-charcoal-900 cursor-pointer list-none hover:bg-old-money-50/40 transition-colors">
              <span>{faq.question}</span>
              <ChevronDown
                className="w-4 h-4 text-charcoal-400 shrink-0 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="px-4 pb-3.5 text-xs sm:text-sm text-charcoal-600 leading-relaxed">
              {faq.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  )
}
