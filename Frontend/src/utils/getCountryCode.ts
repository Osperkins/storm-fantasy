const countryMap: Record<
  string,
  string
> = {
  Russia: 'ru',
  Russian: 'ru',
  RU: 'ru',

  Ukraine: 'ua',
  Ukrainian: 'ua',
  UA: 'ua',

  Kazakhstan: 'kz',
  KZ: 'kz',

  Argentina: 'ar',
  AR: 'ar',

  Belarus: 'by',

  Finland: 'fi',

  Germany: 'de',

  Poland: 'pl',
  PL: 'pl',

  'Czech Republic': 'cz',
  Czechia: 'cz',
  Czech: 'cz',
  CZ: 'cz',

  Latvia: 'lv',
  LV: 'lv',

  Lithuania: 'lt',
  LT: 'lt',

  Estonia: 'ee',
  EE: 'ee',

  Serbia: 'rs',

  USA: 'us',

  Canada: 'ca',

  Brazil: 'br',

  Israel: 'il',
}

export const getCountryCode = (
  country: string
) => {
  if (!country) {
    return 'un'
  }

  const normalized =
    country.trim()

  return (
    countryMap[
      normalized
    ] || 'un'
  )
}