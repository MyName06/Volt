/* ================= AGENDA TÉCNICA MULTI-TÉCNICO & ORDEM DE SERVIÇO (NR-10 / A4 / MOBILE) ================= */
let sel = null, curAg = null, agModo = "tec", curOsKey = null;
const dEl = $("data");
dEl.value = hoje.toISOString().slice(0, 10);

$("agModoTec").onclick = () => { agModo = "tec"; $("agModoTec").className = "on"; $("agModoAll").className = ""; $("agProfWrap").hidden = false; render(); };
$("agModoAll").onclick = () => { agModo = "all"; $("agModoAll").className = "on"; $("agModoTec").className = ""; $("agProfWrap").hidden = true; render(); };

function livre(prof, data, idx, slots, h) {
  for (let i = 0; i < slots; i++) {
    const th = h[idx + i];
    if (!th) return false;
    if (i > 0 && toMin(th) !== toMin(h[idx + i - 1]) + 30) return false;
    const k = key(prof, data, th);
    if (marcados[k]) return false;
    for (const [mKey, m] of Object.entries(marcados)) {
      if (m.prof === prof && m.data === data && mKey !== k) {
        const ini = toMin(m.hora), fim = ini + (m.dur || 30);
        if (toMin(th) >= ini && toMin(th) < fim) return false;
      }
    }
  }
  return true;
}

function render() {
  const d = dEl.value, g = $("grid");
  g.innerHTML = "";
  const listaProfs = profList();
  if (!listaProfs.length) {
    $("msg").textContent = "Cadastre ao menos um técnico em Configurações → Equipe Técnica.";
    return;
  }
  if (!d) return;

  const agora = new Date();
  const hj = hoje.toISOString().slice(0, 10);
  const minAtual = agora.getHours() * 60 + agora.getMinutes();

  if (agModo === "all") {
    g.className = "ag-board";
    $("msg").textContent = "Visão de equipe completa para " + fmtData(d) + " (" + DIAS[new Date(d + "T12:00:00").getDay()] + ").";
    listaProfs.forEach(pf => {
      const col = document.createElement("div");
      col.className = "ag-col";
      const h = horasDia(d, horarioDe(pf.id));
      const turnos = turnosDoDia(d, horarioDe(pf.id));
      const subTxt = turnos.length ? turnos.map(t => t.ini + "–" + t.fim).join(" · ") : "Sem expediente";
      col.innerHTML = '<div class="ag-col-hd">' + escapar(pf.nome) + '<small>' + escapar(pf.cargo || "Técnico") + ' · ' + subTxt + '</small></div><div class="ag-col-list"></div>';
      const listEl = col.querySelector(".ag-col-list");

      if (!h.length) {
        listEl.innerHTML = '<div class="note">Sem atendimento nesta data.</div>';
        g.appendChild(col);
        return;
      }

      const skip = new Set();
      h.forEach((th, i) => {
        if (skip.has(i)) return;
        const k = key(pf.id, d, th);
        const m = marcados[k];
        const pass = d < hj || (d === hj && toMin(th) < minAtual);
        const b = document.createElement("button");
        b.type = "button";
        if (m) {
          const sl = m.slots || nSlots(m.dur);
          for (let j = 1; j < sl; j++) skip.add(i + j);
          const cor = corOk(m.cor);
          b.className = "slot busy" + (cor ? " cor" : "");
          if (cor) b.style.setProperty("--c", cor);
          b.innerHTML = "<b>" + th + "–" + toH(toMin(th) + (m.dur || 30)) + " · " + escapar(m.cliente) + "</b>" +
            "<span>" + escapar(m.proc || "Visita técnica") + (m.status === "concluido" ? " ✓" : "") + "</span>";
          b.onclick = () => verVisita(k);
        } else {
          b.className = "slot free" + (pass ? " past" : "");
          b.innerHTML = "<b>" + th + "</b><span>Livre</span>";
          if (!pass) b.onclick = () => abrirModalNovoAg(pf.id, d, th);
        }
        listEl.appendChild(b);
      });
      g.appendChild(col);
    });
    return;
  }

  // Modo por Técnico individual
  g.className = "grid";
  const prof = $("prof").value || listaProfs[0].id;
  if (!$("prof").value) $("prof").value = prof;
  const h = horasDia(d, horarioDe(prof));
  if (!h.length) {
    $("msg").textContent = "Este técnico não possui expediente ativo nesta data (" + fmtData(d) + ").";
    return;
  }
  const turnos = turnosDoDia(d, horarioDe(prof));
  $("msg").textContent = "Turnos de " + profNome(prof) + " em " + fmtData(d) + ": " + turnos.map(t => t.ini + " às " + t.fim).join(" e ") + ".";

  const skip = new Set();
  h.forEach((th, i) => {
    if (skip.has(i)) return;
    const k = key(prof, d, th);
    const m = marcados[k];
    const pass = d < hj || (d === hj && toMin(th) < minAtual);
    const b = document.createElement("button");
    b.type = "button";
    if (m) {
      const sl = m.slots || nSlots(m.dur);
      for (let j = 1; j < sl; j++) skip.add(i + j);
      const cor = corOk(m.cor);
      b.className = "slot busy" + (cor ? " cor" : "");
      if (cor) b.style.setProperty("--c", cor);
      b.innerHTML = "<b>" + th + " – " + toH(toMin(th) + (m.dur || 30)) + "</b>" +
        "<span>" + escapar(m.cliente) + " · " + escapar(m.proc || "Visita") + (m.status === "concluido" ? " ✓" : "") + "</span>";
      b.onclick = () => verVisita(k);
    } else {
      b.className = "slot free" + (pass ? " past" : "");
      b.innerHTML = "<b>" + th + "</b><span>Disponível</span>";
      if (!pass) b.onclick = () => abrirModalNovoAg(prof, d, th);
    }
    g.appendChild(b);
  });
}

function preencherSelectsAg(preOrcId) {
  $("agCli").innerHTML = '<option value="">— Cliente avulso / digitar abaixo —</option>' +
    cliList().map(c => '<option value="' + c.id + '">' + escapar(c.nome) + '</option>').join("");
  $("proc").innerHTML = '<option value="">— Serviço avulso —</option>' +
    procList().map(p => '<option value="' + p.id + '">' + escapar(p.nome) + ' (' + fmtDur(p.dur) + ' · ' + brl(p.preco) + ')</option>').join("");
  $("agOrc").innerHTML = '<option value="">— Sem orçamento vinculado —</option>' +
    Object.entries(orcs).map(([id, o]) => '<option value="' + id + '">' + escapar((o.num || id) + " · " + o.cliente + " (" + brl(orcTotal(o)) + ")") + '</option>').join("");
  if (preOrcId) $("agOrc").value = preOrcId;
}

function abrirModalNovoAg(prof, d, th, preOrcId) {
  sel = { prof, data: d, hora: th };
  preencherSelectsAg(preOrcId);
  $("agCli").value = "";
  $("nome").value = "";
  $("agTel").value = "";
  $("agLocal").value = "";
  $("agDur").value = 60;
  $("agPreco").value = "";
  $("derr").textContent = "";

  if (preOrcId && orcs[preOrcId]) {
    const o = orcs[preOrcId];
    $("agCli").value = o.cliId || "";
    $("nome").value = o.cliente || "";
    $("agTel").value = o.tel || "";
    $("agLocal").value = o.local || "";
    $("agPreco").value = calcItens(o.itensMao) || "";
  }
  $("info").textContent = "Técnico: " + profNome(prof) + " · Data: " + fmtData(d) + " às " + th;
  $("dlg").showModal();
}

function abrirAgendamentoDoOrc(orcId) {
  const o = orcs[orcId];
  if (!o) return;
  const listaProfs = profList();
  if (!listaProfs.length) return;
  const pf = $("prof").value || listaProfs[0].id;
  const d = dEl.value || hoje.toISOString().slice(0, 10);
  const h = horasDia(d, horarioDe(pf));
  const th = h[0] || "08:00";
  abrirModalNovoAg(pf, d, th, orcId);
}

$("agCli").onchange = e => {
  const c = clientes[e.target.value];
  if (c) {
    $("nome").value = c.nome;
    $("agTel").value = c.tel || "";
    $("agLocal").value = c.local || "";
  }
};
$("proc").onchange = e => {
  const p = procs[e.target.value];
  if (p) {
    $("agDur").value = p.dur || 60;
    $("agPreco").value = p.preco ?? "";
  }
};

$("close").onclick = () => $("dlg").close();
$("ok").onclick = () => {
  const cliente = $("nome").value.trim();
  if (!cliente) { $("derr").textContent = "Informe o nome do cliente."; return; }
  const dur = Math.max(30, Math.round((parseInt($("agDur").value, 10) || 60) / 30) * 30);
  const motivo = motivoHorarioFechado(sel.data, toMin(sel.hora), dur, horarioDe(sel.prof));
  if (motivo) { $("derr").textContent = motivo; return; }

  const h = horasDia(sel.data, horarioDe(sel.prof));
  const idx = h.indexOf(sel.hora);
  const slots = nSlots(dur);
  if (idx < 0 || !livre(sel.prof, sel.data, idx, slots, h)) {
    $("derr").textContent = "Conflito com outra visita já agendada neste intervalo.";
    return;
  }

  const srv = procs[$("proc").value];
  const orcId = $("agOrc").value || "";
  const k = key(sel.prof, sel.data, sel.hora);
  marcados[k] = {
    prof: sel.prof,
    data: sel.data,
    hora: sel.hora,
    cliId: $("agCli").value || "",
    cliente,
    tel: $("agTel").value.trim(),
    local: $("agLocal").value.trim(),
    procId: $("proc").value || "",
    proc: srv ? srv.nome : (orcId && orcs[orcId] ? orcs[orcId].titulo : "Visita técnica elétrica"),
    cor: srv ? srv.cor : "#d97706",
    dur,
    preco: parseFloat($("agPreco").value) || (srv ? srv.preco : 0),
    slots,
    orcId,
    status: "agendado",
    criado: Date.now()
  };
  lsSave(); render(); $("dlg").close();
};

function verVisita(k) {
  const m = marcados[k];
  if (!m) return;
  curAg = k;
  const wa = waUrl(m.tel, "Olá " + m.cliente + ", confirmando sua visita técnica da " + (sess?.neg || "VoltFix") + " em " + fmtData(m.data) + " às " + m.hora + ".");
  const mp = mapsUrl(m.local);
  const temOs = !!oss[k];

  $("d2Body").innerHTML =
    '<div class="card" style="margin:8px 0">' +
      '<b>' + escapar(m.cliente) + '</b> <span class="tag ' + (m.status === "concluido" ? "ok" : "info") + '">' + (m.status === "concluido" ? "Concluído" : "Agendado") + '</span>' +
      '<small>Técnico: <b>' + escapar(profNome(m.prof)) + '</b> · ' + fmtData(m.data) + ' das ' + m.hora + ' às ' + toH(toMin(m.hora) + (m.dur || 30)) + '</small>' +
      '<small>Serviço: <b>' + escapar(m.proc || "—") + '</b> · Mão de obra est.: <b>' + brl(m.preco) + '</b></small>' +
      (m.local ? '<small>Local: ' + escapar(m.local) + '</small>' : '') +
      '<div class="row" style="margin-top:10px;gap:6px">' +
        (wa ? '<a class="btn-link" href="' + wa + '" target="_blank" rel="noopener">WhatsApp</a>' : '') +
        (mp ? '<a class="btn-link" href="' + mp + '" target="_blank" rel="noopener">Abrir no Mapa</a>' : '') +
        '<button type="button" class="p" id="btnAbrirOs">' + (temOs ? 'Abrir Ordem de Serviço (OS)' : 'Preencher OS Técnica') + '</button>' +
      '</div>' +
    '</div>';

  $("btnAbrirOs").onclick = () => { $("dlg2").close(); abrirOS(k); };
  $("d2Concluir").textContent = m.status === "concluido" ? "Reabrir visita" : "Concluir e gerar cobrança";
  $("d2Cancel").textContent = "Cancelar visita";
  delete $("d2Cancel").dataset.c;
  $("dlg2").showModal();
}

$("d2Close").onclick = () => $("dlg2").close();
$("d2Cancel").onclick = () => confirma($("d2Cancel"), "Cancelar visita", () => {
  delete marcados[curAg];
  lsSave(); render(); $("dlg2").close();
});
$("d2Concluir").onclick = () => {
  const m = marcados[curAg];
  if (!m) return;
  if (m.status === "concluido") {
    m.status = "agendado";
  } else {
    m.status = "concluido";
    if (typeof gerarCobrancaDaVisita === "function") gerarCobrancaDaVisita(curAg);
  }
  lsSave(); render(); $("dlg2").close();
};

/* ================= ORDEM DE SERVIÇO (OS) NR-10 (MODO CELULAR + FOLHA A4) ================= */
const ITENS_NR10 = [
  "Desenergização verificada",
  "Bloqueio/Etiquetagem",
  "Teste de ausência de tensão",
  "Aterramento temporário",
  "EPIs isolantes"
];

function atualizaTotalOS() {
  const mo = parseFloat($("osMao").value) || 0;
  const mat = calcItens(lerRows($("osWrapMat")));
  $("osTotTxt").innerHTML = "Mão de obra: <b>" + brl(mo) + "</b> · Materiais: <b>" + brl(mat) + "</b> · Total OS: <b>" + brl(mo + mat) + "</b>";
}

function abrirOS(k) {
  const m = marcados[k];
  if (!m) return;
  curOsKey = k;
  const o = oss[k] || {};
  const orcVinc = m.orcId ? orcs[m.orcId] : null;
  const info = sess?.info || {};

  $("osHeaderPrint").innerHTML =
    '<div><b style="font-size:17px">' + escapar(sess?.neg || "VoltFix") + '</b>' +
    '<div style="font-size:12px;color:#475569">' + (info.cnpj ? "CNPJ: " + escapar(info.cnpj) + " · " : "") + (info.tel || "") + '</div></div>' +
    '<div style="text-align:right"><b>ORDEM DE SERVIÇO ' + escapar(o.num || ("OS-" + String(Object.keys(oss).length + 1001))) + '</b>' +
    '<div style="font-size:12px;color:#475569">Data: ' + fmtData(m.data) + ' · Técnico: ' + escapar(profNome(m.prof)) + '</div></div>';

  $("osCliInfo").innerHTML =
    '<b>Cliente:</b> ' + escapar(m.cliente) + (m.tel ? ' · <b>Tel:</b> ' + escapar(m.tel) : '') +
    (m.local ? '<br><b>Local:</b> ' + escapar(m.local) : '') +
    '<br><b>Chamado:</b> ' + escapar(m.proc || "Manutenção Elétrica");

  const marcadosNr10 = new Set(o.nr10 || ["Desenergização verificada", "Teste de ausência de tensão", "EPIs isolantes"]);
  $("osNr10").innerHTML = ITENS_NR10.map(it =>
    '<label class="nr10-chip"><input type="checkbox" value="' + aE(it) + '"' + (marcadosNr10.has(it) ? " checked" : "") + '> ' + escapar(it) + '</label>'
  ).join("");

  $("osDiag").value = o.diagnostico || "";
  $("osExec").value = o.executado || "";
  $("osMao").value = o.maoObra != null ? o.maoObra : (m.preco || 0);
  $("osGarantia").value = o.garantia || "90 dias";

  $("osSelMat").innerHTML = '<option value="">+ Inserir material/kit do catálogo…</option>' +
    matList().map(mt => '<option value="' + mt.id + '">' + escapar(mt.nome) + ' (' + brl(mt.preco) + ')</option>').join("");

  $("osWrapMat").innerHTML = "";
  const listaInicialMat = o.materiais || (orcVinc ? orcVinc.itensMat : []) || [];
  listaInicialMat.forEach(it => addItemRow($("osWrapMat"), it, atualizaTotalOS));
  atualizaTotalOS();
  $("osErr").textContent = "";
  $("dlgOS").showModal();
}

$("osSelMat").onchange = e => {
  const mt = mats[e.target.value];
  if (mt) { addItemRow($("osWrapMat"), { desc: mt.nome, qtd: 1, unit: mt.preco }, atualizaTotalOS); atualizaTotalOS(); }
  e.target.value = "";
};
$("osAddMat").onclick = () => { addItemRow($("osWrapMat"), { desc: "", qtd: 1, unit: 0 }, atualizaTotalOS); atualizaTotalOS(); };
$("osMao").oninput = atualizaTotalOS;
$("osClose").onclick = () => $("dlgOS").close();
$("osPrint").onclick = () => window.print();

$("osSave").onclick = () => {
  const m = marcados[curOsKey];
  if (!m) return;
  const nr10 = [...$("osNr10").querySelectorAll("input:checked")].map(i => i.value);
  const materiais = lerRows($("osWrapMat"));
  const maoObra = parseFloat($("osMao").value) || 0;
  const num = oss[curOsKey]?.num || "OS-" + String(Object.keys(oss).length + 1001);

  oss[curOsKey] = {
    agKey: curOsKey,
    num,
    nr10,
    diagnostico: $("osDiag").value.trim(),
    executado: $("osExec").value.trim(),
    materiais,
    maoObra,
    garantia: $("osGarantia").value.trim() || "90 dias",
    status: "finalizada",
    atualizado: Date.now()
  };
  m.status = "concluido";
  if (typeof gerarCobrancaDaVisita === "function") gerarCobrancaDaVisita(curOsKey);
  lsSave(); render(); $("dlgOS").close();
};

dEl.onchange = render;
$("prof").onchange = render;
