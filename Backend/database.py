import os
import asyncpg

_pool: asyncpg.Pool | None = None
DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/stormfantasy")

SCHEMA = """
CREATE TABLE IF NOT EXISTS players (
    id               BIGINT PRIMARY KEY,
    nickname         TEXT NOT NULL,
    team             TEXT NOT NULL DEFAULT 'Free Agent',
    role             TEXT NOT NULL DEFAULT 'Support',
    country          TEXT NOT NULL DEFAULT 'Unknown',
    mmr              INTEGER NOT NULL DEFAULT 0,
    fantasy_pts_day1 FLOAT NOT NULL DEFAULT 0,
    fantasy_pts_day2 FLOAT NOT NULL DEFAULT 0,
    avatar           TEXT,
    twitch           TEXT,
    updated_at       TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS matches (
    id          BIGINT PRIMARY KEY,
    duration    INTEGER,
    radiant_win BOOLEAN,
    raw_data    JSONB,
    synced_at   TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS player_match_stats (
    id           SERIAL PRIMARY KEY,
    player_id    BIGINT REFERENCES players(id) ON DELETE CASCADE,
    match_id     BIGINT REFERENCES matches(id) ON DELETE CASCADE,
    day          SMALLINT NOT NULL,
    kills        INTEGER DEFAULT 0,
    deaths       INTEGER DEFAULT 0,
    assists      INTEGER DEFAULT 0,
    last_hits    INTEGER DEFAULT 0,
    denies       INTEGER DEFAULT 0,
    gpm          INTEGER DEFAULT 0,
    xpm          INTEGER DEFAULT 0,
    hero_damage  BIGINT DEFAULT 0,
    tower_damage BIGINT DEFAULT 0,
    healing      BIGINT DEFAULT 0,
    fantasy_pts  FLOAT DEFAULT 0,
    UNIQUE(player_id, match_id)
);
CREATE TABLE IF NOT EXISTS rosters (
    id           SERIAL PRIMARY KEY,
    user_id      TEXT NOT NULL,
    day          SMALLINT NOT NULL,
    player_ids   BIGINT[] NOT NULL,
    captain_id   BIGINT,
    total_pts    FLOAT DEFAULT 0,
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, day)
);
CREATE TABLE IF NOT EXISTS users (
    id           SERIAL PRIMARY KEY,
    nickname     TEXT NOT NULL UNIQUE,
    nickname_lower TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role         TEXT NOT NULL DEFAULT 'player',
    created_at   TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS predictions (
    user_id          TEXT NOT NULL UNIQUE,
    group_placements JSONB NOT NULL DEFAULT '{}',
    bracket_picks    JSONB NOT NULL DEFAULT '{}',
    updated_at       TIMESTAMPTZ DEFAULT NOW()
);
-- Single-row table for actual tournament results (id always = 1)
CREATE TABLE IF NOT EXISTS tournament_results (
    id               INTEGER PRIMARY KEY DEFAULT 1,
    group_placements JSONB NOT NULL DEFAULT '{}',
    bracket_results  JSONB NOT NULL DEFAULT '{}',
    updated_at       TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT single_row CHECK (id = 1)
);
-- Per-user prediction score (calculated server-side after tournament)
CREATE TABLE IF NOT EXISTS prediction_scores (
    user_id        TEXT NOT NULL UNIQUE,
    prediction_pts FLOAT DEFAULT 0,
    updated_at     TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pms_player  ON player_match_stats(player_id);
CREATE INDEX IF NOT EXISTS idx_pms_match   ON player_match_stats(match_id);
CREATE INDEX IF NOT EXISTS idx_rosters_user ON rosters(user_id);
CREATE INDEX IF NOT EXISTS idx_rosters_day  ON rosters(day);
CREATE INDEX IF NOT EXISTS idx_players_nick ON players(nickname);
CREATE INDEX IF NOT EXISTS idx_players_pts_day1 ON players(fantasy_pts_day1 DESC);
CREATE INDEX IF NOT EXISTS idx_players_pts_day2 ON players(fantasy_pts_day2 DESC);
CREATE TABLE IF NOT EXISTS votes_mvp (
    user_id   TEXT NOT NULL UNIQUE,
    player_id BIGINT NOT NULL,
    voted_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS votes_showmatch (
    user_id   TEXT NOT NULL,
    slot      TEXT NOT NULL,
    player_id BIGINT NOT NULL,
    voted_at  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, slot)
);
CREATE TABLE IF NOT EXISTS player_events (
    id          SERIAL PRIMARY KEY,
    player_id   BIGINT REFERENCES players(id) ON DELETE CASCADE,
    icon        TEXT    NOT NULL DEFAULT '⚡',
    title       TEXT    NOT NULL,
    description TEXT    NOT NULL,
    effect_type TEXT    NOT NULL DEFAULT 'neutral',
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);
"""

MIGRATIONS = """
-- Match-sync alias: the player's Steam display name (personaname from OpenDota).
-- Match stats are attributed when the OpenDota name equals EITHER the official
-- tournament nickname OR this steam_name. This lets the official nickname stay
-- correct everywhere on the site while still matching games where the player's
-- Steam name differs.
ALTER TABLE players ADD COLUMN IF NOT EXISTS steam_name TEXT;

-- Steam32 account ID (Dota 2 player ID shown on OpenDota/Dotabuff).
-- Used as a last-resort fallback when neither the official nickname nor the
-- steam_name alias matched — so players who frequently change their Steam nick
-- are always correctly attributed by their permanent ID.
ALTER TABLE players ADD COLUMN IF NOT EXISTS steam_id BIGINT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_players_steam_id ON players(steam_id) WHERE steam_id IS NOT NULL;

-- Event rolls: one row per (user, day).
CREATE TABLE IF NOT EXISTS event_rolls (
    id        SERIAL PRIMARY KEY,
    user_id   TEXT     NOT NULL,
    day       SMALLINT NOT NULL,
    rolls     JSONB    NOT NULL,
    rolled_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, day)
);

-- Event condition results: admin marks whether each rolled event's condition was met.
-- player_id = 0 is the legacy role-level fallback; real player IDs are used for
-- per-player tracking (e.g. two Support players each have their own row).
-- source: 'pending' | 'auto' | 'manual'
-- met: NULL = not yet decided, TRUE/FALSE = resolved
CREATE TABLE IF NOT EXISTS event_results (
    user_id   TEXT     NOT NULL,
    day       SMALLINT NOT NULL,
    role      TEXT     NOT NULL,
    player_id BIGINT   NOT NULL DEFAULT 0,
    met       BOOLEAN  DEFAULT NULL,
    source    TEXT     NOT NULL DEFAULT 'pending',
    marked_by TEXT,
    marked_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, day, role, player_id)
);

-- Migration: add player_id column to event_results if it was created without it.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'event_results' AND column_name = 'player_id'
    ) THEN
        ALTER TABLE event_results ADD COLUMN player_id BIGINT NOT NULL DEFAULT 0;
        ALTER TABLE event_results DROP CONSTRAINT event_results_pkey;
        ALTER TABLE event_results ADD PRIMARY KEY (user_id, day, role, player_id);
    END IF;
END$$;

-- Migration: widen event_results.player_id INTEGER → BIGINT. players.id is a
-- djb2 hash (& 0xFFFFFFFF, up to ~4.29e9) which overflows INT4 (max ~2.15e9),
-- causing a 500 when an admin set a manual condition result for a high-id player.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'event_results' AND column_name = 'player_id'
          AND data_type = 'integer'
    ) THEN
        ALTER TABLE event_results ALTER COLUMN player_id TYPE BIGINT;
    END IF;
END$$;

-- Per-match AI condition evaluation results.
-- One row per (player, match, event) — shared across all users who picked the same event.
-- At scoring time: manual override in event_results > ai result here > inline lambda.
CREATE TABLE IF NOT EXISTS event_match_results (
    player_id  BIGINT   NOT NULL,
    match_id   BIGINT   NOT NULL,
    event_id   INTEGER  NOT NULL,
    met        BOOLEAN  NOT NULL,
    source     TEXT     NOT NULL DEFAULT 'ai',   -- 'ai' | 'lambda'
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (player_id, match_id, event_id)
);
CREATE INDEX IF NOT EXISTS idx_emr_player_match ON event_match_results(player_id, match_id);

-- Match sync audit log (manual and cron-triggered syncs).
CREATE TABLE IF NOT EXISTS sync_log (
    id         SERIAL PRIMARY KEY,
    source     TEXT     NOT NULL,   -- 'manual' | 'cron' | 'admin_trigger'
    match_id   BIGINT,
    day        SMALLINT,
    status     TEXT     NOT NULL,   -- 'ok' | 'error' | 'skipped'
    detail     TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sync_log_created ON sync_log(created_at DESC);

-- Fix #14: older databases were created before the UNIQUE constraint was
-- added to player_match_stats.  DO block makes this idempotent — it only
-- adds the constraint when it doesn't already exist, so re-running init_db()
-- on a fresh DB or an upgraded DB is always safe.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'player_match_stats_player_id_match_id_key'
          AND conrelid = 'player_match_stats'::regclass
    ) THEN
        ALTER TABLE player_match_stats
            ADD CONSTRAINT player_match_stats_player_id_match_id_key
            UNIQUE (player_id, match_id);
    END IF;
END;
$$;
"""

async def init_db():
    global _pool
    try:
        # min_size=2 / max_size=10: keeps ~4-20 connections across Vercel instances.
        # Neon free tier allows 100 connections. With up to ~5 concurrent Vercel
        # instances, peak = 50 connections — comfortable headroom for traffic
        # spikes at roster-lock time plus admin queries.
        _pool = await asyncpg.create_pool(DATABASE_URL, min_size=2, max_size=10)
    except Exception as e:
        raise RuntimeError(
            f"Cannot connect to PostgreSQL at {DATABASE_URL!r}.\n"
            f"Make sure DATABASE_URL is set and the DB is reachable.\n"
            f"Original error: {e}"
        ) from e
    async with _pool.acquire() as conn:
        await conn.execute(SCHEMA)
        # Run idempotent migrations for existing databases.
        await conn.execute(MIGRATIONS)

async def get_pool() -> asyncpg.Pool:
    global _pool
    # Lazy init for serverless (Vercel): the lifespan hook runs on cold starts,
    # but if it hasn't run yet (e.g. direct function call), auto-init here.
    if _pool is None:
        await init_db()
    return _pool
