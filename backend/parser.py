import re
from models import ScriptLine, LineType


def parse_script(text: str) -> list[ScriptLine]:
    lines = []
    current_scene = ""
    index = 0

    text = text.strip()

    # 按行分割
    raw_lines = text.split("\n")

    for raw_line in raw_lines:
        raw_line = raw_line.strip()
        if not raw_line:
            continue

        # 场景切换: （背景切换：xxx）
        scene_match = re.match(r"^[（(]背景切换[：:](.*?)[）)]$", raw_line)
        if scene_match:
            current_scene = scene_match.group(1).strip()
            lines.append(ScriptLine(
                index=index,
                scene=current_scene,
                character="",
                original_text=raw_line,
                line_type=LineType.SCENE_TRANSITION,
            ))
            index += 1
            continue

        # 舞台指示/场景描述: （xxx）或 (xxx) 但排除角色动作
        if re.match(r"^[（(].*?[）)]$", raw_line) and "背景切换" not in raw_line:
            # 检查是否是纯舞台指示（不含角色名前缀模式）
            if not re.match(r"^[（(].+?[:：]", raw_line):
                lines.append(ScriptLine(
                    index=index,
                    scene=current_scene,
                    character="",
                    original_text=raw_line,
                    line_type=LineType.STAGE_DIRECTION,
                ))
                index += 1
                continue

        # 环境音/音效: 【xxx】
        sound_match = re.match(r"^【(.*?)】$", raw_line)
        if sound_match:
            lines.append(ScriptLine(
                index=index,
                scene=current_scene,
                character="",
                original_text=raw_line,
                line_type=LineType.SOUND,
            ))
            index += 1
            continue

        # 角色台词: 角色名：台词内容
        # 也支持 角色名：（动作）台词内容
        dialogue_match = re.match(r"^(.+?)[：:]\s*(.*)$", raw_line)
        if dialogue_match:
            character = dialogue_match.group(1).strip()
            content = dialogue_match.group(2).strip()

            # 检查台词中是否包含动作描述 (xxx)
            action_in_speech = re.match(r"^[（(](.*?)[）)]\s*(.*)$", content)
            if action_in_speech:
                action_text = action_in_speech.group(1).strip()
                speech_text = action_in_speech.group(2).strip()
                if speech_text:
                    # 有动作也有台词
                    lines.append(ScriptLine(
                        index=index,
                        scene=current_scene,
                        character=character,
                        original_text=f"（{action_text}）{speech_text}",
                        line_type=LineType.ACTION,
                    ))
                    index += 1
                    continue
                else:
                    # 只有动作
                    lines.append(ScriptLine(
                        index=index,
                        scene=current_scene,
                        character=character,
                        original_text=f"（{action_text}）",
                        line_type=LineType.ACTION,
                    ))
                    index += 1
                    continue

            # 纯台词
            if content:
                lines.append(ScriptLine(
                    index=index,
                    scene=current_scene,
                    character=character,
                    original_text=content,
                    line_type=LineType.DIALOGUE,
                ))
                index += 1
                continue

        # 未能识别的行，作为普通台词处理
        lines.append(ScriptLine(
            index=index,
            scene=current_scene,
            character="",
            original_text=raw_line,
            line_type=LineType.DIALOGUE,
        ))
        index += 1

    return lines
