/**
 * app.js — interface da Agenda Viva (demonstração no GitHub Pages).
 * Estado 100% local (localStorage): nenhum dado sai do navegador.
 * Toda renderização de dado do usuário passa por esc() — sem HTML cru.
 */
import {
  formatBRL, formatDateLong, formatDateShort, formatTime,
  validateAppointmentInput, validateWaitlistInput,
} from "./lib/validate.mjs";
import {
  appointmentsOfDay, canTransition, dayStats, endMin, freeSlots,
  hasConflict, noShowRate, professionalOf, remindersDue, serviceOf,
  waitlistMatches, weekOccupancy,
} from "./lib/schedule.mjs";
import { reminderLink, waitlistMessage, waLink } from "./lib/reminder.mjs";
import { seedState } from "./lib/seed.mjs";
import { decryptState, deserializeState, encryptState, generateStateKey, serializeState } from "./lib/store.mjs";

const CHAVE = "agenda-viva-v1";
const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

let chaveEstado = null;
let persistenciaPronta = false;

function abrirBancoDeChaves() {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open("agenda-viva", 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore("chaves");
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

async function obterChave() {
  const banco = await abrirBancoDeChaves();
  const existente = await new Promise((resolve, reject) => {
    const pedido = banco.transaction("chaves").objectStore("chaves").get("estado");
    pedido.onsuccess = () => resolve(pedido.result ?? null);
    pedido.onerror = () => reject(pedido.error);
  });
  if (existente) return existente;
  const nova = await generateStateKey();
  await new Promise((resolve, reject) => {
    const pedido = banco.transaction("chaves", "readwrite").objectStore("chaves").put(nova, "estado");
    pedido.onsuccess = () => resolve();
    pedido.onerror = () => reject(pedido.error);
  });
  return nova;
}

async function carregar() {
  try {
    chaveEstado = await obterChave();
    const salvo = localStorage.getItem(CHAVE);
    if (salvo && salvo.startsWith("{") && salvo.includes('"version"')) {
      return deserializeState(salvo); // formato antigo em claro: migra ao salvar
    }
    if (salvo) return await decryptState(salvo, chaveEstado);
  } catch {
    chaveEstado = null; // sem IndexedDB: sessão só em memória, nada em claro
  }
  return null;
}

let state = seedState(hojeISO());
let dataAtual = hojeISO();
let abaAtual = "agenda";

const $ = (sel) => document.querySelector(sel);

// Datas em pt-BR dd/mm/aaaa na tela, ISO por dentro: o input nativo de
// data renderiza mm/dd/yyyy conforme o locale do navegador — inglês em
// produto pt-BR (auditoria de design 16/12/2026).
function isoDeBr(texto) {
  const m = String(texto ?? "").trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return "";
  const d = new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
  return d.getUTCFullYear() === Number(m[3]) && d.getUTCMonth() === Number(m[2]) - 1 &&
    d.getUTCDate() === Number(m[1]) ? `${m[3]}-${m[2]}-${m[1]}` : "";
}
function brDeIso(iso) {
  const p = String(iso ?? "").split("-");
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : "";
}
function mascaraDataBr(evento) {
  const digitos = evento.target.value.replace(/\D/g, "").slice(0, 8);
  evento.target.value = [digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4)]
    .filter(Boolean).join("/");
}
for (const sel of ["#campo-data", "#novo-data", "#espera-data"]) {
  document.querySelector(sel)?.addEventListener("input", mascaraDataBr);
}
const esc = (valor) => String(valor ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

let filaSalvamento = Promise.resolve();
function salvar() {
  if (!persistenciaPronta || !chaveEstado) return;
  const retrato = state;
  // Serializa: um salvamento nunca grava retrato antigo por cima do novo.
  filaSalvamento = filaSalvamento
    .then(() => encryptState(retrato, chaveEstado))
    .then((cifrado) => localStorage.setItem(CHAVE, cifrado))
    .catch(() => {
      // sem persistência disponível: a sessão continua em memória
    });
}

let avisoTimer = null;
function avisar(texto) {
  const aviso = $("#aviso");
  aviso.textContent = texto;
  aviso.hidden = false;
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => { aviso.hidden = true; }, 4200);
}

const CLASSE_COR = { "#5B21B6": "violeta", "#0E7C61": "verde", "#C2410C": "laranja" };
const corClasse = (cor) => CLASSE_COR[String(cor).toUpperCase()] ?? "violeta";

const ROTULO_STATUS = {
  agendado: "aguardando confirmação",
  confirmado: "confirmado",
  concluido: "concluído",
  faltou: "faltou",
  cancelado: "cancelado",
};

function renderKpis() {
  const s = dayStats(state, dataAtual);
  const hist = noShowRate(state);
  $("#kpis").innerHTML = `
    <div class="kpi"><div class="rotulo">Ocupação do dia</div><div class="valor">${s.ocupacaoPct}%</div><div class="detalhe">${s.ativos} horários ativos</div></div>
    <div class="kpi verde"><div class="rotulo">Confirmados</div><div class="valor">${s.confirmados}</div><div class="detalhe">presença garantida</div></div>
    <div class="kpi coral"><div class="rotulo">Sem confirmação</div><div class="valor">${s.aguardandoConfirmacao}</div><div class="detalhe">${formatBRL(s.receitaEmRisco)} em risco de falta</div></div>
    <div class="kpi laranja"><div class="rotulo">Taxa de falta</div><div class="valor">${String(hist.taxaPct).replace(".", ",")}%</div><div class="detalhe">${hist.faltas} falta(s) no histórico</div></div>
    <div class="kpi"><div class="rotulo">Receita prevista</div><div class="valor">${formatBRL(s.receitaPrevista)}</div><div class="detalhe">soma dos horários ativos</div></div>`;
}

function botoesAgendamento(a) {
  const botoes = [];
  if (canTransition(a.status, "confirmado")) {
    botoes.push(`<button type="button" class="btn pequeno primario" data-acao="confirmar" data-id="${esc(a.id)}">Confirmar</button>`);
  }
  if (a.status === "agendado" || a.status === "confirmado") {
    const link = reminderLink(state, a);
    if (link) botoes.push(`<a class="btn pequeno whats" href="${esc(link)}" target="_blank" rel="noopener noreferrer" data-acao-link="lembrete" data-id="${esc(a.id)}">Lembrete no WhatsApp</a>`);
    botoes.push(`<button type="button" class="btn pequeno fantasma" data-acao="concluir" data-id="${esc(a.id)}">Concluir</button>`);
    botoes.push(`<button type="button" class="btn pequeno fantasma" data-acao="faltou" data-id="${esc(a.id)}">Faltou</button>`);
    botoes.push(`<button type="button" class="btn pequeno perigo" data-acao="cancelar" data-id="${esc(a.id)}">Cancelar</button>`);
  }
  if (a.status === "cancelado" || a.status === "faltou") {
    botoes.push(`<button type="button" class="btn pequeno fantasma" data-acao="reagendar" data-id="${esc(a.id)}">Reativar</button>`);
  }
  return botoes.join("");
}

function renderAgenda() {
  const tituloDia = formatDateLong(dataAtual);
  $("#titulo-dia").textContent = tituloDia.charAt(0).toUpperCase() + tituloDia.slice(1);
  const s = dayStats(state, dataAtual);
  $("#subtitulo-dia").textContent = `${s.total} horário(s) no dia · expediente ${formatTime(state.business.openMin)}–${formatTime(state.business.closeMin)} · ${state.professionals.length} profissionais`;
  $("#campo-data").value = brDeIso(dataAtual);
  $("#nome-negocio").textContent = state.business.name;

  $("#grade-profissionais").innerHTML = state.professionals.map((prof) => {
    const doDia = appointmentsOfDay(state, dataAtual).filter((a) => a.professionalId === prof.id);
    const itens = doDia.length === 0
      ? `<p class="vazio">Nenhum horário neste dia.</p>`
      : doDia.map((a) => {
          const svc = serviceOf(state, a);
          return `<div class="mini ${esc(a.status)} borda-${corClasse(prof.color)}">
            <span class="hora">${formatTime(a.startMin)}–${formatTime(endMin(state, a))}</span>
            <strong>${esc(a.client)}</strong><br>${esc(svc ? svc.name : "")} · ${esc(ROTULO_STATUS[a.status])}
          </div>`;
        }).join("");
    return `<div class="coluna-prof">
      <header class="fundo-${corClasse(prof.color)}"><strong>${esc(prof.name)}</strong><span>${esc(prof.role)}</span></header>
      <div class="corpo">${itens}</div>
    </div>`;
  }).join("");

  const doDia = appointmentsOfDay(state, dataAtual);
  $("#lista-agendamentos").innerHTML = doDia.length === 0
    ? `<p class="vazio">Nenhum agendamento nesta data. Use “Novo agendamento” para criar o primeiro.</p>`
    : doDia.map((a) => {
        const svc = serviceOf(state, a);
        const prof = professionalOf(state, a);
        return `<article class="cartao">
          <div class="horario">${formatTime(a.startMin)}<small>até ${formatTime(endMin(state, a))}</small></div>
          <div class="info">
            <strong>${esc(a.client)}</strong>
            <span>${esc(svc ? svc.name : "")} · ${esc(prof ? prof.name : "")}${svc && svc.price ? ` · ${formatBRL(svc.price)}` : ""}${a.note ? ` · ${esc(a.note)}` : ""}</span>
            ${a.remindedAt ? `<span class="lembrete-enviado">Lembrete enviado</span>` : ""}
          </div>
          <span class="etiqueta ${esc(a.status)}">${esc(ROTULO_STATUS[a.status])}</span>
          <div class="acoes">${botoesAgendamento(a)}</div>
        </article>`;
      }).join("");
}

function opcoesProfissionais(selecionado = "") {
  return state.professionals.map((p) =>
    `<option value="${esc(p.id)}" ${p.id === selecionado ? "selected" : ""}>${esc(p.name)} — ${esc(p.role)}</option>`).join("");
}
function opcoesServicos(selecionado = "") {
  return state.services.map((s) =>
    `<option value="${esc(s.id)}" ${s.id === selecionado ? "selected" : ""}>${esc(s.name)} (${s.minutes} min${s.price ? ` · ${formatBRL(s.price)}` : ""})</option>`).join("");
}

function atualizarHorariosLivres() {
  const profId = $("#novo-profissional").value;
  const svc = state.services.find((s) => s.id === $("#novo-servico").value);
  const data = isoDeBr($("#novo-data").value) || dataAtual;
  const livres = svc ? freeSlots(state, profId, data, svc.minutes) : [];
  $("#novo-horario").innerHTML = livres.length === 0
    ? `<option value="">Sem horário livre nesta data</option>`
    : livres.map((m) => `<option value="${m}">${formatTime(m)}</option>`).join("");
}

function renderFormulario() {
  $("#novo-profissional").innerHTML = opcoesProfissionais($("#novo-profissional").value);
  $("#novo-servico").innerHTML = opcoesServicos($("#novo-servico").value);
  if (!$("#novo-data").value) $("#novo-data").value = brDeIso(dataAtual);
  atualizarHorariosLivres();
  $("#espera-servico").innerHTML = opcoesServicos($("#espera-servico").value);
  const opcoesEspera = `<option value="">Qualquer profissional</option>${opcoesProfissionais($("#espera-profissional").value)}`;
  $("#espera-profissional").innerHTML = opcoesEspera;
  if (!$("#espera-data").value) $("#espera-data").value = brDeIso(dataAtual);
}

function renderLembretes() {
  const devidos = remindersDue(state, new Date().toISOString(), 48);
  const selo = $("#selo-lembretes");
  selo.hidden = devidos.length === 0;
  selo.textContent = String(devidos.length);
  $("#lista-lembretes").innerHTML = devidos.length === 0
    ? `<p class="vazio">Nenhum lembrete devido nas próximas 48 horas. Todo mundo confirmado ou já lembrado.</p>`
    : devidos.map((a) => {
        const svc = serviceOf(state, a);
        const prof = professionalOf(state, a);
        const link = reminderLink(state, a);
        return `<article class="cartao">
          <div class="horario">${formatTime(a.startMin)}<small>${formatDateShort(a.date)}</small></div>
          <div class="info">
            <strong>${esc(a.client)}</strong>
            <span>${esc(svc ? svc.name : "")} · ${esc(prof ? prof.name : "")} · ${formatDateLong(a.date)}</span>
          </div>
          <div class="acoes">
            ${link ? `<a class="btn pequeno whats" href="${esc(link)}" target="_blank" rel="noopener noreferrer" data-acao-link="lembrete" data-id="${esc(a.id)}">Enviar lembrete</a>` : ""}
            <button type="button" class="btn pequeno primario" data-acao="confirmar" data-id="${esc(a.id)}">Marcar confirmado</button>
          </div>
        </article>`;
      }).join("");
}

function renderEspera() {
  const lista = [...state.waitlist].sort((a, b) => a.date.localeCompare(b.date) || String(a.createdAt).localeCompare(String(b.createdAt)));
  $("#lista-espera").innerHTML = lista.length === 0
    ? `<p class="vazio">Ninguém na lista de espera.</p>`
    : lista.map((w) => {
        const svc = state.services.find((s) => s.id === w.serviceId);
        const prof = state.professionals.find((p) => p.id === w.professionalId);
        return `<article class="cartao">
          <div class="horario">${formatDateShort(w.date)}<small>data desejada</small></div>
          <div class="info">
            <strong>${esc(w.client)}</strong>
            <span>${esc(svc ? svc.name : "")} · ${esc(prof ? prof.name : "qualquer profissional")}${w.note ? ` · ${esc(w.note)}` : ""}</span>
          </div>
          <div class="acoes">
            <button type="button" class="btn pequeno perigo" data-acao="remover-espera" data-id="${esc(w.id)}">Remover</button>
          </div>
        </article>`;
      }).join("");
}

function renderIndicadores() {
  const s = dayStats(state, dataAtual);
  const hist = noShowRate(state);
  $("#indicadores").innerHTML = `
    <div class="kpis">
      <div class="kpi"><div class="rotulo">Receita prevista (dia)</div><div class="valor">${formatBRL(s.receitaPrevista)}</div><div class="detalhe">${s.ativos} horários ativos</div></div>
      <div class="kpi coral"><div class="rotulo">Em risco sem confirmação</div><div class="valor">${formatBRL(s.receitaEmRisco)}</div><div class="detalhe">${s.aguardandoConfirmacao} aguardando resposta</div></div>
      <div class="kpi laranja"><div class="rotulo">Perdido com faltas (dia)</div><div class="valor">${formatBRL(s.receitaPerdidaFaltas)}</div><div class="detalhe">${s.faltas} falta(s)</div></div>
      <div class="kpi verde"><div class="rotulo">Taxa de falta histórica</div><div class="valor">${String(hist.taxaPct).replace(".", ",")}%</div><div class="detalhe">${hist.concluidos} concluídos · ${hist.faltas} faltas</div></div>
    </div>`;
  const semana = weekOccupancy(state, dataAtual);
  $("#grafico-semana").innerHTML = semana.map((d) => {
    const rotulo = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" })
      .format(new Date(`${d.date}T12:00:00Z`));
    return `<div class="dia-barra">
      <div class="pct">${d.ocupacaoPct}%</div>
      <div class="trilho"><div class="preenchimento altura-${Math.round(Math.max(5, d.ocupacaoPct) / 5) * 5}"></div></div>
      <div class="rotulo">${esc(rotulo)}<br>${formatDateShort(d.date)}</div>
    </div>`;
  }).join("");
}

function renderEquipe() {
  // Construído com DOM + textContent (nunca innerHTML com dado do usuário).
  const grade = document.createElement("div");
  grade.className = "grade-equipe";
  for (const p of state.professionals) {
    const iniciais = p.name.replace(/^(Dra?\.)\s*/, "").replace(/[^\p{L} ]/gu, "")
      .split(" ").filter(Boolean).slice(0, 2).map((x) => x[0]).join("");
    const hoje = appointmentsOfDay(state, dataAtual)
      .filter((a) => a.professionalId === p.id && a.status !== "cancelado").length;
    const cartao = document.createElement("div");
    cartao.className = "pessoa";
    const avatar = document.createElement("div");
    avatar.className = `avatar fundo-${corClasse(p.color)}`;
    avatar.textContent = iniciais;
    const nome = document.createElement("strong");
    nome.textContent = p.name;
    const detalhe = document.createElement("div");
    detalhe.className = "vazio";
    detalhe.textContent = `${p.role} · ${hoje} horário(s) em ${formatDateShort(dataAtual)}`;
    cartao.append(avatar, nome, detalhe);
    grade.append(cartao);
  }
  $("#lista-equipe").replaceChildren(grade);
  $("#lista-servicos").innerHTML = `<table class="tabela">
    <thead><tr><th>Serviço</th><th>Duração</th><th>Preço</th></tr></thead>
    <tbody>${state.services.map((s) => `<tr><td>${esc(s.name)}</td><td>${s.minutes} min</td><td>${s.price ? formatBRL(s.price) : "sem custo"}</td></tr>`).join("")}</tbody>
  </table>`;
}

function render() {
  document.querySelector('#estado-carregando')?.remove();
  renderKpis();
  renderAgenda();
  renderFormulario();
  renderLembretes();
  renderEspera();
  renderIndicadores();
  renderEquipe();
  for (const aba of document.querySelectorAll(".aba")) {
    aba.classList.toggle("ativa", aba.dataset.aba === abaAtual);
  }
  for (const nome of ["agenda", "novo", "lembretes", "espera", "indicadores", "equipe"]) {
    document.querySelector(`#painel-${nome}`).hidden = nome !== abaAtual;
  }
}

function mudarStatus(id, para) {
  const appt = state.appointments.find((a) => a.id === id);
  if (!appt) return;
  if (!canTransition(appt.status, para)) {
    avisar("Essa mudança de status não é permitida.");
    return;
  }
  if (para === "agendado" && hasConflict(state, appt, appt.id)) {
    avisar("O horário já foi ocupado por outro cliente — não dá para reativar.");
    return;
  }
  appt.status = para;
  salvar();
  render();
  if (para === "cancelado") {
    const encaixes = waitlistMatches(state, appt);
    if (encaixes.length > 0) {
      const primeiro = encaixes[0];
      const link = waLink(primeiro.phone, waitlistMessage(state, primeiro, appt));
      avisar(`Cancelado. ${primeiro.client} está na lista de espera e cabe neste horário — abra a lista de espera para chamar.`);
      if (link) window.open(link, "_blank", "noopener");
      return;
    }
    avisar("Agendamento cancelado.");
    return;
  }
  avisar({ confirmado: "Presença confirmada.", concluido: "Atendimento concluído.", faltou: "Falta registrada.", agendado: "Agendamento reativado." }[para] ?? "Atualizado.");
}

document.addEventListener("click", (evento) => {
  const aba = evento.target.closest(".aba");
  if (aba) {
    abaAtual = aba.dataset.aba;
    render();
    return;
  }
  const linkLembrete = evento.target.closest("[data-acao-link='lembrete']");
  if (linkLembrete) {
    const appt = state.appointments.find((a) => a.id === linkLembrete.dataset.id);
    if (appt && !appt.remindedAt) {
      appt.remindedAt = new Date().toISOString();
      salvar();
      setTimeout(render, 50);
    }
    return;
  }
  const botao = evento.target.closest("[data-acao]");
  if (!botao) return;
  const { acao, id } = botao.dataset;
  if (acao === "confirmar") mudarStatus(id, "confirmado");
  else if (acao === "concluir") mudarStatus(id, "concluido");
  else if (acao === "faltou") mudarStatus(id, "faltou");
  else if (acao === "cancelar") mudarStatus(id, "cancelado");
  else if (acao === "reagendar") mudarStatus(id, "agendado");
  else if (acao === "remover-espera") {
    state.waitlist = state.waitlist.filter((w) => w.id !== id);
    salvar();
    render();
    avisar("Removido da lista de espera.");
  }
});

function deslocarDia(dias) {
  const [a, m, d] = dataAtual.split("-").map(Number);
  dataAtual = new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
  render();
}
$("#dia-anterior").addEventListener("click", () => deslocarDia(-1));
$("#dia-seguinte").addEventListener("click", () => deslocarDia(1));
$("#dia-hoje").addEventListener("click", () => { dataAtual = hojeISO(); render(); });
$("#campo-data").addEventListener("change", (e) => {
  const iso = isoDeBr(e.target.value);
  if (iso) { dataAtual = iso; render(); }
  else { e.target.value = brDeIso(dataAtual); }
});
for (const sel of ["#novo-profissional", "#novo-servico", "#novo-data"]) {
  $(sel).addEventListener("change", atualizarHorariosLivres);
}

$("#form-novo").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const dados = Object.fromEntries(new FormData(evento.target).entries());
  dados.date = isoDeBr(dados.date);
  dados.startMin = dados.startMin === "" ? null : Number(dados.startMin);
  const erro = $("#novo-erro");
  const sucesso = $("#novo-sucesso");
  erro.hidden = true;
  sucesso.hidden = true;
  const validacao = validateAppointmentInput(dados, state, { hojeISO: hojeISO() });
  if (!validacao.ok) {
    erro.textContent = validacao.erros.join(" ");
    erro.hidden = false;
    return;
  }
  if (hasConflict(state, validacao.valor)) {
    erro.textContent = "Horário ocupado para este profissional. Escolha outro horário livre.";
    erro.hidden = false;
    atualizarHorariosLivres();
    return;
  }
  const novo = {
    id: `ag-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    ...validacao.valor, remindedAt: null, createdAt: new Date().toISOString(),
  };
  state.appointments.push(novo);
  dataAtual = novo.date;
  salvar();
  evento.target.reset();
  $("#novo-data").value = brDeIso(dataAtual);
  render();
  sucesso.textContent = `Agendado: ${novo.client}, ${formatDateLong(novo.date)} às ${formatTime(novo.startMin)}. O lembrete já entrou na fila anti-falta.`;
  sucesso.hidden = false;
  avisar("Agendamento criado.");
});

$("#form-espera").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const dados = Object.fromEntries(new FormData(evento.target).entries());
  dados.date = isoDeBr(dados.date);
  const erro = $("#espera-erro");
  erro.hidden = true;
  const validacao = validateWaitlistInput(dados, state, { hojeISO: hojeISO() });
  if (!validacao.ok) {
    erro.textContent = validacao.erros.join(" ");
    erro.hidden = false;
    return;
  }
  state.waitlist.push({
    id: `espera-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    ...validacao.valor, createdAt: new Date().toISOString(),
  });
  salvar();
  evento.target.reset();
  $("#espera-data").value = brDeIso(dataAtual);
  render();
  avisar("Cliente entrou na lista de espera.");
});

$("#btn-reset").addEventListener("click", () => {
  state = seedState(hojeISO());
  dataAtual = hojeISO();
  salvar();
  render();
  avisar("Demonstração restaurada.");
});

$("#btn-exportar").addEventListener("click", () => {
  const blob = new Blob([serializeState(state)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "agenda-viva.json";
  a.click();
  URL.revokeObjectURL(url);
});

$("#campo-importar").addEventListener("change", async (evento) => {
  const arquivo = evento.target.files?.[0];
  const erro = $("#importar-erro");
  erro.hidden = true;
  if (!arquivo) return;
  if (arquivo.size > 2 * 1024 * 1024) {
    erro.textContent = "Arquivo grande demais (máximo 2 MB).";
    erro.hidden = false;
    return;
  }
  const texto = await arquivo.text();
  const importado = deserializeState(texto);
  if (!importado) {
    erro.textContent = "Arquivo inválido — nada foi alterado.";
    erro.hidden = false;
    return;
  }
  state = importado;
  salvar();
  render();
  avisar("Agenda importada com sucesso.");
});

// UI bloqueada até a carga terminar: interação antes disso seria
// sobrescrita pelo estado salvo.
document.body.setAttribute("aria-busy", "true");
document.body.style.pointerEvents = "none";
render();
carregar().then((salvo) => {
  document.body.removeAttribute("aria-busy");
  document.body.style.pointerEvents = "";
  if (salvo) {
    state = salvo;
    render();
  }
  persistenciaPronta = true;
  salvar();
});
