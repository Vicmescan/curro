import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

export interface PersistedStore<T> {
  get(): T;
  set(update: T | ((prev: T) => T)): void;
  subscribe(listener: () => void): () => void;
  /** Se resuelve cuando se ha leído el valor guardado. */
  ready: Promise<void>;
}

/** Estado global mínimo que se guarda en AsyncStorage en cada cambio. */
export function createPersistedStore<T>(
  key: string,
  initial: T,
  migrate: (stored: T) => T = (s) => s,
): PersistedStore<T> {
  let state = initial;
  let changedBeforeHydration = false;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  const ready = AsyncStorage.getItem(key)
    .then((raw) => {
      if (raw != null && !changedBeforeHydration) state = migrate(JSON.parse(raw) as T);
    })
    .catch((error) => console.warn(`No se pudo leer "${key}"`, error))
    .finally(emit);

  return {
    get: () => state,
    set(update) {
      state = typeof update === 'function' ? (update as (prev: T) => T)(state) : update;
      changedBeforeHydration = true;
      emit();
      AsyncStorage.setItem(key, JSON.stringify(state)).catch((error) =>
        console.warn(`No se pudo guardar "${key}"`, error),
      );
    },
    subscribe,
    ready,
  };
}

/**
 * Suscribe el componente al store. Tiene que ser una función `useXxx` (no un método `store.use()`):
 * el React Compiler solo reconoce como hooks los nombres `use` + mayúscula y memoizaría la llamada.
 */
export function useStore<T>(store: PersistedStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get);
}
