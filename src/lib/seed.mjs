/**
 * seed.mjs — estado inicial de demonstração (clínica fictícia).
 * Datas relativas a hoje para a demo sempre abrir com a agenda viva.
 * Nenhum dado real: nomes e telefones são inventados para demonstração.
 */

import { isValidISODate } from "./validate.mjs";

function isoOffset(baseISO, dias) {
  const [a, m, d] = baseISO.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

export function seedState(hojeISO) {
  // Data inválida degrada para o estado padrão de hoje (data local, como
  // o app calcula) em vez de lançar RangeError no isoOffset.
  const agora = new Date();
  const hojeLocal = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
  const hoje = isValidISODate(hojeISO) ? hojeISO : hojeLocal;
  const amanha = isoOffset(hoje, 1);
  const ontem = isoOffset(hoje, -1);
  let n = 0;
  const id = (p) => `${p}-${++n}`;
  const appt = (professionalId, serviceId, client, phone, date, startMin, status, extra = {}) => ({
    id: id("ag"), professionalId, serviceId, client, phone, date, startMin, status,
    note: "", remindedAt: null, createdAt: `${date}T08:00:00.000Z`, ...extra,
  });
  return {
    version: 1,
    business: {
      name: "Clínica Vitta — demonstração",
      openMin: 8 * 60,
      closeMin: 19 * 60,
      slotMinutes: 30,
    },
    professionals: [
      { id: "prof-ana", name: "Dra. Ana Ribeiro", role: "Clínica geral", color: "#5B21B6" },
      { id: "prof-bruno", name: "Bruno Costa", role: "Fisioterapia", color: "#0E7C61" },
      { id: "prof-carla", name: "Carla Mendes", role: "Estética facial", color: "#C2410C" },
    ],
    services: [
      { id: "svc-consulta", name: "Consulta", minutes: 30, price: 180 },
      { id: "svc-retorno", name: "Retorno", minutes: 20, price: 90 },
      { id: "svc-fisio", name: "Sessão de fisioterapia", minutes: 50, price: 140 },
      { id: "svc-limpeza", name: "Limpeza de pele", minutes: 60, price: 220 },
      { id: "svc-avaliacao", name: "Avaliação", minutes: 30, price: 0 },
    ],
    appointments: [
      appt("prof-ana", "svc-consulta", "Mariana Lopes", "11987654321", hoje, 9 * 60, "confirmado", { remindedAt: `${hoje}T07:30:00.000Z` }),
      appt("prof-ana", "svc-retorno", "João Pedro Santos", "11976543210", hoje, 10 * 60, "agendado"),
      appt("prof-ana", "svc-consulta", "Fernanda Alves", "11965432109", hoje, 11 * 60, "agendado"),
      appt("prof-ana", "svc-avaliacao", "Roberto Dias", "11954321099", hoje, 14 * 60, "agendado"),
      appt("prof-bruno", "svc-fisio", "Paulo Henrique", "11943210987", hoje, 9 * 60, "confirmado", { remindedAt: `${hoje}T07:31:00.000Z` }),
      appt("prof-bruno", "svc-fisio", "Luciana Prado", "11932109876", hoje, 10 * 60 + 30, "agendado"),
      appt("prof-bruno", "svc-fisio", "Marcos Vieira", "11921098765", hoje, 15 * 60, "agendado"),
      appt("prof-carla", "svc-limpeza", "Beatriz Nogueira", "11910987654", hoje, 10 * 60, "confirmado", { remindedAt: `${hoje}T07:32:00.000Z` }),
      appt("prof-carla", "svc-avaliacao", "Camila Duarte", "11999887766", hoje, 13 * 60 + 30, "agendado"),
      appt("prof-ana", "svc-consulta", "Thiago Moreira", "11988776655", amanha, 9 * 60 + 30, "agendado"),
      appt("prof-carla", "svc-limpeza", "Aline Ferreira", "11977665544", amanha, 11 * 60, "agendado"),
      appt("prof-ana", "svc-consulta", "Sérgio Almeida", "11966554433", ontem, 9 * 60, "concluido"),
      appt("prof-bruno", "svc-fisio", "Débora Rocha", "11955443322", ontem, 10 * 60, "faltou"),
      appt("prof-carla", "svc-limpeza", "Renata Cardoso", "11944332211", ontem, 14 * 60, "concluido"),
      appt("prof-ana", "svc-retorno", "Felipe Barbosa", "11933221100", ontem, 15 * 60, "concluido"),
    ],
    waitlist: [
      { id: "espera-1", client: "Gustavo Teles", phone: "11922110099", serviceId: "svc-consulta", professionalId: "prof-ana", date: hoje, note: "Prefere pela manhã", createdAt: `${hoje}T07:45:00.000Z` },
      { id: "espera-2", client: "Patrícia Gomes", phone: "11911009988", serviceId: "svc-limpeza", professionalId: null, date: hoje, note: "", createdAt: `${hoje}T07:50:00.000Z` },
    ],
  };
}
