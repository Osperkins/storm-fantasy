const countryMap: Record<
  string,
  string
> = {
  Russia: 'RU',
  Russian: 'RU',

  Ukraine: 'UA',
  Ukrainian: 'UA',

  Kazakhstan: 'KZ',

  Argentina: 'AR',

  Belarus: 'BY',

  Finland: 'FI',

  Germany: 'DE',

  Poland: 'PL',

  Serbia: 'RS',

  USA: 'US',

  Canada: 'CA',

  Israel: 'IL',

  Peru: 'PE',
}

export const getFlagEmoji = (
  country: string
) => {
  if (!country) {
    return '🌍'
  }

  const code =
    countryMap[country] ||
    country

  return code
    .toUpperCase()
    .replace(
      /./g,
      (char) =>
        String.fromCodePoint(
          127397 +
            char.charCodeAt(0)
        )
    )
}