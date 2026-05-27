# Storm Fantasy — Session Summary
_26–27 мая 2026_

---

## Обзор

За несколько сессий сайт вырос из MVP с базовым функционалом в полноценный продакшн-готовый фэнтези-турнир. Ниже — полный список изменений, сгруппированных по теме.

---

## 1. Производительность бэкенда (50 пользователей)

Commit: `perf: harden backend for 50 concurrent users`

| Файл | Что изменено | Было → Стало |
|------|-------------|-------------|
| `Backend/database.py:116` | Пул соединений БД | `max_size=3` → `max_size=20` |
| `Backend/routers/auth.py:163` | Rate limit регистрации | `3/minute` → `20/minute` |
| `Backend/routers/auth.py:207` | Rate limit логина | `5/minute` → `30/minute` |
| `Backend/routers/leaderboard.py:88` | TTL кэша лидерборда | 60s → 300s |
| `Backend/routers/leaderboard.py:114` | Rate limit сохранения ростера | `10/minute` → `20/minute` |
| `Backend/database.py:84–88` | Индексы на fantasy_pts | нет → `idx_players_pts_day1/2` |
| `Backend/services/redis_cache.py:10` | Redis connection pool | дефолт → `max_connections=20` + таймауты |
| `Backend/routers/predictions.py` | Кэш предсказаний | нет → `predictions:{user_id}` TTL 300s |

---

## 2. Голосование (Votes)

Commit: `feat(votes): backend + frontend for MVP/showmatch voting`

- **Backend**: таблицы `votes` и `showmatch_votes`, эндпоинты `POST /api/votes/mvp` и `POST /api/votes/showmatch`
- **Frontend**: полноценная страница `VotesPage` — MVP-голосование (1 голос на юзера) и шоу-матч (5 слотов)
- Публичные результаты после закрытия номинаций (% за каждого игрока)
- Агрегация голосов в AdminPage
- Toast/banner при открытии номинаций администратором
- **+MVP поиск**: поле поиска по нику/команде над сеткой номинантов

---

## 3. Главная страница

Commits: `feat(home): redesign HomeCountdown`, `feat: tournament ended banner`

- **Таймер обратного отсчёта** — отдельный компонент `HomeCountdown`, стиль как у `BigCountdown` в Fantasy. Жёлтый при <1ч, красный при <10мин
- **Счётчик участников** — "X участников зарегистрировалось" из `leaderboardStore`
- **Баннер "Турнир завершён"** — показывается когда `Date.now() > TOURNAMENT.endDate`, кнопка → Лидерборд
- `TOURNAMENT.endDate` добавлен в `Frontend/src/config/tournament.ts`

---

## 4. Fantasy страница

Commits: `feat(fantasy): show team name on player cards`, `feat(fantasy): deadline reminder notification`

- **Название команды** на карточках игроков
- **Оверлей "Состав заблокирован"** — полупрозрачный overlay с иконкой Lock на `PlayerCard` после дедлайна (через `isFantasyLockedForDay` в `PlayerGrid`)
- **Кнопка напоминания** `ReminderButton` внутри `BigCountdown` — запрашивает `Notification.requestPermission()`, ставит `setTimeout` на 30 мин до дедлайна. Показывается только при поддержке браузера и если до дедлайна > 30 мин
- Фильтр по роли над PlayerGrid (Carry / Mid / Offlane / Support)
- Скелетоны при загрузке
- Анимация добавления игрока (Framer Motion scale)

---

## 5. Предсказания

Commits: `fix(predictions): cascade/validation fixes`, `feat: groups BO1 note`

- **Примечание под заголовком "Групповой этап"**: "В каждой группе учитываются 2 лучшие БО1 серии"
- Прогресс-бары заполнения (группы: X/8, плей-офф: X/7)
- Предсказанный чемпион вверху страницы
- Toast "Прогноз сохранён ✓" при сохранении
- Баннер ошибки сохранения
- Фикс каскадной инвалидации bracket-пиков при смене группы
- Защита пиков от перезаписи при `loadFromBackend`

---

## 6. Лидерборд

Commits: `feat: tournament countdown, leaderboard search/filter`, `feat(leaderboard): auto-refresh`

- **Поиск по нику** — input с кнопкой очистки
- **Фильтр "С ростером"** — скрывает участников без состава
- **Подсветка своей строки** — `ring-1 ring-cyan/30`
- **"Обновлено N мин назад"** — лейбл под кнопкой обновления
- **Авто-обновление** каждые 2 мин в период турнира (May 30–Jun 1)
- Таб "Предсказания" — показывает `PredictionScorePanel` + таблицу
- Сортировка по всем колонкам (Total / Day1 / Day2 / Predictions)

---

## 7. Профиль

Commits: `feat: language switcher, admin user search, Day1→Day2 roster diff`, `feat(profile): export roster as PNG`

- **Ранг** "#N из M" в шапке профиля
- **Diff Day 1 → Day 2** — секция с зелёными (+добавлен), красными (−убран) и жёлтыми (👑 новый капитан) бейджами
- **Экспорт PNG** — кнопка "PNG" скачивает ростер через `html-to-image` (`pixelRatio: 2`)
- **Поделиться** — копирует ссылку `/share/:nickname` в буфер
- **Очки за предсказания** — карточка + `PredictionScorePanel`

---

## 8. Шаринг ростера

Commit: `feat: lock overlay on player cards, share roster page, profile share button`

- Новая страница `/share/:nickname` — публичная, без авторизации
- Показывает составы Day 1 и Day 2 с Crown для капитана
- Кнопка "Скопировать ссылку", ссылки на лидерборд и главную
- Маршрут добавлен в `Frontend/src/router/index.tsx` вне `MainLayout`

---

## 9. Admin панель

Commits: `feat: tournament ended banner, batch CSV score import`, `feat: language switcher, admin user search`

- **Batch CSV-импорт очков** — textarea `Ник, День, Очки`, парсинг с превью, кнопка "Импортировать (N)"
- **Поиск пользователей** — input с X-кнопкой над списком юзеров
- **Статистика предсказаний** — пики на чемпиона, популярные команды
- **Best Possible Roster** — калькулятор топ-10 теоретически лучших составов
- Ping / Health check
- Ручной backup БД

---

## 10. UX / SEO / PWA

Commits: `fix(seo): fix og:image path`, `feat: PWA manifest`

- **OpenGraph** — `og:title`, `og:description`, `og:image` (→ `/logo.png`), `og:image:width/height`, `og:locale`
- **Twitter card** — `summary_large_image`
- **PWA manifest** — `/public/manifest.json` с иконками 192/512px, `display: standalone`, `theme_color: #00E5FF`
- **`<meta name="theme-color">`** в `index.html`
- **Переключатель языка RU/EN** в Topbar (через существующий `useLanguageStore`)
- **Мобильная нижняя навигация** — `fixed bottom-0` с 4 иконками
- **Error Boundary** — дружелюбное сообщение вместо stack trace
- **10 visual polish improvements** — скругления, тени, gap, анимации

---

## 11. Исправленные баги

Commit: `fix: resolve 7 bugs from full-site audit`

1. `og:image` указывал на несуществующий `/og-image.png` → исправлен на `/logo.png`
2. Призовой фонд в OG `$5,000` → `$1,300+`
3. Пул БД падал при 5+ одновременных запросах (max_size=3)
4. Rate limit логина блокировал всех при 5+ пользователях
5. Каскадная инвалидация bracket-пиков при смене группы
6. Пики предсказаний перезаписывались при `loadFromBackend`
7. AdminPage показывала ошибку при неверном формате CSV

---

## 12. Что не реализовано (из плана 50 идей)

| # | Идея | Причина |
|---|------|---------|
| 6 | Реальные логотипы команд | Нужны реальные URL от пользователя |
| 14 | Публичная страница турнирной сетки | Сложно, требует отдельного дизайна |
| 32 | Sparkline в лидерборде | Нетривиальная SVG-работа |
| 38 | Audit log admin-действий | Требует новую таблицу в БД |
| 44 | Страница итогов `/summary` | Актуально после завершения турнира |
| 45 | Face-to-face сравнение двух игроков | Низкий приоритет |

---

## Технический стек

| Слой | Технологии |
|------|-----------|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, Zustand |
| UI-утилиты | lucide-react, react-hot-toast, html-to-image |
| Backend | FastAPI, asyncpg (Neon PostgreSQL), Redis (Upstash) |
| Деплой | Vercel (serverless) |
| Авторизация | JWT в Redis-сессиях, TTL 7 дней |

---

## Структура ключевых файлов

```
Frontend/
├── src/
│   ├── pages/
│   │   ├── Home/HomePage.tsx          — главная + таймер + баннер
│   │   ├── Fantasy/FantasyPage.tsx    — ростер + напоминание
│   │   ├── predictions/PredictionsPage.tsx  — предсказания
│   │   ├── Leaderboard/LeaderboardPage.tsx  — таблица лидеров
│   │   ├── Profile/ProfilePage.tsx    — профиль + PNG + diff
│   │   ├── Share/SharePage.tsx        — публичный ростер
│   │   ├── Votes/VotesPage.tsx        — голосование + поиск
│   │   └── Admin/AdminPage.tsx        — панель управления
│   ├── components/
│   │   ├── fantasy/PlayerCard.tsx     — карточка + lock overlay
│   │   ├── fantasy/PlayerGrid.tsx     — сетка + lock state
│   │   └── layout/Topbar.tsx          — язык RU/EN
│   ├── config/tournament.ts           — даты, призовой фонд
│   └── router/index.tsx               — маршруты
├── index.html                          — OG/Twitter/PWA мета
└── public/manifest.json               — PWA манифест

Backend/
├── database.py                         — пул БД max_size=20, индексы
├── routers/
│   ├── auth.py                        — rate limits 20–30/min
│   ├── leaderboard.py                 — TTL 300s, rate limit 20/min
│   └── predictions.py                 — кэш predictions:{user_id}
└── services/redis_cache.py            — max_connections=20
```
