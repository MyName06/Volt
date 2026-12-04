/* ================= FINANCEIRO, COBRANÇAS (MÃO DE OBRA + MATERIAIS) E RELATÓRIOS CSV ================= */
let editCob = null;

function abaFin(t) {
  $("tpFinCob").hidden = t !== "cob";
  $("tpFinRel").hidden = t !== "rel";
  $("tbFinCob").className = t === "cob" ? "p" : "s";
  $("tbFinRel").className = t === "rel" ? "p" : "s";
  if (t === "rel") renderRel();
}
$("tbFinCob").onclick = () => abaFin("cob");
$("tbFinRel").onclick = () => abaFin("rel");

function gerarCobrancaDaVisita(agKey) {
  const m = marcados[agKey];
  if (!m) return;
  const o = oss[agKey];
  const maoObra = o ? (Number(o.maoObra) || 0) : (Number(m.preco) || 0);
  const materiais = o ? calcItens(o.materiais) : 0;
  const existente = cobs[agKey];
  const incluirMat = existente ? existente.incluirMat : (materiais > 0);
  const cli = m.cliId ? clientes[m.cliId] : null;

  cobs[agKey] = {
    id: agKey,
    agKey,
    cliId: m.cliId || "",
    cliente: m.cliente,
    doc: cli?.doc || existente?.doc || "",
    tel: m.tel || cli?.tel || "",
    desc: (m.proc || "Serviço elétrico") + (o?.num ? " (" + o.num + ")" : ""),
    prof: profNome(m.prof),
    data: m.data,
    maoObra,
    materiais,
    incluirMat,
    valor: maoObra + (incluirMat ? materiais : 0),
    forma: existente?.forma || "Pix",
    parcelas: existente?.parcelas || 1,
    status: existente?.status || "aberto",
    criado: existente?.criado || Date.now(),
    pagoEm: existente?.pagoEm || null
  };
}

function renderFin() {
  const q = norm($("finBusca").value.trim()), stF = $("finFiltro").value, l = $("finl");
  const arr = Object.values(cobs)
    .filter(c => (!stF || c.status === stF) && (!q || norm(c.cliente).includes(q) || norm(c.desc).includes(q)))
    .sort((a, b) => (b.criado || 0) - (a.criado || 0));

  const totRec = Object.values(cobs).filter(c => c.status === "pago").reduce((s, c) => s + Number(c.valor || 0), 0);
  const totAb = Object.values(cobs).filter(c => c.status !== "pago").reduce((s, c) => s + Number(c.valor || 0), 0);
  $("finResumo").innerHTML = "Recebido: <b style='color:var(--ok)'>" + brl(totRec) + "</b> · A receber: <b style='color:var(--warn)'>" + brl(totAb) + "</b>";

  l.innerHTML = arr.length ? "" : '<div class="card">Nenhuma cobrança registrada. Toque em “+ Nova cobrança” ou conclua uma visita.</div>';
  arr.forEach(c => {
    const pago = c.status === "pago";
    const card = document.createElement("div");
    card.className = "card pi";
    card.innerHTML =
      "<div><b>" + escapar(c.cliente) + "</b> <span class='tag " + (pago ? "ok" : "warn") + "'>" + (pago ? "Pago" : "Em aberto") + "</span>" +
      "<small>" + escapar(c.desc) + " · " + fmtData(c.data) + (c.prof ? " · Técnico: " + escapar(c.prof) : "") + "</small>" +
      "<small>Total: <b>" + brl(c.valor) + "</b> (M.O.: " + brl(c.maoObra) + (c.incluirMat ? " + Mat.: " + brl(c.materiais) : " · Mat. não somados") + ") · " +
      escapar(c.forma || "Pix") + (c.parcelas > 1 ? " (" + c.parcelas + "x de " + brl(c.valor / c.parcelas) + ")" : "") + "</small></div>" +
      "<div class='row' style='gap:6px'>" +
      "<button class='p' data-act='pag'>" + (pago ? "Marcar em aberto" : "Receber") + "</button>" +
      "<button class='s' data-act='nfse'>Emitir NFS-e</button>" +
      "<button class='s' data-act='ed'>Editar</button>" +
      "<button class='s' data-act='del'>Excluir</button>" +
      "</div>";

    card.querySelector("[data-act='pag']").onclick = () => {
      c.status = pago ? "aberto" : "pago";
      c.pagoEm = pago ? null : Date.now();
      lsSave(); renderFin();
    };
    card.querySelector("[data-act='nfse']").onclick = () => {
      ir("vFiscal");
      if (typeof abrirNfseDaCobranca === "function") abrirNfseDaCobranca(c.id);
    };
    card.querySelector("[data-act='ed']").onclick = () => abrirCob(c.id);
    const bd = card.querySelector("[data-act='del']");
    bd.onclick = () => confirma(bd, "Excluir", () => { delete cobs[c.id]; lsSave(); renderFin(); });
    l.appendChild(card);
  });
}

function atualizaValCob() {
  const mo = parseFloat($("cbMao").value) || 0;
  const mt = parseFloat($("cbMat").value) || 0;
  const inc = $("cbIncMat").checked;
  const tot = mo + (inc ? mt : 0);
  const parc = Math.max(1, parseInt($("cbParc").value, 10) || 1);
  $("cbTotTxt").innerHTML = "Total da cobrança: <b>" + brl(tot) + "</b>" + (parc > 1 ? " (" + parc + "x de " + brl(tot / parc) + ")" : "");
}

function abrirCob(id) {
  editCob = id || null;
  const c = id ? cobs[id] : {};
  $("cbTitle").textContent = id ? "Editar cobrança" : "Nova cobrança";
  $("cbCliSel").innerHTML = '<option value="">— Cliente avulso / digitar abaixo —</option>' +
    cliList().map(x => '<option value="' + x.id + '">' + escapar(x.nome) + '</option>').join("");
  $("cbCliSel").value = c.cliId || "";
  $("cbCli").value = c.cliente || "";
  $("cbDoc").value = c.doc || "";
  $("cbDesc").value = c.desc || "";
  $("cbData").value = c.data || hoje.toISOString().slice(0, 10);
  $("cbMao").value = c.maoObra != null ? c.maoObra : "";
  $("cbMat").value = c.materiais != null ? c.materiais : 0;
  $("cbIncMat").checked = c.incluirMat !== false;
  $("cbForma").value = c.forma || "Pix";
  $("cbParc").value = c.parcelas || 1;
  $("cbStatus").value = c.status || "aberto";
  atualizaValCob();
  $("cbErr").textContent = "";
  $("dlgCob").showModal();
}

$("cbCliSel").onchange = e => {
  const x = clientes[e.target.value];
  if (x) { $("cbCli").value = x.nome; $("cbDoc").value = x.doc || ""; }
};
["cbMao", "cbMat", "cbParc"].forEach(i => $(i).oninput = atualizaValCob);
$("cbIncMat").onchange = atualizaValCob;
$("bNewCob").onclick = () => abrirCob();
$("cbClose").onclick = () => $("dlgCob").close();
$("finBusca").oninput = renderFin;
$("finFiltro").onchange = renderFin;

$("cbOk").onclick = () => {
  const cliente = $("cbCli").value.trim(), desc = $("cbDesc").value.trim();
  if (!cliente) { $("cbErr").textContent = "Informe o cliente."; return; }
  if (!desc) { $("cbErr").textContent = "Informe a descrição da cobrança."; return; }
  const maoObra = parseFloat($("cbMao").value) || 0;
  const materiais = parseFloat($("cbMat").value) || 0;
  const incluirMat = $("cbIncMat").checked;
  const valor = maoObra + (incluirMat ? materiais : 0);
  if (valor <= 0) { $("cbErr").textContent = "O valor total deve ser maior que zero."; return; }

  const id = editCob || "cob" + Date.now();
  const prev = editCob ? cobs[editCob] : {};
  cobs[id] = {
    ...prev,
    id,
    cliId: $("cbCliSel").value || "",
    cliente,
    doc: $("cbDoc").value.trim(),
    desc,
    data: $("cbData").value || hoje.toISOString().slice(0, 10),
    maoObra,
    materiais,
    incluirMat,
    valor,
    forma: $("cbForma").value,
    parcelas: Math.max(1, parseInt($("cbParc").value, 10) || 1),
    status: $("cbStatus").value,
    criado: prev.criado || Date.now(),
    pagoEm: $("cbStatus").value === "pago" ? (prev.pagoEm || Date.now()) : null
  };
  lsSave(); renderFin(); $("dlgCob").close();
};

function renderRel() {
  const all = Object.values(cobs);
  const pagos = all.filter(c => c.status === "pago");
  const abertos = all.filter(c => c.status !== "pago");
  const totMao = pagos.reduce((s, c) => s + Number(c.maoObra || 0), 0);
  const totMat = pagos.reduce((s, c) => s + (c.incluirMat ? Number(c.materiais || 0) : 0), 0);

  const porTec = {};
  pagos.forEach(c => {
    const t = c.prof || "Não atribuído";
    porTec[t] = (porTec[t] || 0) + Number(c.valor || 0);
  });

  $("relBody").innerHTML =
    '<div class="kpi-grid">' +
      '<div class="kpi"><small>Total Recebido</small><b>' + brl(totMao + totMat) + '</b><span>' + pagos.length + ' lançamento(s) liquidado(s)</span></div>' +
      '<div class="kpi"><small>Receita Mão de Obra</small><b>' + brl(totMao) + '</b><span>Base tributável NFS-e</span></div>' +
      '<div class="kpi"><small>Repasse Materiais</small><b>' + brl(totMat) + '</b><span>Peças/componentes cobrados</span></div>' +
      '<div class="kpi"><small>Saldo a Receber</small><b>' + brl(abertos.reduce((s, c) => s + Number(c.valor || 0), 0)) + '</b><span>' + abertos.length + ' cobrança(s) pendente(s)</span></div>' +
    '</div>' +
    '<div class="card"><b>Faturamento por Técnico</b>' +
      (Object.keys(porTec).length
        ? Object.entries(porTec).sort((a, b) => b[1] - a[1]).map(([t, v]) => '<div class="pi" style="padding:6px 0;border-bottom:1px solid var(--bd)"><span>' + escapar(t) + '</span><b>' + brl(v) + '</b></div>').join("")
        : '<div class="note">Nenhum faturamento liquidado ainda.</div>') +
    '</div>';
}

$("bExpCsv").onclick = () => {
  const sep = ";";
  const hdr = ["Data", "Cliente", "CPF_CNPJ", "Descricao", "Tecnico", "Mao_de_Obra", "Materiais_Incluidos", "Total", "Forma", "Parcelas", "Status"];
  const rows = Object.values(cobs).map(c => [
    fmtData(c.data),
    '"' + String(c.cliente || "").replace(/"/g, '""') + '"',
    '"' + String(c.doc || "") + '"',
    '"' + String(c.desc || "").replace(/"/g, '""') + '"',
    '"' + String(c.prof || "") + '"',
    Number(c.maoObra || 0).toFixed(2).replace(".", ","),
    (c.incluirMat ? Number(c.materiais || 0) : 0).toFixed(2).replace(".", ","),
    Number(c.valor || 0).toFixed(2).replace(".", ","),
    c.forma || "Pix",
    c.parcelas || 1,
    c.status === "pago" ? "Pago" : "Em aberto"
  ].join(sep));
  const csv = "\uFEFF" + [hdr.join(sep), ...rows].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "voltfix-financeiro-" + hoje.toISOString().slice(0, 10) + ".csv";
  a.click();
};
