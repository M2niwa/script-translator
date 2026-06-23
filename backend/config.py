import os
import json

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
os.makedirs(DATA_DIR, exist_ok=True)

LANGUAGE_CONFIG = {
    "english": {"label": "英文", "column": "english"},
    "japanese": {"label": "日文", "column": "japanese"},
    "french": {"label": "法文", "column": "french"},
    "russian": {"label": "俄文", "column": "russian"},
    "spanish": {"label": "西班牙文", "column": "spanish"},
    "italian": {"label": "意大利文", "column": "italian"},
    "tagalog": {"label": "他加禄语", "column": "tagalog"},
}

DEFAULT_EXCEL_HEADERS = [
    "人物名称",
    "简体中文",
    "繁体中文",
    "英文",
    "日文",
    "法文",
    "俄文",
    "西班牙文",
    "意大利文",
    "他加禄语",
]

TRANSLATION_PROMPT_TEMPLATE = """You are a professional theatrical script translator. Translate the following line from a Chinese stage play into {target_language}.

{character_context}

IMPORTANT RULES:
1. Translate naturally, preserving the original tone, emotion, and speaking style of the character.
2. For character names: translate using phonetic approximation (pinyin-based) that sounds natural in {target_language}.
3. Preserve interjections, exclamations, and sound effects appropriately for the target language.
4. If the text is a stage direction or sound effect (marked in parentheses or brackets), translate it as a theatrical note.
5. Output ONLY the translated text, no explanations, no quotation marks, no extra formatting.

SOURCE TEXT: {source_text}

TRANSLATION:"""

CHARACTER_NAME_TRANSLATION_PROMPT = """Translate the following Chinese character name into English. Use phonetic approximation (pinyin-based) that sounds natural. Output ONLY the translated name, nothing else.

CHARACTER NAME: {name}

ENGLISH NAME:"""
