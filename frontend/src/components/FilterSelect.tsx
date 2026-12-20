import { useId } from 'react'
import { ChevronDown, Check } from 'lucide-react'
import ModernDropdown from './ui/ModernDropdown'

/**
 * Кастомный выпадающий список для фильтра на базе ModernDropdown.
 */
export default function FilterSelect({
  label,
  ariaLabel,
  value,
  onChange,
  options,
  allLabel,
  disabled = false,
  className = '',
  selectClassName = '',
}: {
  label?: string
  ariaLabel?: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  allLabel?: string
  disabled?: boolean
  className?: string
  selectClassName?: string
}) {
  const id = useId()
  const screenReaderLabel = ariaLabel || label
  const currentOption = options.find((opt) => opt.value === value)
  const displayLabel = currentOption?.label ?? allLabel ?? (value || 'Выбрать')

  const triggerBase =
    'inline-flex h-8 w-full min-w-0 max-w-full items-center justify-between gap-2 px-3 bg-white border-[1.5px] border-old-money-300 rounded-lg text-xs font-medium text-charcoal-700 hover:border-camel-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-camel-500/60 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'

  return (
    <div className={className}>
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-semibold text-old-money-700 mb-2"
        >
          {label}
        </label>
      )}
      {!label && screenReaderLabel && (
        <label htmlFor={id} className="sr-only">
          {screenReaderLabel}
        </label>
      )}
      <ModernDropdown
        portal
        closeOnScroll
        className="w-full"
        trigger={
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-label={screenReaderLabel}
            className={`${triggerBase} ${selectClassName}`.trim()}
          >
            <span className="truncate">{displayLabel}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-charcoal-500" aria-hidden="true" />
          </button>
        }
      >
        {(close) => (
          <div className="max-h-60 min-w-[160px] overflow-y-auto overscroll-contain py-1" role="listbox" aria-label={screenReaderLabel}>
            {allLabel && (
              <button
                type="button"
                role="option"
                aria-selected={value === ''}
                onClick={() => {
                  onChange('')
                  close()
                }}
                className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                  value === ''
                    ? 'bg-camel-50 font-semibold text-camel-900'
                    : 'text-charcoal-700 hover:bg-cream-100'
                }`}
              >
                <span className="truncate">{allLabel}</span>
                {value === '' && <Check className="h-3.5 w-3.5 shrink-0 text-camel-700" aria-hidden="true" />}
              </button>
            )}
            {options.map((opt) => {
              const selected = opt.value === value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(opt.value)
                    close()
                  }}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'bg-camel-50 font-semibold text-camel-900'
                      : 'text-charcoal-700 hover:bg-cream-100'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-camel-700" aria-hidden="true" />}
                </button>
              )
            })}
          </div>
        )}
      </ModernDropdown>
    </div>
  )
}
