const flags: Record<string, string> = {
  Россия: '🇷🇺',
  Украина : '🇺🇦',
  Беларусь: '🇧🇾',
  Казахстан: '🇰🇿',
  Finland: '🇫🇮',
  Sweden: '🇸🇪',
  Германия: '🇩🇪',
  Latvia: 'lt',
  Poland: '🇵🇱',
  Serbia: '🇷🇸',
  Argentina: '🇦🇷',
  Brazil: '🇧🇷',
  Peru: '🇵🇪',
  China: '🇨🇳',
  Philippines: '🇵🇭',
}

export const countryToFlag = (
  country?: string
) => {
  if (!country) {
    return '🌍'
  }

  return (
    flags[country] || '🌍'
  )
}