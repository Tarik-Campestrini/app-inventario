export function obterElemento(id) {
  return document.getElementById(id);
}

export function escaparHtml(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatarDataHora(iso) {
  if (!iso) return "—";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return String(iso);
  return data.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function exibirAviso(mensagem, tipo = "info") {
  const container = obterElemento("avisos-container");
  if (!container) return;
  const el = document.createElement("div");
  el.className = `aviso-flutuante ${tipo}`;
  el.textContent = mensagem;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

export function tocarSomLeitura() {
  if (navigator.vibrate) {
    try {
      navigator.vibrate(70);
    } catch {}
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

export function seloStatusEquipamento(status) {
  if (status === "Em Uso" || status === "Ativo") return `<span class="selo selo-ok">${escaparHtml(status)}</span>`;
  if (status === "Validar") return `<span class="selo selo-alerta">Validar</span>`;
  if (status === "Estoque" || status === "Em estoque") return `<span class="selo selo-info">${escaparHtml(status)}</span>`;
  if (status === "Defeito" || status === "Em manutenção") return `<span class="selo selo-perigo">${escaparHtml(status)}</span>`;
  if (status === "Baixado") return `<span class="selo selo-perigo">Baixado</span>`;
  return `<span class="selo selo-neutro">${escaparHtml(status || "—")}</span>`;
}

export function seloStatusConferencia(status) {
  if (status === "ok") return `<span class="selo selo-ok">Conferido OK</span>`;
  if (status === "divergente") return `<span class="selo selo-perigo">Divergente</span>`;
  return `<span class="selo selo-neutro">Sem conferência</span>`;
}

export function traduzirErroSupabase(erro) {
  const msg = String((erro && erro.message) || erro || "Erro inesperado");
  if (msg.includes("Invalid login credentials")) return "E-mail ou senha inválidos.";
  if (msg.includes("Email not confirmed")) {
    return "E-mail ainda não confirmado. Desative 'Confirm email' em Authentication > Providers > Email no Supabase.";
  }
  if (msg.includes("User already registered")) return "Já existe um usuário cadastrado com este e-mail.";
  if (msg.includes("duplicate key") && msg.includes("patrimonio")) {
    return "Já existe um equipamento cadastrado com este código de patrimônio.";
  }
  if (msg.includes("Password should be at least")) return "A senha deve ter pelo menos 6 caracteres.";
  if (msg.includes("Failed to fetch")) return "Sem conexão com o Supabase. Verifique a internet ou a URL configurada.";
  return msg;
}
