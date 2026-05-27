"""
Pre-defined pool of 100 player events — 25 per role.
All descriptions reference real tracked stats:
  kills · deaths · assists · last_hits · gpm · hero_damage · tower_damage · healing

Structure of each event:
    id   : int  (1–100, globally unique)
    icon : str  (emoji)
    name : str  (Russian display name)
    desc : str  (Russian condition description — what stat scenario this represents)
    type : 'buff' | 'debuff'

The pct magnitude (5–30%) is randomised server-side at roll time.
IDs 1–25   → Carry
IDs 26–50  → Mid
IDs 51–75  → Offlane
IDs 76–100 → Support
"""

EVENTS_POOL: dict[str, list[dict]] = {

    # ══════════════════════════════════════════════════════════════════
    # CARRY  (позиция 1)
    # Ключевые статы: GPM, Last Hits, Kills, Deaths, Hero Damage, Tower Damage
    # ══════════════════════════════════════════════════════════════════
    "Carry": [
        # ── Buffs (13) ────────────────────────────────────────────────
        {"id": 1,  "icon": "🎯", "name": "Мастер добива",      "desc": "Last Hits — лучший показатель среди всех 10 игроков матча",                   "type": "buff"},
        {"id": 2,  "icon": "💰", "name": "GPM лидер",          "desc": "GPM выше, чем у любого другого игрока в лобби",                               "type": "buff"},
        {"id": 3,  "icon": "⚔️", "name": "Серийный убийца",   "desc": "3 и более убийств при 0 смертях",                                             "type": "buff"},
        {"id": 4,  "icon": "🔥", "name": "Бессмертный",        "desc": "0 смертей на протяжении всего матча",                                         "type": "buff"},
        {"id": 5,  "icon": "💥", "name": "Главный дамагер",    "desc": "Hero damage выше, чем у каждого союзника",                                    "type": "buff"},
        {"id": 6,  "icon": "⚡", "name": "GPM 600+",           "desc": "Итоговый GPM превысил отметку 600",                                           "type": "buff"},
        {"id": 7,  "icon": "🌟", "name": "Топ убийств",        "desc": "Наибольшее количество kills среди всех 10 игроков",                           "type": "buff"},
        {"id": 8,  "icon": "💎", "name": "400+ Last Hits",     "desc": "Итоговый показатель Last Hits превысил 400",                                  "type": "buff"},
        {"id": 9,  "icon": "🏹", "name": "Идеальный K/D",      "desc": "Отношение kills к deaths ≥ 3.0",                                              "type": "buff"},
        {"id": 10, "icon": "🚀", "name": "Лучший в матче",     "desc": "Наибольший суммарный fantasy-балл среди всех 10 игроков",                     "type": "buff"},
        {"id": 11, "icon": "👑", "name": "Вышкодав",           "desc": "Tower damage > 5 000 за матч",                                                "type": "buff"},
        {"id": 12, "icon": "🎪", "name": "Топ-3 по урону",     "desc": "Hero damage входит в топ-3 среди всех игроков матча",                         "type": "buff"},
        {"id": 13, "icon": "🦅", "name": "Совершенный матч",   "desc": "Kills ≥ 5, Deaths = 0, Last Hits ≥ 250 — все три условия одновременно",       "type": "buff"},
        # ── Debuffs (12) ─────────────────────────────────────────────
        {"id": 14, "icon": "💀", "name": "Ранний фид",         "desc": "3 и более смертей в первые 15 минут матча",                                   "type": "debuff"},
        {"id": 15, "icon": "😴", "name": "GPM < 350",          "desc": "Итоговый GPM ниже 350 — неэффективный фарм",                                  "type": "debuff"},
        {"id": 16, "icon": "💸", "name": "CS провал",          "desc": "Last Hits ниже среднего по лобби",                                            "type": "debuff"},
        {"id": 17, "icon": "🐢", "name": "Last Hits < 100",    "desc": "Итоговый Last Hits не достиг 100 за весь матч",                               "type": "debuff"},
        {"id": 18, "icon": "👻", "name": "Пассивный кэрри",    "desc": "Kills < 2 при Deaths > 3",                                                    "type": "debuff"},
        {"id": 19, "icon": "🌪️","name": "Фидер",              "desc": "Deaths > 6 за матч",                                                          "type": "debuff"},
        {"id": 20, "icon": "🎭", "name": "Нет урона",          "desc": "Hero damage < 10 000 за матч",                                                "type": "debuff"},
        {"id": 21, "icon": "❌", "name": "Ноль башенного",     "desc": "Tower damage = 0 — не атаковал строения",                                     "type": "debuff"},
        {"id": 22, "icon": "🔴", "name": "Deaths > Kills",     "desc": "Количество смертей превышает количество убийств",                             "type": "debuff"},
        {"id": 23, "icon": "😤", "name": "Нет убийств",        "desc": "0 kills за весь матч",                                                        "type": "debuff"},
        {"id": 24, "icon": "🎰", "name": "Антифарм",           "desc": "Last Hits — наименьший в команде",                                            "type": "debuff"},
        {"id": 25, "icon": "🌑", "name": "Провальный матч",    "desc": "GPM < 300 и Deaths > 4 — оба условия выполнены одновременно",                 "type": "debuff"},
    ],

    # ══════════════════════════════════════════════════════════════════
    # MID  (позиция 2)
    # Ключевые статы: Hero Damage, Kills, Deaths, GPM, XPM, Assists
    # ══════════════════════════════════════════════════════════════════
    "Mid": [
        # ── Buffs (13) ────────────────────────────────────────────────
        {"id": 26, "icon": "🌟", "name": "Соло-убийца",        "desc": "Kills > 5 при Assists < 3 — самостоятельный убийца",                          "type": "buff"},
        {"id": 27, "icon": "🗺️", "name": "Нюк-снайпер",        "desc": "Hero damage > 25 000 за матч",                                                "type": "buff"},
        {"id": 28, "icon": "🎯", "name": "Чистый K/D",         "desc": "Kills > 5 при Deaths < 2",                                                    "type": "buff"},
        {"id": 29, "icon": "🚀", "name": "XPM лидер",          "desc": "Наибольший XPM среди всех 10 игроков матча",                                  "type": "buff"},
        {"id": 30, "icon": "💡", "name": "Двойной топ",        "desc": "Топ-1 по GPM И топ-1 по Hero damage среди своей команды",                     "type": "buff"},
        {"id": 31, "icon": "🦊", "name": "Активный роумер",    "desc": "Assists > 10 при GPM > 400",                                                  "type": "buff"},
        {"id": 32, "icon": "⚡", "name": "Hero damage 30k+",  "desc": "Hero damage превысил 30 000 за матч",                                          "type": "buff"},
        {"id": 33, "icon": "🔮", "name": "Kills + Assists 15+","desc": "Сумма Kills и Assists превышает 15",                                           "type": "buff"},
        {"id": 34, "icon": "🏹", "name": "Доминирование",      "desc": "Kills > 7 за матч",                                                           "type": "buff"},
        {"id": 35, "icon": "🌙", "name": "Живучий дамагер",    "desc": "Deaths < 2 при Hero damage > 20 000",                                         "type": "buff"},
        {"id": 36, "icon": "💜", "name": "Урон / смерть",      "desc": "Отношение Hero damage к Deaths > 6 000",                                      "type": "buff"},
        {"id": 37, "icon": "🛡️","name": "Живучий миддер",     "desc": "Deaths < 2 при Kills + Assists > 10",                                          "type": "buff"},
        {"id": 38, "icon": "🌊", "name": "Лучший мид матча",   "desc": "Наибольший суммарный fantasy-балл среди обоих миддеров",                      "type": "buff"},
        # ── Debuffs (12) ─────────────────────────────────────────────
        {"id": 39, "icon": "🕳️", "name": "Пассивный мид",     "desc": "Kills < 2, Assists < 3 — никак не повлиял на карту",                          "type": "debuff"},
        {"id": 40, "icon": "💀", "name": "Загнан на лайне",    "desc": "Deaths > 5, Kills < 3",                                                       "type": "debuff"},
        {"id": 41, "icon": "😵", "name": "Нет урона",          "desc": "Hero damage < 8 000 при Deaths > 4",                                          "type": "debuff"},
        {"id": 42, "icon": "💸", "name": "GPM ниже нормы",     "desc": "GPM ниже среднего для позиции 2 (< 450)",                                     "type": "debuff"},
        {"id": 43, "icon": "🐢", "name": "XPM < 400",          "desc": "Итоговый XPM ниже 400 — уступает по опыту",                                   "type": "debuff"},
        {"id": 44, "icon": "👻", "name": "Невидимый мид",      "desc": "Assists < 3 и Kills < 3 — не повлиял на исход",                               "type": "debuff"},
        {"id": 45, "icon": "🌪️","name": "Deaths > 7",          "desc": "Умер более 7 раз за матч",                                                    "type": "debuff"},
        {"id": 46, "icon": "❌", "name": "Hero damage < 5k",   "desc": "Нанёс менее 5 000 hero damage за весь матч",                                  "type": "debuff"},
        {"id": 47, "icon": "🔴", "name": "Deaths > Kills × 2", "desc": "Количество deaths вдвое превышает количество kills",                          "type": "debuff"},
        {"id": 48, "icon": "😤", "name": "0 убийств",          "desc": "0 kills за весь матч",                                                        "type": "debuff"},
        {"id": 49, "icon": "🎰", "name": "Провал урона",       "desc": "Hero damage < 6 000 при Deaths > 3",                                          "type": "debuff"},
        {"id": 50, "icon": "🌑", "name": "Провальный мид",     "desc": "GPM < 350 и Hero damage < 8 000 — оба условия одновременно",                  "type": "debuff"},
    ],

    # ══════════════════════════════════════════════════════════════════
    # OFFLANE  (позиция 3)
    # Ключевые статы: Assists, Deaths, Kills, Tower Damage, Hero Damage, GPM
    # ══════════════════════════════════════════════════════════════════
    "Offlane": [
        # ── Buffs (13) ────────────────────────────────────────────────
        {"id": 51, "icon": "🛡️","name": "Живой танк",          "desc": "Deaths < 3 при Kills + Assists > 12",                                          "type": "buff"},
        {"id": 52, "icon": "💥", "name": "Топ ассистов",        "desc": "Assists — лучший показатель в команде",                                       "type": "buff"},
        {"id": 53, "icon": "🔱", "name": "Бессмертный",         "desc": "0 смертей за весь матч",                                                      "type": "buff"},
        {"id": 54, "icon": "🌊", "name": "Tower damage 8k+",    "desc": "Tower damage превысил 8 000 за матч",                                         "type": "buff"},
        {"id": 55, "icon": "🏗️", "name": "Пушер",              "desc": "Tower damage — наибольший в команде",                                         "type": "buff"},
        {"id": 56, "icon": "⚡", "name": "Assists > 15",        "desc": "Принял участие в 15 и более убийствах за матч",                               "type": "buff"},
        {"id": 57, "icon": "🏆", "name": "Лучший офф",          "desc": "Kills + Assists > 15 при Deaths < 4",                                         "type": "buff"},
        {"id": 58, "icon": "🌟", "name": "Дамагер-танк",        "desc": "Hero damage > 15 000 при Deaths < 3",                                         "type": "buff"},
        {"id": 59, "icon": "🔮", "name": "Ранний контроль",     "desc": "Kills > 5 при Assists > 8",                                                   "type": "buff"},
        {"id": 60, "icon": "💪", "name": "Непоколебимый",       "desc": "Deaths < 2, Kills > 4, Assists > 6 — все три условия",                        "type": "buff"},
        {"id": 61, "icon": "🦾", "name": "Командный вклад",     "desc": "Assists > 12 при Hero damage > 12 000",                                       "type": "buff"},
        {"id": 62, "icon": "🐉", "name": "Carries hard",        "desc": "Kills > 8 за матч — нетипично для позиции 3",                                 "type": "buff"},
        {"id": 63, "icon": "🎯", "name": "Лучший матч",         "desc": "Наибольший суммарный fantasy-балл среди обоих офф-лейнеров",                  "type": "buff"},
        # ── Debuffs (12) ─────────────────────────────────────────────
        {"id": 64, "icon": "💀", "name": "Ранние смерти",       "desc": "2 и более смертей в первые 5 минут матча",                                    "type": "debuff"},
        {"id": 65, "icon": "😴", "name": "Нулевой вклад",       "desc": "Kills < 2, Assists < 5, Deaths > 4 — все три условия",                        "type": "debuff"},
        {"id": 66, "icon": "💸", "name": "GPM < 250",           "desc": "GPM ниже 250 — нет ресурсов на ключевые предметы",                            "type": "debuff"},
        {"id": 67, "icon": "🐢", "name": "Assists < 4",         "desc": "Принял участие в менее 4 убийствах — изолирован",                             "type": "debuff"},
        {"id": 68, "icon": "👻", "name": "В лесу",              "desc": "GPM < 300 при Assists < 4 — фармит вместо игры",                              "type": "debuff"},
        {"id": 69, "icon": "🌪️","name": "Deaths > 8",           "desc": "Умер более 8 раз за матч",                                                    "type": "debuff"},
        {"id": 70, "icon": "❌", "name": "Нет урона башням",    "desc": "Tower damage = 0 — не разрушал строения",                                     "type": "debuff"},
        {"id": 71, "icon": "🔴", "name": "Deaths > K+A",        "desc": "Deaths превышает сумму Kills и Assists",                                      "type": "debuff"},
        {"id": 72, "icon": "😤", "name": "Нет инициации",       "desc": "Assists < 3 при Deaths > 4 — ни помочь, ни выжить",                           "type": "debuff"},
        {"id": 73, "icon": "🎰", "name": "0 убийств, 0 ассистов","desc": "Ни одного kills и ни одного assists за матч",                                "type": "debuff"},
        {"id": 74, "icon": "🌑", "name": "Провальный офф",      "desc": "Deaths > 7 и Assists < 4 — оба условия одновременно",                         "type": "debuff"},
        {"id": 75, "icon": "🕳️", "name": "Худший в команде",   "desc": "GPM < 200 — наименьший в команде",                                            "type": "debuff"},
    ],

    # ══════════════════════════════════════════════════════════════════
    # SUPPORT  (позиция 4/5)
    # Ключевые статы: Assists, Deaths, Healing, Hero Damage, Kills, GPM
    # ══════════════════════════════════════════════════════════════════
    "Support": [
        # ── Buffs (13) ────────────────────────────────────────────────
        {"id": 76,  "icon": "✨", "name": "Assists 20+",         "desc": "Принял участие в 20 и более убийствах за матч",                               "type": "buff"},
        {"id": 77,  "icon": "🗺️", "name": "Живой ассистент",    "desc": "Assists > 15 при Deaths < 4",                                                 "type": "buff"},
        {"id": 78,  "icon": "💚", "name": "Healing 5k+",         "desc": "Healing превысил 5 000 за матч",                                              "type": "buff"},
        {"id": 79,  "icon": "🎯", "name": "Assists + Kills 20+", "desc": "Сумма Assists и Kills превышает 20",                                          "type": "buff"},
        {"id": 80,  "icon": "🌟", "name": "Топ ассистов матча",  "desc": "Assists — наибольший показатель среди всех 10 игроков",                       "type": "buff"},
        {"id": 81,  "icon": "🔮", "name": "Идеальный саппорт",   "desc": "Assists > 15 при Deaths < 2",                                                 "type": "buff"},
        {"id": 82,  "icon": "⚡", "name": "Assists 18+",         "desc": "Участвовал в 18 и более убийствах команды",                                   "type": "buff"},
        {"id": 83,  "icon": "🏆", "name": "Целитель",            "desc": "Healing > 8 000 — наибольший хил в матче",                                   "type": "buff"},
        {"id": 84,  "icon": "🦺", "name": "Живой щит",           "desc": "Deaths < 2 за весь матч",                                                     "type": "buff"},
        {"id": 85,  "icon": "🌊", "name": "Дамагер-саппорт",     "desc": "Assists > 12 при Hero damage > 6 000",                                       "type": "buff"},
        {"id": 86,  "icon": "🎪", "name": "Полный пакет",        "desc": "Kills > 2, Assists > 10, Healing > 3 000 — все три условия",                  "type": "buff"},
        {"id": 87,  "icon": "💡", "name": "Эффективный",         "desc": "Assists > 10 при Deaths < 3",                                                 "type": "buff"},
        {"id": 88,  "icon": "💪", "name": "Лучший саппорт",      "desc": "Наибольший суммарный fantasy-балл среди обоих саппортов команды",             "type": "buff"},
        # ── Debuffs (12) ─────────────────────────────────────────────
        {"id": 89,  "icon": "💀", "name": "Deaths > 8",          "desc": "Умер более 8 раз за матч",                                                    "type": "debuff"},
        {"id": 90,  "icon": "😴", "name": "Assists < 5",          "desc": "Принял участие в менее чем 5 убийствах за весь матч",                        "type": "debuff"},
        {"id": 91,  "icon": "💸", "name": "Healing = 0",          "desc": "Не вылечил ни одного хп союзнику при Deaths > 4",                            "type": "debuff"},
        {"id": 92,  "icon": "🐢", "name": "Assists < 4, Deaths 5+","desc": "Assists < 4 и Deaths > 5 — ни помочь, ни выжить",                          "type": "debuff"},
        {"id": 93,  "icon": "👻", "name": "Невидимый",            "desc": "Assists < 3 за весь матч",                                                    "type": "debuff"},
        {"id": 94,  "icon": "🌪️","name": "Deaths > 9",            "desc": "Умер более 9 раз за матч",                                                   "type": "debuff"},
        {"id": 95,  "icon": "❌", "name": "Assists < 2",           "desc": "Участвовал в менее чем 2 убийствах — фактически отсутствовал",               "type": "debuff"},
        {"id": 96,  "icon": "🔴", "name": "Deaths > Assists",      "desc": "Количество смертей превышает количество ассистов",                          "type": "debuff"},
        {"id": 97,  "icon": "😤", "name": "Нулевой урон",          "desc": "Hero damage < 3 000 и Assists < 5 — оба условия",                           "type": "debuff"},
        {"id": 98,  "icon": "🎰", "name": "Нет хила",              "desc": "Healing < 1 000 при Deaths > 4",                                             "type": "debuff"},
        {"id": 99,  "icon": "🌑", "name": "Провал саппорта",       "desc": "Assists < 4 и Deaths > 6 — оба условия одновременно",                       "type": "debuff"},
        {"id": 100, "icon": "🕳️","name": "Хуже всех",              "desc": "Assists < 3 при Deaths > 5 — наихудший вклад в команде",                    "type": "debuff"},
    ],
}

ROLES = list(EVENTS_POOL.keys())  # ["Carry", "Mid", "Offlane", "Support"]


def get_role_pool(role: str) -> list[dict]:
    """Return the 25-event pool for the given role (case-insensitive)."""
    for k, v in EVENTS_POOL.items():
        if k.lower() == role.lower():
            return v
    return []


def get_event_by_id(event_id: int) -> dict | None:
    """Find an event by its global id (1–100)."""
    for events in EVENTS_POOL.values():
        for ev in events:
            if ev["id"] == event_id:
                return ev
    return None
