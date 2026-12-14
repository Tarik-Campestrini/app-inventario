(() => {
  "use strict";

  const state = {
    user: null,
    currentTab: "scan",
    dashboard: null,
    equipments: [],
    lastLookup: null,
    activeAuditId: null,
    activeAuditData: null,
    activeAuditSubtab: "pendentes",
    scannerInstance: null,
    scannerCallback: null,
    scannerTorchOn: false,
    scannerBusy: false,
  };

  // --- Utilities ---
  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function toast(message, type = "info") {
    const container = $("toast-container");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function playScanFeedback() {
    if (navigator.vibrate) {
      try { navigator.vibrate(70); } catch {}
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 1046;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => {
        osc.stop();
        ctx.close();
      }, 110);
    } catch {}
  }

  async function api(path, options = {}) {
    const headers = options.headers ? { ...options.headers } : {};
    if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(path, {
      credentials: "same-origin",
      ...options,
      headers,
    });
    if (res.status === 401 && !path.startsWith("/api/auth/login")) {
      showLogin();
      throw new Error("Sessão expirada. Faça login novamente.");
    }
    const contentType = res.headers.get("content-type") || "";
    const data = contentType.includes("application/json") ? await res.json() : await res.text();
    if (!res.ok) {
      const detail = typeof data === "object" && data && data.detail ? data.detail : "Erro na requisição";
      throw new Error(Array.isArray(detail) ? detail.map((d) => d.msg).join(", ") : detail);
    }
    return data;
  }

  function statusBadge(status) {
    if (status === "Ativo") return `<span class="badge badge-ok">Ativo</span>`;
    if (status === "Em manutenção") return `<span class="badge badge-warn">Em manutenção</span>`;
    if (status === "Em estoque") return `<span class="badge badge-info">Em estoque</span>`;
    if (status === "Baixado") return `<span class="badge badge-danger">Baixado</span>`;
    return `<span class="badge badge-neutral">${esc(status || "—")}</span>`;
  }

  function auditBadge(status) {
    if (status === "ok") return `<span class="badge badge-ok">Conferido OK</span>`;
    if (status === "divergente") return `<span class="badge badge-danger">Divergente</span>`;
    return `<span class="badge badge-neutral">Sem conferência</span>`;
  }

  function openModal(id) {
    $(id).classList.remove("hidden");
  }

  function closeModal(id) {
    $(id).classList.add("hidden");
  }

  // --- Auth & App Lifecycle ---
  function showLogin() {
    state.user = null;
    $("app-shell").classList.add("hidden");
    $("login-screen").classList.remove("hidden");
    $("login-password").value = "";
  }

  function showApp(user) {
    state.user = user;
    $("login-screen").classList.add("hidden");
    $("app-shell").classList.remove("hidden");
    $("topbar-username").textContent = `${user.full_name} (${user.role === "admin" ? "Admin" : "Operador"})`;
    renderAccountView();
    switchTab("scan");
  }

  async function init() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    try {
      const me = await api("/api/auth/me");
      showApp(me);
    } catch {
      showLogin();
    }
  }

  // --- Navigation ---
  function switchTab(tab) {
    state.currentTab = tab;
    document.querySelectorAll(".tab-view").forEach((s) => s.classList.add("hidden"));
    $(`tab-${tab}`).classList.remove("hidden");

    document.querySelectorAll("#desktop-nav button, #mobile-nav button").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });

    if (tab === "scan") loadDashboard();
    if (tab === "equipments") {
      loadDashboard().then(loadEquipments);
    }
    if (tab === "audits") {
      if (state.activeAuditId) {
        loadAuditDetail(state.activeAuditId);
      } else {
        loadAudits();
      }
    }
    if (tab === "movements") loadMovements();
    if (tab === "account") {
      renderAccountView();
      if (state.user && state.user.role === "admin") loadUsers();
    }
  }

  // --- Dashboard & Metadata ---
  async function loadDashboard() {
    try {
      const data = await api("/api/dashboard");
      state.dashboard = data;
      $("kpi-total").textContent = data.totais.equipamentos;
      $("kpi-ok").textContent = data.totais.conferidos_ok;
      $("kpi-divergente").textContent = data.totais.divergentes;
      $("kpi-pendente").textContent = data.totais.sem_conferencia;

      // Populate datalists and filter selects
      const locaisDl = $("locais-datalist");
      locaisDl.innerHTML = data.localizacoes.map((l) => `<option value="${esc(l)}"></option>`).join("");

      const filterTipo = $("filter-tipo");
      const prevTipo = filterTipo.value;
      filterTipo.innerHTML =
        `<option value="">Todos os tipos</option>` +
        data.tipos.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("");
      filterTipo.value = prevTipo;

      const filterLocal = $("filter-local");
      const prevLocal = filterLocal.value;
      filterLocal.innerHTML =
        `<option value="">Todos os locais</option>` +
        data.localizacoes.map((l) => `<option value="${esc(l)}">${esc(l)}</option>`).join("");
      filterLocal.value = prevLocal;

      renderHomeRecentMovements(data.movimentacoes_recentes);
    } catch (err) {
      toast(err.message, "error");
    }
  }

  function renderHomeRecentMovements(movs) {
    const el = $("home-recent-movements");
    if (!movs || movs.length === 0) {
      el.innerHTML = `<div class="empty-state">Nenhuma movimentação registrada ainda.</div>`;
      return;
    }
    el.innerHTML = movs
      .map(
        (m) => `
      <div class="timeline-item">
        <div class="timeline-date">${fmtDate(m.created_at)} • ${esc(m.usuario || "Sistema")}</div>
        <div><strong>${esc(m.patrimonio)}</strong> (${esc(m.equipamento_resumo)})</div>
        <div style="font-size: 0.88rem; color: #334155;">
          Local: <strong>${esc(m.local_anterior || "—")}</strong> → <strong>${esc(m.local_novo || "—")}</strong>
        </div>
        ${m.motivo ? `<div style="font-size: 0.82rem; color: #64748b;">Motivo: ${esc(m.motivo)}</div>` : ""}
      </div>
    `
      )
      .join("");
  }

  // --- Lookup & Verification Card ---
  async function performLookup(code, targetContainerId = "verify-result-container", sessionId = null) {
    const cleaned = (code || "").trim();
    if (!cleaned) return;
    const container = $(targetContainerId);
    container.innerHTML = `<div class="card"><p>Consultando código <strong>${esc(cleaned)}</strong>...</p></div>`;
    try {
      const data = await api(`/api/equipments/lookup?code=${encodeURIComponent(cleaned)}`);
      state.lastLookup = data;
      renderVerificationCard(data, targetContainerId, sessionId);
    } catch (err) {
      container.innerHTML = `<div class="alert alert-danger">${esc(err.message)}</div>`;
    }
  }

  function renderVerificationCard(data, targetContainerId, sessionId = null) {
    const container = $(targetContainerId);
    if (!data.found) {
      container.innerHTML = `
        <div class="card" style="border: 2px solid #f59e0b;">
          <div class="verify-header">
            <div>
              <span class="patrimonio-tag">${esc(data.code)}</span>
              <h3 style="margin-top: 8px; color: #b45309;">Equipamento não encontrado</h3>
            </div>
            <button class="btn btn-ghost btn-sm" onclick="document.getElementById('${targetContainerId}').innerHTML=''">Fechar</button>
          </div>
          <p style="font-size: 0.92rem; color: #475569; margin-bottom: 14px;">
            O código <strong>${esc(data.code)}</strong> ainda não está cadastrado no inventário. Deseja cadastrar agora?
          </p>
          <button class="btn btn-primary btn-block" id="btn-register-from-scan-${targetContainerId}">
            + Cadastrar Patrimônio ${esc(data.code)}
          </button>
        </div>
      `;
      $(`btn-register-from-scan-${targetContainerId}`).addEventListener("click", () => {
        openEquipmentModal(null, data.code);
      });
      return;
    }

    const eq = data.equipment;
    const serialText = eq.numero_serie ? esc(eq.numero_serie) : "Não informado";
    const cardSuffix = sessionId ? `aud-${sessionId}` : "home";

    container.innerHTML = `
      <div class="card verify-card">
        <div class="verify-header">
          <div>
            <span class="patrimonio-tag">${esc(eq.patrimonio)}</span>
            <h3 style="margin-top: 8px;">${esc(eq.tipo)} ${esc(eq.marca)} ${esc(eq.modelo)}</h3>
            <div style="display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap;">
              ${statusBadge(eq.status)}
              ${auditBadge(eq.ultima_conferencia_status)}
            </div>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="document.getElementById('${targetContainerId}').innerHTML=''">Fechar</button>
        </div>

        <div class="serial-spotlight">
          <div class="serial-spotlight-label">Número de Série Cadastrado — Confira com o Equipamento</div>
          <div class="serial-spotlight-value">${serialText}</div>
          <button type="button" class="btn btn-outline btn-sm" id="btn-compare-serial-${cardSuffix}">
            Escanear Nº de Série para Comparar
          </button>
          <div id="serial-compare-box-${cardSuffix}"></div>
        </div>

        <div class="info-grid">
          <div class="info-item">
            <span>Localização Atual</span>
            <strong>${esc(eq.localizacao || "Não informada")}</strong>
          </div>
          <div class="info-item">
            <span>Responsável</span>
            <strong>${esc(eq.responsavel || "Não informado")}</strong>
          </div>
          <div class="info-item">
            <span>Última Conferência</span>
            <strong>${eq.ultima_conferencia_em ? fmtDate(eq.ultima_conferencia_em) : "Nunca conferido"}</strong>
          </div>
          <div class="info-item">
            <span>Conferido por</span>
            <strong>${esc(eq.ultima_conferencia_por || "—")}</strong>
          </div>
        </div>

        ${eq.observacoes ? `<div class="alert alert-info" style="margin-bottom: 10px;"><strong>Obs:</strong> ${esc(eq.observacoes)}</div>` : ""}

        <div class="action-grid">
          <button class="btn btn-success" id="btn-check-ok-${cardSuffix}">✓ Confirmar OK</button>
          <button class="btn btn-danger" id="btn-check-div-${cardSuffix}">! Divergência</button>
          <button class="btn btn-warning" id="btn-quick-move-${cardSuffix}">⇄ Mover Local</button>
          <button class="btn btn-outline" id="btn-quick-edit-${cardSuffix}">✎ Editar</button>
        </div>

        ${
          !sessionId && data.movements && data.movements.length > 0
            ? `
          <details style="margin-top: 14px;">
            <summary style="cursor: pointer; font-weight: 700; font-size: 0.9rem; color: #334155;">
              Histórico deste equipamento (${data.movements.length} movimentações)
            </summary>
            <div style="margin-top: 10px;">
              ${data.movements
                .slice(0, 5)
                .map(
                  (m) => `
                <div class="timeline-item">
                  <div class="timeline-date">${fmtDate(m.created_at)} • ${esc(m.usuario)}</div>
                  <div style="font-size: 0.86rem;">${esc(m.local_anterior || "—")} → <strong>${esc(m.local_novo || "—")}</strong></div>
                  ${m.motivo ? `<div style="font-size: 0.8rem; color: #64748b;">${esc(m.motivo)}</div>` : ""}
                </div>
              `
                )
                .join("")}
            </div>
          </details>
        `
            : ""
        }
      </div>
    `;

    // Wire compare serial scanner
    $(`btn-compare-serial-${cardSuffix}`).addEventListener("click", () => {
      openScanner("Escanear Número de Série", (scannedSerial) => {
        const box = $(`serial-compare-box-${cardSuffix}`);
        const expected = (eq.numero_serie || "").trim().toLowerCase();
        const actual = scannedSerial.trim().toLowerCase();
        if (!expected) {
          box.innerHTML = `<div class="serial-compare-result mismatch">Equipamento sem nº de série cadastrado. Lido: ${esc(scannedSerial)}</div>`;
        } else if (expected === actual) {
          box.innerHTML = `<div class="serial-compare-result match">✓ NÚMERO DE SÉRIE CONFERE! (${esc(scannedSerial)})</div>`;
          toast("Número de série confere perfeitamente!", "success");
        } else {
          box.innerHTML = `<div class="serial-compare-result mismatch">✗ DIVERGENTE! Lido: ${esc(scannedSerial)} (Esperado: ${esc(eq.numero_serie)})</div>`;
          toast("Atenção: número de série divergente!", "error");
        }
      });
    });

    // Wire Confirm OK
    $(`btn-check-ok-${cardSuffix}`).addEventListener("click", async () => {
      try {
        await api("/api/audits/check", {
          method: "POST",
          body: JSON.stringify({
            equipment_id: eq.id,
            session_id: sessionId,
            status: "ok",
            local_encontrado: eq.localizacao,
          }),
        });
        toast(`Patrimônio ${eq.patrimonio} confirmado como OK!`, "success");
        if (sessionId) {
          $(targetContainerId).innerHTML = "";
          loadAuditDetail(sessionId);
        } else {
          performLookup(eq.patrimonio, targetContainerId, null);
          loadDashboard();
        }
      } catch (err) {
        toast(err.message, "error");
      }
    });

    // Wire Divergence
    $(`btn-check-div-${cardSuffix}`).addEventListener("click", () => {
      openDivergenceModal(eq, sessionId);
    });

    // Wire Move
    $(`btn-quick-move-${cardSuffix}`).addEventListener("click", () => {
      openMoveModal(eq);
    });

    // Wire Edit
    $(`btn-quick-edit-${cardSuffix}`).addEventListener("click", () => {
      openEquipmentModal(eq);
    });
  }

  // --- Equipments List & CRUD ---
  async function loadEquipments() {
    const params = new URLSearchParams();
    const q = $("filter-q").value.trim();
    const tipo = $("filter-tipo").value;
    const local = $("filter-local").value;
    const st = $("filter-status").value;
    if (q) params.set("q", q);
    if (tipo) params.set("tipo", tipo);
    if (local) params.set("localizacao", local);
    if (st) params.set("status", st);

    try {
      const items = await api(`/api/equipments?${params.toString()}`);
      state.equipments = items;
      $("equipments-count").textContent = `${items.length} equipamento(s) encontrado(s)`;
      const list = $("equipments-list");
      if (items.length === 0) {
        list.innerHTML = `<div class="empty-state">Nenhum equipamento encontrado com os filtros atuais.</div>`;
        return;
      }
      list.innerHTML = items
        .map(
          (eq) => `
        <div class="equip-item" data-eq-id="${eq.id}">
          <div class="equip-item-top">
            <div>
              <span class="patrimonio-tag" style="font-size: 0.9rem;">${esc(eq.patrimonio)}</span>
              <span class="equip-item-title" style="margin-left: 8px;">${esc(eq.tipo)} ${esc(eq.marca)} ${esc(eq.modelo)}</span>
            </div>
            <div style="display: flex; gap: 5px; flex-wrap: wrap;">
              ${statusBadge(eq.status)}
              ${auditBadge(eq.ultima_conferencia_status)}
            </div>
          </div>
          <div class="equip-item-meta">
            <span><strong>Nº Série:</strong> <span class="mono">${esc(eq.numero_serie || "—")}</span></span>
            <span><strong>Local:</strong> ${esc(eq.localizacao || "—")}</span>
            <span><strong>Resp.:</strong> ${esc(eq.responsavel || "—")}</span>
          </div>
          <div style="display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap;">
            <button class="btn btn-ghost btn-sm" data-action="verify" data-pat="${esc(eq.patrimonio)}">Verificar</button>
            <button class="btn btn-outline btn-sm" data-action="move" data-id="${eq.id}">Mover</button>
            <button class="btn btn-outline btn-sm" data-action="edit" data-id="${eq.id}">Editar</button>
          </div>
        </div>
      `
        )
        .join("");
    } catch (err) {
      toast(err.message, "error");
    }
  }

  function openEquipmentModal(eq = null, prefillPatrimonio = "") {
    $("eq-id").value = eq ? eq.id : "";
    $("eq-modal-title").textContent = eq ? `Editar Patrimônio ${eq.patrimonio}` : "Cadastrar Equipamento";
    $("eq-patrimonio").value = eq ? eq.patrimonio : prefillPatrimonio;
    $("eq-serial").value = eq ? eq.numero_serie : "";
    $("eq-tipo").value = eq ? eq.tipo : "Notebook";
    $("eq-marca").value = eq ? eq.marca : "";
    $("eq-modelo").value = eq ? eq.modelo : "";
    $("eq-localizacao").value = eq ? eq.localizacao : "";
    $("eq-responsavel").value = eq ? eq.responsavel : "";
    $("eq-status").value = eq ? eq.status : "Ativo";
    $("eq-obs").value = eq ? eq.observacoes : "";
    $("eq-orig-local").value = eq ? eq.localizacao : "";
    $("eq-orig-resp").value = eq ? eq.responsavel : "";
    $("eq-motivo").value = "";
    $("eq-motivo-group").classList.add("hidden");

    const delBtn = $("btn-delete-equipment");
    if (eq && state.user && state.user.role === "admin") {
      delBtn.classList.remove("hidden");
    } else {
      delBtn.classList.add("hidden");
    }
    openModal("modal-equipment");
  }

  function checkEquipmentLocationChange() {
    if (!$("eq-id").value) return;
    const changed =
      $("eq-localizacao").value.trim() !== $("eq-orig-local").value.trim() ||
      $("eq-responsavel").value.trim() !== $("eq-orig-resp").value.trim();
    $("eq-motivo-group").classList.toggle("hidden", !changed);
  }

  function openMoveModal(eq) {
    $("move-eq-id").value = eq.id;
    $("move-eq-summary").innerHTML = `
      <strong>${esc(eq.patrimonio)}</strong> — ${esc(eq.tipo)} ${esc(eq.marca)} ${esc(eq.modelo)}<br/>
      Local atual: <strong>${esc(eq.localizacao || "Não informado")}</strong> • Responsável atual: <strong>${esc(eq.responsavel || "—")}</strong>
    `;
    $("move-local-novo").value = eq.localizacao || "";
    $("move-resp-novo").value = eq.responsavel || "";
    $("move-motivo").value = "";
    openModal("modal-move");
  }

  function openDivergenceModal(eq, sessionId = null) {
    $("div-eq-id").value = eq.id;
    $("div-session-id").value = sessionId || "";
    $("div-eq-summary").innerHTML = `
      <strong>${esc(eq.patrimonio)}</strong> — ${esc(eq.tipo)} ${esc(eq.marca)} ${esc(eq.modelo)}<br/>
      Nº Série cadastrado: <strong class="mono">${esc(eq.numero_serie || "—")}</strong> • Local: <strong>${esc(eq.localizacao || "—")}</strong>
    `;
    $("div-serial").value = "";
    $("div-local").value = eq.localizacao || "";
    $("div-obs").value = "";
    openModal("modal-divergence");
  }

  // --- Audits (Modo Conferência) ---
  async function loadAudits() {
    $("audit-detail-view").classList.add("hidden");
    $("audits-list-view").classList.remove("hidden");
    state.activeAuditId = null;
    try {
      const sessions = await api("/api/audits");
      const list = $("audits-list");
      if (sessions.length === 0) {
        list.innerHTML = `<div class="empty-state">Nenhuma sessão de conferência criada ainda. Clique em "+ Nova Conferência" para começar.</div>`;
        return;
      }
      list.innerHTML = sessions
        .map((s) => {
          const pct = s.total_esperado > 0 ? Math.min(100, Math.round(((s.total_esperado - s.total_pendente) / s.total_esperado) * 100)) : 0;
          return `
          <div class="equip-item" data-audit-id="${s.id}">
            <div class="equip-item-top">
              <div class="equip-item-title">${esc(s.nome)}</div>
              <span class="badge ${s.status === "aberta" ? "badge-info" : "badge-ok"}">${s.status === "aberta" ? "Em andamento" : "Concluída"}</span>
            </div>
            <div class="equip-item-meta">
              <span><strong>Escopo:</strong> ${esc(s.local_filtro || "Todos os locais")}</span>
              <span><strong>Criada:</strong> ${fmtDate(s.created_at)}</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <div class="equip-item-meta">
              <span><strong>${pct}%</strong> (${s.total_conferido} conferidos / ${s.total_esperado} esperados)</span>
              <span style="color:#15803d;">OK: ${s.total_ok}</span>
              <span style="color:#b91c1c;">Divergentes: ${s.total_divergente}</span>
              <span style="color:#b45309;">Pendentes: ${s.total_pendente}</span>
            </div>
          </div>
        `;
        })
        .join("");
    } catch (err) {
      toast(err.message, "error");
    }
  }

  async function loadAuditDetail(sessionId) {
    state.activeAuditId = sessionId;
    $("audits-list-view").classList.add("hidden");
    $("audit-detail-view").classList.remove("hidden");
    try {
      const data = await api(`/api/audits/${sessionId}`);
      state.activeAuditData = data;
      const s = data.session;
      const pct = s.total_esperado > 0 ? Math.min(100, Math.round(((s.total_esperado - s.total_pendente) / s.total_esperado) * 100)) : 0;

      $("audit-detail-header").innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <h2>${esc(s.nome)}</h2>
          <span class="badge ${s.status === "aberta" ? "badge-info" : "badge-ok"}">${s.status === "aberta" ? "Em andamento" : "Concluída"}</span>
        </div>
        <p style="font-size: 0.86rem; color: #64748b; margin-top: 4px;">
          Local: <strong>${esc(s.local_filtro || "Todos os locais")}</strong> • Criada por ${esc(s.criado_por)} em ${fmtDate(s.created_at)}
        </p>
        <div class="progress-track" style="margin-top: 10px;"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="equip-item-meta">
          <span><strong>${pct}%</strong> concluído</span>
          <span>Esperados: <strong>${s.total_esperado}</strong></span>
          <span style="color:#15803d;">OK: <strong>${s.total_ok}</strong></span>
          <span style="color:#b91c1c;">Divergentes: <strong>${s.total_divergente}</strong></span>
          <span style="color:#b45309;">Pendentes: <strong>${s.total_pendente}</strong></span>
        </div>
      `;

      const toggleBtn = $("btn-toggle-audit-status");
      toggleBtn.textContent = s.status === "aberta" ? "Concluir Conferência" : "Reabrir";
      $("audit-scan-controls").classList.toggle("hidden", s.status !== "aberta");

      $("count-aud-pend").textContent = data.pendentes.length;
      $("count-aud-conf").textContent = data.conferidos.length;
      $("count-aud-div").textContent = data.divergentes.length;
      renderAuditSubtab();
    } catch (err) {
      toast(err.message, "error");
    }
  }

  function renderAuditSubtab() {
    if (!state.activeAuditData) return;
    const sub = state.activeAuditSubtab;
    document.querySelectorAll("#audit-subtabs button").forEach((b) => {
      b.classList.toggle("active", b.dataset.subtab === sub);
    });
    const list = $("audit-items-list");
    const isOpen = state.activeAuditData.session.status === "aberta";

    if (sub === "pendentes") {
      const items = state.activeAuditData.pendentes;
      if (items.length === 0) {
        list.innerHTML = `<div class="empty-state">Todos os equipamentos esperados já foram conferidos!</div>`;
        return;
      }
      list.innerHTML = items
        .map(
          (eq) => `
        <div class="equip-item" data-audit-pick="${esc(eq.patrimonio)}">
          <div class="equip-item-top">
            <div>
              <span class="patrimonio-tag" style="font-size:0.88rem;">${esc(eq.patrimonio)}</span>
              <strong style="margin-left: 6px;">${esc(eq.tipo)} ${esc(eq.marca)} ${esc(eq.modelo)}</strong>
            </div>
            <span class="badge badge-warn">Pendente</span>
          </div>
          <div class="equip-item-meta">
            <span><strong>Nº Série:</strong> <span class="mono">${esc(eq.numero_serie || "—")}</span></span>
            <span><strong>Local:</strong> ${esc(eq.localizacao || "—")}</span>
            <span><strong>Resp.:</strong> ${esc(eq.responsavel || "—")}</span>
          </div>
          ${isOpen ? `<div style="margin-top:8px;"><button class="btn btn-primary btn-sm" data-audit-pick-btn="${esc(eq.patrimonio)}">Abrir para Conferir</button></div>` : ""}
        </div>
      `
        )
        .join("");
      return;
    }

    const items = sub === "conferidos" ? state.activeAuditData.conferidos : state.activeAuditData.divergentes;
    if (items.length === 0) {
      list.innerHTML = `<div class="empty-state">Nenhum item nesta lista.</div>`;
      return;
    }
    list.innerHTML = items
      .map(
        (it) => `
      <div class="timeline-item ${it.status}">
        <div class="timeline-date">${fmtDate(it.checked_at)} • Conferido por ${esc(it.usuario)}</div>
        <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <div><strong>${esc(it.patrimonio)}</strong> — ${esc(it.equipamento_resumo)}</div>
          ${auditBadge(it.status)}
        </div>
        <div style="font-size: 0.85rem; color: #334155; margin-top: 4px;">
          Nº Série cadastrado: <span class="mono">${esc(it.numero_serie_cadastrado || "—")}</span>
          ${it.numero_serie_informado ? ` | Informado: <strong class="mono">${esc(it.numero_serie_informado)}</strong>` : ""}
        </div>
        ${it.local_encontrado ? `<div style="font-size: 0.83rem; color: #475569;">Local encontrado: ${esc(it.local_encontrado)}</div>` : ""}
        ${it.observacao ? `<div style="font-size: 0.83rem; color: #b91c1c; margin-top: 2px;">Obs: ${esc(it.observacao)}</div>` : ""}
      </div>
    `
      )
      .join("");
  }

  // --- Movements ---
  async function loadMovements() {
    const q = $("movements-search").value.trim();
    try {
      const rows = await api(`/api/movements?q=${encodeURIComponent(q)}&limit=150`);
      const el = $("movements-list");
      if (rows.length === 0) {
        el.innerHTML = `<div class="empty-state">Nenhuma movimentação encontrada.</div>`;
        return;
      }
      el.innerHTML = rows
        .map(
          (m) => `
        <div class="timeline-item">
          <div class="timeline-date">${fmtDate(m.created_at)} • Por ${esc(m.usuario || "Sistema")}</div>
          <div><span class="patrimonio-tag" style="font-size:0.85rem;">${esc(m.patrimonio)}</span> <strong>${esc(m.equipamento_resumo)}</strong></div>
          <div style="font-size: 0.9rem; margin-top: 4px;">
            Local: <strong>${esc(m.local_anterior || "—")}</strong> → <strong>${esc(m.local_novo || "—")}</strong>
          </div>
          ${
            m.responsavel_anterior !== m.responsavel_novo
              ? `<div style="font-size: 0.86rem; color: #334155;">Responsável: ${esc(m.responsavel_anterior || "—")} → <strong>${esc(m.responsavel_novo || "—")}</strong></div>`
              : ""
          }
          ${m.motivo ? `<div style="font-size: 0.83rem; color: #64748b; margin-top: 2px;">Motivo: ${esc(m.motivo)}</div>` : ""}
        </div>
      `
        )
        .join("");
    } catch (err) {
      toast(err.message, "error");
    }
  }

  // --- Account & Admin Users ---
  function renderAccountView() {
    if (!state.user) return;
    $("account-info").innerHTML = `
      <div class="info-item"><span>Nome</span><strong>${esc(state.user.full_name)}</strong></div>
      <div class="info-item"><span>Login</span><strong class="mono">${esc(state.user.username)}</strong></div>
      <div class="info-item"><span>Perfil</span><strong>${state.user.role === "admin" ? "Administrador" : "Operador"}</strong></div>
      <div class="info-item"><span>Situação</span><strong>${state.user.active ? "Ativo" : "Inativo"}</strong></div>
    `;
    $("admin-users-card").classList.toggle("hidden", state.user.role !== "admin");
  }

  async function loadUsers() {
    try {
      const users = await api("/api/users");
      const list = $("users-list");
      list.innerHTML = users
        .map(
          (u) => `
        <div class="equip-item" style="cursor:default;">
          <div class="equip-item-top">
            <div>
              <strong>${esc(u.full_name)}</strong>
              <span class="mono" style="color:#64748b; margin-left:6px;">@${esc(u.username)}</span>
            </div>
            <div style="display:flex; gap:6px;">
              <span class="badge ${u.role === "admin" ? "badge-info" : "badge-neutral"}">${u.role === "admin" ? "Admin" : "Operador"}</span>
              <span class="badge ${u.active ? "badge-ok" : "badge-danger"}">${u.active ? "Ativo" : "Inativo"}</span>
            </div>
          </div>
          <div style="margin-top:8px;">
            <button class="btn btn-outline btn-sm" data-edit-user="${u.id}">Editar / Redefinir Senha</button>
          </div>
        </div>
      `
        )
        .join("");

      list.querySelectorAll("[data-edit-user]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const u = users.find((x) => x.id === Number(btn.dataset.editUser));
          if (u) openUserModal(u);
        });
      });
    } catch (err) {
      toast(err.message, "error");
    }
  }

  function openUserModal(user = null) {
    $("usr-id").value = user ? user.id : "";
    $("user-modal-title").textContent = user ? `Editar Usuário @${user.username}` : "Novo Usuário";
    $("usr-username").value = user ? user.username : "";
    $("usr-username").disabled = Boolean(user);
    $("usr-fullname").value = user ? user.full_name : "";
    $("usr-role").value = user ? user.role : "operador";
    $("usr-active").value = user ? String(user.active) : "true";
    $("usr-password").value = "";
    $("usr-password").required = !user;
    $("usr-password-label").textContent = user
      ? "Nova Senha (deixe em branco para manter)"
      : "Senha (mín. 6 caracteres) *";
    openModal("modal-user");
  }

  // --- Camera Barcode Scanner (html5-qrcode) ---
  async function stopScanner() {
    state.scannerTorchOn = false;
    $("btn-toggle-torch").classList.add("hidden");
    if (state.scannerInstance) {
      const inst = state.scannerInstance;
      state.scannerInstance = null;
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
      } catch {}
      try {
        inst.clear();
      } catch {}
    }
    $("scanner-reader").innerHTML = "";
    state.scannerBusy = false;
  }

  async function closeScanner() {
    await stopScanner();
    closeModal("modal-scanner");
  }

  async function openScanner(title, onResult) {
    state.scannerCallback = onResult;
    $("scanner-modal-title").textContent = title || "Ler Código de Barras";
    $("scanner-error").classList.add("hidden");
    $("scanner-manual-code").value = "";
    $("scanner-file-input").value = "";
    openModal("modal-scanner");

    const isSecure = window.isSecureContext || location.hostname === "localhost" || location.hostname === "127.0.0.1";
    $("scanner-https-warn").classList.toggle("hidden", isSecure);

    if (typeof Html5Qrcode === "undefined") {
      $("scanner-error").textContent = "Biblioteca do leitor de código de barras não carregou.";
      $("scanner-error").classList.remove("hidden");
      return;
    }

    await stopScanner();
    const formats = typeof Html5QrcodeSupportedFormats !== "undefined"
      ? [
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.ITF,
          Html5QrcodeSupportedFormats.CODABAR,
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.DATA_MATRIX,
        ]
      : undefined;

    const qr = new Html5Qrcode("scanner-reader", { formatsToSupport: formats, verbose: false });
    state.scannerInstance = qr;

    const handleSuccess = async (decodedText) => {
      if (state.scannerBusy) return;
      state.scannerBusy = true;
      playScanFeedback();
      const cb = state.scannerCallback;
      await closeScanner();
      if (cb) cb(decodedText.trim());
    };

    try {
      await qr.start(
        { facingMode: "environment" },
        {
          fps: 12,
          qrbox: (vw, vh) => ({
            width: Math.min(Math.floor(vw * 0.86), 340),
            height: Math.min(Math.floor(vh * 0.45), 180),
          }),
          aspectRatio: 1.333,
        },
        handleSuccess,
        () => {}
      );

      // Check torch capability
      try {
        const caps = qr.getRunningTrackCameraCapabilities();
        if (caps && caps.torchFeature && caps.torchFeature().isSupported()) {
          $("btn-toggle-torch").classList.remove("hidden");
          $("btn-toggle-torch").textContent = "Ligar Lanterna";
        }
      } catch {}
    } catch (err) {
      const msg = String(err || "");
      $("scanner-error").textContent =
        "Não foi possível abrir a câmera automaticamente (" +
        (msg.slice(0, 120) || "permissão negada ou sem câmera") +
        "). Você pode usar 'Ler de uma Foto' ou digitar o código abaixo.";
      $("scanner-error").classList.remove("hidden");
    }
  }

  // --- Event Listeners ---
  $("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("login-error").classList.add("hidden");
    $("login-submit-btn").disabled = true;
    try {
      const data = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          username: $("login-username").value.trim(),
          password: $("login-password").value,
        }),
      });
      showApp(data.user);
      toast(`Bem-vindo, ${data.user.full_name}!`, "success");
    } catch (err) {
      $("login-error").textContent = err.message;
      $("login-error").classList.remove("hidden");
    } finally {
      $("login-submit-btn").disabled = false;
    }
  });

  $("btn-logout").addEventListener("click", async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    showLogin();
  });

  document.querySelectorAll("#desktop-nav button, #mobile-nav button").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
  });

  // Hero scan & lookup
  $("btn-hero-scan").addEventListener("click", () => {
    openScanner("Ler Código de Barras do Patrimônio", (code) => {
      $("manual-lookup-input").value = code;
      performLookup(code, "verify-result-container", null);
    });
  });

  $("manual-lookup-form").addEventListener("submit", (e) => {
    e.preventDefault();
    performLookup($("manual-lookup-input").value, "verify-result-container", null);
  });

  $("btn-home-new-eq").addEventListener("click", () => openEquipmentModal());
  $("btn-new-equipment").addEventListener("click", () => openEquipmentModal());

  // Scanner modal controls
  $("btn-close-scanner").addEventListener("click", closeScanner);

  $("btn-toggle-torch").addEventListener("click", async () => {
    if (!state.scannerInstance) return;
    try {
      const caps = state.scannerInstance.getRunningTrackCameraCapabilities();
      const torch = caps.torchFeature();
      state.scannerTorchOn = !state.scannerTorchOn;
      await torch.apply(state.scannerTorchOn);
      $("btn-toggle-torch").textContent = state.scannerTorchOn ? "Desligar Lanterna" : "Ligar Lanterna";
    } catch {
      toast("Lanterna não suportada neste dispositivo", "warning");
    }
  });

  $("scanner-file-input").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    await stopScanner();
    try {
      const qr = new Html5Qrcode("scanner-reader", { verbose: false });
      const text = await qr.scanFile(file, false);
      qr.clear();
      playScanFeedback();
      const cb = state.scannerCallback;
      closeModal("modal-scanner");
      if (cb) cb(text.trim());
    } catch {
      $("scanner-error").textContent = "Não foi possível ler nenhum código de barras nessa foto. Tente uma foto mais nítida e próxima.";
      $("scanner-error").classList.remove("hidden");
    }
  });

  $("scanner-manual-fallback").addEventListener("submit", async (e) => {
    e.preventDefault();
    const val = $("scanner-manual-code").value.trim();
    if (!val) return;
    const cb = state.scannerCallback;
    await closeScanner();
    if (cb) cb(val);
  });

  // Equipment Form
  $("btn-scan-patrimonio").addEventListener("click", () => {
    openScanner("Ler Código de Barras do Patrimônio", (code) => {
      $("eq-patrimonio").value = code;
    });
  });

  $("btn-scan-serial").addEventListener("click", () => {
    openScanner("Ler Código de Barras do Nº de Série", (code) => {
      $("eq-serial").value = code;
    });
  });

  $("eq-localizacao").addEventListener("input", checkEquipmentLocationChange);
  $("eq-responsavel").addEventListener("input", checkEquipmentLocationChange);

  $("equipment-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = $("eq-id").value;
    const payload = {
      patrimonio: $("eq-patrimonio").value.trim(),
      numero_serie: $("eq-serial").value.trim(),
      tipo: $("eq-tipo").value.trim(),
      marca: $("eq-marca").value.trim(),
      modelo: $("eq-modelo").value.trim(),
      localizacao: $("eq-localizacao").value.trim(),
      responsavel: $("eq-responsavel").value.trim(),
      status: $("eq-status").value,
      observacoes: $("eq-obs").value.trim(),
    };
    if (id) {
      payload.motivo_movimentacao = $("eq-motivo").value.trim();
    }
    try {
      const saved = id
        ? await api(`/api/equipments/${id}`, { method: "PUT", body: JSON.stringify(payload) })
        : await api("/api/equipments", { method: "POST", body: JSON.stringify(payload) });
      closeModal("modal-equipment");
      toast(id ? "Equipamento atualizado!" : "Equipamento cadastrado com sucesso!", "success");
      loadDashboard();
      if (state.currentTab === "equipments") loadEquipments();
      if (state.currentTab === "scan") performLookup(saved.patrimonio, "verify-result-container", null);
      if (state.currentTab === "audits" && state.activeAuditId) {
        performLookup(saved.patrimonio, "audit-active-item", state.activeAuditId);
        loadAuditDetail(state.activeAuditId);
      }
    } catch (err) {
      toast(err.message, "error");
    }
  });

  $("btn-delete-equipment").addEventListener("click", async () => {
    const id = $("eq-id").value;
    if (!id || !confirm("Tem certeza que deseja excluir este equipamento e seu histórico?")) return;
    try {
      await api(`/api/equipments/${id}`, { method: "DELETE" });
      closeModal("modal-equipment");
      toast("Equipamento excluído", "success");
      $("verify-result-container").innerHTML = "";
      loadDashboard();
      if (state.currentTab === "equipments") loadEquipments();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  // Equipments filters & list delegation
  let filterTimer = null;
  $("filter-q").addEventListener("input", () => {
    clearTimeout(filterTimer);
    filterTimer = setTimeout(loadEquipments, 250);
  });
  ["filter-tipo", "filter-local", "filter-status"].forEach((id) => {
    $(id).addEventListener("change", loadEquipments);
  });

  $("equipments-list").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (btn) {
      e.stopPropagation();
      const action = btn.dataset.action;
      if (action === "verify") {
        switchTab("scan");
        $("manual-lookup-input").value = btn.dataset.pat;
        performLookup(btn.dataset.pat, "verify-result-container", null);
        return;
      }
      const eq = state.equipments.find((x) => x.id === Number(btn.dataset.id));
      if (!eq) return;
      if (action === "move") openMoveModal(eq);
      if (action === "edit") openEquipmentModal(eq);
      return;
    }
    const card = e.target.closest(".equip-item[data-eq-id]");
    if (card) {
      const eq = state.equipments.find((x) => x.id === Number(card.dataset.eqId));
      if (eq) {
        switchTab("scan");
        $("manual-lookup-input").value = eq.patrimonio;
        performLookup(eq.patrimonio, "verify-result-container", null);
      }
    }
  });

  // Move Form
  $("move-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const eqId = $("move-eq-id").value;
    try {
      const res = await api(`/api/equipments/${eqId}/move`, {
        method: "POST",
        body: JSON.stringify({
          local_novo: $("move-local-novo").value.trim(),
          responsavel_novo: $("move-resp-novo").value.trim(),
          motivo: $("move-motivo").value.trim(),
        }),
      });
      closeModal("modal-move");
      toast("Movimentação registrada com sucesso!", "success");
      loadDashboard();
      if (state.currentTab === "equipments") loadEquipments();
      if (state.currentTab === "scan") performLookup(res.equipment.patrimonio, "verify-result-container", null);
      if (state.currentTab === "audits" && state.activeAuditId) loadAuditDetail(state.activeAuditId);
    } catch (err) {
      toast(err.message, "error");
    }
  });

  // Divergence Form
  $("btn-scan-div-serial").addEventListener("click", () => {
    openScanner("Ler Nº de Série Físico", (code) => {
      $("div-serial").value = code;
    });
  });

  $("divergence-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const eqId = Number($("div-eq-id").value);
    const sessionIdVal = $("div-session-id").value;
    const sessionId = sessionIdVal ? Number(sessionIdVal) : null;
    try {
      const res = await api("/api/audits/check", {
        method: "POST",
        body: JSON.stringify({
          equipment_id: eqId,
          session_id: sessionId,
          status: "divergente",
          numero_serie_informado: $("div-serial").value.trim(),
          local_encontrado: $("div-local").value.trim(),
          observacao: $("div-obs").value.trim(),
        }),
      });
      closeModal("modal-divergence");
      toast("Divergência registrada!", "warning");
      if (sessionId) {
        $("audit-active-item").innerHTML = "";
        loadAuditDetail(sessionId);
      } else {
        performLookup(res.equipment.patrimonio, "verify-result-container", null);
        loadDashboard();
      }
    } catch (err) {
      toast(err.message, "error");
    }
  });

  // Audits events
  $("btn-new-audit").addEventListener("click", () => {
    $("audit-nome").value = "";
    $("audit-local").value = "";
    $("audit-obs").value = "";
    openModal("modal-audit");
  });

  $("audit-create-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const created = await api("/api/audits", {
        method: "POST",
        body: JSON.stringify({
          nome: $("audit-nome").value.trim(),
          local_filtro: $("audit-local").value.trim(),
          observacoes: $("audit-obs").value.trim(),
        }),
      });
      closeModal("modal-audit");
      toast("Sessão de conferência iniciada!", "success");
      loadAuditDetail(created.id);
    } catch (err) {
      toast(err.message, "error");
    }
  });

  $("audits-list").addEventListener("click", (e) => {
    const card = e.target.closest("[data-audit-id]");
    if (card) loadAuditDetail(Number(card.dataset.auditId));
  });

  $("btn-back-audits").addEventListener("click", () => {
    $("audit-active-item").innerHTML = "";
    loadAudits();
  });

  $("btn-audit-scan").addEventListener("click", () => {
    openScanner("Conferência — Ler Patrimônio", (code) => {
      $("audit-manual-input").value = code;
      performLookup(code, "audit-active-item", state.activeAuditId);
    });
  });

  $("audit-manual-form").addEventListener("submit", (e) => {
    e.preventDefault();
    performLookup($("audit-manual-input").value, "audit-active-item", state.activeAuditId);
  });

  $("audit-subtabs").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-subtab]");
    if (btn) {
      state.activeAuditSubtab = btn.dataset.subtab;
      renderAuditSubtab();
    }
  });

  $("audit-items-list").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-audit-pick-btn]");
    if (btn) {
      performLookup(btn.dataset.auditPickBtn, "audit-active-item", state.activeAuditId);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  $("btn-export-audit").addEventListener("click", () => {
    if (state.activeAuditId) {
      window.location.href = `/api/audits/${state.activeAuditId}/export`;
    }
  });

  $("btn-toggle-audit-status").addEventListener("click", async () => {
    if (!state.activeAuditData) return;
    const isOpen = state.activeAuditData.session.status === "aberta";
    const endpoint = isOpen ? "close" : "reopen";
    try {
      await api(`/api/audits/${state.activeAuditId}/${endpoint}`, { method: "POST" });
      toast(isOpen ? "Conferência concluída!" : "Conferência reaberta!", "success");
      loadAuditDetail(state.activeAuditId);
    } catch (err) {
      toast(err.message, "error");
    }
  });

  // Movements search
  let movTimer = null;
  $("movements-search").addEventListener("input", () => {
    clearTimeout(movTimer);
    movTimer = setTimeout(loadMovements, 250);
  });

  // Import / Export
  $("btn-open-import").addEventListener("click", () => {
    $("import-file").value = "";
    $("import-result").classList.add("hidden");
    openModal("modal-import");
  });

  $("import-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fileInput = $("import-file");
    if (!fileInput.files || !fileInput.files[0]) return;
    const fd = new FormData();
    fd.append("file", fileInput.files[0]);
    fd.append("update_existing", $("import-update").checked ? "true" : "false");
    $("btn-import-submit").disabled = true;
    try {
      const res = await api("/api/import", { method: "POST", body: fd });
      const box = $("import-result");
      box.classList.remove("hidden");
      box.innerHTML = `
        <div class="alert alert-info">
          <strong>Importação concluída!</strong><br/>
          Lidos: ${res.total_lido} • Criados: <strong>${res.criados}</strong> • Atualizados: <strong>${res.atualizados}</strong> • Ignorados: ${res.ignorados}
          ${res.erros && res.erros.length ? `<br/><span style="color:#b91c1c;">Avisos: ${esc(res.erros.join(" | "))}</span>` : ""}
        </div>
      `;
      toast("Planilha importada com sucesso!", "success");
      loadDashboard();
      loadEquipments();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      $("btn-import-submit").disabled = false;
    }
  });

  // Account & Users
  $("change-password-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await api("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: $("cp-current").value,
          new_password: $("cp-new").value,
        }),
      });
      $("cp-current").value = "";
      $("cp-new").value = "";
      toast("Senha alterada com sucesso!", "success");
    } catch (err) {
      toast(err.message, "error");
    }
  });

  $("btn-new-user").addEventListener("click", () => openUserModal());

  $("user-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = $("usr-id").value;
    try {
      if (id) {
        const body = {
          full_name: $("usr-fullname").value.trim(),
          role: $("usr-role").value,
          active: $("usr-active").value === "true",
        };
        const pwd = $("usr-password").value;
        if (pwd) body.password = pwd;
        await api(`/api/users/${id}`, { method: "PUT", body: JSON.stringify(body) });
        toast("Usuário atualizado!", "success");
      } else {
        await api("/api/users", {
          method: "POST",
          body: JSON.stringify({
            username: $("usr-username").value.trim(),
            full_name: $("usr-fullname").value.trim(),
            role: $("usr-role").value,
            password: $("usr-password").value,
          }),
        });
        toast("Usuário criado com sucesso!", "success");
      }
      closeModal("modal-user");
      loadUsers();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  init();
})();
