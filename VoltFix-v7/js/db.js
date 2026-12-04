/* ================= DB, HELPERS GLOBAIS E PERSISTÊNCIA (VOLTFIX v6) ================= */
const $ = id => document.getElementById(id);

const toMin = h => +h.slice(0, 2) * 60 + +h.slice(3);
const toH = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const brl = v => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtDur = m => {
  const h = m / 60;
  return (Number.isInteger(h) ? h : h.toLocaleString("pt-BR", { maximumFractionDigits: 2 })) + " h";
};
const okH = h => /^\d{2}:\d{2}$/.test(h || "");
const digitos = s => String(s || "").replace(/\D/g, "");
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const CFG0 = {
  semanal: {
    0: { ativo: false, turnos: [] },
    1: { ativo: true, turnos: [{ ini: "08:00", fim: "12:00" }, { ini: "13:30", fim: "18:00" }] },
    2: { ativo: true, turnos: [{ ini: "08:00", fim: "12:00" }, { ini: "13:30", fim: "18:00" }] },
    3: { ativo: true, turnos: [{ ini: "08:00", fim: "12:00" }, { ini: "13:30", fim: "18:00" }] },
    4: { ativo: true, turnos: [{ ini: "08:00", fim: "12:00" }, { ini: "13:30", fim: "18:00" }] },
    5: { ativo: true, turnos: [{ ini: "08:00", fim: "12:00" }, { ini: "13:30", fim: "18:00" }] },
    6: { ativo: true, turnos: [{ ini: "08:00", fim: "12:00" }] }
  },
  excecoes: []
};

function cloneCfg(c) {
  return JSON.parse(JSON.stringify(c || CFG0));
}

function normalizarCfg(raw) {
  if (!raw || typeof raw !== "object") return cloneCfg(CFG0);
  if (raw.semanal && typeof raw.semanal === "object") {
    const sem = {};
    for (let i = 0; i < 7; i++) {
      const d = raw.semanal[i] || raw.semanal[String(i)] || {};
      const turnos = Array.isArray(d.turnos)
        ? d.turnos.filter(t => t && okH(t.ini) && okH(t.fim) && toMin(t.fim) > toMin(t.ini))
            .map(t => ({ ini: t.ini, fim: t.fim }))
            .sort((a, b) => toMin(a.ini) - toMin(b.ini))
        : [];
      sem[i] = { ativo: !!d.ativo && turnos.length > 0, turnos };
    }
    const excs = Array.isArray(raw.excecoes)
      ? raw.excecoes.filter(e => e && /^\d{4}-\d{2}-\d{2}$/.test(e.data || "")).map(e => ({
          data: e.data,
          motivo: String(e.motivo || "").trim(),
          ativo: !!e.ativo,
          turnos: Array.isArray(e.turnos)
            ? e.turnos.filter(t => t && okH(t.ini) && okH(t.fim) && toMin(t.fim) > toMin(t.ini)).map(t => ({ ini: t.ini, fim: t.fim }))
            : []
        }))
      : [];
    return { semanal: sem, excecoes: excs };
  }
  // Migração automática de formatos anteriores (ini/fim/pIni/pFim/dias/var/porDia)
  const diasLeg = Array.isArray(raw.dias) ? raw.dias : [1, 2, 3, 4, 5, 6];
  const convBloco = b => {
    if (!b || !okH(b.ini) || !okH(b.fim) || toMin(b.fim) <= toMin(b.ini)) return [{ ini: "08:00", fim: "18:00" }];
    if (okH(b.pIni) && okH(b.pFim) && toMin(b.pFim) > toMin(b.pIni) && toMin(b.pIni) > toMin(b.ini) && toMin(b.pFim) < toMin(b.fim)) {
      return [{ ini: b.ini, fim: b.pIni }, { ini: b.pFim, fim: b.fim }];
    }
    return [{ ini: b.ini, fim: b.fim }];
  };
  const sem = {};
  for (let i = 0; i < 7; i++) {
    const ativo = diasLeg.includes(i);
    const bloco = raw.var && raw.porDia && raw.porDia[i] ? raw.porDia[i] : raw;
    sem[i] = { ativo, turnos: ativo ? convBloco(bloco) : [] };
  }
  return { semanal: sem, excecoes: [] };
}

const escapar = s => {
  const e = document.createElement("div");
  e.textContent = s == null ? "" : s;
  return e.innerHTML;
};
const aE = s => escapar(s).replace(/"/g, "&quot;");
const norm = s => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const key = (p, d, h) => p + "_" + d + "_" + h.replace(":", "");
const nSlots = dur => Math.max(1, Math.ceil((dur || 30) / 30));
const fmtData = d => {
  if (!d || !d.includes("-")) return d || "";
  const [a, m, dd] = d.split("-");
  return dd + "/" + m + "/" + a;
};
const corOk = c => /^#[0-9a-f]{6}$/i.test(c || "") ? c : "";
const PALETA = ["#d97706", "#2563eb", "#0f766e", "#9333ea", "#dc2626", "#16a34a", "#0891b2", "#4f46e5"];

const confirma = (bt, txt, fn) => {
  if (bt.dataset.c) fn();
  else {
    bt.dataset.c = 1;
    bt.textContent = "Confirmar?";
    setTimeout(() => { delete bt.dataset.c; bt.textContent = txt; }, 3000);
  }
};

const hoje = new Date();
hoje.setMinutes(hoje.getMinutes() - hoje.getTimezoneOffset());

// Estado global compartilhado
let cfg = cloneCfg(CFG0);
let profs = {}, editPf = null;
let marcados = {}, procs = {}, mats = {};
let clientes = {};
let orcs = {};
let oss = {};
let cobs = {};
let nfses = {};
let fiscalCfg = {
  ambiente: "homologacao",
  protocolo: "html_form",
  inscricao_municipal: "",
  codigo_municipio: "3550308",
  item_lista_servico: "14.01",
  codigo_cnae: "4321500",
  aliquota_iss: 2.0,
  regime_tributario: "1",
  endpoint: "/api/focusnfe"
};
let sess = null, usersLocal = {};

const LS_KEY = "vf_data_v6_";
function lsLoad(u) {
  try {
    const raw = localStorage.getItem(LS_KEY + u);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}
function lsSave() {
  if (!sess) return;
  try {
    const payload = {
      neg: sess.neg,
      info: sess.info || {},
      cfg,
      profs,
      procs,
      mats,
      clientes,
      orcs,
      oss,
      marcados,
      cobs,
      nfses,
      fiscalCfg
    };
    localStorage.setItem(LS_KEY + sess.u, JSON.stringify(payload));
    if (typeof window.renderDash === "function") window.renderDash();
  } catch (e) {}
}

function carregarDemoVoltFix() {
  const hj = hoje.toISOString().slice(0, 10);
  const amanha = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  sess.info = {
    razao: "VoltFix Serviços Elétricos e Manutenção Ltda",
    cnpj: "42.819.305/0001-64",
    tel: "(11) 99812-4410",
    end: { cep: "01310-200", uf: "SP", cidade: "São Paulo", bairro: "Bela Vista", rua: "Av. Paulista", num: "1578", comp: "Sala 42" },
    local: "Av. Paulista, 1578 (Sala 42) - Bela Vista, São Paulo/SP - CEP 01310-200"
  };

  cfg = cloneCfg(CFG0);

  profs = {
    tec1: { nome: "Carlos Henrique", cargo: "Eletricista Industrial e Predial", crea: "CRT-SP 948120", tel: "(11) 99111-2233", usaEmpresa: true },
    tec2: { nome: "Rafael Souza", cargo: "Técnico em Manutenção & Automação", crea: "CRT-SP 881204", tel: "(11) 99444-5566", usaEmpresa: true }
  };

  procs = {
    s1: { nome: "Revisão e Balanceamento de Quadro (QDC)", cat: "Quadros Elétricos", dur: 90, preco: 320, cor: "#d97706", desc: "Aperto de bornes, termografia básica, identificação de circuitos e teste de IDR." },
    s2: { nome: "Instalação de Chuveiro / Torneira Elétrica 220V", cat: "Instalações Residenciais", dur: 60, preco: 180, cor: "#2563eb", desc: "Instalação com conector cerâmico/Wago adequado e verificação do disjuntor exclusivo." },
    s3: { nome: "Troca de Tomadas, Interruptores e Luminárias", cat: "Reparos Gerais", dur: 60, preco: 140, cor: "#0f766e", desc: "Substituição de pontos com teste de fase, neutro e aterramento." },
    s4: { nome: "Atendimento Emergencial / Curto-Circuito", cat: "Emergência 24h", dur: 90, preco: 280, cor: "#dc2626", desc: "Diagnóstico de fuga de corrente, desarme de disjuntores e restabelecimento seguro." }
  };

  mats = {
    m1: { nome: "Disjuntor DIN Bipolar 32A Curva C (Steck/Siemens)", un: "un", preco: 48.90 },
    m2: { nome: "Interruptor Diferencial Residual (IDR) 40A 30mA", un: "un", preco: 135.00 },
    m3: { nome: "Cabo Flexível 4,0mm² 750V (Rolo / Metro)", un: "m", preco: 6.50 },
    m4: { nome: "Cabo Flexível 6,0mm² 750V (Metro)", un: "m", preco: 9.80 },
    m5: { nome: "Kit Tomada 20A 2P+T + Suporte + Placa 4x2", un: "kit", preco: 24.50 },
    m6: { nome: "Conector de Emenda Wago 221 (3 vias - pacote 5 un)", un: "pct", preco: 29.00 }
  };

  clientes = {
    cli1: {
      nome: "Condomínio Edifício Horizonte", tipo: "PJ", doc: "18.432.901/0001-12",
      contato: "Sr. Roberto (Síndico)", tel: "(11) 98765-1100", email: "sindico@edhorizonte.com.br",
      end: { cep: "04538-132", uf: "SP", cidade: "São Paulo", bairro: "Itaim Bibi", rua: "Rua Joaquim Floriano", num: "466", comp: "Portaria Principal" },
      local: "Rua Joaquim Floriano, 466 (Portaria Principal) - Itaim Bibi, São Paulo/SP - CEP 04538-132",
      obs: "Quadro geral no subsolo 1. Solicitar chave na zeladoria."
    },
    cli2: {
      nome: "Fernanda Oliveira", tipo: "PF", doc: "345.678.912-00",
      contato: "Fernanda Oliveira", tel: "(11) 99234-8899", email: "fernanda.oli@email.com",
      end: { cep: "05416-001", uf: "SP", cidade: "São Paulo", bairro: "Pinheiros", rua: "Rua dos Pinheiros", num: "890", comp: "Apto 74" },
      local: "Rua dos Pinheiros, 890 (Apto 74) - Pinheiros, São Paulo/SP - CEP 05416-001",
      obs: "Chuveiro 220V desarmando disjuntor após 5 minutos."
    }
  };

  orcs = {
    ORC101: {
      num: "ORC-101",
      cliId: "cli1",
      cliente: "Condomínio Edifício Horizonte",
      doc: "18.432.901/0001-12",
      tel: "(11) 98765-1100",
      local: clientes.cli1.local,
      titulo: "Adequação de Quadro de Distribuição e Proteção IDR",
      status: "aprovado",
      validade: 15,
      prazo: "1 dia útil",
      itensMao: [
        { desc: "Revisão e Balanceamento de Quadro (QDC)", qtd: 1, unit: 320 }
      ],
      itensMat: [
        { desc: "Interruptor Diferencial Residual (IDR) 40A 30mA", qtd: 1, unit: 135 },
        { desc: "Disjuntor DIN Bipolar 32A Curva C (Steck/Siemens)", qtd: 2, unit: 48.90 }
      ],
      obs: "Inclui identificação completa dos circuitos no espelho do quadro.",
      criado: Date.now() - 86400000 * 2
    },
    ORC102: {
      num: "ORC-102",
      cliId: "cli2",
      cliente: "Fernanda Oliveira",
      doc: "345.678.912-00",
      tel: "(11) 99234-8899",
      local: clientes.cli2.local,
      titulo: "Troca de Circuito Exclusivo 6mm² + Chuveiro 220V",
      status: "enviado",
      validade: 10,
      prazo: "Meio período",
      itensMao: [
        { desc: "Instalação de Chuveiro / Torneira Elétrica 220V", qtd: 1, unit: 180 }
      ],
      itensMat: [
        { desc: "Cabo Flexível 6,0mm² 750V (Metro)", qtd: 18, unit: 9.80 },
        { desc: "Disjuntor DIN Bipolar 32A Curva C (Steck/Siemens)", qtd: 1, unit: 48.90 }
      ],
      obs: "Passagem de cabo dedicado do QDC até o banheiro social.",
      criado: Date.now() - 3600000 * 5
    }
  };

  const k1 = key("tec1", hj, "09:00");
  marcados = {
    [k1]: {
      prof: "tec1", data: hj, hora: "09:00",
      cliId: "cli1", cliente: "Condomínio Edifício Horizonte", tel: "(11) 98765-1100", local: clientes.cli1.local,
      proc: "Revisão e Balanceamento de Quadro (QDC)", procId: "s1", cor: "#d97706",
      dur: 90, preco: 320, slots: 3, orcId: "ORC101", status: "concluido", criado: Date.now() - 86400000
    },
    [key("tec2", hj, "14:00")]: {
      prof: "tec2", data: hj, hora: "14:00",
      cliId: "cli2", cliente: "Fernanda Oliveira", tel: "(11) 99234-8899", local: clientes.cli2.local,
      proc: "Instalação de Chuveiro / Torneira Elétrica 220V", procId: "s2", cor: "#2563eb",
      dur: 60, preco: 180, slots: 2, status: "agendado", criado: Date.now() - 7200000
    },
    [key("tec1", amanha, "10:00")]: {
      prof: "tec1", data: amanha, hora: "10:00",
      cliId: "cli1", cliente: "Condomínio Edifício Horizonte", tel: "(11) 98765-1100", local: clientes.cli1.local,
      proc: "Troca de Tomadas, Interruptores e Luminárias", procId: "s3", cor: "#0f766e",
      dur: 60, preco: 140, slots: 2, status: "agendado", criado: Date.now()
    }
  };

  oss = {
    [k1]: {
      agKey: k1,
      num: "OS-1001",
      nr10: ["Desenergização verificada", "Bloqueio/Etiquetagem", "Teste de ausência de tensão", "EPIs isolantes"],
      diagnostico: "Circuito de iluminação da garagem com aquecimento no disjuntor de 25A e ausência de IDR no barramento.",
      executado: "Substituído disjuntor, instalado IDR 40A 30mA, reapertados todos os barramentos e equilibradas as fases R/S/T.",
      materiais: [
        { desc: "Interruptor Diferencial Residual (IDR) 40A 30mA", qtd: 1, unit: 135 },
        { desc: "Disjuntor DIN Bipolar 32A Curva C (Steck/Siemens)", qtd: 2, unit: 48.90 }
      ],
      maoObra: 320,
      garantia: "90 dias",
      status: "finalizada",
      atualizado: Date.now() - 1800000
    }
  };

  cobs = {
    [k1]: {
      id: k1,
      agKey: k1,
      cliId: "cli1",
      cliente: "Condomínio Edifício Horizonte",
      doc: "18.432.901/0001-12",
      tel: "(11) 98765-1100",
      desc: "Revisão QDC + Instalação IDR (OS-1001)",
      prof: "Carlos Henrique",
      data: hj,
      maoObra: 320,
      materiais: 232.80,
      incluirMat: true,
      valor: 552.80,
      forma: "Pix",
      parcelas: 1,
      status: "pago",
      criado: Date.now() - 1500000,
      pagoEm: Date.now() - 1200000
    }
  };

  nfses = {
    nfse_demo_1: {
      ref: "nfse_demo_1",
      cobId: k1,
      cliente: "Condomínio Edifício Horizonte",
      doc: "18.432.901/0001-12",
      valor: 552.80,
      discriminacao: "Serviços de manutenção e instalação elétrica predial (OS-1001).",
      ambiente: "homologacao",
      status: "rascunho",
      mensagem: "Rascunho pronto para transmissão via FocusNFE.",
      criado: Date.now() - 900000
    }
  };

  lsSave();
}

function abrirSessao(u, neg, forceDemo = false) {
  sess = { u, neg, info: { razao: "", cnpj: "", tel: "", end: null, local: "" } };
  marcados = {}; procs = {}; mats = {}; clientes = {}; orcs = {}; oss = {}; cobs = {}; nfses = {}; profs = {};
  cfg = cloneCfg(CFG0);
  fiscalCfg = {
    ambiente: "homologacao", protocolo: "html_form", inscricao_municipal: "",
    codigo_municipio: "3550308", item_lista_servico: "14.01", codigo_cnae: "4321500",
    aliquota_iss: 2.0, regime_tributario: "1", endpoint: "/api/focusnfe"
  };

  const saved = lsLoad(u);
  if (saved) {
    if (saved.neg) sess.neg = saved.neg;
    if (saved.info) sess.info = saved.info;
    if (saved.cfg) cfg = normalizarCfg(saved.cfg);
    if (saved.profs) profs = saved.profs;
    if (saved.procs) procs = saved.procs;
    if (saved.mats) mats = saved.mats;
    if (saved.clientes) clientes = saved.clientes;
    if (saved.orcs) orcs = saved.orcs;
    if (saved.oss) oss = saved.oss;
    if (saved.marcados) marcados = saved.marcados;
    if (saved.cobs) cobs = saved.cobs;
    if (saved.nfses) nfses = saved.nfses;
    if (saved.fiscalCfg) fiscalCfg = { ...fiscalCfg, ...saved.fiscalCfg };
  } else if (forceDemo || u === "123") {
    carregarDemoVoltFix();
  }

  if ($("hdrNeg")) {
    $("hdrNeg").textContent = sess.neg;
    $("hdrNeg").hidden = false;
  }
  aplicaCfg();
  if (typeof renderProcs === "function") renderProcs();
  if (typeof renderMats === "function") renderMats();
  if (typeof renderClientes === "function") renderClientes();
  if (typeof renderProfSel === "function") renderProfSel();
  if (typeof renderPfl === "function") renderPfl();
  if (typeof renderOrcs === "function") renderOrcs();
  if (typeof renderFin === "function") renderFin();
  if (typeof renderNfses === "function") renderNfses();
  if (typeof renderDash === "function") renderDash();
}
