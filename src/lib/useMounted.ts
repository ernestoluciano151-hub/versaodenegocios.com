import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** Falso no servidor e na primeira passagem, verdadeiro já no browser. */
export function useMounted(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false)
}
