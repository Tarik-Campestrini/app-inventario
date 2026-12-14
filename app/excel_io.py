import csv
import io
import unicodedata
from datetime import datetime

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from sqlalchemy.orm import Session

from app.models import AuditSession, Equipment, Movement, User

EXPORT_COLUMNS = [
    ("patrimonio", "Patrimônio"),
    ("numero_serie", "Número de Série"),
    ("tipo", "Tipo"),
    ("marca", "Marca"),
    ("modelo", "Modelo"),
    ("localizacao", "Localização"),
    ("responsavel", "Responsável"),
    ("status", "Status"),
    ("observacoes", "Observações"),
    ("ultima_conferencia_status", "Última Conferência"),
    ("ultima_conferencia_em", "Data Conferência"),
]

HEADER_ALIASES = {
    "patrimonio": "patrimonio",
    "codigo": "patrimonio",
    "codigo_de_barras": "patrimonio",
    "cod_patrimonio": "patrimonio",
    "etiqueta": "patrimonio",
    "tag": "patrimonio",
    "numero_de_serie": "numero_serie",
    "numero_serie": "numero_serie",
    "n_serie": "numero_serie",
    "num_serie": "numero_serie",
    "serial": "numero_serie",
    "serial_number": "numero_serie",
    "sn": "numero_serie",
    "tipo": "tipo",
    "categoria": "tipo",
    "equipamento": "tipo",
    "marca": "marca",
    "fabricante": "marca",
    "modelo": "modelo",
    "localizacao": "localizacao",
    "local": "localizacao",
    "setor": "localizacao",
    "sala": "localizacao",
    "departamento": "localizacao",
    "responsavel": "responsavel",
    "usuario": "responsavel",
    "colaborador": "responsavel",
    "status": "status",
    "situacao": "status",
    "estado": "status",
    "observacoes": "observacoes",
    "observacao": "observacoes",
    "obs": "observacoes",
    "notas": "observacoes",
}


def _normalize_header(text: str) -> str:
    nfkd = unicodedata.normalize("NFKD", str(text or ""))
    ascii_str = "".join(c for c in nfkd if not unicodedata.combining(c))
    cleaned = "".join(c if c.isalnum() else "_" for c in ascii_str.lower()).strip("_")
    while "__" in cleaned:
        cleaned = cleaned.replace("__", "_")
    return cleaned


def _fmt_dt(dt: datetime | None) -> str:
    if not dt:
        return ""
    return dt.strftime("%d/%m/%Y %H:%M")


def _style_header_row(ws, col_count: int) -> None:
    fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
    font = Font(color="FFFFFF", bold=True, size=11)
    for col in range(1, col_count + 1):
        cell = ws.cell(row=1, column=col)
        cell.fill = fill
        cell.font = font
        cell.alignment = Alignment(horizontal="left", vertical="center")
    ws.row_dimensions[1].height = 24
    ws.freeze_panes = "A2"


def _autofit_columns(ws) -> None:
    for column_cells in ws.columns:
        max_len = 0
        col_letter = column_cells[0].column_letter
        for cell in column_cells:
            val = str(cell.value or "")
            max_len = max(max_len, len(val))
        ws.column_dimensions[col_letter].width = min(max(max_len + 4, 14), 45)


def build_template_xlsx() -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Equipamentos"
    headers = [
        "Patrimônio",
        "Número de Série",
        "Tipo",
        "Marca",
        "Modelo",
        "Localização",
        "Responsável",
        "Status",
        "Observações",
    ]
    ws.append(headers)
    ws.append([
        "PAT-0001",
        "SN-5CD1234ABC",
        "Notebook",
        "Dell",
        "Latitude 5430",
        "TI - Sala 102",
        "Maria Silva",
        "Ativo",
        "Carregador original incluso",
    ])
    ws.append([
        "PAT-0002",
        "CN-0X9876-54321",
        "Monitor",
        "LG",
        "24MK430H",
        "Financeiro",
        "João Souza",
        "Ativo",
        "",
    ])
    _style_header_row(ws, len(headers))
    _autofit_columns(ws)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def export_equipments_xlsx(equipments: list[Equipment], movements: list[Movement]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Equipamentos"

    headers = [label for _, label in EXPORT_COLUMNS]
    ws.append(headers)
    for eq in equipments:
        status_conf = ""
        if eq.ultima_conferencia_status == "ok":
            status_conf = "OK"
        elif eq.ultima_conferencia_status == "divergente":
            status_conf = "Divergente"
        ws.append([
            eq.patrimonio,
            eq.numero_serie,
            eq.tipo,
            eq.marca,
            eq.modelo,
            eq.localizacao,
            eq.responsavel,
            eq.status,
            eq.observacoes,
            status_conf,
            _fmt_dt(eq.ultima_conferencia_em),
        ])
    _style_header_row(ws, len(headers))
    _autofit_columns(ws)

    ws_mov = wb.create_sheet("Movimentações")
    mov_headers = [
        "Data/Hora",
        "Patrimônio",
        "Equipamento",
        "Local Anterior",
        "Local Novo",
        "Responsável Anterior",
        "Responsável Novo",
        "Motivo",
        "Registrado por",
    ]
    ws_mov.append(mov_headers)
    for m in movements:
        eq = m.equipment
        resumo = f"{eq.tipo} {eq.marca} {eq.modelo}".strip() if eq else ""
        ws_mov.append([
            _fmt_dt(m.created_at),
            eq.patrimonio if eq else "",
            resumo,
            m.local_anterior,
            m.local_novo,
            m.responsavel_anterior,
            m.responsavel_novo,
            m.motivo,
            m.user.full_name if m.user else "",
        ])
    _style_header_row(ws_mov, len(mov_headers))
    _autofit_columns(ws_mov)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def export_equipments_csv(equipments: list[Equipment]) -> bytes:
    text_buf = io.StringIO()
    writer = csv.writer(text_buf, delimiter=";")
    writer.writerow([label for _, label in EXPORT_COLUMNS])
    for eq in equipments:
        status_conf = ""
        if eq.ultima_conferencia_status == "ok":
            status_conf = "OK"
        elif eq.ultima_conferencia_status == "divergente":
            status_conf = "Divergente"
        writer.writerow([
            eq.patrimonio,
            eq.numero_serie,
            eq.tipo,
            eq.marca,
            eq.modelo,
            eq.localizacao,
            eq.responsavel,
            eq.status,
            eq.observacoes,
            status_conf,
            _fmt_dt(eq.ultima_conferencia_em),
        ])
    return ("\ufeff" + text_buf.getvalue()).encode("utf-8")


def export_audit_session_xlsx(session: AuditSession, expected_equipments: list[Equipment]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Conferência"

    headers = [
        "Patrimônio",
        "Número de Série (Cadastrado)",
        "Tipo",
        "Marca/Modelo",
        "Local Cadastrado",
        "Status Conferência",
        "Nº Série Informado",
        "Local Encontrado",
        "Observação",
        "Conferido por",
        "Data/Hora",
    ]
    ws.append(headers)

    latest_by_eq = {}
    for item in session.items:
        if item.equipment_id not in latest_by_eq:
            latest_by_eq[item.equipment_id] = item

    seen_ids = set()
    for eq in expected_equipments:
        seen_ids.add(eq.id)
        item = latest_by_eq.get(eq.id)
        ws.append([
            eq.patrimonio,
            eq.numero_serie,
            eq.tipo,
            f"{eq.marca} {eq.modelo}".strip(),
            eq.localizacao,
            "OK" if item and item.status == "ok" else ("Divergente" if item else "Pendente"),
            item.numero_serie_informado if item else "",
            item.local_encontrado if item else "",
            item.observacao if item else "",
            item.user.full_name if item and item.user else "",
            _fmt_dt(item.checked_at) if item else "",
        ])

    for eq_id, item in latest_by_eq.items():
        if eq_id in seen_ids:
            continue
        eq = item.equipment
        ws.append([
            eq.patrimonio if eq else "",
            eq.numero_serie if eq else "",
            eq.tipo if eq else "",
            f"{eq.marca} {eq.modelo}".strip() if eq else "",
            eq.localizacao if eq else "",
            "OK (fora do filtro)" if item.status == "ok" else "Divergente (fora do filtro)",
            item.numero_serie_informado,
            item.local_encontrado,
            item.observacao,
            item.user.full_name if item.user else "",
            _fmt_dt(item.checked_at),
        ])

    _style_header_row(ws, len(headers))
    _autofit_columns(ws)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def _parse_rows_from_csv(raw_bytes: bytes) -> list[dict[str, str]]:
    text = raw_bytes.decode("utf-8-sig", errors="replace")
    sample = text[:2048]
    delimiter = ";" if sample.count(";") >= sample.count(",") else ","
    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    rows = list(reader)
    if not rows:
        return []
    raw_headers = rows[0]
    mapped_headers = [HEADER_ALIASES.get(_normalize_header(h)) for h in raw_headers]
    parsed = []
    for row in rows[1:]:
        if not any(str(cell).strip() for cell in row):
            continue
        record: dict[str, str] = {}
        for idx, field in enumerate(mapped_headers):
            if field and idx < len(row):
                record[field] = str(row[idx] or "").strip()
        parsed.append(record)
    return parsed


def _parse_rows_from_xlsx(raw_bytes: bytes) -> list[dict[str, str]]:
    wb = load_workbook(io.BytesIO(raw_bytes), data_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return []
    raw_headers = rows[0]
    mapped_headers = [HEADER_ALIASES.get(_normalize_header(h)) for h in raw_headers]
    parsed = []
    for row in rows[1:]:
        if not any(cell is not None and str(cell).strip() for cell in row):
            continue
        record: dict[str, str] = {}
        for idx, field in enumerate(mapped_headers):
            if field and idx < len(row):
                val = row[idx]
                if isinstance(val, float) and val.is_integer():
                    val = int(val)
                record[field] = "" if val is None else str(val).strip()
        parsed.append(record)
    return parsed


def import_spreadsheet(
    db: Session,
    filename: str,
    raw_bytes: bytes,
    user: User,
    update_existing: bool = True,
) -> dict:
    lower = filename.lower()
    if lower.endswith(".xlsx") or lower.endswith(".xlsm"):
        records = _parse_rows_from_xlsx(raw_bytes)
    elif lower.endswith(".csv"):
        records = _parse_rows_from_csv(raw_bytes)
    else:
        raise ValueError("Formato não suportado. Envie um arquivo .xlsx ou .csv")

    created = 0
    updated = 0
    skipped = 0
    errors: list[str] = []

    for line_no, rec in enumerate(records, start=2):
        patrimonio = rec.get("patrimonio", "").strip()
        if not patrimonio:
            errors.append(f"Linha {line_no}: campo 'Patrimônio' vazio.")
            continue

        existing = db.query(Equipment).filter(Equipment.patrimonio == patrimonio).first()
        if existing:
            if not update_existing:
                skipped += 1
                continue
            old_loc = existing.localizacao
            old_resp = existing.responsavel
            for field in ("numero_serie", "tipo", "marca", "modelo", "localizacao", "responsavel", "status", "observacoes"):
                if field in rec and rec[field] != "":
                    setattr(existing, field, rec[field])
            if existing.localizacao != old_loc or existing.responsavel != old_resp:
                db.add(
                    Movement(
                        equipment_id=existing.id,
                        local_anterior=old_loc,
                        local_novo=existing.localizacao,
                        responsavel_anterior=old_resp,
                        responsavel_novo=existing.responsavel,
                        motivo=f"Atualizado via importação ({filename})",
                        user_id=user.id,
                    )
                )
            updated += 1
        else:
            eq = Equipment(
                patrimonio=patrimonio,
                numero_serie=rec.get("numero_serie", ""),
                tipo=rec.get("tipo", "") or "Outro",
                marca=rec.get("marca", ""),
                modelo=rec.get("modelo", ""),
                localizacao=rec.get("localizacao", ""),
                responsavel=rec.get("responsavel", ""),
                status=rec.get("status", "") or "Ativo",
                observacoes=rec.get("observacoes", ""),
                created_by_id=user.id,
            )
            db.add(eq)
            created += 1

    db.commit()
    return {
        "total_lido": len(records),
        "criados": created,
        "atualizados": updated,
        "ignorados": skipped,
        "erros": errors[:30],
    }
