const players: Player[] =
  rows.map((row: any) => {
    const mmr =
      Number(
        row['MMR']
      ) || 0

    const nickname =
      row['Nickname'] ||
      row['nickname'] ||
      'Unknown'

    const steamId =
      row['Steam ID'] ||
      row['steamId'] ||
      row['steamid'] ||
      nickname

    const role =
      row['Position'] ||
      row['Role'] ||
      'Support'

    const country =
      row['Country'] ||
      'Unknown'

    return {
      id: Number(
        steamId
      ),

      nickname,

      mmr,

      role,

      country,

      fantasyPoints:
        Math.floor(
          Math.random() * 150
        ),

      avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${nickname}`,
    }
  })