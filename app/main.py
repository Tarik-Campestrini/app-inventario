from contextlib import asynccontextmanager
from datetime import datetime
import mimetypes
from pathlib import Path
from urllib.parse import unquote

mimetypes.add_type("application/wasm", ".wasm")

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, Request, Response, UploadFile, status
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.auth import (
    COOKIE_NAME,
    create_access_token,
    get_current_user,
    hash_password,
    require_admin,
    seed_default_admin,
    verify_password,
)
from app.config import BASE_DIR, TOKEN_EXPIRY_HOURS
from app.database import Base, SessionLocal, engine, get_db
from app.excel_io import (
    build_template_xlsx,
    export_audit_session_xlsx,
    export_equipments_csv,
    export_equipments_xlsx,
    import_spreadsheet,
)
from app.models import AuditItem, AuditSession, Equipment, Movement, User, utcnow
from app.schemas import (
    AuditCheckRequest,
    AuditItemOut,
    AuditSessionCreate,
    AuditSessionOut,
    ChangePasswordRequest,
    EquipmentCreate,
    EquipmentOut,
    EquipmentUpdate,
    LoginRequest,
    MoveEquipmentRequest,
    MovementOut,
    UserCreate,
    UserOut,
    UserUpdate,
)

STATIC_DIR = BASE_DIR / "static"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_default_admin(db)
    finally:
        db.close()
    yield


app = FastAPI(title="PatrimônioTI - Inventário de Equipamentos", version="1.0.0", lifespan=lifespan)

if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


# --- Helpers ---
def _eq_to_out(eq: Equipment) -> EquipmentOut:
    return EquipmentOut(
        id=eq.id,
        patrimonio=eq.patrimonio,
        numero_serie=eq.numero_serie,
        tipo=eq.tipo,
        marca=eq.marca,
        modelo=eq.modelo,
        localizacao=eq.localizacao,
        responsavel=eq.responsavel,
        status=eq.status,
        observacoes=eq.observacoes,
        ultima_conferencia_em=eq.ultima_conferencia_em,
        ultima_conferencia_status=eq.ultima_conferencia_status,
        ultima_conferencia_por=eq.ultima_conferencia_por.full_name if eq.ultima_conferencia_por else "",
        created_at=eq.created_at,
        updated_at=eq.updated_at,
    )


def _mov_to_out(m: Movement) -> MovementOut:
    eq = m.equipment
    resumo = f"{eq.tipo} {eq.marca} {eq.modelo}".strip() if eq else ""
    return MovementOut(
        id=m.id,
        equipment_id=m.equipment_id,
        patrimonio=eq.patrimonio if eq else "",
        equipamento_resumo=resumo,
        local_anterior=m.local_anterior,
        local_novo=m.local_novo,
        responsavel_anterior=m.responsavel_anterior,
        responsavel_novo=m.responsavel_novo,
        motivo=m.motivo,
        usuario=m.user.full_name if m.user else "",
        created_at=m.created_at,
    )


def _audit_item_to_out(item: AuditItem) -> AuditItemOut:
    eq = item.equipment
    resumo = f"{eq.tipo} {eq.marca} {eq.modelo}".strip() if eq else ""
    return AuditItemOut(
        id=item.id,
        session_id=item.session_id,
        equipment_id=item.equipment_id,
        patrimonio=eq.patrimonio if eq else "",
        numero_serie_cadastrado=eq.numero_serie if eq else "",
        equipamento_resumo=resumo,
        local_cadastrado=eq.localizacao if eq else "",
        status=item.status,
        numero_serie_informado=item.numero_serie_informado,
        local_encontrado=item.local_encontrado,
        observacao=item.observacao,
        usuario=item.user.full_name if item.user else "",
        checked_at=item.checked_at,
    )


def _expected_equipments_for_session(db: Session, session: AuditSession) -> list[Equipment]:
    query = db.query(Equipment).filter(Equipment.status != "Baixado")
    if session.local_filtro:
        query = query.filter(func.lower(Equipment.localizacao) == session.local_filtro.strip().lower())
    return query.order_by(Equipment.patrimonio.asc()).all()


def _session_to_out(db: Session, session: AuditSession) -> AuditSessionOut:
    expected = _expected_equipments_for_session(db, session)
    expected_ids = {eq.id for eq in expected}

    latest_by_eq: dict[int, AuditItem] = {}
    for item in session.items:
        if item.equipment_id not in latest_by_eq:
            latest_by_eq[item.equipment_id] = item

    checked_expected = [item for eq_id, item in latest_by_eq.items() if eq_id in expected_ids]
    total_ok = sum(1 for item in latest_by_eq.values() if item.status == "ok")
    total_div = sum(1 for item in latest_by_eq.values() if item.status == "divergente")
    total_pendente = max(len(expected_ids) - len(checked_expected), 0)

    return AuditSessionOut(
        id=session.id,
        nome=session.nome,
        local_filtro=session.local_filtro,
        status=session.status,
        observacoes=session.observacoes,
        criado_por=session.created_by.full_name if session.created_by else "",
        created_at=session.created_at,
        closed_at=session.closed_at,
        total_esperado=len(expected_ids),
        total_conferido=len(latest_by_eq),
        total_ok=total_ok,
        total_divergente=total_div,
        total_pendente=total_pendente,
    )


# --- Health ---
@app.get("/api/health")
def health():
    return {"status": "ok"}


# --- Auth ---
@app.post("/api/auth/login")
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    username = payload.username.strip().lower()
    user = db.query(User).filter(User.username == username).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuário ou senha inválidos")
    if not user.active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Usuário desativado. Contate o administrador.")

    token = create_access_token(user)
    is_https = request.url.scheme == "https" or request.headers.get("x-forwarded-proto", "").lower() == "https"
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=is_https,
        max_age=TOKEN_EXPIRY_HOURS * 3600,
    )
    return {"token": token, "user": UserOut.model_validate(user)}


@app.post("/api/auth/logout")
def logout(response: Response):
    response.delete_cookie(COOKIE_NAME)
    return {"ok": True}


@app.get("/api/auth/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@app.post("/api/auth/change-password")
def change_password(
    payload: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Senha atual incorreta")
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"ok": True, "message": "Senha alterada com sucesso"}


# --- Users (Admin) ---
@app.get("/api/users", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    return db.query(User).order_by(User.created_at.asc()).all()


@app.post("/api/users", response_model=UserOut, status_code=201)
def create_user(payload: UserCreate, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    exists = db.query(User).filter(User.username == payload.username).first()
    if exists:
        raise HTTPException(status_code=409, detail="Já existe um usuário com esse login")
    user = User(
        username=payload.username,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.put("/api/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    if user.id == admin.id and payload.active is False:
        raise HTTPException(status_code=400, detail="Você não pode desativar o próprio usuário")
    if user.id == admin.id and payload.role == "operador":
        raise HTTPException(status_code=400, detail="Você não pode remover sua própria permissão de administrador")

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.role is not None:
        user.role = payload.role
    if payload.active is not None:
        user.active = payload.active
    if payload.password:
        user.password_hash = hash_password(payload.password)

    db.commit()
    db.refresh(user)
    return user


# --- Dashboard & Metadata ---
@app.get("/api/dashboard")
def get_dashboard(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    total = db.query(func.count(Equipment.id)).scalar() or 0
    ativos = db.query(func.count(Equipment.id)).filter(Equipment.status == "Ativo").scalar() or 0
    manutencao = db.query(func.count(Equipment.id)).filter(Equipment.status == "Em manutenção").scalar() or 0
    conferidos_ok = (
        db.query(func.count(Equipment.id)).filter(Equipment.ultima_conferencia_status == "ok").scalar() or 0
    )
    divergentes = (
        db.query(func.count(Equipment.id)).filter(Equipment.ultima_conferencia_status == "divergente").scalar() or 0
    )

    loc_rows = (
        db.query(Equipment.localizacao)
        .filter(Equipment.localizacao != "")
        .distinct()
        .order_by(Equipment.localizacao.asc())
        .all()
    )
    tipo_rows = (
        db.query(Equipment.tipo)
        .filter(Equipment.tipo != "")
        .distinct()
        .order_by(Equipment.tipo.asc())
        .all()
    )

    recent_movs = (
        db.query(Movement)
        .options(joinedload(Movement.equipment), joinedload(Movement.user))
        .order_by(Movement.created_at.desc())
        .limit(8)
        .all()
    )

    open_sessions = (
        db.query(AuditSession)
        .options(joinedload(AuditSession.items), joinedload(AuditSession.created_by))
        .filter(AuditSession.status == "aberta")
        .order_by(AuditSession.created_at.desc())
        .all()
    )

    return {
        "totais": {
            "equipamentos": total,
            "ativos": ativos,
            "manutencao": manutencao,
            "conferidos_ok": conferidos_ok,
            "divergentes": divergentes,
            "sem_conferencia": max(total - conferidos_ok - divergentes, 0),
        },
        "localizacoes": [r[0] for r in loc_rows],
        "tipos": [r[0] for r in tipo_rows],
        "movimentacoes_recentes": [_mov_to_out(m) for m in recent_movs],
        "conferencias_abertas": [_session_to_out(db, s) for s in open_sessions],
    }


# --- Equipments ---
@app.get("/api/equipments", response_model=list[EquipmentOut])
def list_equipments(
    q: str = Query(default=""),
    tipo: str = Query(default=""),
    localizacao: str = Query(default=""),
    status_filter: str = Query(default="", alias="status"),
    conferencia: str = Query(default=""),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    query = db.query(Equipment).options(joinedload(Equipment.ultima_conferencia_por))
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Equipment.patrimonio.ilike(like),
                Equipment.numero_serie.ilike(like),
                Equipment.marca.ilike(like),
                Equipment.modelo.ilike(like),
                Equipment.localizacao.ilike(like),
                Equipment.responsavel.ilike(like),
                Equipment.tipo.ilike(like),
            )
        )
    if tipo.strip():
        query = query.filter(Equipment.tipo == tipo.strip())
    if localizacao.strip():
        query = query.filter(Equipment.localizacao == localizacao.strip())
    if status_filter.strip():
        query = query.filter(Equipment.status == status_filter.strip())
    if conferencia == "ok":
        query = query.filter(Equipment.ultima_conferencia_status == "ok")
    elif conferencia == "divergente":
        query = query.filter(Equipment.ultima_conferencia_status == "divergente")
    elif conferencia == "pendente":
        query = query.filter(Equipment.ultima_conferencia_status.is_(None))

    items = query.order_by(Equipment.updated_at.desc()).all()
    return [_eq_to_out(eq) for eq in items]


@app.get("/api/equipments/lookup")
def lookup_equipment(
    code: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    cleaned = code.strip()
    eq = (
        db.query(Equipment)
        .options(
            joinedload(Equipment.ultima_conferencia_por),
            joinedload(Equipment.movements).joinedload(Movement.user),
            joinedload(Equipment.audit_items).joinedload(AuditItem.user),
        )
        .filter(
            or_(
                func.lower(Equipment.patrimonio) == cleaned.lower(),
                func.lower(Equipment.numero_serie) == cleaned.lower(),
            )
        )
        .first()
    )
    if not eq:
        return {"found": False, "code": cleaned, "equipment": None, "movements": [], "audits": []}

    matched_by = "patrimonio" if eq.patrimonio.lower() == cleaned.lower() else "numero_serie"
    return {
        "found": True,
        "code": cleaned,
        "matched_by": matched_by,
        "equipment": _eq_to_out(eq),
        "movements": [_mov_to_out(m) for m in eq.movements[:15]],
        "audits": [_audit_item_to_out(a) for a in eq.audit_items[:15]],
    }


@app.get("/api/equipments/{equipment_id}")
def get_equipment(
    equipment_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    eq = (
        db.query(Equipment)
        .options(
            joinedload(Equipment.ultima_conferencia_por),
            joinedload(Equipment.movements).joinedload(Movement.user),
            joinedload(Equipment.audit_items).joinedload(AuditItem.user),
        )
        .filter(Equipment.id == equipment_id)
        .first()
    )
    if not eq:
        raise HTTPException(status_code=404, detail="Equipamento não encontrado")
    return {
        "equipment": _eq_to_out(eq),
        "movements": [_mov_to_out(m) for m in eq.movements],
        "audits": [_audit_item_to_out(a) for a in eq.audit_items],
    }


@app.post("/api/equipments", response_model=EquipmentOut, status_code=201)
def create_equipment(
    payload: EquipmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    exists = (
        db.query(Equipment)
        .filter(func.lower(Equipment.patrimonio) == payload.patrimonio.lower())
        .first()
    )
    if exists:
        raise HTTPException(status_code=409, detail=f"Patrimônio '{payload.patrimonio}' já está cadastrado")

    eq = Equipment(
        patrimonio=payload.patrimonio,
        numero_serie=payload.numero_serie,
        tipo=payload.tipo or "Outro",
        marca=payload.marca,
        modelo=payload.modelo,
        localizacao=payload.localizacao,
        responsavel=payload.responsavel,
        status=payload.status or "Ativo",
        observacoes=payload.observacoes,
        created_by_id=current_user.id,
    )
    db.add(eq)
    db.commit()
    db.refresh(eq)
    return _eq_to_out(eq)


@app.put("/api/equipments/{equipment_id}", response_model=EquipmentOut)
def update_equipment(
    equipment_id: int,
    payload: EquipmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    eq = db.query(Equipment).options(joinedload(Equipment.ultima_conferencia_por)).filter(Equipment.id == equipment_id).first()
    if not eq:
        raise HTTPException(status_code=404, detail="Equipamento não encontrado")

    if payload.patrimonio is not None and payload.patrimonio.lower() != eq.patrimonio.lower():
        dup = (
            db.query(Equipment)
            .filter(func.lower(Equipment.patrimonio) == payload.patrimonio.lower(), Equipment.id != eq.id)
            .first()
        )
        if dup:
            raise HTTPException(status_code=409, detail=f"Patrimônio '{payload.patrimonio}' já pertence a outro equipamento")

    old_loc = eq.localizacao
    old_resp = eq.responsavel

    for field in ("patrimonio", "numero_serie", "tipo", "marca", "modelo", "localizacao", "responsavel", "status", "observacoes"):
        val = getattr(payload, field)
        if val is not None:
            setattr(eq, field, val)

    if eq.localizacao != old_loc or eq.responsavel != old_resp:
        db.add(
            Movement(
                equipment_id=eq.id,
                local_anterior=old_loc,
                local_novo=eq.localizacao,
                responsavel_anterior=old_resp,
                responsavel_novo=eq.responsavel,
                motivo=payload.motivo_movimentacao.strip() or "Alteração de cadastro",
                user_id=current_user.id,
            )
        )

    db.commit()
    db.refresh(eq)
    return _eq_to_out(eq)


@app.post("/api/equipments/{equipment_id}/move")
def move_equipment(
    equipment_id: int,
    payload: MoveEquipmentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    eq = db.query(Equipment).options(joinedload(Equipment.ultima_conferencia_por)).filter(Equipment.id == equipment_id).first()
    if not eq:
        raise HTTPException(status_code=404, detail="Equipamento não encontrado")

    new_loc = payload.local_novo.strip()
    new_resp = eq.responsavel if payload.responsavel_novo is None else payload.responsavel_novo.strip()

    if new_loc == eq.localizacao and new_resp == eq.responsavel:
        raise HTTPException(status_code=400, detail="Informe um novo local ou novo responsável diferente do atual")

    mov = Movement(
        equipment_id=eq.id,
        local_anterior=eq.localizacao,
        local_novo=new_loc,
        responsavel_anterior=eq.responsavel,
        responsavel_novo=new_resp,
        motivo=payload.motivo.strip() or "Deslocamento de equipamento",
        user_id=current_user.id,
    )
    eq.localizacao = new_loc
    eq.responsavel = new_resp
    db.add(mov)
    db.commit()
    db.refresh(eq)
    db.refresh(mov)
    mov.equipment = eq
    mov.user = current_user
    return {"equipment": _eq_to_out(eq), "movement": _mov_to_out(mov)}


@app.delete("/api/equipments/{equipment_id}")
def delete_equipment(
    equipment_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    eq = db.get(Equipment, equipment_id)
    if not eq:
        raise HTTPException(status_code=404, detail="Equipamento não encontrado")
    db.delete(eq)
    db.commit()
    return {"ok": True}


# --- Movements ---
@app.get("/api/movements", response_model=list[MovementOut])
def list_movements(
    q: str = Query(default=""),
    equipment_id: int | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    query = db.query(Movement).options(joinedload(Movement.equipment), joinedload(Movement.user))
    if equipment_id is not None:
        query = query.filter(Movement.equipment_id == equipment_id)
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.join(Equipment).filter(
            or_(
                Equipment.patrimonio.ilike(like),
                Equipment.modelo.ilike(like),
                Movement.local_anterior.ilike(like),
                Movement.local_novo.ilike(like),
                Movement.responsavel_anterior.ilike(like),
                Movement.responsavel_novo.ilike(like),
                Movement.motivo.ilike(like),
            )
        )
    rows = query.order_by(Movement.created_at.desc()).limit(limit).all()
    return [_mov_to_out(m) for m in rows]


# --- Audit / Inventory Check Sessions ---
@app.get("/api/audits", response_model=list[AuditSessionOut])
def list_audits(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    sessions = (
        db.query(AuditSession)
        .options(joinedload(AuditSession.items), joinedload(AuditSession.created_by))
        .order_by(AuditSession.created_at.desc())
        .all()
    )
    return [_session_to_out(db, s) for s in sessions]


@app.post("/api/audits", response_model=AuditSessionOut, status_code=201)
def create_audit_session(
    payload: AuditSessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = AuditSession(
        nome=payload.nome.strip(),
        local_filtro=payload.local_filtro.strip(),
        observacoes=payload.observacoes.strip(),
        status="aberta",
        created_by_id=current_user.id,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    session.created_by = current_user
    session.items = []
    return _session_to_out(db, session)


@app.get("/api/audits/{session_id}")
def get_audit_session(
    session_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    session = (
        db.query(AuditSession)
        .options(
            joinedload(AuditSession.created_by),
            joinedload(AuditSession.items).joinedload(AuditItem.equipment),
            joinedload(AuditSession.items).joinedload(AuditItem.user),
        )
        .filter(AuditSession.id == session_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Sessão de conferência não encontrada")

    expected = _expected_equipments_for_session(db, session)
    latest_by_eq: dict[int, AuditItem] = {}
    for item in session.items:
        if item.equipment_id not in latest_by_eq:
            latest_by_eq[item.equipment_id] = item

    pendentes = [_eq_to_out(eq) for eq in expected if eq.id not in latest_by_eq]
    conferidos = [_audit_item_to_out(item) for item in latest_by_eq.values()]
    conferidos.sort(key=lambda x: x.checked_at, reverse=True)
    divergentes = [c for c in conferidos if c.status == "divergente"]

    return {
        "session": _session_to_out(db, session),
        "pendentes": pendentes,
        "conferidos": conferidos,
        "divergentes": divergentes,
    }


@app.post("/api/audits/{session_id}/close", response_model=AuditSessionOut)
def close_audit_session(
    session_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    session = (
        db.query(AuditSession)
        .options(joinedload(AuditSession.items), joinedload(AuditSession.created_by))
        .filter(AuditSession.id == session_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Sessão de conferência não encontrada")
    session.status = "concluida"
    session.closed_at = utcnow()
    db.commit()
    db.refresh(session)
    return _session_to_out(db, session)


@app.post("/api/audits/{session_id}/reopen", response_model=AuditSessionOut)
def reopen_audit_session(
    session_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    session = (
        db.query(AuditSession)
        .options(joinedload(AuditSession.items), joinedload(AuditSession.created_by))
        .filter(AuditSession.id == session_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Sessão de conferência não encontrada")
    session.status = "aberta"
    session.closed_at = None
    db.commit()
    db.refresh(session)
    return _session_to_out(db, session)


@app.post("/api/audits/check")
def check_equipment(
    payload: AuditCheckRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    eq: Equipment | None = None
    if payload.equipment_id is not None:
        eq = db.get(Equipment, payload.equipment_id)
    elif payload.patrimonio:
        eq = (
            db.query(Equipment)
            .filter(func.lower(Equipment.patrimonio) == payload.patrimonio.strip().lower())
            .first()
        )
    if not eq:
        raise HTTPException(status_code=404, detail="Equipamento não encontrado para conferência")

    if payload.session_id is not None:
        session = db.get(AuditSession, payload.session_id)
        if not session:
            raise HTTPException(status_code=404, detail="Sessão de conferência não encontrada")
        if session.status != "aberta":
            raise HTTPException(status_code=400, detail="Esta sessão de conferência já está concluída")

    now = utcnow()
    item = AuditItem(
        session_id=payload.session_id,
        equipment_id=eq.id,
        status=payload.status,
        numero_serie_informado=payload.numero_serie_informado.strip(),
        local_encontrado=payload.local_encontrado.strip(),
        observacao=payload.observacao.strip(),
        user_id=current_user.id,
        checked_at=now,
    )
    eq.ultima_conferencia_em = now
    eq.ultima_conferencia_status = payload.status
    eq.ultima_conferencia_por_id = current_user.id

    db.add(item)
    db.commit()
    db.refresh(item)
    db.refresh(eq)
    item.equipment = eq
    item.user = current_user
    eq.ultima_conferencia_por = current_user
    return {"item": _audit_item_to_out(item), "equipment": _eq_to_out(eq)}


@app.get("/api/audits/{session_id}/export")
def export_audit_session(
    session_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    session = (
        db.query(AuditSession)
        .options(
            joinedload(AuditSession.items).joinedload(AuditItem.equipment),
            joinedload(AuditSession.items).joinedload(AuditItem.user),
        )
        .filter(AuditSession.id == session_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Sessão de conferência não encontrada")
    expected = _expected_equipments_for_session(db, session)
    data = export_audit_session_xlsx(session, expected)
    filename = f"conferencia_{session.id}_{datetime.now().strftime('%Y%m%d')}.xlsx"
    return StreamingResponse(
        iter([data]),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# --- Import / Export ---
@app.get("/api/export/xlsx")
def export_xlsx(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    equipments = db.query(Equipment).order_by(Equipment.patrimonio.asc()).all()
    movements = (
        db.query(Movement)
        .options(joinedload(Movement.equipment), joinedload(Movement.user))
        .order_by(Movement.created_at.desc())
        .all()
    )
    data = export_equipments_xlsx(equipments, movements)
    filename = f"inventario_ti_{datetime.now().strftime('%Y%m%d_%H%M')}.xlsx"
    return StreamingResponse(
        iter([data]),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/export/csv")
def export_csv(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    equipments = db.query(Equipment).order_by(Equipment.patrimonio.asc()).all()
    data = export_equipments_csv(equipments)
    filename = f"inventario_ti_{datetime.now().strftime('%Y%m%d_%H%M')}.csv"
    return StreamingResponse(
        iter([data]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/export/template")
def export_template(_user: User = Depends(get_current_user)):
    data = build_template_xlsx()
    return StreamingResponse(
        iter([data]),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="modelo_importacao_inventario.xlsx"'},
    )


@app.post("/api/import")
async def import_file(
    file: UploadFile = File(...),
    update_existing: bool = Form(default=True),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Arquivo vazio")
    try:
        result = import_spreadsheet(db, file.filename or "planilha.xlsx", raw_bytes, current_user, update_existing)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Erro ao ler planilha: {exc}")
    return result


# --- Frontend & PWA ---
@app.get("/manifest.json")
def manifest():
    return FileResponse(STATIC_DIR / "manifest.json", media_type="application/manifest+json")


@app.get("/sw.js")
def service_worker():
    return FileResponse(STATIC_DIR / "sw.js", media_type="application/javascript")


@app.get("/")
def index():
    return FileResponse(STATIC_DIR / "index.html")
