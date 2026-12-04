/* ================= MÓDULO FISCAL NFS-e (FOCUSNFE VIA PROXY SERVERLESS) ================= */
function renderNfses() {
  const l = $("nfsel");
  const arr = Object.values(nfses).sort((a, b) => (b.criado || 0) - (a.criado || 0));
  l.innerHTML = arr.length ? "" : '<div class="card">Nenhuma NFS-e emitida ou em rascunho. Toque em “+ Nova NFS-e”.</div>';
  arr.forEach(n => {
    const cls = n.status === "autorizado" ? "ok" : n.status === "erro" ? "err" : n.status === "processando" ? "info" : "mu";
    const card = document.createElement("div");
    card.className = "card pi";
    card.innerHTML =
      "<div><b>" + escapar(n.cliente) + "</b> <span class='tag " + cls + "'>" + escapar(n.status || "rascunho") + "</span>" +
      "<small>Ref: " + escapar(n.ref) + " · Valor: <b>" + brl(n.valor) + "</b> · Ambiente: " + escapar(n.ambiente || fiscalCfg.ambiente) + "</small>" +
      "<small>" + escapar(n.discriminacao || "") + "</small>" +
      (n.mensagem ? "<small style='color:var(--mu)'>" + escapar(n.mensagem) + "</small>" : "") +
      "</div><div class='row' style='gap:6px'>" +
      (n.status !== "autorizado" ? "<button class='p' data-act='tx'>Transmitir FocusNFE</button>" : "") +
      "<button class='s' data-act='del'>Excluir</button></div>";

    const bTx = card.querySelector("[data-act='tx']");
    if (bTx) bTx.onclick = () => transmitirNfse(n.ref, bTx);
    const bDel = card.querySelector("[data-act='del']");
    bDel.onclick = () => confirma(bDel, "Excluir", () => { delete nfses[n.ref]; lsSave(); renderNfses(); });
    l.appendChild(card);
  });
}

function abrirNfseDaCobranca(cobId) {
  const c = cobs[cobId];
  $("nfCli").value = c ? c.cliente : "";
  $("nfDoc").value = c ? (c.doc || "") : "";
  $("nfVal").value = c ? Number(c.maoObra || c.valor || 0).toFixed(2) : "";
  $("nfDisc").value = c ? ("Prestação de serviços elétricos e manutenção: " + c.desc) : "";
  $("nfCobId").value = cobId || "";
  $("nfErr").textContent = "";
  $("dlgNfse").showModal();
}

$("bNewNfse").onclick = () => abrirNfseDaCobranca("");
$("nfClose").onclick = () => $("dlgNfse").close();

$("nfOk").onclick = async () => {
  const cliente = $("nfCli").value.trim();
  const valor = parseFloat($("nfVal").value) || 0;
  const disc = $("nfDisc").value.trim();
  if (!cliente) { $("nfErr").textContent = "Informe o tomador do serviço."; return; }
  if (valor <= 0) { $("nfErr").textContent = "Informe o valor tributável do serviço."; return; }
  if (!disc) { $("nfErr").textContent = "Informe a discriminação dos serviços."; return; }

  const ref = "VF" + Date.now();
  nfses[ref] = {
    ref,
    cobId: $("nfCobId").value || "",
    cliente,
    doc: $("nfDoc").value.trim(),
    valor,
    discriminacao: disc,
    ambiente: fiscalCfg.ambiente || "homologacao",
    status: "rascunho",
    mensagem: "Pronta para transmissão.",
    criado: Date.now()
  };
  lsSave(); renderNfses(); $("dlgNfse").close();
  await transmitirNfse(ref);
};

async function transmitirNfse(ref, btn) {
  const n = nfses[ref];
  if (!n) return;
  if (btn) { btn.disabled = true; btn.textContent = "Enviando…"; }
  n.status = "processando";
  n.mensagem = "Comunicando com /api/focusnfe…";
  renderNfses();

  const payload = {
    ref: n.ref,
    ambiente: fiscalCfg.ambiente || "homologacao",
    protocolo: fiscalCfg.protocolo || "html_form",
    prestador: {
      cnpj: digitos(sess?.info?.cnpj || ""),
      inscricao_municipal: fiscalCfg.inscricao_municipal || "",
      codigo_municipio: fiscalCfg.codigo_municipio || "3550308"
    },
    tomador: {
      razao_social: n.cliente,
      cpf_cnpj: digitos(n.doc || "")
    },
    servico: {
      aliquota: Number(fiscalCfg.aliquota_iss || 2.0),
      discriminacao: n.discriminacao,
      iss_retido: "false",
      item_lista_servico: fiscalCfg.item_lista_servico || "14.01",
      codigo_cnae: fiscalCfg.codigo_cnae || "4321500",
      valor_servicos: Number(n.valor)
    }
  };

  try {
    const endpoint = fiscalCfg.endpoint || "/api/focusnfe";
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    const data = await resp.json();
    n.status = data.status || "autorizado";
    n.mensagem = data.mensagem || "NFS-e transmitida com sucesso via FocusNFE.";
  } catch (e) {
    // Fallback amigável quando rodando localmente via file:// sem servidor serverless ativo
    if (location.protocol === "file:" || String(e.message).includes("404") || String(e.message).includes("Failed to fetch")) {
      n.status = fiscalCfg.ambiente === "homologacao" ? "autorizado" : "erro";
      n.mensagem = fiscalCfg.ambiente === "homologacao"
        ? "Simulação local (Homologação): configure FOCUSNFE_TOKEN na Vercel para envio real."
        : "Endpoint /api/focusnfe indisponível localmente. Publique em servidor com FOCUSNFE_TOKEN.";
    } else {
      n.status = "erro";
      n.mensagem = "Falha na transmissão: " + e.message;
    }
  }
  lsSave(); renderNfses();
}
