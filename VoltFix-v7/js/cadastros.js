/* ================= CLIENTES, EQUIPE TÉCNICA E CATÁLOGO UNIFICADO (SERVIÇOS & MATERIAIS) ================= */
let editCli = null, editSrv = null, editMat = null;

const procList = () => Object.entries(procs).map(([id, p]) => ({ id, ...p })).sort((a, b) => (a.nome || "").localeCompare(b.nome || "", "pt-BR"));
const matList = () => Object.entries(mats).map(([id, m]) => ({ id, ...m })).sort((a, b) => (a.nome || "").localeCompare(b.nome || "", "pt-BR"));
const profList = () => Object.entries(profs).map(([id, p]) => ({ id, ...p })).sort((a, b) => (a.nome || "").localeCompare(b.nome || "", "pt-BR"));
const cliList = () => Object.entries(clientes).map(([id, c]) => ({ id, ...c })).sort((a, b) => (a.nome || "").localeCompare(b.nome || "", "pt-BR"));

const profNome = id => (profs[id] || {}).nome || id;
const nomeProf = id => {
  const p = profs[id];
  if (!p) return id;
  return p.nome + (p.cargo ? " – " + p.cargo : "");
};

const cpfFmt = s => digitos(s).slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
function cpfOk(s) {
  const d = digitos(s);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (const n of [9, 10]) {
    let t = 0;
    for (let i = 0; i < n; i++) t += +d[i] * (n + 1 - i);
    if ((t * 10 % 11) % 10 !== +d[n]) return false;
  }
  return true;
}

const cnpjFmt = s => digitos(s).slice(0, 14)
  .replace(/^(\d{2})(\d)/, "$1.$2")
  .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
  .replace(/\.(\d{3})(\d)/, ".$1/$2")
  .replace(/(\d{4})(\d)/, "$1-$2");
function cnpjOk(s) {
  const d = digitos(s);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const calc = (base, pesos) => {
    let soma = 0;
    for (let i = 0; i < pesos.length; i++) soma += +base[i] * pesos[i];
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return +d[12] === calc(d.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) &&
         +d[13] === calc(d.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
}

const waUrl = (tel, msg) => {
  const d = digitos(tel);
  if (d.length < 8) return "";
  const full = d.length <= 11 ? "55" + d : d;
  return "https://wa.me/" + full + (msg ? "?text=" + encodeURIComponent(msg) : "");
};
const mapsUrl = end => end ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(end) : "";

// ---- Catálogo Unificado: Serviços & Materiais/Kits ----
function abaCat(t) {
  $("tpCatSrv").hidden = t !== "srv";
  $("tpCatMat").hidden = t !== "mat";
  $("tbCatSrv").className = t === "srv" ? "p" : "s";
  $("tbCatMat").className = t === "mat" ? "p" : "s";
}
$("tbCatSrv").onclick = () => abaCat("srv");
$("tbCatMat").onclick = () => abaCat("mat");

function renderProcs() {
  const l = $("plist"), arr = procList();
  l.innerHTML = arr.length ? "" : '<div class="card">Nenhum serviço cadastrado. Toque em “+ Novo serviço”.</div>';
  arr.forEach(p => {
    const c = document.createElement("div");
    c.className = "card pi";
    c.innerHTML =
      "<div><b>" + (corOk(p.cor) ? '<i class="dot" style="--c:' + p.cor + '"></i>' : "") + escapar(p.nome) + "</b>" +
      "<small>" + escapar(p.cat || "Geral") + " · Duração est.: " + fmtDur(p.dur) + " · Mão de obra: <b>" + brl(p.preco) + "</b></small>" +
      (p.desc ? "<small>" + escapar(p.desc) + "</small>" : "") +
      "</div><div class='row' style='gap:6px'><button class='s'>Editar</button><button class='s'>Excluir</button></div>";
    const [be, bd] = c.querySelectorAll("button");
    be.onclick = () => abrirSrv(p.id);
    bd.onclick = () => confirma(bd, "Excluir", () => { delete procs[p.id]; lsSave(); renderProcs(); });
    l.appendChild(c);
  });
}

function abrirSrv(id) {
  editSrv = id || null;
  const p = id ? procs[id] : {};
  $("d3title").textContent = id ? "Editar serviço" : "Novo serviço";
  $("fNome").value = p.nome || "";
  $("fCat").value = p.cat || "";
  $("fDur").value = p.dur ? p.dur / 60 : 1;
  $("fPreco").value = p.preco != null ? p.preco : "";
  $("fCor").value = corOk(p.cor) || PALETA[procList().length % PALETA.length];
  $("fDesc").value = p.desc || "";
  $("d3err").textContent = "";
  $("dlg3").showModal();
}
$("bNewProc").onclick = () => abrirSrv();
$("d3close").onclick = () => $("dlg3").close();
$("d3ok").onclick = () => {
  const nome = $("fNome").value.trim(), horas = parseFloat($("fDur").value), preco = parseFloat($("fPreco").value), dur = Math.round(horas * 2) * 30;
  if (!nome) { $("d3err").textContent = "Informe o nome do serviço."; return; }
  if (!(horas >= 0.5)) { $("d3err").textContent = "Duração mínima de 0,5 hora."; return; }
  if (!(preco >= 0)) { $("d3err").textContent = "Informe o valor da mão de obra."; return; }
  const id = editSrv || "s" + Date.now();
  procs[id] = { nome, cat: $("fCat").value.trim(), dur, preco: Math.round(preco * 100) / 100, cor: $("fCor").value, desc: $("fDesc").value.trim() };
  lsSave(); renderProcs(); $("dlg3").close();
};

function renderMats() {
  const l = $("mlist"), arr = matList();
  l.innerHTML = arr.length ? "" : '<div class="card">Nenhum material ou kit cadastrado. Toque em “+ Novo material / kit”.</div>';
  arr.forEach(m => {
    const c = document.createElement("div");
    c.className = "card pi";
    c.innerHTML =
      "<div><b>" + escapar(m.nome) + "</b>" +
      "<small>Unidade: " + escapar(m.un || "un") + " · Preço unitário: <b>" + brl(m.preco) + "</b></small></div>" +
      "<div class='row' style='gap:6px'><button class='s'>Editar</button><button class='s'>Excluir</button></div>";
    const [be, bd] = c.querySelectorAll("button");
    be.onclick = () => abrirMat(m.id);
    bd.onclick = () => confirma(bd, "Excluir", () => { delete mats[m.id]; lsSave(); renderMats(); });
    l.appendChild(c);
  });
}

function abrirMat(id) {
  editMat = id || null;
  const m = id ? mats[id] : {};
  $("mTitle").textContent = id ? "Editar material / kit" : "Novo material / kit";
  $("mNome").value = m.nome || "";
  $("mUn").value = m.un || "un";
  $("mPreco").value = m.preco != null ? m.preco : "";
  $("mErr").textContent = "";
  $("dlgMat").showModal();
}
$("bNewMat").onclick = () => abrirMat();
$("mClose").onclick = () => $("dlgMat").close();
$("mOk").onclick = () => {
  const nome = $("mNome").value.trim(), preco = parseFloat($("mPreco").value);
  if (!nome) { $("mErr").textContent = "Informe a descrição do material ou kit."; return; }
  if (!(preco >= 0)) { $("mErr").textContent = "Informe o preço unitário."; return; }
  const id = editMat || "m" + Date.now();
  mats[id] = { nome, un: $("mUn").value.trim() || "un", preco: Math.round(preco * 100) / 100 };
  lsSave(); renderMats(); $("dlgMat").close();
};

// ---- Clientes ----
function renderClientes() {
  const q = norm($("cbusca").value.trim()), l = $("clil");
  const arr = cliList().filter(c => !q || norm(c.nome).includes(q) || norm(c.contato).includes(q) || digitos(c.doc).includes(digitos(q)) || norm(c.local).includes(q));
  l.innerHTML = arr.length ? "" : '<div class="card">Nenhum cliente encontrado. Toque em “+ Novo cliente”.</div>';
  arr.forEach(c => {
    const qtdVis = Object.values(marcados).filter(a => a.cliId === c.id).length;
    const qtdOrc = Object.values(orcs).filter(o => o.cliId === c.id).length;
    const wa = waUrl(c.tel, "Olá " + (c.contato || c.nome) + ", aqui é da " + (sess?.neg || "VoltFix") + ".");
    const mp = mapsUrl(c.local);
    const el = document.createElement("div");
    el.className = "card pi";
    el.innerHTML =
      "<div><b>" + escapar(c.nome) + "</b> <span class='tag mu'>" + escapar(c.tipo || "PF") + "</span>" +
      "<small>" + (c.doc ? escapar(c.doc) + " · " : "") + (c.contato ? "Contato: " + escapar(c.contato) + " · " : "") + (c.tel ? escapar(c.tel) : "") + "</small>" +
      (c.local ? "<small>" + escapar(c.local) + "</small>" : "") +
      "<small>" + qtdVis + " visita(s) · " + qtdOrc + " orçamento(s)</small>" +
      "</div>" +
      "<div class='row' style='gap:6px'>" +
      (wa ? "<a class='btn-link' href='" + wa + "' target='_blank' rel='noopener'>WhatsApp</a>" : "") +
      (mp ? "<a class='btn-link' href='" + mp + "' target='_blank' rel='noopener'>Mapa</a>" : "") +
      "<button class='s' data-act='orc'>+ Orçamento</button>" +
      "<button class='s' data-act='ed'>Editar</button>" +
      "<button class='s' data-act='del'>Excluir</button>" +
      "</div>";
    el.querySelector("[data-act='orc']").onclick = () => { ir("vOrc"); abrirOrc(null, c.id); };
    el.querySelector("[data-act='ed']").onclick = () => abrirCli(c.id);
    const bd = el.querySelector("[data-act='del']");
    bd.onclick = () => confirma(bd, "Excluir", () => { delete clientes[c.id]; lsSave(); renderClientes(); });
    l.appendChild(el);
  });
}

montaLoc("cl");
$("clTipo").onchange = () => {
  const pj = $("clTipo").value === "PJ";
  $("clDocLbl").textContent = pj ? "CNPJ" : "CPF";
  $("clDoc").placeholder = pj ? "00.000.000/0000-00" : "000.000.000-00";
  $("clDoc").value = pj ? cnpjFmt($("clDoc").value) : cpfFmt($("clDoc").value);
};
$("clDoc").oninput = e => {
  e.target.value = $("clTipo").value === "PJ" ? cnpjFmt(e.target.value) : cpfFmt(e.target.value);
};

function abrirCli(id) {
  editCli = id || null;
  const c = id ? clientes[id] : {};
  $("clTitle").textContent = id ? "Editar cliente" : "Novo cliente";
  $("clTipo").value = c.tipo || "PF";
  $("clTipo").onchange();
  $("clNome").value = c.nome || "";
  $("clDoc").value = c.doc || "";
  $("clCont").value = c.contato || "";
  $("clTel").value = c.tel || "";
  $("clEmail").value = c.email || "";
  $("clObs").value = c.obs || "";
  escreveLoc("cl", c);
  $("clErr").textContent = "";
  $("dlgCli").showModal();
}
$("bNewCli").onclick = () => abrirCli();
$("clClose").onclick = () => $("dlgCli").close();
$("cbusca").oninput = renderClientes;

$("clOk").onclick = () => {
  const tipo = $("clTipo").value, nome = $("clNome").value.trim(), doc = $("clDoc").value.trim(), tel = $("clTel").value.trim();
  const E = m => { $("clErr").textContent = m; };
  if (nome.length < 2) return E("Informe o nome ou razão social do cliente.");
  if (doc) {
    if (tipo === "PJ" && !cnpjOk(doc)) return E("CNPJ inválido.");
    if (tipo === "PF" && !cpfOk(doc)) return E("CPF inválido.");
  }
  const L = lerLoc("cl");
  if (L.erro) return E(L.erro);
  const id = editCli || "cli" + Date.now();
  clientes[id] = {
    tipo, nome, doc, contato: $("clCont").value.trim(), tel,
    email: $("clEmail").value.trim(), obs: $("clObs").value.trim(),
    end: L.end, local: L.local
  };
  lsSave(); renderClientes(); $("dlgCli").close();
};

// ---- Equipe Técnica & Horário Individual ----
function horarioDe(id) {
  const p = profs[id];
  if (p && !p.usaEmpresa && p.horario) return normalizarCfg(p.horario);
  return normalizarCfg(cfg);
}
function renderProfSel() {
  const s = $("prof"), cur = s.value, arr = profList();
  s.innerHTML = arr.map(p => '<option value="' + p.id + '">' + escapar(p.nome + (p.cargo ? " – " + p.cargo : "")) + "</option>").join("");
  if (arr.some(p => p.id === cur)) s.value = cur;
  if (typeof render === "function") render();
}
function resumoHor(p) {
  if (p.usaEmpresa || !p.horario) return "Horário da empresa";
  const h = normalizarCfg(p.horario);
  const ativos = [1, 2, 3, 4, 5, 6, 0].filter(i => h.semanal[i]?.ativo);
  if (!ativos.length) return "Sem dias ativos";
  const prim = h.semanal[ativos[0]].turnos.map(t => t.ini + "–" + t.fim).join(" / ");
  return ativos.map(i => DIAS[i]).join(", ") + " · " + prim;
}

function renderPfl() {
  const l = $("pfl"), arr = profList();
  l.innerHTML = arr.length ? "" : '<div class="note">Nenhum técnico cadastrado.</div>';
  arr.forEach(p => {
    const c = document.createElement("div");
    c.className = "card pi"; c.style.margin = "0 0 8px";
    c.innerHTML =
      "<div><b>" + escapar(p.nome) + "</b>" + (p.crea ? " <span class='tag'>" + escapar(p.crea) + "</span>" : "") +
      "<small>" + escapar(p.cargo || "Técnico") + (p.tel ? " · " + escapar(p.tel) : "") + " · " + escapar(resumoHor(p)) + "</small></div>" +
      "<div class='row' style='gap:6px'><button class='s'>Editar</button><button class='s'>Excluir</button></div>";
    const [be, bd] = c.querySelectorAll("button");
    be.onclick = () => abrirPf(p.id);
    bd.onclick = () => confirma(bd, "Excluir", () => { delete profs[p.id]; lsSave(); renderProfSel(); renderPfl(); if (typeof atualizaResumosCfg === "function") atualizaResumosCfg(); });
    l.appendChild(c);
  });
}

function abrirPf(id) {
  editPf = id || null;
  const p = id ? profs[id] : {}, usa = !id || p.usaEmpresa !== false;
  $("pfTitle").textContent = id ? "Editar técnico" : "Novo técnico";
  $("pfN").value = p.nome || "";
  $("pfC").value = p.cargo || "";
  $("pfCrea").value = p.crea || "";
  $("pfTel").value = p.tel || "";
  escreveEditor("pf", p.horario || cloneCfg(cfg));
  $("pfUsa").checked = usa;
  $("pfEd").hidden = usa;
  $("pfErr").textContent = "";
  $("dlgPf").showModal();
}
$("bNewPf").onclick = () => abrirPf();
$("pfClose").onclick = () => $("dlgPf").close();
$("pfUsa").onchange = () => { $("pfEd").hidden = $("pfUsa").checked; };
$("pfOk").onclick = () => {
  const nome = $("pfN").value.trim(), cargo = $("pfC").value.trim(), usa = $("pfUsa").checked;
  if (!nome) { $("pfErr").textContent = "Informe o nome do técnico."; return; }
  const dado = { nome, cargo: cargo || "Técnico Eletricista", crea: $("pfCrea").value.trim(), tel: $("pfTel").value.trim(), usaEmpresa: usa };
  if (!usa) {
    const r = lerEditor("pf");
    if (r.erro) { $("pfErr").textContent = r.erro; return; }
    dado.horario = r.c;
  }
  const id = editPf || "tec" + Date.now();
  profs[id] = dado;
  lsSave(); renderProfSel(); renderPfl();
  if (typeof atualizaResumosCfg === "function") atualizaResumosCfg();
  $("dlgPf").close();
};
