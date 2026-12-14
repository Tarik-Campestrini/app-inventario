from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


# --- Auth & Users ---
class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)


class UserOut(BaseModel):
    id: int
    username: str
    full_name: str
    role: str
    active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    full_name: str = Field(..., min_length=2, max_length=128)
    password: str = Field(..., min_length=6, max_length=128)
    role: Literal["admin", "operador"] = "operador"

    @field_validator("username")
    @classmethod
    def clean_username(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if " " in cleaned:
            raise ValueError("O usuário não pode conter espaços")
        return cleaned


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=128)
    role: Literal["admin", "operador"] | None = None
    active: bool | None = None
    password: str | None = Field(default=None, min_length=6, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)


# --- Equipment ---
class EquipmentBase(BaseModel):
    patrimonio: str = Field(..., min_length=1, max_length=64)
    numero_serie: str = Field(default="", max_length=128)
    tipo: str = Field(default="Notebook", max_length=64)
    marca: str = Field(default="", max_length=64)
    modelo: str = Field(default="", max_length=128)
    localizacao: str = Field(default="", max_length=128)
    responsavel: str = Field(default="", max_length=128)
    status: str = Field(default="Ativo", max_length=32)
    observacoes: str = Field(default="", max_length=2000)

    @field_validator("patrimonio", "numero_serie", "tipo", "marca", "modelo", "localizacao", "responsavel", "status")
    @classmethod
    def strip_text(cls, v: str) -> str:
        return v.strip()


class EquipmentCreate(EquipmentBase):
    pass


class EquipmentUpdate(BaseModel):
    patrimonio: str | None = Field(default=None, min_length=1, max_length=64)
    numero_serie: str | None = Field(default=None, max_length=128)
    tipo: str | None = Field(default=None, max_length=64)
    marca: str | None = Field(default=None, max_length=64)
    modelo: str | None = Field(default=None, max_length=128)
    localizacao: str | None = Field(default=None, max_length=128)
    responsavel: str | None = Field(default=None, max_length=128)
    status: str | None = Field(default=None, max_length=32)
    observacoes: str | None = Field(default=None, max_length=2000)
    motivo_movimentacao: str = Field(default="", max_length=500)

    @field_validator("patrimonio", "numero_serie", "tipo", "marca", "modelo", "localizacao", "responsavel", "status")
    @classmethod
    def strip_optional(cls, v: str | None) -> str | None:
        return v.strip() if v is not None else None


class MoveEquipmentRequest(BaseModel):
    local_novo: str = Field(..., min_length=1, max_length=128)
    responsavel_novo: str | None = Field(default=None, max_length=128)
    motivo: str = Field(default="", max_length=500)


class MovementOut(BaseModel):
    id: int
    equipment_id: int
    patrimonio: str = ""
    equipamento_resumo: str = ""
    local_anterior: str
    local_novo: str
    responsavel_anterior: str
    responsavel_novo: str
    motivo: str
    usuario: str = ""
    created_at: datetime


class EquipmentOut(BaseModel):
    id: int
    patrimonio: str
    numero_serie: str
    tipo: str
    marca: str
    modelo: str
    localizacao: str
    responsavel: str
    status: str
    observacoes: str
    ultima_conferencia_em: datetime | None = None
    ultima_conferencia_status: str | None = None
    ultima_conferencia_por: str = ""
    created_at: datetime
    updated_at: datetime


# --- Audits / Inventory Check ---
class AuditSessionCreate(BaseModel):
    nome: str = Field(..., min_length=2, max_length=160)
    local_filtro: str = Field(default="", max_length=128)
    observacoes: str = Field(default="", max_length=1000)


class AuditCheckRequest(BaseModel):
    equipment_id: int | None = None
    patrimonio: str | None = None
    session_id: int | None = None
    status: Literal["ok", "divergente"] = "ok"
    numero_serie_informado: str = Field(default="", max_length=128)
    local_encontrado: str = Field(default="", max_length=128)
    observacao: str = Field(default="", max_length=1000)


class AuditItemOut(BaseModel):
    id: int
    session_id: int | None
    equipment_id: int
    patrimonio: str
    numero_serie_cadastrado: str
    equipamento_resumo: str
    local_cadastrado: str
    status: str
    numero_serie_informado: str
    local_encontrado: str
    observacao: str
    usuario: str
    checked_at: datetime


class AuditSessionOut(BaseModel):
    id: int
    nome: str
    local_filtro: str
    status: str
    observacoes: str
    criado_por: str
    created_at: datetime
    closed_at: datetime | None
    total_esperado: int
    total_conferido: int
    total_ok: int
    total_divergente: int
    total_pendente: int
