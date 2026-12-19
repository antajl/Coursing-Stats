import { startTransition } from 'react'
import { flushSync } from 'react-dom'

type ViewTransitionDocument = Document & {
  startViewTransition?: (cb: () => void | Promise<void>) => { finished: Promise<void> }
}

let pendingCommit: (() => void) | null = null

/**
 * Вызывать из useEffect после каждого React-коммита: резолвит ожидание
 * concurrent-морфа (см. startMorphTransition concurrent=true).
 */
export function notifyMorphCommitted() {
  const fn = pendingCommit
  pendingCommit = null
  fn?.()
}

/**
 * View Transitions API с fallback на мгновенное обновление (паттерн Tabelium).
 * Возвращает Promise, резолвящийся после завершения анимации (или сразу
 * при fallback) — для пост-эффектов вроде scrollIntoView.
 *
 * concurrent=false (default): update через flushSync — DOM-снапшот «до/после»
 * корректен, но весь rerender блокирует main thread. Так сделано для OPEN —
 * обновление дешёвое (размонтирование сетки + монтирование панели).
 *
 * concurrent=true: update через startTransition — React рендерит в фоне
 * (time-slicing, без longtask'ов); callback возвращает promise, который
 * резолвится из notifyMorphCommitted() после реального коммита — VT снимает
 * «новый» снапшот на актуальном DOM. Для CLOSE (монтирование годовой сетки).
 */
export function startMorphTransition(
  update: () => void,
  after?: () => void,
  concurrent = false,
): Promise<void> {
  const d = document as ViewTransitionDocument
  if (typeof d.startViewTransition === 'function') {
    const transition = d.startViewTransition(() => {
      if (concurrent) {
        return new Promise<void>((resolve) => {
          pendingCommit = () => {
            resolve()
            after?.()
          }
          startTransition(update)
        })
      }
      flushSync(update)
      after?.()
    })
    return transition.finished.catch(() => {})
  }
  update()
  after?.()
  return Promise.resolve()
}
