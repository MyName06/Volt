# VoltFix v6 — Sistema de Gestão para Serviços Elétricos, Manutenção Predial e Reparos

## Novidades da Versão 6
- **Novo Editor de Horários (Matriz Semanal de Turnos & Exceções):**
  - Preenchimento rápido com presets (*Seg–Sex*, *Seg–Sáb*, *Com almoço 12h–13h30*, *Plantão 7 dias*).
  - Múltiplos turnos por dia da semana com botão **+ Turno** e botão **Replicar** (copia o expediente de um dia para os demais ativos em 1 clique).
  - Cadastro de **Exceções, Feriados e Plantões Especiais** por data específica (fechado o dia todo ou horário especial), aplicado tanto na empresa quanto individualmente por técnico.
- **Painel Operacional ao Vivo:** KPIs de faturamento, valores a receber, visitas do dia, alertas inteligentes e roteiro diário com atalhos diretos para Google Maps, WhatsApp e Ordem de Serviço.
- **Agenda Multi-Técnico & OS NR-10:** Alternância entre grade individual e equipe completa lado a lado, além de Ordem de Serviço com checklist NR-10, materiais do catálogo e impressão A4.
- **Orçamentos, Financeiro & NFS-e FocusNFE:** Propostas com mão de obra + materiais, duplicação, resumo para WhatsApp, exportação CSV e integração serverless com FocusNFE.

## Como Executar
1. Extraia `VoltFix-v6.zip` em uma pasta no seu computador.
2. Abra `index.html` no navegador (ou sirva com *Live Server* / `npx serve`).
3. Entre com o acesso de demonstração:
   - **Usuário:** `123`
   - **Senha:** `123`

## Configuração da FocusNFE em Produção (Vercel / Serverless)
1. Publique a pasta do projeto em um provedor com suporte a funções serverless (ex.: **Vercel**).
2. Configure a variável de ambiente `FOCUSNFE_TOKEN` no painel do provedor com o token da sua empresa na FocusNFE.
3. No sistema, acesse **Configurações → Fiscal NFS-e** e preencha Inscrição Municipal, Código IBGE, Item da LC 116, CNAE e Alíquota ISS.
