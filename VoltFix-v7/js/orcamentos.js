/* ================= ORÇAMENTOS (MÃO DE OBRA + MATERIAIS, DUPLICAÇÃO, WHATSAPP & A4) ================= */
let editOrc = null, curOrcPrint = null;

const calcItens = arr => (arr || []).reduce((s, it) => s + (Number(it.qtd) || 0) * (Number(it.unit) || 0), 0);
const orcTotal = o => calcItens(o.itensMao) + calcItens(o.itensMat);

const STATUS_ORC = {
  rascunho: { lbl: "Rascunho", cls: "mu" },
  enviado: { lbl: "Enviado", cls: "info" },
  aprovado: { lbl: "Aprovado", cls: "ok" },
  recusado: { lbl: "Recusado", cls: "err" }
};

function resumoWhatsAppOrc(o) {
  const totMao = calcItens(o.itensMao);
  const totMat = calcItens(o.itensMat);
  const tot = totMao + totMat;
  const linhas = [
    `*ORÇAMENTO ${o.num || ""} — ${sess?.neg || "VoltFix"}*`,
    `Cliente: ${o.cliente}`,
    o.titulo ? `Escopo: ${o.titulo}` : "",
    "",
    "*Serviços / Mão de Obra:*"
  ];
  (o.itensMao || []).forEach(i => linhas.push(`• ${i.qtd}x ${i.desc} (${brl(i.qtd * i.unit)})`));
  if ((o.itensMat || []).length) {
    linhas.push("", "*Materiais / Componentes:*");
    o.itensMat.forEach(i => linhas.push(`• ${i.qtd}x ${i.desc} (${brl(i.qtd * i.unit)})`));
  }
  linhas.push(
    "",
    `Mão de obra: ${brl(totMao)}`,
    totMat > 0 ? `Materiais: ${brl(totMat)}` : "",
    `*Total Geral: ${brl(tot)}*`,
    o.prazo ? `Prazo de execução: ${o.prazo}` : "",
    o.validade ? `Validade da proposta: ${o.validade} dias` : ""
  );
  return linhas.filter((x, idx, arr) => !(x === "" && arr[idx - 1] === "")).join("\n");
}

function renderOrcs() {
  const q = norm($("orcBusca").value.trim()), stF = $("orcFiltroSt").value, l = $("orcl");
  const arr = Object.entries(orcs)
    .map(([id, o]) => ({ id, ...o }))
    .filter(o => (!stF || o.status === stF) && (!q || norm(o.num).includes(q) || norm(o.cliente).includes(q) || norm(o.titulo).includes(q)))
    .sort((a, b) => (b.criado || 0) - (a.criado || 0));

  l.innerHTML = arr.length ? "" : '<div class="card">Nenhum orçamento encontrado. Toque em “+ Novo orçamento”.</div>';
  arr.forEach(o => {
    const tot = orcTotal(o);
    const st = STATUS_ORC[o.status] || STATUS_ORC.rascunho;
    const msg = resumoWhatsAppOrc(o);
    const wa = waUrl(o.tel, msg);
    const card = document.createElement("div");
    card.className = "card pi";
    card.innerHTML =
      "<div><b>" + escapar(o.num || o.id) + " · " + escapar(o.cliente) + "</b> <span class='tag " + st.cls + "'>" + st.lbl + "</span>" +
      "<small>" + escapar(o.titulo || "Serviços elétricos e manutenção") + " · Total: <b>" + brl(tot) + "</b> (M.O.: " + brl(calcItens(o.itensMao)) + " · Mat.: " + brl(calcItens(o.itensMat)) + ")</small>" +
      "<small>Prazo: " + escapar(o.prazo || "A combinar") + " · Validade: " + (o.validade || 15) + " dias</small></div>" +
      "<div class='row' style='gap:6px'>" +
      (wa ? "<a class='btn-link' href='" + wa + "' target='_blank' rel='noopener'>WhatsApp</a>" : "<button class='s' data-act='cp'>Copiar resumo</button>") +
      "<button class='s' data-act='pr'>Imprimir A4</button>" +
      "<button class='s' data-act='ag'>Agendar visita</button>" +
      "<button class='s' data-act='dup'>Duplicar</button>" +
      "<button class='s' data-act='ed'>Editar</button>" +
      "<button class='s' data-act='del'>Excluir</button>" +
      "</div>";

    const bCp = card.querySelector("[data-act='cp']");
    if (bCp) bCp.onclick = () => { navigator.clipboard?.writeText(msg); bCp.textContent = "Copiado!"; setTimeout(() => bCp.textContent = "Copiar resumo", 2000); };
    card.querySelector("[data-act='pr']").onclick = () => imprimirOrc(o.id);
    card.querySelector("[data-act='ag']").onclick = () => {
      o.status = "aprovado";
      lsSave(); renderOrcs();
      ir("vAg");
      abrirAgendamentoDoOrc(o.id);
    };
    card.querySelector("[data-act='dup']").onclick = () => {
      const nid = "ORC" + Math.floor(100 + Math.random() * 900) + String(Date.now()).slice(-2);
      const copia = JSON.parse(JSON.stringify(o));
      delete copia.id;
      copia.num = "ORC-" + String(Object.keys(orcs).length + 101);
      copia.status = "rascunho";
      copia.criado = Date.now();
      orcs[nid] = copia;
      lsSave(); renderOrcs();
    };
    card.querySelector("[data-act='ed']").onclick = () => abrirOrc(o.id);
    const bd = card.querySelector("[data-act='del']");
    bd.onclick = () => confirma(bd, "Excluir", () => { delete orcs[o.id]; lsSave(); renderOrcs(); });
    l.appendChild(card);
  });
}

function addItemRow(wrap, item = { desc: "", qtd: 1, unit: 0 }, onChange) {
  const row = document.createElement("div");
  row.className = "item-row";
  row.innerHTML =
    '<input type="text" placeholder="Descrição do item" value="' + aE(item.desc || "") + '">' +
    '<input type="number" step="0.5" min="0.1" placeholder="Qtd" value="' + (item.qtd ?? 1) + '">' +
    '<input type="number" step="0.01" min="0" placeholder="Valor unit." value="' + (item.unit ?? 0) + '">' +
    '<button type="button" class="s" style="padding:7px 10px" title="Remover">×</button>';
  const [inD, inQ, inU, bDel] = row.children;
  [inD, inQ, inU].forEach(el => el.oninput = onChange);
  bDel.onclick = () => { row.remove(); onChange(); };
  wrap.appendChild(row);
}

function lerRows(wrap) {
  return [...wrap.querySelectorAll(".item-row")].map(r => {
    const [d, q, u] = r.querySelectorAll("input");
    return { desc: d.value.trim(), qtd: parseFloat(q.value) || 0, unit: parseFloat(u.value) || 0 };
  }).filter(x => x.desc && x.qtd > 0);
}

function atualizaTotaisOrc() {
  const m = calcItens(lerRows($("oWrapMao")));
  const p = calcItens(lerRows($("oWrapMat")));
  $("oTotRes").innerHTML = "Mão de obra: <b>" + brl(m) + "</b> · Materiais: <b>" + brl(p) + "</b> · Total: <b>" + brl(m + p) + "</b>";
}

function preencherSelectsCatalogoOrc() {
  $("oSelSrv").innerHTML = '<option value="">+ Inserir serviço do catálogo…</option>' +
    procList().map(p => '<option value="' + p.id + '">' + escapar(p.nome) + ' (' + brl(p.preco) + ')</option>').join("");
  $("oSelMat").innerHTML = '<option value="">+ Inserir material/kit do catálogo…</option>' +
    matList().map(m => '<option value="' + m.id + '">' + escapar(m.nome) + ' (' + brl(m.preco) + '/' + escapar(m.un || "un") + ')</option>').join("");
}

$("oSelSrv").onchange = e => {
  const p = procs[e.target.value];
  if (p) { addItemRow($("oWrapMao"), { desc: p.nome, qtd: 1, unit: p.preco }, atualizaTotaisOrc); atualizaTotaisOrc(); }
  e.target.value = "";
};
$("oSelMat").onchange = e => {
  const m = mats[e.target.value];
  if (m) { addItemRow($("oWrapMat"), { desc: m.nome, qtd: 1, unit: m.preco }, atualizaTotaisOrc); atualizaTotaisOrc(); }
  e.target.value = "";
};
$("oAddMao").onclick = () => { addItemRow($("oWrapMao"), { desc: "", qtd: 1, unit: 0 }, atualizaTotaisOrc); atualizaTotaisOrc(); };
$("oAddMat").onclick = () => { addItemRow($("oWrapMat"), { desc: "", qtd: 1, unit: 0 }, atualizaTotaisOrc); atualizaTotaisOrc(); };

function abrirOrc(id, preCliId) {
  editOrc = id || null;
  const o = id ? orcs[id] : {};
  $("oTitle").textContent = id ? "Editar orçamento " + (o.num || "") : "Novo orçamento";
  $("oCliSel").innerHTML = '<option value="">— Cliente avulso / digitar abaixo —</option>' +
    cliList().map(c => '<option value="' + c.id + '">' + escapar(c.nome) + '</option>').join("");
  preencherSelectsCatalogoOrc();

  const cid = o.cliId || preCliId || "";
  $("oCliSel").value = cid;
  if (cid && clientes[cid] && !id) {
    const c = clientes[cid];
    $("oCliNome").value = c.nome;
    $("oCliDoc").value = c.doc || "";
    $("oCliTel").value = c.tel || "";
    $("oCliLocal").value = c.local || "";
  } else {
    $("oCliNome").value = o.cliente || "";
    $("oCliDoc").value = o.doc || "";
    $("oCliTel").value = o.tel || "";
    $("oCliLocal").value = o.local || "";
  }

  $("oTitulo").value = o.titulo || "";
  $("oStatus").value = o.status || "rascunho";
  $("oPrazo").value = o.prazo || "1 dia útil";
  $("oVal").value = o.validade || 15;
  $("oObs").value = o.obs || "";

  $("oWrapMao").innerHTML = "";
  $("oWrapMat").innerHTML = "";
  (o.itensMao && o.itensMao.length ? o.itensMao : [{ desc: "", qtd: 1, unit: 0 }]).forEach(it => addItemRow($("oWrapMao"), it, atualizaTotaisOrc));
  (o.itensMat || []).forEach(it => addItemRow($("oWrapMat"), it, atualizaTotaisOrc));
  atualizaTotaisOrc();
  $("oErr").textContent = "";
  $("dlgOrc").showModal();
}

$("oCliSel").onchange = e => {
  const c = clientes[e.target.value];
  if (c) {
    $("oCliNome").value = c.nome;
    $("oCliDoc").value = c.doc || "";
    $("oCliTel").value = c.tel || "";
    $("oCliLocal").value = c.local || "";
  }
};

$("bNewOrc").onclick = () => abrirOrc();
$("oClose").onclick = () => $("dlgOrc").close();
$("orcBusca").oninput = renderOrcs;
$("orcFiltroSt").onchange = renderOrcs;

$("oOk").onclick = () => {
  const cliente = $("oCliNome").value.trim();
  if (!cliente) { $("oErr").textContent = "Informe o nome do cliente."; return; }
  const itensMao = lerRows($("oWrapMao"));
  const itensMat = lerRows($("oWrapMat"));
  if (!itensMao.length && !itensMat.length) { $("oErr").textContent = "Adicione ao menos um serviço ou material."; return; }

  const id = editOrc || "ORC" + Date.now();
  const num = editOrc && orcs[editOrc]?.num ? orcs[editOrc].num : "ORC-" + String(Object.keys(orcs).length + 101);
  orcs[id] = {
    num,
    cliId: $("oCliSel").value || "",
    cliente,
    doc: $("oCliDoc").value.trim(),
    tel: $("oCliTel").value.trim(),
    local: $("oCliLocal").value.trim(),
    titulo: $("oTitulo").value.trim() || "Serviços Elétricos e Manutenção",
    status: $("oStatus").value,
    prazo: $("oPrazo").value.trim(),
    validade: parseInt($("oVal").value, 10) || 15,
    itensMao,
    itensMat,
    obs: $("oObs").value.trim(),
    criado: editOrc && orcs[editOrc]?.criado ? orcs[editOrc].criado : Date.now()
  };
  lsSave(); renderOrcs(); $("dlgOrc").close();
};

function imprimirOrc(id) {
  const o = orcs[id];
  if (!o) return;
  curOrcPrint = id;
  const info = sess?.info || {};
  const totMao = calcItens(o.itensMao), totMat = calcItens(o.itensMat);
  $("orcPrintBody").innerHTML =
    '<div class="a4-sheet">' +
      '<div class="a4-hd">' +
        '<div><b style="font-size:18px">' + escapar(sess?.neg || "VoltFix") + '</b>' +
        '<div style="font-size:12.5px;color:#475569">' +
          (info.cnpj ? "CNPJ: " + escapar(info.cnpj) + " · " : "") + (info.tel ? "Tel: " + escapar(info.tel) : "") +
          (info.local ? "<br>" + escapar(info.local) : "") +
        '</div></div>' +
        '<div style="text-align:right"><b>ORÇAMENTO ' + escapar(o.num || "") + '</b><div style="font-size:12.5px;color:#475569">Emissão: ' + new Date(o.criado || Date.now()).toLocaleDateString("pt-BR") + '<br>Validade: ' + (o.validade || 15) + ' dias</div></div>' +
      '</div>' +
      '<div style="margin-bottom:10px;font-size:13.5px"><b>Cliente:</b> ' + escapar(o.cliente) + (o.doc ? " (" + escapar(o.doc) + ")" : "") +
        (o.tel ? " · <b>Tel:</b> " + escapar(o.tel) : "") +
        (o.local ? "<br><b>Endereço da obra/serviço:</b> " + escapar(o.local) : "") +
        "<br><b>Escopo:</b> " + escapar(o.titulo) + " · <b>Prazo estimado:</b> " + escapar(o.prazo || "A combinar") +
      '</div>' +
      '<table class="a4-tbl"><thead><tr><th>Descrição (Serviços / Mão de Obra)</th><th style="width:65px">Qtd</th><th style="width:110px">Unitário</th><th style="width:110px">Subtotal</th></tr></thead><tbody>' +
        (o.itensMao || []).map(i => '<tr><td>' + escapar(i.desc) + '</td><td>' + i.qtd + '</td><td>' + brl(i.unit) + '</td><td>' + brl(i.qtd * i.unit) + '</td></tr>').join("") +
      '</tbody></table>' +
      ((o.itensMat || []).length ?
        '<table class="a4-tbl"><thead><tr><th>Materiais / Componentes</th><th style="width:65px">Qtd</th><th style="width:110px">Unitário</th><th style="width:110px">Subtotal</th></tr></thead><tbody>' +
          o.itensMat.map(i => '<tr><td>' + escapar(i.desc) + '</td><td>' + i.qtd + '</td><td>' + brl(i.unit) + '</td><td>' + brl(i.qtd * i.unit) + '</td></tr>').join("") +
        '</tbody></table>' : '') +
      '<div style="text-align:right;font-size:14px;margin-top:8px">' +
        'Mão de Obra: <b>' + brl(totMao) + '</b><br>' +
        (totMat > 0 ? 'Materiais: <b>' + brl(totMat) + '</b><br>' : '') +
        '<span style="font-size:16px">TOTAL GERAL: <b>' + brl(totMao + totMat) + '</b></span>' +
      '</div>' +
      (o.obs ? '<div style="margin-top:10px;font-size:12.5px;color:#334155"><b>Observações técnicas:</b> ' + escapar(o.obs) + '</div>' : '') +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:34px;font-size:12.5px;text-align:center">' +
        '<div style="border-top:1px solid #64748b;padding-top:6px">' + escapar(sess?.neg || "Responsável Técnico") + '</div>' +
        '<div style="border-top:1px solid #64748b;padding-top:6px">De acordo: ' + escapar(o.cliente) + '</div>' +
      '</div>' +
    '</div>';
  $("dlgOrcPrint").showModal();
}
$("opClose").onclick = () => $("dlgOrcPrint").close();
$("opImprimir").onclick = () => window.print();
