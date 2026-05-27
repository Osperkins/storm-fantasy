# STORM Fantasy — Session Context
*Обновлено: 27 мая 2026. Вставить в начало следующей сессии.*

---

## 1. Что это за проект

**STORM Fantasy** — веб-приложение для фэнтези-турнира по Dota 2 (SC Fantasy Cup 2026).
- **Деплой:** Vercel (frontend + backend вместе как serverless functions)
- **Репозиторий:** `github.com/Osperkins/storm-fantasy`, ветка `main`
- **Последний успешный коммит:** `06a81f8` (Fix TS build errors)
- **Живой сайт:** `https://stormfantasy.gg`

### Даты турнира
- День 1: 30 мая 2026, лок ростера в 10:00 МСК (`2026-05-30T09:00:00+03:00`)
- День 2: 31 мая 2026, лок ростера в 11:00 МСК (`2026-05-31T10:00:00+03:00`)
- Конец турнира: `2026-06-01T00:00:00+03:00`
- Призовой фонд: `$1,300+`

---

## 2. Технический стек

### Frontend
- **Рабочая директория:** `C:\Users\Asus\SC Fantasy\storm-fantasy\` (корень — это Frontend)
- **Фреймворк:** React 19 + TypeScript + Vite 8 + Tailwind CSS 3.4
- **Зависимости:** framer-motion, zustand 5, react-router-dom 7, react-hot-toast, lucide-react, html-to-image
- **Билд:** `tsc -b && vite build` (Vercel использует `tsc -b`, который строже чем `npx tsc --noEmit`)
- **Цветовая тема:** тёмный `#070B14`, акценты: `cyan` (`#00E5FF`), `orange`
- **Стандарт TypeScript:** `typescript ~6.0.2`

### Backend
- **Директория:** `C:\Users\Asus\SC Fantasy\storm-fantasy\Backend\`
- **Фреймворк:** FastAPI + asyncpg (PostgreSQL) + redis.asyncio + slowapi
- **БД:** Neon PostgreSQL (serverless), 100 соединений на free tier
- **Кэш:** Redis (Upstash), TTL 300s по умолчанию
- **Деплой:** Vercel serverless functions

### Файлы Backend
```
Backend/
  main.py           — FastAPI app, CORS, security headers, роутеры
  database.py       — asyncpg pool (min_size=5, max_size=20), схема БД
  Schemas.py        — Pydantic модели запросов
  rate_limit.py     — slowapi limiter
  services/
    redis_cache.py  — get_redis(), cache_get/set/del (max_connections=20, socket_timeout=5)
    stratz.py       — STRATZ GraphQL API для матчей
  routers/
    auth.py         — регистрация/логин/сессии/admin users (Redis sessions, HttpOnly cookie)
    leaderboard.py  — GET /api/leaderboard (кэш 300s), сохранение ростеров
    players.py      — игроки, синхронизация из Google Sheets
    predictions.py  — предсказания (группы + сетка плейофф)
    backup.py       — бекап БД, /best-rosters, /analytics (аналитика активности)
    tournament.py   — lock/unlock фэнтези
    votes.py        — голосование MVP и шоу-матч
    matches.py      — матчи Dota 2
```

---

## 3. Схема базы данных

```sql
players         — id, nickname, team, role, mmr, fantasy_pts_day1, fantasy_pts_day2, avatar, updated_at
matches         — id, duration, radiant_win, raw_data, synced_at
player_match_stats — player_id, match_id, day, kills, deaths, assists, last_hits, gpm, hero_damage, tower_damage, healing, fantasy_pts
rosters         — user_id TEXT, day SMALLINT, player_ids BIGINT[], captain_id BIGINT, total_pts FLOAT, submitted_at TIMESTAMPTZ
users           — id, nickname, nickname_lower (UNIQUE), password_hash, role TEXT, created_at TIMESTAMPTZ
predictions     — user_id TEXT UNIQUE, group_placements JSONB, bracket_picks JSONB, updated_at TIMESTAMPTZ
tournament_results — id=1 (single row), group_placements JSONB, bracket_results JSONB
prediction_scores  — user_id TEXT UNIQUE, prediction_pts FLOAT
votes_mvp       — user_id TEXT UNIQUE, player_id BIGINT
votes_showmatch — user_id TEXT, slot TEXT, player_id BIGINT; UNIQUE(user_id, slot)
```

**Индексы:** `idx_players_pts_day1`, `idx_players_pts_day2` (на fantasy_pts для ORDER BY)

---

## 4. Структура Frontend

### Страницы (`Frontend/src/pages/`)
| Файл | Маршрут | Доступ |
|------|---------|--------|
| `Home/HomePage.tsx` | `/` | публичный |
| `Fantasy/FantasyPage.tsx` | `/fantasy` | авторизован |
| `Leaderboard/LeaderboardPage.tsx` | `/leaderboard` | публичный |
| `predictions/PredictionsPage.tsx` | `/predictions` | авторизован |
| `Profile/ProfilePage.tsx` | `/profile` | авторизован |
| `Admin/AdminPage.tsx` | `/admin` | только admin |
| `Admin/ViewUserPage.tsx` | `/profile/:userId` | только admin |
| `Rules/RulesPage.tsx` | `/rules` | публичный |
| `Votes/VotesPage.tsx` | `/votes` | только admin |
| `Share/SharePage.tsx` | `/share/:nickname` | публичный (standalone) |
| `Auth/AuthPage.tsx` | `/auth` | публичный |

### Ключевые store'ы (`Frontend/src/store/`)
- `userStore.ts` — юзер, логин/logout, `isAdmin()`. Нет persist — источник правды сервер (`/api/auth/me`).
- `fantasyStore.ts` — ростеры по дням, per-user namespace, persist в localStorage
- `leaderboardStore.ts` — таблица лидеров, кэш, вкладки (total/day1/day2/predictions)
- `predictionsStore.ts` — предсказания (группы + плейофф), per-user namespace, persist
- `tournamentStore.ts` — `fantasyLocked` (admin override), persist, синхронизируется с backend
- `languageStore.ts` — `lang: 'ru' | 'en'`, persist в `storm-lang`

### Конфиг турнира (`Frontend/src/config/tournament.ts`)
```ts
TOURNAMENT.lockDates = { 1: '2026-05-30T09:00:00+03:00', 2: '2026-05-31T10:00:00+03:00' }
TOURNAMENT.endDate = '2026-06-01T00:00:00+03:00'
TOURNAMENT.prizePool = '$1,300+'
TOURNAMENT.mmrCap = 30000
TOURNAMENT.rosterSize = 5
```

---

## 5. Система i18n (интернационализация)

Полностью реализована. Все страницы и компоненты переведены.

### Принципы
- `Frontend/src/i18n/ru.ts` — источник правды, задаёт тип `TranslationKey = keyof typeof ru`
- `Frontend/src/i18n/en.ts` — `Record<TranslationKey, string>`, полный перевод всех ~400 ключей
- `Frontend/src/i18n/index.ts` — хук `useT()`, возвращает `{ t, lang }`
- `t(key, vars?)` — подставляет `{varName}` плейсхолдеры
- Язык переключается через UI (кнопка RU/EN в Topbar), хранится в `languageStore`

### Критически важные правила
1. `useT()` должен вызываться **до** любых ранних `return` (до `if (!user) return <Navigate>`)
2. Статические массивы с переводами (FEATURES, SCORING, TIMELINE и т.д.) должны быть **внутри** компонента
3. Если массив используется как TypeScript-тип (`typeof ARR[number]['key']`) — вынести тип отдельно как явный union
4. `key={i}` (индекс) вместо `key={title}` для стабильности ключей при смене языка
5. Верификация: `npx tsc --noEmit` локально, но **Vercel использует `tsc -b`** — он строже
6. Дублирующиеся ключи — ошибка `TS1117`: нужно проверять grep по ru.ts и en.ts перед добавлением ключа

---

## 6. API эндпоинты

### Auth (`/api/auth`)
- `POST /register` — `20/minute` (было 3, исправлено)
- `POST /login` — `30/minute` (было 5, исправлено)
- `GET /me` — текущий юзер
- `POST /logout`
- `GET /admin/users` — список юзеров (admin)
- `POST /admin/set-password` — сменить пароль (admin)
- `POST /admin/delete-user` — удалить юзера (admin)
- `POST /admin/set-role` — сменить роль (admin)
- `GET /count` — публичный счётчик юзеров

### Leaderboard (`/api/leaderboard`)
- `GET /` — таблица (кэш 300s)
- `POST /roster` — сохранить ростер (`20/minute`)
- `GET /roster/:nickname` — чужой ростер

### Players (`/api/players`)
- `GET /?day=1|2` — список игроков
- `POST /sync-from-sheet?day=` — синхронизация (admin)

### Admin (`/api/admin`)
- `GET /backup` — бекап БД (JSON attachment)
- `GET /best-rosters?day=1|2&top=10` — топ-10 оптимальных ростеров (admin)
- `GET /analytics` — аналитика активности по часам и дням (admin, добавлено в этой сессии)

### Predictions (`/api/predictions`)
- `GET /my` — мои предсказания
- `POST /save` — сохранить предсказания
- `GET /admin/set-results` / `POST /admin/set-results` — фактические результаты (admin)
- `POST /admin/calculate-scores` — пересчитать очки (admin)

### Tournament (`/api/tournament`)
- `GET /lock` — статус блокировки
- `POST /lock` — установить блокировку (admin)

### Votes (`/api/votes`)
- `GET /nominations` — список кандидатов
- `POST /mvp` — голос за MVP
- `POST /showmatch` — выбор для шоу-матча
- `GET /results` — результаты голосования (admin)

---

## 7. AdminPage — структура и функции

`Frontend/src/pages/Admin/AdminPage.tsx` (~1960 строк)

### Вкладки (tab bar добавлен в этой сессии)
1. **«Управление»** — весь старый контент:
   - Кнопки: блокировка фэнтези, экспорт CSV, Google Sheets
   - Data management: бекап, синхронизация игроков, пересчёт очков, очистка ростеров/предсказаний, сброс кэша
   - Stats: зарегистрировано, составов Д1/Д2, предсказаний
   - Health check: API + DB пинг
   - Ввод очков вручную (одиночный + batch CSV)
   - Редактор фактических результатов (группы + плейофф)
   - Управление юзерами (список с поиском, смена пароля/роли/удаление)
   - Все участники с ростерами (разворачиваемые строки)
   - Лучший возможный состав (перебор комбинаций)

2. **«Графики»** — новая вкладка (добавлена в этой сессии):
   - `ChartsPanel` компонент: три SVG-бар-графика (регистрации/ростеры/предсказания)
   - Переключатель «По часам» / «По дням»
   - Данные с `GET /api/admin/analytics`

---

## 8. Выполненные задачи (из плана оптимизации)

Из 50 идей плана реализованы следующие:

### Производительность (🔴🟡 критичные)
- ✅ **Пул БД `max_size=20`** — `database.py:130` (`min_size=5, max_size=20`)
- ✅ **Лимит логина: 30/мин** — `auth.py` (было 5/мин)
- ✅ **Лимит регистрации: 20/мин** — `auth.py` (было 3/мин)
- ✅ **Кэш лидерборда TTL 300s** — `leaderboard.py` (было 60s)
- ✅ **Лимит сохранения ростера: 20/мин** — `leaderboard.py`
- ✅ **Индексы на fantasy_pts** — `database.py` (idx_players_pts_day1, idx_players_pts_day2)
- ✅ **Redis pool max_connections=20** + таймауты — `redis_cache.py`

### Функции
- ✅ **Таймер обратного отсчёта** — `HomePage.tsx` и `FantasyPage.tsx` (BigCountdown)
- ✅ **Баннер «Турнир завершён»** — `HomePage.tsx`
- ✅ **Ростер заблокирован overlay** — `FantasyPage.tsx`
- ✅ **Просмотр ростера другого игрока** — в лидерборде/профиле (через `/share/:nickname`)
- ✅ **Поиск по нику в лидерборде** — `LeaderboardPage.tsx`
- ✅ **Ранг в профиле** — `ProfilePage.tsx`
- ✅ **Diff Day 1 → Day 2** — `ProfilePage.tsx`
- ✅ **Шаринг ростера по ссылке** — `/share/:nickname`, кнопка в профиле
- ✅ **Push-уведомление за 30 мин до дедлайна** — `FantasyPage.tsx` (ReminderButton)
- ✅ **Экспорт PNG ростера** — `ProfilePage.tsx` (html-to-image)
- ✅ **Batch CSV-ввод очков** — `AdminPage.tsx`
- ✅ **Поиск пользователя в AdminPage** — фильтр по никнейму
- ✅ **Переключатель языка RU/EN** — `Topbar.tsx` (languageStore + useT hook)
- ✅ **PWA манифест** — `manifest.json` + иконки
- ✅ **OpenGraph метатеги** — `index.html`
- ✅ **Мобильная нижняя навигация** — `MobileNavbar.tsx`
- ✅ **Подсветка «моей строки»** в лидерборде
- ✅ **«Обновлено N мин назад»** — в лидерборде
- ✅ **Фильтр «только с ростером»** — в лидерборде
- ✅ **Публичные результаты голосования** — `VotesPage.tsx` (вкладка Результаты)
- ✅ **Admin Charts tab** — `AdminPage.tsx` + `/api/admin/analytics` (НОВОЕ, эта сессия)
- ✅ **Полная i18n** — все 10 страниц + компоненты, ~400 ключей (НОВОЕ, эта сессия)

### Ещё не реализовано из плана (актуальные идеи)
- ❌ Реальные логотипы команд (сейчас placehold.co в `Frontend/src/data/teams.ts`)
- ❌ Скелетоны вместо спиннера (PlayerGrid, LeaderboardTable)
- ❌ Sparkline очков (SVG мини-график в строке лидерборда)
- ❌ Сортировка колонок лидерборда по клику
- ❌ Backend для MVP-голосования (таблица votes_mvp есть, но frontend VotesPage — заглушка)
- ❌ Backend для шоу-матча (аналогично)
- ❌ Страница итогов `/summary` после окончания турнира
- ❌ Сравнение двух игроков face-to-face
- ❌ Резервные домены / Cloudflare failover (запрошено пользователем)

---

## 9. Резервирование сайта (ЗАПРОШЕНО, НЕ РЕАЛИЗОВАНО)

Пользователь запросил: «бекап сайта — если злоумышленник положит основной домен, чтобы был запасной домен 1–2».

**Рекомендуемый подход:**
1. **Cloudflare в front of Vercel** — бесплатно: DDoS защита, WAF, кэш статики. Настройка: делегировать DNS `stormfantasy.gg` на Cloudflare, в Vercel добавить кастомный домен.
2. **Второй деплой на Cloudflare Pages** — зеркало репозитория. В случае падения Vercel — переключить DNS.
3. **Второй домен (например, `stormfantasy.ru`)** — тот же деплой Vercel. Настраивается в Vercel Dashboard → Project → Domains.

---

## 10. Структура файлов i18n (важно для будущих правок)

### `Frontend/src/i18n/ru.ts` — группы ключей
```
nav_*, page_*               — навигация и заголовки
auth_*                      — страница авторизации
home_*                      — главная страница
fantasy_*                   — фэнтези страница (создание ростера)
roster_*                    — панель ростера
countdown_*, time_*         — таймер
reminder_*                  — кнопка напоминания
day_n                       — «День {n}»
of                          — «из» (для ранга)
player_card_*               — карточки игроков
leaderboard_*               — лидерборд
predictions_*               — предсказания
rules_*, scoring_*, pred_score_* — правила
profile_*                   — профиль
votes_*                     — голосование
share_*                     — страница шаринга ростера
mobile_*                    — мобильная навигация
```

### Правило добавления ключей
**Перед добавлением нового ключа** — проверить grep по обоим файлам:
```bash
grep -n "key_name" Frontend/src/i18n/ru.ts Frontend/src/i18n/en.ts
```
Дублирующийся ключ = ошибка сборки `TS1117`.

---

## 11. Известные баги и ограничения

- `claude-usage/` — вложенный git-репозиторий в корне, создаёт warning при коммите. Исправить: `git rm --cached claude-usage`
- `VotesPage.tsx` — frontend существует, но голосование MVP и шоу-матч не подключены к backend (таблицы в БД есть, API нет)
- `PredictionsPage.tsx` — `isLive` была удалена как unused; если нужна обратно — добавить в JSX

---

## 12. Команды для работы

```bash
# TypeScript проверка (локальная)
cd "C:\Users\Asus\SC Fantasy\storm-fantasy" && npx tsc --noEmit

# Запуск dev-сервера
# (из корня проекта storm-fantasy, где package.json)
npm run dev

# Проверка синтаксиса Python
cd "C:\Users\Asus\SC Fantasy\storm-fantasy\Backend" && python -m py_compile routers/backup.py

# Git log
cd "C:\Users\Asus\SC Fantasy\storm-fantasy" && git log --oneline -10
```

---

## 13. Важные паттерны кода

### Добавление нового компонента с переводами
```tsx
import { useT } from '../../i18n'

export default function MyPage() {
  const { t } = useT()          // ПЕРВАЯ строка в компоненте, ДО любых return
  const user = useUserStore(...)
  
  if (!user) return <Navigate to="/auth" replace />  // ранний return ПОСЛЕ useT()
  
  // Статические массивы с t() — ВНУТРИ компонента:
  const ITEMS = [
    { label: t('my_key_1') },
    { label: t('my_key_2') },
  ]
  
  return <div>{t('my_title')}</div>
}
```

### Добавление admin-only endpoint (Backend)
```python
# В routers/backup.py (или другом роутере с prefix /api/admin)
from routers.auth import require_admin

@router.get("/my-endpoint")
async def my_endpoint(_: dict = Depends(require_admin)):
    pool = await get_pool()
    # ...
```

### Кэш в Backend
```python
from services.redis_cache import cache_get, cache_set, cache_del

cached = await cache_get("my_key")
if cached: return cached
data = await compute()
await cache_set("my_key", data, ttl=300)  # 5 минут
```
