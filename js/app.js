/* ================= ROTEAMENTO, PAINEL OPERACIONAL AO VIVO, TEMA E CONFIGURAÇÕES ================= */
const tel = ["vLogin", "vReg", "vReg2", "vHub", "vAg", "vOrc", "vCli", "vProc", "vFin", "vFiscal", "vCfg"];
const navMap = { vHub: "nHub", vAg: "nAg", vOrc: "nOrc", vCli: "nCli", vProc: "nProc", vFin: "nFin", vFiscal: "nFiscal", vCfg: "nCfg" };

let pin = false;
try { pin = localStorage.getItem("vf-pin") === "1"; } catch (e) {}
const larga = () => matchMedia("(min-width:960px)").matches;

function setSide(open) {
  const on = document.body.classList.contains("side-on");
  const abrir = on && !!open;
  document.body.classList.toggle("side-open", abrir);
  $("side").setAttribute("aria-hidden", abrir ? "false" : "true");
  if ($("sideTg")) {
    $("sideTg").textContent = abrir ? "›" : "‹";
    $("sideTg").title = abrir ? "Recolher menu" : "Abrir menu";
  }
  $("scrim").hidden = !(abrir && !(larga() && pin));
}

function aplicaPin() {
  document.body.classList.toggle("side-pin", pin);
  if ($("pinBtn")) {
    $("pinBtn").classList.toggle("on", pin);
    $("pinBtn").title = pin ? "Desafixar menu" : "Fixar menu";
  }
}

function fecharMenu() {
  setSide(false);
}

$("bMenu").onclick = () => setSide(!document.body.classList.contains("side-open"));
$("sideTg").onclick = () => setSide(!document.body.classList.contains("side-open"));
$("scrim").onclick = fecharMenu;
$("pinBtn").onclick = () => {
  pin = !pin;
  try { localStorage.setItem("vf-pin", pin ? "1" : "0"); } catch (e) {}
  aplicaPin();
  setSide(true);
};
window.addEventListener("resize", () => {
  if (!document.body.classList.contains("side-on")) return;
  aplicaPin();
  if (larga() && pin) setSide(true);
  else if (!larga() && document.body.classList.contains("side-open")) {
    $("scrim").hidden = false;
  }
});

function ir(v) {
  tel.forEach(t => { if ($(t)) $(t).hidden = t !== v; });
  window.scrollTo(0, 0);
  const logado = !!sess && !["vLogin", "vReg", "vReg2"].includes(v);
  document.body.classList.toggle("side-on", logado);
  $("bMenu").hidden = !logado;

  if (logado) {
    if ($("bar")) document.documentElement.style.setProperty("--barh", $("bar").offsetHeight + "px");
    aplicaPin();
    setSide(larga() && pin);
  } else {
    setSide(false);
  }

  Object.entries(navMap).forEach(([tv, nid]) => {
    if ($(nid)) $(nid).classList.toggle("on", tv === v);
  });

  if (v === "vHub") renderDash();
  if (v === "vAg") render();
  if (v === "vOrc") renderOrcs();
  if (v === "vCli") renderClientes();
  if (v === "vProc") { renderProcs(); renderMats(); }
  if (v === "vFin") renderFin();
  if (v === "vFiscal") renderNfses();
  if (v === "vCfg") abrirConfiguracoes();
}

$("brandHome").onclick = () => { if (sess) ir("vHub"); };
document.querySelectorAll("[data-back]").forEach(b => b.onclick = () => ir("vHub"));
Object.entries(navMap).forEach(([tv, nid]) => {
  if ($(nid)) $(nid).onclick = () => ir(tv);
});

/* ================= TEMA CLARO / ESCURO ================= */
const mqDark = window.matchMedia("(prefers-color-scheme: dark)");
function aplicaTema() {
  const pref = localStorage.getItem("vf-tema") || "auto";
  const isDark = pref === "dark" || (pref === "auto" && mqDark.matches);
  document.documentElement.classList.toggle("dark", isDark);
  $("bTema").textContent = isDark ? "☀" : "☾";
}
mqDark.addEventListener("change", aplicaTema);
$("bTema").onclick = () => {
  const cur = document.documentElement.classList.contains("dark") ? "light" : "dark";
  localStorage.setItem("vf-tema", cur);
  if ($("cTema")) $("cTema").value = cur;
  aplicaTema();
  if (typeof atualizaResumosCfg === "function") atualizaResumosCfg();
};
$("cTema").onchange = () => {
  localStorage.setItem("vf-tema", $("cTema").value);
  aplicaTema();
  atualizaResumosCfg();
};
aplicaTema();

/* ================= PAINEL OPERACIONAL AO VIVO (DASHBOARD) ================= */
function renderDash() {
  if (!sess) return;
  const hj = hoje.toISOString().slice(0, 10);
  const mesAtual = hj.slice(0, 7);

  const cobsArr = Object.values(cobs);
  const recMes = cobsArr.filter(c => c.status === "pago" && (c.data || "").startsWith(mesAtual)).reduce((s, c) => s + Number(c.valor || 0), 0);
  const aReceber = cobsArr.filter(c => c.status !== "pago").reduce((s, c) => s + Number(c.valor || 0), 0);
  const visitasHoje = Object.entries(marcados)
    .map(([k, m]) => ({ k, ...m }))
    .filter(m => m.data === hj)
    .sort((a, b) => a.hora.localeCompare(b.hora));
  const orcsAbertos = Object.values(orcs).filter(o => o.status === "rascunho" || o.status === "enviado");

  $("dashSub").textContent = "Operação de " + fmtData(hj) + " (" + DIAS[new Date(hj + "T12:00:00").getDay()] + ") · " + Object.keys(profs).length + " técnico(s) ativo(s).";

  $("dashKpis").innerHTML =
    '<div class="kpi"><small>Recebido no Mês</small><b style="color:var(--ok)">' + brl(recMes) + '</b><span>Faturamento liquidado</span></div>' +
    '<div class="kpi"><small>A Receber</small><b style="color:var(--warn)">' + brl(aReceber) + '</b><span>Cobranças em aberto</span></div>' +
    '<div class="kpi"><small>Visitas Hoje</small><b>' + visitasHoje.length + '</b><span>' + visitasHoje.filter(v => v.status === "concluido").length + ' concluída(s)</span></div>' +
    '<div class="kpi"><small>Orçamentos em Aberto</small><b>' + orcsAbertos.length + '</b><span>Aguardando aprovação</span></div>';

  // Alertas Inteligentes
  const semOs = Object.entries(marcados).filter(([k, m]) => m.status === "concluido" && !oss[k]).length;
  const nfErro = Object.values(nfses).filter(n => n.status === "erro").length;
  const alertas = [];
  if (semOs > 0) alertas.push(semOs + " atendimento(s) concluído(s) ainda sem Ordem de Serviço (OS) preenchida.");
  if (nfErro > 0) alertas.push(nfErro + " NFS-e com erro de transmissão pendente de revisão.");
  $("dashAlertas").hidden = alertas.length === 0;
  $("dashAlertas").innerHTML = "<b>Atenção operacional:</b> " + alertas.join(" · ");

  // Roteiro de Visitas do Dia
  const roteiroEl = $("dashRoteiro");
  if (!visitasHoje.length) {
    roteiroEl.innerHTML = '<div class="card">Nenhuma visita agendada para hoje. Use os atalhos acima para agendar um chamado.</div>';
    return;
  }
  roteiroEl.innerHTML = "";
  visitasHoje.forEach(v => {
    const wa = waUrl(v.tel, "Olá " + v.cliente + ", nossa equipe técnica da " + sess.neg + " está confirmada para hoje às " + v.hora + ".");
    const mp = mapsUrl(v.local);
    const c = document.createElement("div");
    c.className = "card pi";
    c.innerHTML =
      "<div><b>" + v.hora + " · " + escapar(v.cliente) + "</b> <span class='tag " + (v.status === "concluido" ? "ok" : "info") + "'>" + (v.status === "concluido" ? "Concluído" : "Agendado") + "</span>" +
      "<small>Técnico: <b>" + escapar(profNome(v.prof)) + "</b> · " + escapar(v.proc || "Visita técnica") + "</small>" +
      (v.local ? "<small>" + escapar(v.local) + "</small>" : "") +
      "</div><div class='row' style='gap:6px'>" +
      (mp ? "<a class='btn-link' href='" + mp + "' target='_blank' rel='noopener'>Mapa</a>" : "") +
      (wa ? "<a class='btn-link' href='" + wa + "' target='_blank' rel='noopener'>WhatsApp</a>" : "") +
      "<button class='s' data-act='os'>OS Técnica</button>" +
      "</div>";
    c.querySelector("[data-act='os']").onclick = () => abrirOS(v.k);
    roteiroEl.appendChild(c);
  });
}

$("qNewOrc").onclick = () => { ir("vOrc"); abrirOrc(); };
$("qNewAg").onclick = () => {
  ir("vAg");
  const p = profList()[0];
  if (p) {
    const d = dEl.value || hoje.toISOString().slice(0, 10);
    const h = horasDia(d, horarioDe(p.id));
    abrirModalNovoAg(p.id, d, h[0] || "08:00");
  }
};
$("qNewCli").onclick = () => { ir("vCli"); abrirCli(); };

/* ================= CONFIGURAÇÕES: NAVEGAÇÃO RÁPIDA, ACORDEÃO E RESUMO DE HORÁRIOS ================= */
function atualizaResumosCfg() {
  if ($("sumEmpresa")) {
    const info = sess?.info || {};
    $("sumEmpresa").textContent = (sess?.neg || "Empresa") + (info.cnpj ? " · CNPJ " + info.cnpj : " · Configure CNPJ e endereço");
  }
  if ($("sumFiscal")) {
    const amb = fiscalCfg.ambiente === "producao" ? "Produção" : "Homologação";
    $("sumFiscal").textContent = `${amb} · LC 116: ${fiscalCfg.item_lista_servico || "—"} · ISS: ${fiscalCfg.aliquota_iss ?? 0}%`;
  }
  if ($("sumEquipe")) {
    const qtd = Object.keys(profs || {}).length;
    $("sumEquipe").textContent = `${qtd} técnico(s) cadastrado(s)`;
  }
  if ($("sumHorario")) {
    const h = normalizarCfg(cfg);
    const ativos = [1, 2, 3, 4, 5, 6, 0].filter(i => h.semanal[i]?.ativo);
    const ds = ativos.map(d => DIAS[d]).join(", ") || "Nenhum dia";
    const primTurnos = ativos.length ? h.semanal[ativos[0]].turnos.map(t => t.ini + "–" + t.fim).join(" e ") : "";
    const nExc = (h.excecoes || []).length;
    $("sumHorario").textContent = `${ds}${primTurnos ? " · " + primTurnos : ""}${nExc ? " · " + nExc + " exceção(ões)" : ""}`;
  }
  if ($("sumAparencia")) {
    const v = $("cTema")?.value || "auto";
    $("sumAparencia").textContent = v === "dark" ? "Modo escuro" : v === "light" ? "Modo claro" : "Automático (seguir o aparelho)";
  }
}

function abrirConfiguracoes() {
  const info = sess?.info || {};
  $("cNeg").value = sess?.neg || "";
  $("cRazao").value = info.razao || "";
  $("cCnpj").value = info.cnpj || "";
  $("cTel").value = info.tel || "";
  escreveLoc("c", info);
  $("cdErr").textContent = "";

  $("fAmb").value = fiscalCfg.ambiente || "homologacao";
  $("fProto").value = fiscalCfg.protocolo || "html_form";
  $("fIm").value = fiscalCfg.inscricao_municipal || "";
  $("fIbge").value = fiscalCfg.codigo_municipio || "";
  $("fItemLc").value = fiscalCfg.item_lista_servico || "";
  $("fCnae").value = fiscalCfg.codigo_cnae || "";
  $("fAliq").value = fiscalCfg.aliquota_iss ?? 2.0;
  $("fRegime").value = fiscalCfg.regime_tributario || "1";
  $("fEndpoint").value = fiscalCfg.endpoint || "/api/focusnfe";
  $("fCfgErr").textContent = "";

  escreveEditor("c", cfg);
  $("cErr").textContent = "";
  $("cTema").value = localStorage.getItem("vf-tema") || "auto";
  $("cpA").value = ""; $("cpN").value = ""; $("cpErr").textContent = "";
  if ($("cfgBusca")) { $("cfgBusca").value = ""; filtraCfg(""); }
  renderPfl();
  atualizaResumosCfg();
}

$("cCnpj").oninput = e => { e.target.value = cnpjFmt(e.target.value); };

$("cdOk").onclick = () => {
  const neg = $("cNeg").value.trim(), cnpj = $("cCnpj").value.trim();
  if (neg.length < 2) { $("cdErr").textContent = "Informe o nome da empresa."; return; }
  if (cnpj && !cnpjOk(cnpj)) { $("cdErr").textContent = "CNPJ inválido."; return; }
  const L = lerLoc("c");
  if (L.erro) { $("cdErr").textContent = L.erro; return; }
  sess.neg = neg;
  sess.info = { razao: $("cRazao").value.trim(), cnpj, tel: $("cTel").value.trim(), end: L.end, local: L.local };
  $("hdrNeg").textContent = neg;
  lsSave();
  $("cdErr").textContent = "Dados da empresa salvos.";
  atualizaResumosCfg();
};

$("fCfgOk").onclick = () => {
  fiscalCfg = {
    ambiente: $("fAmb").value,
    protocolo: $("fProto").value,
    inscricao_municipal: $("fIm").value.trim(),
    codigo_municipio: digitos($("fIbge").value).slice(0, 7),
    item_lista_servico: $("fItemLc").value.trim(),
    codigo_cnae: digitos($("fCnae").value),
    aliquota_iss: parseFloat($("fAliq").value) || 0,
    regime_tributario: $("fRegime").value,
    endpoint: $("fEndpoint").value.trim() || "/api/focusnfe"
  };
  lsSave();
  $("fCfgErr").textContent = "Parâmetros fiscais NFS-e salvos.";
  atualizaResumosCfg();
};

$("cSave").onclick = () => {
  const r = lerEditor("c");
  if (r.erro) { $("cErr").textContent = r.erro; return; }
  cfg = r.c;
  lsSave();
  aplicaCfg();
  $("cErr").textContent = "Horário atualizado.";
  atualizaResumosCfg();
};

$("cpOk").onclick = async () => {
  const a = $("cpA").value, n = $("cpN").value;
  if (sess.u === "123") { $("cpErr").textContent = "Conta de demonstração não permite alterar senha."; return; }
  if (n.length < 6) { $("cpErr").textContent = "A nova senha deve ter ao menos 6 caracteres."; return; }
  const d = await getUser(sess.u);
  if (!d || await hashSenha(a, d.salt) !== d.hash) { $("cpErr").textContent = "Senha atual incorreta."; return; }
  const salt = novoSalt();
  saveLocalUser(sess.u, { ...d, salt, hash: await hashSenha(n, salt) });
  $("cpA").value = ""; $("cpN").value = "";
  $("cpErr").textContent = "Senha alterada com sucesso.";
};

$("bDemoReset").onclick = () => confirma($("bDemoReset"), "Restaurar exemplos demo", () => {
  carregarDemoVoltFix();
  aplicaCfg();
  abrirConfiguracoes();
  $("cpErr").textContent = "Dados de demonstração restaurados.";
});

$("bLogout").onclick = () => {
  sess = null;
  if ($("hdrNeg")) $("hdrNeg").hidden = true;
  ir("vLogin");
};

document.querySelectorAll("[data-cfg-jump]").forEach(btn => {
  btn.onclick = () => {
    const id = btn.dataset.cfgJump;
    const sec = $(id);
    if (!sec) return;
    if (sec.hidden && $("cfgBusca")) { $("cfgBusca").value = ""; filtraCfg(""); }
    sec.open = true;
    document.querySelectorAll(".cfg-pill").forEach(p => p.classList.toggle("on", p === btn));
    sec.scrollIntoView({ behavior: "smooth", block: "start" });
    sec.classList.add("flash");
    setTimeout(() => sec.classList.remove("flash"), 900);
  };
});

$("cfgExpandAll").onclick = () => {
  document.querySelectorAll("#vCfg details.cfg-sec").forEach(d => { if (!d.hidden) d.open = true; });
};
$("cfgCollapseAll").onclick = () => {
  document.querySelectorAll("#vCfg details.cfg-sec").forEach(d => { d.open = false; });
};

function filtraCfg(raw) {
  const q = norm((raw || "").trim());
  let vis = 0;
  document.querySelectorAll("#vCfg details.cfg-sec").forEach(sec => {
    const hay = norm((sec.dataset.keywords || "") + " " + sec.textContent);
    const match = !q || hay.includes(q);
    sec.hidden = !match;
    if (match) { vis++; if (q) sec.open = true; }
  });
  $("cfgBuscaEmpty").hidden = vis > 0;
}
$("cfgBusca").oninput = e => filtraCfg(e.target.value);
