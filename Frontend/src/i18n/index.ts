import { useLanguageStore } from '../store/languageStore'
import { ru, type TranslationKey } from './ru'
import { en } from './en'

const translations = { ru, en }

/** Returns a `t(key, vars?)` function bound to the current language. */
export function useT() {
  const lang = useLanguageStore((s) => s.lang)

  const t = (key: TranslationKey, vars?: Record<string, string | number>): string => {
    const dict = translations[lang]
    let text: string = (dict as Record<string, string>)[key]
      ?? (translations.ru as Record<string, string>)[key]
      ?? key

    if (vars) {
      Object.entries(vars).forEach(([k, v]) => {
        text = text.replace(`{${k}}`, String(v))
      })
    }
    return text
  }

  return { t, lang }
}

export type { TranslationKey }
