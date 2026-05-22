#!/usr/bin/env python3
"""
Run this as a cron job every 5 minutes during the tournament:
  */5 * * * * cd /app && python sync_matches.py

Or use APScheduler inside FastAPI for fully managed scheduling.
"""
import asyncio
import os
import aiohttp
from dotenv import load_dotenv

load_dotenv()

BACKEND_URL = os.environ.get("BACKEND_URL", "http://localhost:8000")

# Add your tournament match IDs here, or fetch dynamically from a config
MATCH_IDS_DAY1 = []  # e.g. [8219344756, 8219344757]
MATCH_IDS_DAY2 = []

async def sync_all():
    async with aiohttp.ClientSession() as session:
        for day, match_ids in [(1, MATCH_IDS_DAY1), (2, MATCH_IDS_DAY2)]:
            for match_id in match_ids:
                try:
                    async with session.post(
                        f"{BACKEND_URL}/api/match/sync",
                        json={"match_id": match_id, "day": day},
                        timeout=aiohttp.ClientTimeout(total=30),
                    ) as resp:
                        data = await resp.json()
                        print(f"Match {match_id} day {day}: {data}")
                except Exception as e:
                    print(f"Error syncing match {match_id}: {e}")

if __name__ == "__main__":
    asyncio.run(sync_all())