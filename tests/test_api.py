import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.auth import seed_default_admin
from app.database import Base, get_db
from app.main import app


@pytest.fixture()
def client(tmp_path: Path):
    db_file = tmp_path / "test_inventario.db"
    engine = create_engine(f"sqlite:///{db_file.as_posix()}", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    seed_default_admin(db)
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    engine.dispose()


def login_admin(client: TestClient) -> dict:
    res = client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    assert res.status_code == 200
    return res.json()


def test_pwa_and_health(client: TestClient):
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.get("/").status_code == 200
    assert client.get("/manifest.json").status_code == 200
    assert client.get("/sw.js").status_code == 200
    assert client.get("/static/vendor/zxing-reader.js").status_code == 200
    assert client.get("/static/vendor/zxing_reader.wasm").status_code == 200


def test_auth_and_users(client: TestClient):
    # Unauthenticated blocked
    assert client.get("/api/equipments").status_code == 401

    login_admin(client)
    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["username"] == "admin"

    # Create operator
    r = client.post(
        "/api/users",
        json={"username": "op1", "full_name": "Operador Um", "password": "senha123", "role": "operador"},
    )
    assert r.status_code == 201
    users = client.get("/api/users").json()
    assert len(users) == 2

    # Login as operator and verify admin-only blocked
    client.post("/api/auth/logout")
    r_op = client.post("/api/auth/login", json={"username": "op1", "password": "senha123"})
    assert r_op.status_code == 200
    assert client.get("/api/users").status_code == 403


def test_equipment_lookup_move_and_audit_flow(client: TestClient):
    login_admin(client)

    # Create two equipments
    eq1 = client.post(
        "/api/equipments",
        json={
            "patrimonio": "PAT-1001",
            "numero_serie": "SN-DELL-9988",
            "tipo": "Notebook",
            "marca": "Dell",
            "modelo": "Latitude 5430",
            "localizacao": "Financeiro",
            "responsavel": "Ana Costa",
            "status": "Ativo",
        },
    ).json()
    assert eq1["patrimonio"] == "PAT-1001"

    eq2 = client.post(
        "/api/equipments",
        json={
            "patrimonio": "PAT-1002",
            "numero_serie": "SN-LG-4455",
            "tipo": "Monitor",
            "marca": "LG",
            "modelo": "24MK430",
            "localizacao": "Financeiro",
            "responsavel": "Carlos Lima",
            "status": "Ativo",
        },
    ).json()
    assert eq2["patrimonio"] == "PAT-1002"

    # Lookup by barcode (patrimonio)
    lk = client.get("/api/equipments/lookup", params={"code": "pat-1001"}).json()
    assert lk["found"] is True
    assert lk["matched_by"] == "patrimonio"
    assert lk["equipment"]["numero_serie"] == "SN-DELL-9988"

    # Lookup unknown barcode
    lk_none = client.get("/api/equipments/lookup", params={"code": "PAT-9999"}).json()
    assert lk_none["found"] is False

    # Move eq1 to another location
    mv = client.post(
        f"/api/equipments/{eq1['id']}/move",
        json={"local_novo": "RH - Sala 3", "responsavel_novo": "Beatriz", "motivo": "Realocação"},
    )
    assert mv.status_code == 200
    assert mv.json()["equipment"]["localizacao"] == "RH - Sala 3"

    # Verify movement recorded
    movs = client.get("/api/movements").json()
    assert len(movs) == 1
    assert movs[0]["local_anterior"] == "Financeiro"
    assert movs[0]["local_novo"] == "RH - Sala 3"

    # Update eq2 location via PUT -> auto logs second movement
    upd = client.put(
        f"/api/equipments/{eq2['id']}",
        json={"localizacao": "TI", "motivo_movimentacao": "Manutenção preventiva"},
    )
    assert upd.status_code == 200
    assert len(client.get("/api/movements").json()) == 2

    # Create audit session for all active equipments
    sess = client.post("/api/audits", json={"nome": "Inventário Geral 2026"}).json()
    assert sess["total_esperado"] == 2
    assert sess["total_pendente"] == 2

    # Check eq1 OK
    c1 = client.post(
        "/api/audits/check",
        json={"equipment_id": eq1["id"], "session_id": sess["id"], "status": "ok", "local_encontrado": "RH - Sala 3"},
    )
    assert c1.status_code == 200

    # Check eq2 Divergent
    c2 = client.post(
        "/api/audits/check",
        json={
            "equipment_id": eq2["id"],
            "session_id": sess["id"],
            "status": "divergente",
            "numero_serie_informado": "SN-ERRADO-000",
            "observacao": "Etiqueta não bate com serial",
        },
    )
    assert c2.status_code == 200

    detail = client.get(f"/api/audits/{sess['id']}").json()
    assert detail["session"]["total_pendente"] == 0
    assert detail["session"]["total_ok"] == 1
    assert detail["session"]["total_divergente"] == 1
    assert len(detail["divergentes"]) == 1

    # Export audit session xlsx
    exp_aud = client.get(f"/api/audits/{sess['id']}/export")
    assert exp_aud.status_code == 200
    assert len(exp_aud.content) > 1000


def test_spreadsheet_export_and_import(client: TestClient):
    login_admin(client)

    # Download template xlsx
    tpl = client.get("/api/export/template")
    assert tpl.status_code == 200
    assert len(tpl.content) > 1000

    # Import the template itself -> creates 2 items
    imp1 = client.post(
        "/api/import",
        files={"file": ("modelo.xlsx", tpl.content, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        data={"update_existing": "true"},
    )
    assert imp1.status_code == 200
    body = imp1.json()
    assert body["criados"] == 2
    assert body["erros"] == []

    # Import CSV updating PAT-0001 location -> creates movement automatically
    csv_data = "Patrimônio;Número de Série;Localização;Responsável\nPAT-0001;SN-5CD1234ABC;Diretoria;Maria Silva\n".encode("utf-8")
    imp2 = client.post(
        "/api/import",
        files={"file": ("atualizacao.csv", csv_data, "text/csv")},
        data={"update_existing": "true"},
    )
    assert imp2.status_code == 200
    assert imp2.json()["atualizados"] == 1

    movs = client.get("/api/movements").json()
    assert len(movs) == 1
    assert movs[0]["local_novo"] == "Diretoria"

    # Export xlsx and csv
    assert client.get("/api/export/xlsx").status_code == 200
    csv_exp = client.get("/api/export/csv")
    assert csv_exp.status_code == 200
    assert "PAT-0001" in csv_exp.text
