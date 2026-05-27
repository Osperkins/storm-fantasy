import { ru, type TranslationKey } from './ru'

/** Returns a `t(key, vars?)` function that always uses the Russian locale. */
export function useT() {
  const t = (key: TranslationKey, vars?: Record<string, string | number>): string => {
    let text: string = (ru as Record<string, string>)[key] ?? key

    if (vars) {
      Object.entries(vars).forEach(([k, v]) => {
        text = text.replace(`{${k}}`, String(v))
      })
    }
    return text
  }

  return { t }
}

export type { TranslationKey }
