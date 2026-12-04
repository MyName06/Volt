// Serverless Function (Vercel / Netlify / Node) - Proxy seguro para FocusNFE
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido. Use POST." });
  }

  const token = process.env.FOCUSNFE_TOKEN;
  if (!token) {
    return res.status(500).json({
      status: "erro",
      mensagem: "Variável de ambiente FOCUSNFE_TOKEN não configurada no servidor."
    });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const { ref, ambiente = "homologacao", protocolo = "html_form", prestador, tomador, servico } = body;

    if (!ref || !servico || !tomador) {
      return res.status(400).json({ status: "erro", mensagem: "Dados obrigatórios da NFS-e ausentes." });
    }

    const baseUrl = ambiente === "producao"
      ? "https://api.focusnfe.com.br"
      : "https://homologacao.focusnfe.com.br";

    const url = `${baseUrl}/v2/nfse?ref=${encodeURIComponent(ref)}`;
    const authHeader = "Basic " + Buffer.from(`${token}:`).toString("base64");

    const nfsePayload = {
      data_emissao: new Date().toISOString(),
      prestador,
      tomador,
      servico
    };

    let fetchOpts;
    if (protocolo === "html_form") {
      const form = new URLSearchParams();
      form.append("payload", JSON.stringify(nfsePayload));
      fetchOpts = {
        method: "POST",
        headers: {
          "Authorization": authHeader,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: form.toString()
      };
    } else {
      fetchOpts = {
        method: "POST",
        headers: {
          "Authorization": authHeader,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(nfsePayload)
      };
    }

    const r = await fetch(url, fetchOpts);
    const data = await r.json().catch(() => ({}));

    if (!r.ok) {
      return res.status(r.status).json({
        status: "erro",
        mensagem: data.mensagem || data.erros?.[0]?.mensagem || `Erro FocusNFE (${r.status})`,
        detalhes: data
      });
    }

    return res.status(200).json({
      status: data.status || "processando",
      mensagem: data.mensagem || "NFS-e enviada para processamento na prefeitura.",
      dados: data
    });
  } catch (err) {
    return res.status(500).json({ status: "erro", mensagem: err.message });
  }
}
