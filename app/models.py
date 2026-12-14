from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(128), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(256), nullable=False)
    role: Mapped[str] = mapped_column(String(24), default="operador", nullable=False)  # admin | operador
    active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Equipment(Base):
    __tablename__ = "equipments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    patrimonio: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    numero_serie: Mapped[str] = mapped_column(String(128), index=True, default="", nullable=False)
    tipo: Mapped[str] = mapped_column(String(64), default="Outro", nullable=False)
    marca: Mapped[str] = mapped_column(String(64), default="", nullable=False)
    modelo: Mapped[str] = mapped_column(String(128), default="", nullable=False)
    localizacao: Mapped[str] = mapped_column(String(128), index=True, default="", nullable=False)
    responsavel: Mapped[str] = mapped_column(String(128), default="", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="Ativo", nullable=False)
    observacoes: Mapped[str] = mapped_column(Text, default="", nullable=False)

    ultima_conferencia_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    ultima_conferencia_status: Mapped[str | None] = mapped_column(String(32), nullable=True)  # ok | divergente
    ultima_conferencia_por_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    ultima_conferencia_por: Mapped[User | None] = relationship("User", foreign_keys=[ultima_conferencia_por_id])
    created_by: Mapped[User | None] = relationship("User", foreign_keys=[created_by_id])
    movements: Mapped[list["Movement"]] = relationship(
        "Movement", back_populates="equipment", cascade="all, delete-orphan", order_by="Movement.created_at.desc()"
    )
    audit_items: Mapped[list["AuditItem"]] = relationship(
        "AuditItem", back_populates="equipment", cascade="all, delete-orphan", order_by="AuditItem.checked_at.desc()"
    )


class Movement(Base):
    __tablename__ = "movements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    equipment_id: Mapped[int] = mapped_column(ForeignKey("equipments.id", ondelete="CASCADE"), index=True)
    local_anterior: Mapped[str] = mapped_column(String(128), default="", nullable=False)
    local_novo: Mapped[str] = mapped_column(String(128), default="", nullable=False)
    responsavel_anterior: Mapped[str] = mapped_column(String(128), default="", nullable=False)
    responsavel_novo: Mapped[str] = mapped_column(String(128), default="", nullable=False)
    motivo: Mapped[str] = mapped_column(Text, default="", nullable=False)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    equipment: Mapped[Equipment] = relationship("Equipment", back_populates="movements")
    user: Mapped[User | None] = relationship("User")


class AuditSession(Base):
    __tablename__ = "audit_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    nome: Mapped[str] = mapped_column(String(160), nullable=False)
    local_filtro: Mapped[str] = mapped_column(String(128), default="", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="aberta", nullable=False)  # aberta | concluida
    observacoes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    created_by: Mapped[User | None] = relationship("User")
    items: Mapped[list["AuditItem"]] = relationship(
        "AuditItem", back_populates="session", cascade="all, delete-orphan", order_by="AuditItem.checked_at.desc()"
    )


class AuditItem(Base):
    __tablename__ = "audit_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[int | None] = mapped_column(
        ForeignKey("audit_sessions.id", ondelete="CASCADE"), index=True, nullable=True
    )
    equipment_id: Mapped[int] = mapped_column(ForeignKey("equipments.id", ondelete="CASCADE"), index=True)
    status: Mapped[str] = mapped_column(String(24), default="ok", nullable=False)  # ok | divergente
    numero_serie_informado: Mapped[str] = mapped_column(String(128), default="", nullable=False)
    local_encontrado: Mapped[str] = mapped_column(String(128), default="", nullable=False)
    observacao: Mapped[str] = mapped_column(Text, default="", nullable=False)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    session: Mapped[AuditSession | None] = relationship("AuditSession", back_populates="items")
    equipment: Mapped[Equipment] = relationship("Equipment", back_populates="audit_items")
    user: Mapped[User | None] = relationship("User")
