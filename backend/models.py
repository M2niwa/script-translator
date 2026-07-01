from pydantic import BaseModel, Field
from typing import Optional, List
from enum import Enum


class LineType(str, Enum):
    DIALOGUE = "dialogue"
    ACTION = "action"
    STAGE_DIRECTION = "stage_direction"
    SCENE_TRANSITION = "scene_transition"
    SOUND = "sound"


class ScriptLine(BaseModel):
    index: int
    scene: str = ""
    character: str = ""
    original_text: str
    line_type: LineType = LineType.DIALOGUE


class ParseResult(BaseModel):
    lines: List[ScriptLine]
    total_lines: int


class TranslationCell(BaseModel):
    character_name: str = ""
    simplified_chinese: str = ""
    traditional_chinese: str = ""
    english: str = ""
    japanese: str = ""
    french: str = ""
    russian: str = ""
    spanish: str = ""
    italian: str = ""
    tagalog: str = ""


class TranslationRow(BaseModel):
    index: int
    character_name: str
    source_text: str
    line_type: str
    translations: dict = Field(default_factory=dict)


class TranslationRequest(BaseModel):
    lines: List[ScriptLine]
    target_languages: List[str] = Field(
        default=["english", "japanese", "french", "russian", "spanish", "italian", "tagalog"]
    )
    translate_chinese_variants: bool = True


class RedoRequest(BaseModel):
    row_indices: Optional[List[int]] = None
    target_languages: Optional[List[str]] = None
    full_redo: bool = False


class ApiConfigModel(BaseModel):
    provider: str = "openai"
    base_url: str = "https://api.openai.com/v1"
    api_key: str = ""
    model_name: str = "gpt-4o"
    temperature: float = 0.3
    max_concurrency: int = 5


class CharacterModel(BaseModel):
    id: Optional[int] = None
    name: str
    alias: str = ""
    profile: str = ""
    background: str = ""
    speech_style: str = ""


class TemplateModel(BaseModel):
    id: Optional[int] = None
    name: str
    description: str = ""
    config: dict = Field(default_factory=dict)


class ExportRequest(BaseModel):
    rows: List[TranslationRow]
    format: str = "xlsx"
    template_id: Optional[int] = None


class TranslationProgress(BaseModel):
    current: int
    total: int
    status: str = "translating"
    error: Optional[str] = None
