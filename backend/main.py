import asyncio
import json
import base64
import hashlib
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from database import init_db, get_db, get_config_row, save_config
from models import (
    ScriptLine, ParseResult, TranslationRow, TranslationRequest,
    RedoRequest, ApiConfigModel, CharacterModel, TemplateModel,
    ExportRequest, TranslationProgress,
)
from parser import parse_script
from rag import get_character_context, get_all_characters, save_character, delete_character
from excel_generator import generate_excel, generate_csv
from providers import LLMClient, get_presets_list


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


app = FastAPI(title="多语言剧本翻译工具", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def get_api_config():
    db = await get_db()
    try:
        row = await get_config_row(db)
        if row:
            return ApiConfigModel(
                provider=row["provider"] if "provider" in row.keys() else "openai",
                base_url=row["base_url"],
                api_key=_decode(row["api_key"]),
                model_name=row["model_name"],
                temperature=row["temperature"],
                max_concurrency=row["max_concurrency"],
            )
        return ApiConfigModel()
    finally:
        await db.close()


def _encode(val: str) -> str:
    return base64.b64encode(val.encode()).decode()


def _decode(val: str) -> str:
    try:
        return base64.b64decode(val.encode()).decode()
    except Exception:
        return val


# ─── helper: create LLMClient ────────────────────────────────

def _make_client(config: ApiConfigModel) -> LLMClient:
    return LLMClient(
        provider=config.provider,
        base_url=config.base_url,
        api_key=config.api_key,
        model=config.model_name,
        temperature=config.temperature,
    )


# ─── API Config ────────────────────────────────────────────

@app.get("/api/providers")
async def get_providers():
    return get_presets_list()


@app.get("/api/config")
async def get_config():
    return await get_api_config()


@app.post("/api/config")
async def set_config(config: ApiConfigModel):
    db = await get_db()
    try:
        await save_config(
            db,
            provider=config.provider,
            base_url=config.base_url,
            api_key=_encode(config.api_key),
            model_name=config.model_name,
            temperature=config.temperature,
            max_concurrency=config.max_concurrency,
        )
        return {"status": "ok"}
    finally:
        await db.close()


@app.post("/api/config/test")
async def test_config(config: ApiConfigModel):
    try:
        client = _make_client(config)
        return await client.test_connection()
    except Exception as e:
        return {"status": "error", "message": str(e)}


# ─── Script Parse ──────────────────────────────────────────

@app.post("/api/parse")
async def parse(data: dict):
    text = data.get("text", "")
    if not text.strip():
        raise HTTPException(status_code=400, detail="请输入剧本内容")
    lines = parse_script(text)
    return ParseResult(lines=lines, total_lines=len(lines))


# ─── Characters (RAG) ──────────────────────────────────────

@app.get("/api/characters")
async def list_characters():
    return await get_all_characters()


@app.post("/api/characters")
async def create_character(char: CharacterModel):
    await save_character(char)
    return {"status": "ok"}


@app.put("/api/characters/{char_id}")
async def update_character(char_id: int, char: CharacterModel):
    char.id = char_id
    await save_character(char)
    return {"status": "ok"}


@app.delete("/api/characters/{char_id}")
async def remove_character(char_id: int):
    await delete_character(char_id)
    return {"status": "ok"}


# ─── Translate ─────────────────────────────────────────────

@app.post("/api/translate")
async def translate(req: TranslationRequest):
    config = await get_api_config()

    async def event_stream():
        total = len(req.lines) * len(req.target_languages)
        if req.translate_chinese_variants:
            total += len(req.lines) * 2
        current = 0

        db = await get_db()
        try:
            client = _make_client(config)
            semaphore = asyncio.Semaphore(config.max_concurrency)

            rows: list[TranslationRow] = []

            for line in req.lines:
                row = TranslationRow(
                    index=line.index,
                    character_name=line.character,
                    source_text=line.original_text,
                    line_type=line.line_type.value,
                    translations={},
                )
                character_ctx = await get_character_context(line.character, db)
                ctx_hash = hashlib.md5(character_ctx.encode()).hexdigest() if character_ctx else ""

                # 翻译角色名
                if line.character and "english" in req.target_languages:
                    en_name = await _translate_with_cache(
                        client, semaphore, db, config,
                        f"NAME:{line.character}", "english", line.character, ctx_hash,
                    )
                    row.translations["character_name_en"] = en_name

                async def translate_lang(lang: str):
                    nonlocal current
                    async with semaphore:
                        result = await _translate_with_cache(
                            client, semaphore, db, config,
                            line.original_text, lang, line.character, ctx_hash,
                            character_ctx=character_ctx,
                        )
                    current += 1
                    return lang, result

                tasks = [translate_lang(lang) for lang in req.target_languages]
                results = await asyncio.gather(*tasks)

                for lang, translated in results:
                    row.translations[lang] = translated

                if req.translate_chinese_variants:
                    row.translations["simplified_chinese"] = line.original_text
                    row.translations["traditional_chinese"] = await _simplified_to_traditional(
                        client, config, line.original_text
                    )
                    current += 2

                rows.append(row)
                yield f"data: {json.dumps({'type': 'progress', 'current': current, 'total': total, 'row': row.model_dump()})}\n\n"

            yield f"data: {json.dumps({'type': 'complete', 'current': current, 'total': total, 'rows': [r.model_dump() for r in rows]})}\n\n"

        finally:
            await db.close()

    return StreamingResponse(event_stream(), media_type="text/event-stream")


async def _translate_with_cache(client: LLMClient, semaphore, db, config, source, lang, char_name, ctx_hash, character_ctx=""):
    cursor = await db.execute(
        "SELECT translated_text FROM translation_cache WHERE source_text=? AND target_lang=? AND character_name=? AND character_background_hash=?",
        (source, lang, char_name, ctx_hash),
    )
    cached = await cursor.fetchone()
    if cached:
        return cached[0]

    from config import TRANSLATION_PROMPT_TEMPLATE
    lang_label = {
        "english": "English", "japanese": "Japanese", "french": "French",
        "russian": "Russian", "spanish": "Spanish", "italian": "Italian", "tagalog": "Tagalog",
    }.get(lang, lang)

    ctx_section = f"CHARACTER CONTEXT:\n{character_ctx}" if character_ctx else ""

    prompt = TRANSLATION_PROMPT_TEMPLATE.format(
        target_language=lang_label,
        character_context=ctx_section,
        source_text=source,
    )

    try:
        translated = await client.translate(
            system_prompt="You are a professional theatrical script translator.",
            user_prompt=prompt,
        )
    except Exception:
        translated = source

    await db.execute(
        "INSERT INTO translation_cache (source_text, target_lang, character_name, character_background_hash, translated_text) VALUES (?,?,?,?,?)",
        (source, lang, char_name, ctx_hash, translated),
    )
    await db.commit()
    return translated


async def _simplified_to_traditional(client: LLMClient, config, text):
    try:
        translated = await client.translate(
            system_prompt="",
            user_prompt=f"Convert the following Simplified Chinese text to Traditional Chinese. Output ONLY the converted text:\n\n{text}",
        )
        return translated if translated else text
    except Exception:
        return text


# ─── Redo ──────────────────────────────────────────────────

@app.post("/api/redo")
async def redo(req: RedoRequest):
    async def event_stream():
        db = await get_db()
        try:
            if req.full_redo:
                await db.execute("DELETE FROM translation_cache")
                await db.commit()
                yield f"data: {json.dumps({'type': 'redo_complete', 'message': '缓存已清空'})}\n\n"
                return

            if req.row_indices and req.target_languages:
                for idx in req.row_indices:
                    for lang in req.target_languages:
                        await db.execute(
                            "DELETE FROM translation_cache WHERE target_lang=?",
                            (lang,),
                        )
                await db.commit()
                yield f"data: {json.dumps({'type': 'redo_complete', 'message': '指定缓存已清空'})}\n\n"
        finally:
            await db.close()

    return StreamingResponse(event_stream(), media_type="text/event-stream")


# ─── Export ────────────────────────────────────────────────

@app.post("/api/export")
async def export_data(req: ExportRequest):
    if req.format == "csv":
        content = generate_csv(req.rows)
        return StreamingResponse(
            content,
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=script_translation.csv"},
        )
    else:
        content = generate_excel(req.rows)
        return StreamingResponse(
            content,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": "attachment; filename=script_translation.xlsx"},
        )


# ─── Templates ─────────────────────────────────────────────

@app.get("/api/templates")
async def list_templates():
    db = await get_db()
    try:
        cursor = await db.execute("SELECT * FROM templates ORDER BY updated_at DESC")
        rows = await cursor.fetchall()
        return [
            TemplateModel(
                id=r["id"],
                name=r["name"],
                description=r["description"],
                config=json.loads(r["config"]),
            )
            for r in rows
        ]
    finally:
        await db.close()


@app.post("/api/templates")
async def create_template(tmpl: TemplateModel):
    db = await get_db()
    try:
        await db.execute(
            "INSERT INTO templates (name, description, config) VALUES (?, ?, ?)",
            (tmpl.name, tmpl.description, json.dumps(tmpl.config, ensure_ascii=False)),
        )
        await db.commit()
        return {"status": "ok"}
    finally:
        await db.close()


@app.put("/api/templates/{tmpl_id}")
async def update_template(tmpl_id: int, tmpl: TemplateModel):
    db = await get_db()
    try:
        await db.execute(
            "UPDATE templates SET name=?, description=?, config=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
            (tmpl.name, tmpl.description, json.dumps(tmpl.config, ensure_ascii=False), tmpl_id),
        )
        await db.commit()
        return {"status": "ok"}
    finally:
        await db.close()


@app.delete("/api/templates/{tmpl_id}")
async def remove_template(tmpl_id: int):
    db = await get_db()
    try:
        await db.execute("DELETE FROM templates WHERE id=?", (tmpl_id,))
        await db.commit()
        return {"status": "ok"}
    finally:
        await db.close()


def _find_free_port(start: int = 8765, max_attempts: int = 50) -> int:
    """自动检测空闲端口"""
    import socket
    for offset in range(max_attempts):
        port = start + offset
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    raise RuntimeError(f"无法在 {start}–{start + max_attempts} 范围内找到空闲端口")


if __name__ == "__main__":
    import argparse
    import uvicorn

    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=0, help="后端端口，0=自动检测空闲端口")
    parser.add_argument("--port-file", type=str, default=None, help="将实际端口写入此文件（供 launch.py 读取）")
    args = parser.parse_args()

    port = args.port if args.port > 0 else _find_free_port()

    if args.port_file:
        with open(args.port_file, "w") as f:
            f.write(str(port))

    print(f"[backend] 启动在端口 {port}", flush=True)
    uvicorn.run(app, host="0.0.0.0", port=port, log_level="warning")