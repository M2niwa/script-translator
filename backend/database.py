import aiosqlite
import os

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.db")


async def get_db():
    db = await aiosqlite.connect(DB_PATH)
    db.row_factory = aiosqlite.Row
    return db


async def init_db():
    db = await get_db()
    try:
        await db.executescript("""
            CREATE TABLE IF NOT EXISTS api_config (
                id INTEGER PRIMARY KEY DEFAULT 1,
                provider TEXT NOT NULL DEFAULT 'openai',
                base_url TEXT NOT NULL DEFAULT 'https://api.openai.com/v1',
                api_key TEXT NOT NULL DEFAULT '',
                model_name TEXT NOT NULL DEFAULT 'gpt-4o',
                temperature REAL NOT NULL DEFAULT 0.3,
                max_concurrency INTEGER NOT NULL DEFAULT 5
            );

            CREATE TABLE IF NOT EXISTS characters (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                alias TEXT DEFAULT '',  -- 逗号分隔多个别名，如 "侍萍,鲁妈"
                profile TEXT DEFAULT '',
                background TEXT DEFAULT '',
                speech_style TEXT DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS templates (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                description TEXT DEFAULT '',
                config TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS translation_cache (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                source_text TEXT NOT NULL,
                target_lang TEXT NOT NULL,
                character_name TEXT NOT NULL DEFAULT '',
                character_background_hash TEXT NOT NULL DEFAULT '',
                translated_text TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE INDEX IF NOT EXISTS idx_cache_lookup
                ON translation_cache(source_text, target_lang, character_name, character_background_hash);
        """)
        await db.commit()

        cursor = await db.execute("SELECT COUNT(*) FROM api_config")
        count = (await cursor.fetchone())[0]
        if count == 0:
            await db.execute(
                "INSERT INTO api_config (id) VALUES (1)"
            )
            await db.commit()
    finally:
        await db.close()


async def get_config_row(db):
    cursor = await db.execute("SELECT * FROM api_config WHERE id = 1")
    return await cursor.fetchone()


async def save_config(db, **kwargs):
    allowed = {"provider", "base_url", "api_key", "model_name", "temperature", "max_concurrency"}
    updates = {k: v for k, v in kwargs.items() if k in allowed}
    if not updates:
        return
    set_clause = ", ".join(f"{k} = ?" for k in updates)
    values = list(updates.values())
    await db.execute(f"UPDATE api_config SET {set_clause} WHERE id = 1", values)
    await db.commit()
