import { flushSync } from 'react-dom'

type ViewTransitionDocument = Document & {
  startViewTransition?: (cb: () => void) => { finished: Promise<void> }
}

/**
 * View Transitions API с fallback на мгновенное обновление (паттерн Tabelium).
 * update выполняется синхронно через flushSync — DOM-снапшот «до/после» корректен.
 */
export function startMorphTransition(update: () => void, after?: () => void) {
  const d = document as ViewTransitionDocument
  if (typeof d.startViewTransition === 'function') {
    d.startViewTransition(() => {
      flushSync(update)
      after?.()
    })
  } else {
    update()
    after?.()
  }
}
