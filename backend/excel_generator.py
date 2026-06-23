import io
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, Border, Side, PatternFill
from openpyxl.utils import get_column_letter
from models import TranslationRow
from config import DEFAULT_EXCEL_HEADERS


def generate_excel(rows: list[TranslationRow]) -> io.BytesIO:
    wb = Workbook()
    ws = wb.active
    ws.title = "剧本翻译"

    # 样式定义
    header_font = Font(name="Microsoft YaHei", bold=True, size=11)
    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    header_font_white = Font(name="Microsoft YaHei", bold=True, size=11, color="FFFFFF")
    cell_font = Font(name="Microsoft YaHei", size=10)
    alt_fill = PatternFill(start_color="F2F7FB", end_color="F2F7FB", fill_type="solid")
    thin_border = Border(
        left=Side(style="thin"),
        right=Side(style="thin"),
        top=Side(style="thin"),
        bottom=Side(style="thin"),
    )
    center_align = Alignment(horizontal="center", vertical="center", wrap_text=True)
    left_align = Alignment(horizontal="left", vertical="center", wrap_text=True)

    # 表头
    headers = DEFAULT_EXCEL_HEADERS
    for col_idx, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col_idx, value=header)
        cell.font = header_font_white
        cell.fill = header_fill
        cell.alignment = center_align
        cell.border = thin_border

    # 数据行
    for row_idx, row in enumerate(rows, 2):
        is_alt = (row_idx % 2) == 0
        data = [
            row.translations.get("character_name_en", row.character_name),
            row.translations.get("simplified_chinese", row.source_text),
            row.translations.get("traditional_chinese", ""),
            row.translations.get("english", ""),
            row.translations.get("japanese", ""),
            row.translations.get("french", ""),
            row.translations.get("russian", ""),
            row.translations.get("spanish", ""),
            row.translations.get("italian", ""),
            row.translations.get("tagalog", ""),
        ]

        for col_idx, value in enumerate(data, 1):
            cell = ws.cell(row=row_idx, column=col_idx, value=value)
            cell.font = cell_font
            cell.border = thin_border
            cell.alignment = left_align if col_idx > 1 else center_align
            if is_alt:
                cell.fill = alt_fill

    # 列宽设置
    col_widths = [16, 28, 28, 30, 30, 28, 28, 28, 28, 24]
    for col_idx, width in enumerate(col_widths, 1):
        ws.column_dimensions[get_column_letter(col_idx)].width = width

    # 冻结首行
    ws.freeze_panes = "A2"

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return output


def generate_csv(rows: list[TranslationRow]) -> io.BytesIO:
    import csv

    output = io.BytesIO()
    text_output = io.StringIO()
    writer = csv.writer(text_output)

    writer.writerow(DEFAULT_EXCEL_HEADERS)
    for row in rows:
        writer.writerow([
            row.translations.get("character_name_en", row.character_name),
            row.translations.get("simplified_chinese", row.source_text),
            row.translations.get("traditional_chinese", ""),
            row.translations.get("english", ""),
            row.translations.get("japanese", ""),
            row.translations.get("french", ""),
            row.translations.get("russian", ""),
            row.translations.get("spanish", ""),
            row.translations.get("italian", ""),
            row.translations.get("tagalog", ""),
        ])

    content = text_output.getvalue()
    output.write(content.encode("utf-8-sig"))
    output.seek(0)
    return output
