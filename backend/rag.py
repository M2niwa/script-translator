from models import CharacterModel


async def get_character_context(name: str, db) -> str:
    """获取角色的背景上下文，用于注入翻译提示"""
    if not name:
        return ""

    # 精确匹配角色名
    cursor = await db.execute("SELECT * FROM characters WHERE name=?", (name,))
    row = await cursor.fetchone()

    # 未命中则检查别名（逗号分隔，包裹后精确匹配）
    if not row:
        cursor = await db.execute(
            "SELECT * FROM characters WHERE ',' || alias || ',' LIKE ?",
            (f"%,{name},%",),
        )
        row = await cursor.fetchone()

    if not row:
        return ""

    parts = []
    if row["profile"]:
        parts.append(f"角色简介: {row['profile']}")
    if row["background"]:
        parts.append(f"背景故事: {row['background']}")
    if row["speech_style"]:
        parts.append(f"说话风格: {row['speech_style']}")

    return "\n".join(parts) if parts else ""


async def get_all_characters() -> list[dict]:
    from database import get_db
    db = await get_db()
    try:
        cursor = await db.execute("SELECT * FROM characters ORDER BY name")
        rows = await cursor.fetchall()
        return [
            {
                "id": r["id"],
                "name": r["name"],
                "alias": r["alias"],
                "profile": r["profile"],
                "background": r["background"],
                "speech_style": r["speech_style"],
            }
            for r in rows
        ]
    finally:
        await db.close()


async def save_character(char: CharacterModel):
    from database import get_db
    db = await get_db()
    try:
        if char.id:
            await db.execute(
                """UPDATE characters SET name=?, alias=?, profile=?, background=?, speech_style=?, updated_at=CURRENT_TIMESTAMP
                   WHERE id=?""",
                (char.name, char.alias, char.profile, char.background, char.speech_style, char.id),
            )
        else:
            await db.execute(
                """INSERT OR REPLACE INTO characters (name, alias, profile, background, speech_style)
                   VALUES (?, ?, ?, ?, ?)""",
                (char.name, char.alias, char.profile, char.background, char.speech_style),
            )
        await db.commit()
    finally:
        await db.close()


async def delete_character(char_id: int):
    from database import get_db
    db = await get_db()
    try:
        await db.execute("DELETE FROM characters WHERE id=?", (char_id,))
        await db.commit()
    finally:
        await db.close()
