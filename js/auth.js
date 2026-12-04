/* ================= AUTENTICAÇÃO, ENDEREÇO (VIACEP) E NOVO EDITOR DE HORÁRIOS ================= */
const enc = new TextEncoder();
const bytesHex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
async function hashSenha(sn, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(sn), "PBKDF2", false, ["deriveBits"]);
  return bytesHex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000 }, k, 256));
}
const novoSalt = () => bytesHex(crypto.getRandomValues(new Uint8Array(16)));

function getLocalUsers() {
  try { return JSON.parse(localStorage.getItem("vf_users_v6") || "{}"); } catch (e) { return {}; }
}
function saveLocalUser(u, data) {
  usersLocal[u] = data;
  try {
    const all = getLocalUsers();
    all[u] = data;
    localStorage.setItem("vf_users_v6", JSON.stringify(all));
  } catch (e) {}
}
async function getUser(u) {
  const all = getLocalUsers();
  return usersLocal[u] || all[u] || null;
}

const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];

/* Endereço via CEP (ViaCEP) com IDs isolados por sublinhado */
function montaLoc(px) {
  $(px + "LocW").innerHTML =
    '<div class="lb">CEP<div class="row" style="gap:8px;flex-wrap:nowrap">' +
    '<input id="' + px + '_cep" inputmode="numeric" maxlength="9" placeholder="00000-000" aria-label="CEP" style="flex:1;min-width:0">' +
    '<button type="button" class="s" id="' + px + '_busca" style="margin-top:5px;white-space:nowrap">Buscar CEP</button>' +
    '</div></div>' +
    '<div class="note"><span id="' + px + '_lmsg">Informe o CEP para preencher o endereço.</span> <button type="button" class="s" id="' + px + '_man" style="padding:3px 8px;font-size:12px">Digitar manualmente</button></div>' +
    '<div id="' + px + '_lcampos" hidden><div class="dg">' +
    '<label class="lb">Estado<select id="' + px + '_uf"><option value="">UF</option>' + UFS.map(u => "<option>" + u + "</option>").join("") + "</select></label>" +
    '<label class="lb">Cidade<input id="' + px + '_cid"></label>' +
    '<label class="lb">Bairro<input id="' + px + '_bai"></label>' +
    '<label class="lb">Rua / Logradouro<input id="' + px + '_rua"></label>' +
    '<label class="lb">Número<input id="' + px + '_num" placeholder="Ex.: 120 ou S/N"></label>' +
    '<label class="lb">Complemento<input id="' + px + '_comp" placeholder="Apto, Sala, Galpão"></label>' +
    "</div></div>";

  const buscarCep = async () => {
    const d = digitos($(px + "_cep").value), m = $(px + "_lmsg"), campos = $(px + "_lcampos");
    if (d.length !== 8) { m.textContent = "CEP inválido. Preencha manualmente: Estado, Cidade, Bairro, Rua e Número."; campos.hidden = false; return; }
    m.textContent = "Buscando CEP…";
    try {
      const r = await fetch("https://viacep.com.br/ws/" + d + "/json/");
      const j = await r.json();
      if (!r.ok || j.erro) throw 0;
      $(px + "_uf").value = j.uf || "";
      $(px + "_cid").value = j.localidade || "";
      $(px + "_bai").value = j.bairro || "";
      $(px + "_rua").value = j.logradouro || "";
      $(px + "_num").value = "";
      campos.hidden = false;
      m.textContent = "Endereço localizado. Informe o número.";
      $(px + "_num").focus();
    } catch (e) {
      m.textContent = "CEP não encontrado. Preencha na ordem: Estado, Cidade, Bairro, Rua e Número.";
      campos.hidden = false;
    }
  };

  $(px + "_cep").oninput = e => {
    const d = digitos(e.target.value).slice(0, 8);
    e.target.value = d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d;
  };
  $(px + "_cep").onkeydown = e => {
    if (e.key === "Enter") { e.preventDefault(); buscarCep(); }
  };
  $(px + "_man").onclick = () => { $(px + "_lcampos").hidden = false; $(px + "_uf").focus(); };
  $(px + "_busca").onclick = buscarCep;
}

function lerLoc(px) {
  const v = id => ($(px + "_" + id)?.value || "").trim();
  const cep = v("cep"), uf = v("uf"), cid = v("cid"), bai = v("bai"), rua = v("rua"), num = v("num"), comp = v("comp");
  if (!uf || !cid || !bai || !rua || !num) {
    $(px + "_lcampos").hidden = false;
    return { erro: "Informe o endereço completo: Estado, Cidade, Bairro, Rua e Número." };
  }
  return {
    end: { cep, uf, cidade: cid, bairro: bai, rua, num, comp },
    local: `${rua}, ${num}${comp ? " (" + comp + ")" : ""} - ${bai}, ${cid}/${uf}${cep ? " - CEP " + cep : ""}`
  };
}

function escreveLoc(px, i) {
  const e = (i && i.end) || {};
  $(px + "_cep").value = e.cep || "";
  $(px + "_uf").value = e.uf || "";
  $(px + "_cid").value = e.cidade || "";
  $(px + "_bai").value = e.bairro || "";
  $(px + "_rua").value = e.rua || "";
  $(px + "_num").value = e.num || "";
  if ($(px + "_comp")) $(px + "_comp").value = e.comp || "";
  $(px + "_lcampos").hidden = !e.uf;
}

/* ================= NOVO EDITOR DE HORÁRIOS (MATRIZ DE TURNOS & EXCEÇÕES) ================= */
const editorState = {};

function turnosDoDia(d, c) {
  const H = normalizarCfg(c || cfg);
  if (d && Array.isArray(H.excecoes)) {
    const exc = H.excecoes.find(x => x.data === d);
    if (exc) return exc.ativo ? (exc.turnos || []) : [];
  }
  const dw = new Date((d || hoje.toISOString().slice(0, 10)) + "T12:00:00").getDay();
  const reg = H.semanal && H.semanal[dw];
  return reg && reg.ativo ? (reg.turnos || []) : [];
}

function diaAtivoNoHorario(d, c) {
  return turnosDoDia(d, c).length > 0;
}

function horasDia(d, s) {
  const turnos = turnosDoDia(d, s);
  const h = [];
  for (const t of turnos) {
    const a = toMin(t.ini), b = toMin(t.fim);
    for (let m = a; m + 30 <= b; m += 30) {
      const hh = toH(m);
      if (!h.includes(hh)) h.push(hh);
    }
  }
  return h;
}

function motivoHorarioFechado(d, thMin, durMin, s) {
  const turnos = turnosDoDia(d, s);
  if (!turnos.length) return "Sem atendimento técnico nesta data.";
  const fimProc = thMin + durMin;
  for (const t of turnos) {
    const a = toMin(t.ini), b = toMin(t.fim);
    if (thMin >= a && fimProc <= b) return "";
  }
  const desc = turnos.map(t => t.ini + " às " + t.fim).join(" e ");
  return "A visita ultrapassa os turnos de atendimento (" + desc + "). Escolha outro horário.";
}

function montaEditor(px) {
  editorState[px] = cloneCfg(CFG0);
  $(px + "Ed").innerHTML =
    '<div class="hor-presets">' +
      '<span class="hor-preset-lbl">Preenchimento rápido:</span>' +
      '<button type="button" class="hor-pill" data-preset="seg-sex">Seg–Sex (08h–18h)</button>' +
      '<button type="button" class="hor-pill" data-preset="seg-sab">Seg–Sáb (Sáb até 12h)</button>' +
      '<button type="button" class="hor-pill" data-preset="com-almoco">Com almoço (12h–13h30)</button>' +
      '<button type="button" class="hor-pill" data-preset="plantao">Plantão 7 dias (08h–20h)</button>' +
    '</div>' +
    '<div class="hor-grid" id="' + px + 'Grid"></div>' +
    '<div class="hor-exc-box" id="' + px + 'ExcWrap">' +
      '<div class="hor-exc-hd">' +
        '<div><b style="font-size:13.5px">Exceções, Feriados e Plantões Especiais</b><small style="display:block;color:var(--mu);font-size:12px">Datas específicas fechadas ou com turno diferenciado</small></div>' +
        '<button type="button" class="hor-btn-mini" id="' + px + 'AddExcBtn">+ Adicionar data</button>' +
      '</div>' +
      '<div id="' + px + 'ExcForm" class="hor-exc-form" hidden>' +
        '<label class="lb">Data<input type="date" id="' + px + 'ExcData"></label>' +
        '<label class="lb">Motivo (opcional)<input type="text" id="' + px + 'ExcMotivo" placeholder="Ex.: Feriado, Recesso, Plantão"></label>' +
        '<label class="lb">Situação<select id="' + px + 'ExcTipo"><option value="fechado">Fechado o dia todo</option><option value="especial">Horário especial</option></select></label>' +
        '<div style="display:flex;gap:6px;align-items:center">' +
          '<button type="button" class="p" id="' + px + 'ExcSalvar" style="padding:7px 12px;font-size:13px">Salvar</button>' +
          '<button type="button" class="s" id="' + px + 'ExcCanc" style="padding:7px 10px;font-size:13px">✕</button>' +
        '</div>' +
        '<div id="' + px + 'ExcHoras" style="grid-column:1/-1;display:flex;align-items:center;gap:8px;flex-wrap:wrap" hidden>' +
          '<span class="hor-sep">Atendimento das</span>' +
          '<input type="time" step="1800" id="' + px + 'ExcIni" value="08:00" style="width:auto;margin:0;padding:5px 8px">' +
          '<span class="hor-sep">às</span>' +
          '<input type="time" step="1800" id="' + px + 'ExcFim" value="12:00" style="width:auto;margin:0;padding:5px 8px">' +
        '</div>' +
      '</div>' +
      '<div id="' + px + 'ExcList" class="hor-exc-list"></div>' +
    '</div>' +
    '<div class="note" style="margin-top:8px">Ative os dias de atendimento, adicione múltiplos turnos se houver pausa de almoço e use “Replicar” para copiar um dia para os demais ativos.</div>';

  const root = $(px + "Ed");
  root.querySelectorAll(".hor-pill").forEach(btn => {
    btn.onclick = () => aplicaPresetEditor(px, btn.dataset.preset);
  });

  $(px + "AddExcBtn").onclick = () => {
    $(px + "ExcForm").hidden = false;
    $(px + "ExcData").value = "";
    $(px + "ExcMotivo").value = "";
    $(px + "ExcTipo").value = "fechado";
    $(px + "ExcHoras").hidden = true;
    $(px + "ExcData").focus();
  };
  $(px + "ExcCanc").onclick = () => { $(px + "ExcForm").hidden = true; };
  $(px + "ExcTipo").onchange = () => {
    $(px + "ExcHoras").hidden = $(px + "ExcTipo").value !== "especial";
  };
  $(px + "ExcSalvar").onclick = () => {
    const dt = $(px + "ExcData").value;
    if (!dt) return;
    const motivo = $(px + "ExcMotivo").value.trim();
    const especial = $(px + "ExcTipo").value === "especial";
    const ini = $(px + "ExcIni").value || "08:00";
    const fim = $(px + "ExcFim").value || "12:00";
    if (especial && toMin(fim) <= toMin(ini)) return;
    const st = editorState[px];
    st.excecoes = (st.excecoes || []).filter(x => x.data !== dt);
    st.excecoes.push({
      data: dt,
      motivo,
      ativo: especial,
      turnos: especial ? [{ ini, fim }] : []
    });
    st.excecoes.sort((a, b) => a.data.localeCompare(b.data));
    $(px + "ExcForm").hidden = true;
    renderEditorGrid(px);
  };
}

function aplicaPresetEditor(px, preset) {
  const st = editorState[px];
  const sem = {};
  for (let i = 0; i < 7; i++) {
    if (preset === "seg-sex") {
      const on = i >= 1 && i <= 5;
      sem[i] = { ativo: on, turnos: on ? [{ ini: "08:00", fim: "18:00" }] : [] };
    } else if (preset === "seg-sab") {
      if (i >= 1 && i <= 5) sem[i] = { ativo: true, turnos: [{ ini: "08:00", fim: "18:00" }] };
      else if (i === 6) sem[i] = { ativo: true, turnos: [{ ini: "08:00", fim: "12:00" }] };
      else sem[i] = { ativo: false, turnos: [] };
    } else if (preset === "com-almoco") {
      if (i >= 1 && i <= 5) sem[i] = { ativo: true, turnos: [{ ini: "08:00", fim: "12:00" }, { ini: "13:30", fim: "18:00" }] };
      else if (i === 6) sem[i] = { ativo: true, turnos: [{ ini: "08:00", fim: "12:00" }] };
      else sem[i] = { ativo: false, turnos: [] };
    } else if (preset === "plantao") {
      sem[i] = { ativo: true, turnos: [{ ini: "08:00", fim: "20:00" }] };
    }
  }
  st.semanal = sem;
  renderEditorGrid(px);
}

function renderEditorGrid(px) {
  const st = editorState[px] || cloneCfg(CFG0);
  const grid = $(px + "Grid");
  if (!grid) return;

  const ordem = [1, 2, 3, 4, 5, 6, 0];
  grid.innerHTML = ordem.map(dw => {
    const reg = st.semanal[dw] || { ativo: false, turnos: [] };
    const turnsHtml = reg.ativo
      ? reg.turnos.map((t, idx) =>
          '<div class="hor-turn-item">' +
            '<input type="time" step="1800" data-dw="' + dw + '" data-idx="' + idx + '" data-side="ini" value="' + aE(t.ini) + '">' +
            '<span class="hor-sep">às</span>' +
            '<input type="time" step="1800" data-dw="' + dw + '" data-idx="' + idx + '" data-side="fim" value="' + aE(t.fim) + '">' +
            (reg.turnos.length > 1
              ? '<button type="button" class="hor-btn-del" data-act="del-turn" data-dw="' + dw + '" data-idx="' + idx + '" title="Remover turno">×</button>'
              : '') +
            (idx === reg.turnos.length - 1
              ? ' <button type="button" class="hor-btn-mini" data-act="add-turn" data-dw="' + dw + '">+ Turno</button>' +
                ' <button type="button" class="hor-btn-mini" data-act="copy-all" data-dw="' + dw + '" title="Copiar estes turnos para todos os outros dias ativos">Replicar</button>'
              : '') +
          '</div>'
        ).join("")
      : '<div class="hor-closed">Fechado</div>';

    return (
      '<div class="hor-row ' + (reg.ativo ? "on" : "off") + '">' +
        '<label class="hor-day">' +
          '<span class="sw"><input type="checkbox" data-act="toggle-day" data-dw="' + dw + '"' + (reg.ativo ? " checked" : "") + '><span class="sw-sl"></span></span>' +
          '<b>' + DIAS[dw] + '</b>' +
        '</label>' +
        '<div class="hor-turns">' + turnsHtml + '</div>' +
      '</div>'
    );
  }).join("");

  grid.querySelectorAll('input[data-act="toggle-day"]').forEach(cb => {
    cb.onchange = () => {
      const dw = +cb.dataset.dw;
      if (cb.checked) {
        const ref = st.semanal[1]?.ativo && st.semanal[1].turnos.length
          ? JSON.parse(JSON.stringify(st.semanal[1].turnos))
          : [{ ini: "08:00", fim: "18:00" }];
        st.semanal[dw] = { ativo: true, turnos: ref };
      } else {
        st.semanal[dw] = { ativo: false, turnos: [] };
      }
      renderEditorGrid(px);
    };
  });

  grid.querySelectorAll('input[type="time"]').forEach(inp => {
    inp.onchange = () => {
      const dw = +inp.dataset.dw, idx = +inp.dataset.idx, side = inp.dataset.side;
      if (st.semanal[dw] && st.semanal[dw].turnos[idx]) {
        st.semanal[dw].turnos[idx][side] = inp.value;
      }
    };
  });

  grid.querySelectorAll('button[data-act="add-turn"]').forEach(btn => {
    btn.onclick = () => {
      const dw = +btn.dataset.dw;
      const list = st.semanal[dw].turnos;
      const last = list[list.length - 1];
      const nextIni = last && okH(last.fim) ? toH(Math.min(22 * 60, toMin(last.fim) + 60)) : "13:30";
      const nextFim = toH(Math.min(23 * 60 + 30, toMin(nextIni) + 240));
      list.push({ ini: nextIni, fim: nextFim });
      renderEditorGrid(px);
    };
  });

  grid.querySelectorAll('button[data-act="del-turn"]').forEach(btn => {
    btn.onclick = () => {
      const dw = +btn.dataset.dw, idx = +btn.dataset.idx;
      st.semanal[dw].turnos.splice(idx, 1);
      renderEditorGrid(px);
    };
  });

  grid.querySelectorAll('button[data-act="copy-all"]').forEach(btn => {
    btn.onclick = () => {
      const srcDw = +btn.dataset.dw;
      const srcTurnos = st.semanal[srcDw].turnos;
      for (let i = 0; i < 7; i++) {
        if (i !== srcDw && st.semanal[i]?.ativo) {
          st.semanal[i].turnos = JSON.parse(JSON.stringify(srcTurnos));
        }
      }
      btn.textContent = "Copiado!";
      setTimeout(() => { renderEditorGrid(px); }, 650);
    };
  });

  const excList = $(px + "ExcList");
  if (excList) {
    const excs = st.excecoes || [];
    excList.innerHTML = excs.length
      ? excs.map((ex, idx) =>
          '<div class="hor-exc-item">' +
            '<div><b>' + fmtData(ex.data) + '</b>' + (ex.motivo ? ' · ' + escapar(ex.motivo) : '') +
            ' <span class="tag mu">' + (ex.ativo && ex.turnos?.length ? ex.turnos.map(t => t.ini + '–' + t.fim).join(', ') : 'Fechado') + '</span></div>' +
            '<button type="button" class="hor-btn-del" data-exc-del="' + idx + '" title="Remover exceção">×</button>' +
          '</div>'
        ).join("")
      : '<div class="note" style="margin:0">Nenhuma exceção ou feriado cadastrado.</div>';

    excList.querySelectorAll("[data-exc-del]").forEach(b => {
      b.onclick = () => {
        st.excecoes.splice(+b.dataset.excDel, 1);
        renderEditorGrid(px);
      };
    });
  }
}

function escreveEditor(px, c) {
  editorState[px] = normalizarCfg(c);
  renderEditorGrid(px);
}

function lerEditor(px) {
  const st = editorState[px];
  if (!st || !st.semanal) return { erro: "Configuração de horário inválida." };
  let algumAtivo = false;
  const semLimpo = {};
  for (let i = 0; i < 7; i++) {
    const reg = st.semanal[i] || { ativo: false, turnos: [] };
    if (!reg.ativo) {
      semLimpo[i] = { ativo: false, turnos: [] };
      continue;
    }
    algumAtivo = true;
    if (!reg.turnos || !reg.turnos.length) {
      return { erro: "Informe ao menos um turno para " + DIAS[i] + "." };
    }
    const ordenados = [...reg.turnos].sort((a, b) => toMin(a.ini || "00:00") - toMin(b.ini || "00:00"));
    for (let k = 0; k < ordenados.length; k++) {
      const t = ordenados[k];
      if (!okH(t.ini) || !okH(t.fim) || toMin(t.fim) <= toMin(t.ini)) {
        return { erro: "Horário inválido em " + DIAS[i] + ": o fechamento deve ser após a abertura." };
      }
      if (k > 0 && toMin(t.ini) < toMin(ordenados[k - 1].fim)) {
        return { erro: "Turnos sobrepostos em " + DIAS[i] + ". Ajuste os horários." };
      }
    }
    semLimpo[i] = { ativo: true, turnos: ordenados.map(t => ({ ini: t.ini, fim: t.fim })) };
  }
  if (!algumAtivo) return { erro: "Ative ao menos um dia da semana para atendimento." };
  return { c: { semanal: semLimpo, excecoes: st.excecoes || [] } };
}

function aplicaCfg() {
  escreveEditor("c", cfg);
  if (typeof render === "function") render();
}

/* ================= LOGIN E CADASTRO INICIAL ================= */
async function entrar() {
  const u = $("lUser").value.trim().toLowerCase(), sn = $("lPass").value;
  if (u === "123" && sn === "123") {
    $("lErr").textContent = ""; $("lUser").value = ""; $("lPass").value = "";
    abrirSessao("123", "VoltFix Elétrica & Manutenção", true);
    ir("vHub");
    return;
  }
  const d = await getUser(u);
  if (d && typeof d.salt === "string" && await hashSenha(sn, d.salt) === d.hash) {
    $("lErr").textContent = ""; $("lUser").value = ""; $("lPass").value = "";
    abrirSessao(u, d.negocio || u);
    ir("vHub");
    return;
  }
  $("lErr").textContent = "Usuário ou senha inválidos.";
  $("lPass").value = "";
}

$("bLogin").onclick = entrar;
["lUser", "lPass"].forEach(id => $(id).addEventListener("keydown", e => { if (e.key === "Enter") entrar(); }));

$("bReg").onclick = () => { ["rNeg", "rUser", "rPass"].forEach(i => { $(i).value = ""; }); $("rErr").textContent = ""; ir("vReg"); };
$("rBack").onclick = () => ir("vLogin");

$("rGo").onclick = async () => {
  const neg = $("rNeg").value.trim(), u = $("rUser").value.trim().toLowerCase(), sn = $("rPass").value;
  const E = m => { $("rErr").textContent = m; };
  if (neg.length < 2) return E("Informe o nome da empresa.");
  if (!/^[a-z0-9._-]{3,30}$/.test(u)) return E("Usuário: 3 a 30 caracteres (letras minúsculas, números, ponto ou hífen).");
  if (sn.length < 6) return E("Por segurança, a senha deve ter ao menos 6 caracteres.");
  if (u === "123" || await getUser(u)) return E("Este usuário já está em uso.");
  const salt = novoSalt(), dado = { negocio: neg, salt, hash: await hashSenha(sn, salt), criado: Date.now() };
  saveLocalUser(u, dado);
  E("");
  abrirSessao(u, neg);
  escreveLoc("s", null); $("sErr").textContent = "";
  escreveEditor("s", cloneCfg(CFG0));
  ir("vReg2");
};

$("sGo").onclick = () => {
  const L = lerLoc("s"), E = m => { $("sErr").textContent = m; };
  if (L.erro) return E(L.erro);
  const r = lerEditor("s");
  if (r.erro) return E(r.erro);
  cfg = r.c;
  sess.info = { razao: "", cnpj: "", tel: "", local: L.local, end: L.end };
  lsSave();
  aplicaCfg();
  ir("vHub");
};

montaLoc("s"); montaLoc("c");
montaEditor("c"); montaEditor("s"); montaEditor("pf");
