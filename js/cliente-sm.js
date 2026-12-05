// =============================================================================
// cliente-sm.js: telas da social media DENTRO de um cliente (#/c/<id>/<tela>).
//   Resumo, Jornada do cliente, Calendário (lista ou mês, com painel lateral do
//   post), Ideias, Aprovações, Automações (só os campos, nada é gravado),
//   Cérebro, Briefings, Arquivos, Métricas, Relatórios, Recados e Configurações.
// Só reorganiza o que já existe: o banco não muda e as telas antigas são
// reaproveitadas por dentro. Nada daqui aparece para o cliente.
// =============================================================================
(function () {
"use strict";
const P = window.__portal;
const R = P.R;
const { S, ROTAS, $, $$, esc, hojeISO, mesAtual, somarDias, fmtData, nomeMes, avisar, erroAmigavel, abrirModal, fecharModal, abrirPainelLateral,
  confirmar, clienteAtual, PERGUNTAS_ONBOARDING, tempoRelativo } = P;
const { D, STATUS, INTERNOS, CH_ABERTOS, IDEIA_ST, ETAPAS_ONB, tag, nomeFormato, fmtDiaLongo, linkSeguro, capaUrl, gradiente, gradeMes, navMes,
  bolinha, bolinhaS, rotaCli, TELAS_ADMIN, TELAS_CLI_SM, rotear, agoraISO, LINK_DRIVE, prazoDias, notificar } = R;
const A = () => R.admin;   // admin.js carrega antes, mas lê na hora do uso

const mesDe = (args) => (args && /^\d{4}-\d{2}$/.test(args[0] || "") ? args[0] : mesAtual());
const cab = (titulo, sub = "", botao = "") => `<div class="cab-tela"><div><h1>${esc(titulo)}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}</div>${botao ? `<div class="cab-acao">${botao}</div>` : ""}</div>`;
const abas = (base, lista, atual) => `<div class="abas-seg">${lista.map(([k, n]) => `<a href="${esc(base + (k ? "/" + k : ""))}" class="${k === atual ? "on" : ""}">${esc(n)}</a>`).join("")}</div>`;
const COR_IDEIA = { nova: "azul", em_analise: "ambar", aprovada: "verde", nao_selecionada: "cinza", virou_pauta: "terra", arquivada: "cinza" };
const novoPost = (c) => ({ cliente_id: c.id, data: hojeISO(), status: "pauta", tema: "", formato: "carrossel", versao: 1, midias: [] });
// Guia recolhido no topo da Jornada: a ordem entre Portal e Claude para um cliente novo
const GUIA_ORDEM = [
  ["Portal", "Cadastre o cliente e libere o briefing."],
  ["Portal", "O cliente responde o briefing (ou você, em Briefings). Faça a reunião de alinhamento."],
  ["Portal", "Revise o briefing: Cérebro da Marca > Onboarding > Marcar como revisado."],
  ["Claude", "\"Faça o Cérebro da Marca do [cliente]\". Envie a pesquisa de público quando ele pedir e aprove."],
  ["Claude", "\"Gere as 30 ideias do [cliente]\". Aprove e ele grava no banco de ideias."],
  ["Portal", "Marque Cérebro aprovado e preencha a Ficha da skill (cadência, formatos, CTA)."],
  ["Portal", "Gere o arquivo do cliente e suba como skill no claude.ai. Fichas de produção só se houver arte ou vídeo."],
  ["Claude", "\"Gere o conteúdo mensal de [mês] do [cliente]\". Calendário, apresentação e posts vão para o Portal."],
  ["Portal", "Compartilhe a apresentação, envie os posts para aprovação e acompanhe os ajustes."],
];
const visto = (p) => (p.visivel_cliente ? "cliente vê" : "só interno");

// ================================================================= painel lateral do post
async function painelPost(p, depois = rotear) {
  const [capa, versoes] = await Promise.all([capaUrl(p).catch(() => ""), D.lista("post_versoes", { eq: { post_id: p.id }, ordem: "created_at" }).catch(() => [])]);
  const bloco = (titulo, texto, vazioTxt) => `<div class="pp-bloco"><h4>${esc(titulo)}</h4>${String(texto || "").trim() ? `<div class="pp-texto">${esc(texto)}</div>` : `<div class="muted">${esc(vazioTxt)}</div>`}</div>`;
  const painel = abrirPainelLateral(`<div class="modal-topo"><h2>${esc(p.tema || "Post")}</h2><button class="fechar" data-fechar aria-label="Fechar">×</button></div>
    <div class="linha" style="margin-bottom:14px">${bolinhaS(p.status)}<span class="muted">${esc(fmtDiaLongo(p.data))} · ${esc(nomeFormato(p.formato))} · versão ${Number(p.versao || 1)} · ${visto(p)}</span></div>
    <div class="pp-bloco"><h4>Arte</h4><div class="pp-arte" style="background:${capa ? `url('${esc(capa)}') center/cover` : gradiente(p.tema)}">${capa ? "" : `<span>${esc(nomeFormato(p.formato))}</span>`}</div>
      ${linkSeguro(p.link_drive) ? `<a href="${esc(p.link_drive)}" target="_blank" rel="noopener">Pasta no Drive ↗</a>` : `<span class="muted">Sem link do Drive ainda.</span>`}</div>
    ${bloco("Roteiro", p.roteiro, "Sem roteiro ainda.")}
    ${bloco("Legenda", p.legenda, "Sem legenda ainda.")}
    <div class="pp-bloco"><h4>Versões</h4>${versoes.length ? `<div class="lista">${versoes.map((v) => `<div><b>v${Number(v.versao || 1)}</b> <span class="muted">${esc(fmtData(v.created_at))}</span><br>${esc(String(v.motivo || "").replace(/^ajuste pedido: /, "Ajuste pedido: "))}</div>`).join("")}</div>`
      : `<div class="muted">Só a versão atual.</div>`}</div>
    <div class="pp-bloco pp-auto"><div class="entre"><h4 style="margin:0">Automação de comentário</h4><label class="chave-off" title="Disponível quando o Instagram for conectado"><input type="checkbox" disabled><span></span></label></div>
      <div class="muted" style="margin:6px 0 4px">Disponível quando o Instagram for conectado. Por enquanto nada é gravado nem enviado.</div>
      <label>Palavra-chave</label><input type="text" disabled placeholder="Ex.: QUERO">
      <label>Mensagem da DM</label><textarea disabled placeholder="O que a pessoa recebe no direct depois de comentar a palavra"></textarea></div>
    <div class="modal-rodape" id="pp-acoes">${A().botoesAcao(p, versoes)}<button class="btn pequeno" id="pp-editar">Editar post</button></div>`);
  A().ligarAcoes(painel, [p], depois);
  $("#pp-editar", painel).onclick = () => P.abrirPostSM(p, depois);
  return painel;
}

// ================================================================= Resumo
TELAS_CLI_SM.resumo = async (el) => {
  const c = clienteAtual(), hoje = hojeISO(), nv = navMes(mesAtual()), desde = new Date(Date.now() - 30 * 864e5).toISOString();
  const [pend, doMes, prox, tarefas, chamados, alts, falhas] = await Promise.all([
    D.lista("posts", { eq: { cliente_id: c.id }, in: { status: ["aprovacao", "ajuste"] }, ordem: "data" }),
    D.lista("posts", { eq: { cliente_id: c.id }, gte: { data: nv.ini }, lte: { data: nv.fim } }, "id,status"),
    D.lista("posts", { eq: { cliente_id: c.id }, gte: { data: hoje }, ordem: "data", limite: 5 }),
    D.lista("tarefas", { eq: { cliente_id: c.id }, in: { status: ["a_fazer", "em_execucao", "revisao"] }, ordem: "prazo" }),
    D.lista("chamados", { eq: { cliente_id: c.id }, in: { status: CH_ABERTOS }, ordem: "prazo" }),
    D.lista("briefing_alteracoes", { eq: { cliente_id: c.id, status: "pendente" } }),
    D.lista("ig_deliveries", { eq: { cliente_id: c.id, status: "erro" }, gte: { ts: desde } }, "id").catch(() => []),
  ]);
  const acoes = [];
  pend.forEach((p) => {
    const atrasada = p.status === "aprovacao" && p.prazo_aprovacao && p.prazo_aprovacao < hoje;
    acoes.push({ ord: p.status === "ajuste" || atrasada ? 0 : 2, cor: p.status === "ajuste" || atrasada ? "verm" : "ambar",
      st: p.status === "ajuste" ? "Ajuste pedido" : atrasada ? "Aprovação atrasada" : "Aguardando aprovação",
      txt: p.tema || "Post", sub: `${nomeFormato(p.formato)} · ${fmtDiaLongo(p.data)}${p.prazo_aprovacao ? " · prazo " + R.fmtDataCurta(p.prazo_aprovacao) : ""}`, post: p.id });
  });
  tarefas.filter((t) => !t.prazo || t.prazo <= somarDias(hoje, 7)).forEach((t) => acoes.push({ ord: t.prazo && t.prazo < hoje ? 0 : t.prazo === hoje ? 1 : 3,
    cor: t.prazo && t.prazo < hoje ? "verm" : t.prazo === hoje ? "ambar" : "azul", st: t.prazo && t.prazo < hoje ? "Tarefa atrasada" : t.prazo === hoje ? "Tarefa de hoje" : "Tarefa",
    txt: t.titulo, sub: [t.tipo, t.responsavel, t.prazo ? "prazo " + R.fmtDataCurta(t.prazo) : ""].filter(Boolean).join(" · "), tarefa: t.id }));
  chamados.forEach((x) => acoes.push({ ord: x.prazo && x.prazo < hoje ? 0 : 2, cor: x.prazo && x.prazo < hoje ? "verm" : "ambar", st: "Chamado",
    txt: x.categoria || "Chamado", sub: String(x.descricao || "").slice(0, 110), link: rotaCli(c.id, "chamados") }));
  alts.forEach((a) => acoes.push({ ord: 1, cor: "ambar", st: "Briefing", txt: "Alteração de briefing para aprovar", sub: "Enviada " + tempoRelativo(a.created_at), link: rotaCli(c.id, "briefings") }));
  if (falhas.length) acoes.push({ ord: 1, cor: "verm", st: "Automação", txt: `${falhas.length} falha(s) de automação nos últimos 30 dias`, sub: "Envios que não chegaram", link: rotaCli(c.id, "automacoes") });
  acoes.sort((a, b) => a.ord - b.ord);
  const alvo = Number((c.escopo || {}).posts_mes || 0) || Number((c.escopo || {}).posts_semana || 0) * 4 || doMes.length;
  const publicados = doMes.filter((p) => p.status === "publicado").length, aprovados = doMes.filter((p) => ["aprovado", "agendado"].includes(p.status)).length;
  const pc = alvo ? Math.min(100, Math.round((publicados / alvo) * 100)) : 0;
  el.innerHTML = cab(c.nome, [c.instagram, c.plano].filter(Boolean).map(esc).join(" · ") || "Resumo do cliente", `<button class="btn primario" id="rs-novo">+ Novo post</button>`) + `
    <div class="cartao"><div class="entre"><h3 style="margin:0">Precisa de ação</h3><span class="muted">${acoes.length ? acoes.length + " item(ns)" : ""}</span></div>
      <div class="lista acoes-lista">${acoes.map((a, i) => `<div class="acao-item" ${a.post ? `data-post="${esc(a.post)}"` : a.link ? `data-ir="${esc(a.link)}"` : ""}>
        ${a.tarefa ? `<input type="checkbox" data-concluir="${esc(a.tarefa)}" aria-label="Concluir tarefa">` : ""}<div class="cresce"><b>${esc(a.txt)}</b><br><span class="muted">${esc(a.sub)}</span></div>${bolinha(a.st, a.cor)}</div>`).join("")
        || `<div class="muted">Nada pendente. Tudo em dia com este cliente.</div>`}</div>
      <div class="linha" style="margin-top:10px"><a class="btn pequeno fantasma" href="${esc(rotaCli(c.id, "tarefas"))}">Todas as tarefas</a><a class="btn pequeno fantasma" href="${esc(rotaCli(c.id, "chamados"))}">Todos os chamados</a></div></div>
    <div class="grid g2">
      <div class="cartao"><h3>Progresso do mês</h3><div class="num-medio">${publicados} <span class="muted">de ${alvo} publicados</span></div>
        <div class="barra"><span style="width:${pc}%"></span></div>
        <div class="linha" style="margin-top:10px">${bolinha(aprovados + " aprovados ou agendados", "verde")}${bolinha(pend.filter((p) => p.status === "aprovacao").length + " com o cliente", "ambar")}</div></div>
      <div class="cartao"><div class="entre"><h3 style="margin:0">Próximos posts</h3><a class="muted" href="${esc(rotaCli(c.id, "calendario"))}">Calendário</a></div>
        <div class="lista">${prox.map((p) => `<div class="acao-item" data-post="${esc(p.id)}"><div class="cresce"><b>${esc(p.tema || "Post")}</b><br><span class="muted">${esc(fmtDiaLongo(p.data))} · ${esc(nomeFormato(p.formato))}</span></div>${bolinhaS(p.status)}</div>`).join("")
          || `<div class="muted">Nenhum post daqui para frente.</div>`}</div></div>
    </div>`;
  const todos = [...pend, ...prox];
  $$("[data-post]", el).forEach((d) => d.onclick = async () => { const p = todos.find((x) => x.id === d.dataset.post) || await D.um("posts", { eq: { id: d.dataset.post } }); if (p) painelPost(p); });
  $$("[data-ir]", el).forEach((d) => d.onclick = () => { location.hash = d.dataset.ir; });
  $$("[data-concluir]", el).forEach((b) => { b.onclick = (ev) => ev.stopPropagation(); b.onchange = async () => {
    try { await D.atualizar("tarefas", { id: b.dataset.concluir }, { status: "concluido" }); avisar("Tarefa concluída.", "ok"); rotear(); } catch (e) { b.checked = false; avisar(erroAmigavel(e), "erro"); }
  }; });
  $("#rs-novo").onclick = () => P.abrirPostSM(novoPost(c), rotear);
};

// Tarefas (kanban) e chamados do cliente: abertos a partir do Resumo
TELAS_CLI_SM.tarefas = async (el, args) => { el.innerHTML = `<a class="voltar-tela" href="${esc(rotaCli(S.clienteId))}">← Resumo</a><div></div>`; await TELAS_ADMIN.producao(el.lastElementChild, args); };
TELAS_CLI_SM.chamados = async (el, args) => { el.innerHTML = `<a class="voltar-tela" href="${esc(rotaCli(S.clienteId))}">← Resumo</a><div></div>`; await TELAS_ADMIN.chamados(el.lastElementChild, args); };

// ================================================================= Jornada do cliente
const ITEM_CEREBRO_OK = "Cérebro aprovado por você";
TELAS_CLI_SM.jornada = async (el, args) => {
  const c = clienteAtual();
  if (args[0] === "fichas") {
    el.innerHTML = `<a class="voltar-tela" href="${esc(rotaCli(c.id, "jornada"))}">← Jornada do cliente</a><div></div>`;
    return TELAS_ADMIN.planejamento(el.lastElementChild);
  }
  const O = R.operacao;
  const [onbReg, cfgRegs, ob, cer, nIdeias, planReg, contas, modelo, prompts] = await Promise.all([
    R.registros("onboarding", c.id), D.lista("operacao", { eq: { cliente_id: c.id, mes: "config" } }), D.um("onboarding", { eq: { cliente_id: c.id } }),
    D.um("cerebro", { eq: { cliente_id: c.id } }), D.contar("ideias", { eq: { cliente_id: c.id } }), R.registros("planejamento", c.id),
    D.lista("ig_contas_publico", { eq: { cliente_id: c.id } }).catch(() => []),
    D.lista("operacao_modelo", { eq: { grupo: "config" }, ordem: "ordem" }).catch(() => []), D.lista("prompts_modelo", { ordem: "ordem" }).catch(() => []),
  ]);
  const etapaCfg = (k) => modelo.find((e) => e.chave === k) || null;
  const onb = Object.assign({}, R.etapasOnb(onbReg[0]));
  const cfg = (k) => cfgRegs.find((r) => r.etapa === k) || null;
  const cfgFeita = (k) => !!(cfg(k) || {}).feita;
  const mdTexto = (cer || {}).conteudo_md || "";
  const secoesOk = O.CEREBRO_SECOES.filter(([, pal]) => !!O.secaoCerebro(mdTexto, pal).replace(/\[.*?\]/g, "").trim()).length;
  const cerebroCheio = secoesOk === O.CEREBRO_SECOES.length;
  const regCer = cfg("cerebro"), aprovado = !!regCer && ((Array.isArray(regCer.checklist) && regCer.checklist.includes(ITEM_CEREBRO_OK)) || regCer.feita);
  const fichaFalta = O.FICHA_CAMPOS.filter(([k]) => !String(c[k] || "").trim()).length;
  const fichas = c.fichas && typeof c.fichas === "object" ? c.fichas : {};
  const fpTotal = O.FICHAS_PROD.reduce((s, [, , cs]) => s + cs.length, 0), fpOk = O.FICHAS_PROD.reduce((s, [k, , cs]) => s + cs.filter((cp) => String((fichas[k] || {})[cp] || "").trim()).length, 0);
  const compartilhou = R.materiaisPlan(planReg[0]).some((x) => x.compartilhado);
  const igAtivo = contas.some((x) => x.situacao === "ativa");
  const stOb = (ob || {}).status;
  const fichasUrl = rotaCli(c.id, "jornada", "fichas");
  // Cada item: auto (o banco mostra que está feito), onb (caixinha do onboarding), cfg (passo da configuração em operacao)
  const ETAPAS = [
    ["Entrada", [
      { id: "cadastro", n: "Cadastro e plano", onb: "onb1", auto: !!c.plano, det: c.plano || "Sem plano no cadastro", link: rotaCli(c.id, "config") },
      { id: "acesso", n: "Acesso ao portal liberado", onb: "onb2" },
      { id: "boas", n: "Mensagem de boas-vindas enviada", onb: "onb3" }]],
    ["Briefing", [
      { id: "br-lib", n: "Briefing liberado", onb: "onb4" },
      { id: "br-resp", n: "Briefing respondido", onb: "onb5", auto: ["enviado", "revisado"].includes(stOb), det: ob ? `${ob.progresso || 0}% respondido` : "Ainda não começou", link: rotaCli(c.id, "briefings") },
      { id: "br-anal", n: "Briefing analisado", onb: "onb6", auto: stOb === "revisado", link: rotaCli(c.id, "briefings") },
      { id: "br-reun", n: "Reunião de alinhamento", onb: "onb7" }]],
    ["Pesquisa e Cérebro", [
      { id: "perfil", n: "Perfil que faz seguir", cfg: "perfil" },
      { id: "pesquisa", n: "Pesquisa de público", cfg: "pesquisa" },
      { id: "cer-cheio", n: "Cérebro preenchido", soAuto: true, auto: cerebroCheio, det: `${secoesOk} de ${O.CEREBRO_SECOES.length} seções no banco`, link: rotaCli(c.id, "cerebro") },
      { id: "ideias30", n: "30 ideias", soAuto: true, auto: nIdeias >= 30, det: `${nIdeias} de 30 no banco de ideias`, link: rotaCli(c.id, "ideias") },
      { id: "cer-ok", n: "Cérebro aprovado", cerebro: true, bloqueio: cerebroCheio ? "" : "Libera quando todas as seções do Cérebro estiverem preenchidas" }]],
    ["Pronto para produzir", [
      { id: "ficha", n: "Ficha da skill", soAuto: true, auto: fichaFalta === 0, det: fichaFalta ? `${fichaFalta} campo(s) não definido(s)` : "Completa", link: fichasUrl },
      { id: "fichas", n: "Fichas de produção", cfg: "fichas", auto: fpOk === fpTotal, det: `${fpOk} de ${fpTotal} campos`, link: fichasUrl },
      { id: "skill", n: "Skill gerada", cfg: "skill", link: fichasUrl },
      { id: "plan", n: "Planejamento compartilhado", soAuto: true, auto: compartilhou, det: compartilhou ? "Material em Arquivos do cliente" : "Nenhum material compartilhado", link: fichasUrl },
      { id: "ig", n: "Instagram conectado e automações liberadas", onb: "j_instagram", auto: igAtivo, det: igAtivo ? "Conta conectada" : "Marque quando estiver liberado" }]],
  ];
  const feito = (it) => it.cerebro ? cerebroCheio && aprovado : !!it.auto || (it.onb ? !!onb[it.onb] : false) || (it.cfg ? cfgFeita(it.cfg) : false);
  const todos = ETAPAS.flatMap(([, l]) => l), nFeitos = todos.filter(feito).length, pc = Math.round((nFeitos / todos.length) * 100);
  const falta = todos.filter((it) => !feito(it));
  // O passo "Cérebro e 30 ideias" da configuração fica feito quando os três estão prontos (nunca desmarca sozinho)
  if (regCer && !regCer.feita && cerebroCheio && aprovado && nIdeias >= 30) {
    try { await D.upsert("operacao", { cliente_id: c.id, mes: "config", etapa: "cerebro", feita: true, feita_em: agoraISO(), checklist: regCer.checklist || [] }, "cliente_id,mes,etapa"); } catch (_) { /* tenta na próxima */ }
  }
  const linhaItem = (it) => {
    const ok = feito(it), bloqueado = !!it.bloqueio && !ok;
    const marcavel = !it.soAuto && !(it.auto && !it.cerebro) && !bloqueado;
    const caixa = marcavel ? `<input type="checkbox" data-item="${esc(it.id)}" ${ok ? "checked" : ""} aria-label="${esc(it.n)}">` : `<span class="caixa-fixa ${ok ? "ok" : ""}">${ok ? "✓" : ""}</span>`;
    const det = bloqueado ? it.bloqueio : it.det || (it.auto && !it.cerebro ? "Confirmado pelo banco" : "");
    const chaveCfg = it.cerebro ? "cerebro" : it.cfg;
    const como = chaveCfg && etapaCfg(chaveCfg) ? `<button class="btn pequeno fantasma" data-como="${esc(chaveCfg)}">Como fazer</button>` : "";
    return `<div class="j-item ${ok ? "feito" : ""}">${caixa}<div class="cresce"><span>${esc(it.n)}</span>${det ? `<br><span class="muted">${esc(det)}</span>` : ""}</div>${como}${it.link ? `<a class="muted" href="${esc(it.link)}">Abrir</a>` : ""}</div>`;
  };
  el.innerHTML = cab("Jornada do cliente", "Onboarding, planejamento e a configuração da operação num checklist só.", `<a class="btn primario" href="${esc(fichasUrl)}">Fichas e planejamento</a>`) + `
    <div class="cartao j-topo"><div class="entre"><div><div class="num-medio">${pc}% <span class="muted">pronto para produzir</span></div></div>${pc === 100 ? bolinha("Pronto para produzir", "verde") : bolinha(falta.length + " passo(s) faltando", "ambar")}</div>
      <div class="barra"><span style="width:${pc}%"></span></div>
      ${falta.length ? `<div class="j-falta"><b>O que falta</b><ul>${falta.slice(0, 8).map((it) => `<li>${it.link ? `<a href="${esc(it.link)}">${esc(it.n)}</a>` : esc(it.n)}</li>`).join("")}${falta.length > 8 ? `<li class="muted">e mais ${falta.length - 8}</li>` : ""}</ul></div>` : ""}</div>
    <details class="cartao j-guia"><summary>A ordem de um cliente novo <span class="muted">Portal e Claude</span></summary>
      <p class="muted">O Portal guarda tudo e é onde o cliente participa. O Claude pensa e escreve, e grava no Portal sozinho.</p>
      <ol>${GUIA_ORDEM.map(([onde, txt]) => `<li><span class="j-onde ${onde === "Claude" ? "claude" : ""}">${onde}</span>${esc(txt)}</li>`).join("")}</ol>
      <p class="muted">Nos meses seguintes, só os passos 8 e 9.</p></details>
    <div class="grid g2">${ETAPAS.map(([titulo, itens], i) => { const n = itens.filter(feito).length;
      return `<div class="cartao"><div class="entre"><h3 style="margin:0">${i + 1}. ${esc(titulo)}</h3>${bolinha(`${n} de ${itens.length}`, n === itens.length ? "verde" : n ? "ambar" : "cinza")}</div>
        <div class="j-lista">${itens.map(linhaItem).join("")}</div></div>`; }).join("")}</div>`;

  $$("[data-como]", el).forEach((b) => b.onclick = () => O.comoFazer(etapaCfg(b.dataset.como), c, cer, prompts, cfg(b.dataset.como), { semConcluir: b.dataset.como === "cerebro" }));
  // ---- gravação: onboarding (registro único), passos da configuração (operacao, mes = 'config')
  const salvarCfg = async (k, campos) => {
    const r = cfg(k) || {};
    await D.upsert("operacao", Object.assign({ cliente_id: c.id, mes: "config", etapa: k, feita: !!r.feita, checklist: Array.isArray(r.checklist) ? r.checklist : [] }, campos), "cliente_id,mes,etapa");
  };
  $$("[data-item]", el).forEach((b) => b.onchange = async () => {
    const it = todos.find((x) => x.id === b.dataset.item), marcar = b.checked;
    try {
      if (it.onb) {
        if (marcar) onb[it.onb] = agoraISO(); else delete onb[it.onb];
        const etapa3 = ETAPAS[2][1].every((x) => x.id === it.id ? marcar : feito(x));
        if (etapa3) onb.onb8 = onb.onb8 || agoraISO();
        const completo = ETAPAS_ONB.every((_, i) => onb["onb" + (i + 1)]);
        await R.salvarRegistro(c.id, "onboarding", onb, { feita: completo, feita_em: completo ? agoraISO() : null });
      } else if (it.cfg) {
        await salvarCfg(it.cfg, { feita: marcar, feita_em: marcar ? agoraISO() : null });
      } else if (it.cerebro) {
        const lista = new Set(Array.isArray((regCer || {}).checklist) ? regCer.checklist : []);
        if (marcar) lista.add(ITEM_CEREBRO_OK); else lista.delete(ITEM_CEREBRO_OK);
        const pronto = marcar && cerebroCheio && nIdeias >= 30;
        await salvarCfg("cerebro", { checklist: [...lista], feita: pronto, feita_em: pronto ? agoraISO() : null });
      }
      rotear();
    } catch (e) { b.checked = !marcar; avisar(erroAmigavel(e), "erro"); }
  });
};

// ================================================================= Calendário
// Posts que ainda não foram para o cliente: podem ir para aprovação em lote.
const enviavel = (p) => INTERNOS.includes(p.status) || p.status === "planejado";
TELAS_CLI_SM.calendario = async (el, args) => {
  const c = clienteAtual(), mes = mesDe(args), nv = navMes(mes);
  const vista = S.calVista || "lista", filtro = S.calFiltro || "";
  const posts = await D.lista("posts", { eq: { cliente_id: c.id }, gte: { data: nv.ini }, lte: { data: nv.fim }, ordem: "data" });
  const lista = posts.filter((p) => !filtro || p.status === filtro);
  const base = rotaCli(c.id, "calendario");
  const enviaveis = lista.filter(enviavel);
  const modoSel = vista === "lista" && !!S.calSelecionando && enviaveis.length > 0;
  const sel = new Set();
  const caixa = (on) => `<span class="caixa-sel${on ? " on" : ""}" aria-hidden="true"></span>`;
  const linha = (p) => {
    const pode = modoSel && enviavel(p);
    return `<button class="post-linha${modoSel && !pode ? " pl-fora" : ""}" data-post="${esc(p.id)}"${modoSel && !pode ? " disabled" : ""}${pode ? ' aria-pressed="false"' : ""}>${modoSel ? (pode ? caixa(false) : `<span class="caixa-vaga"></span>`) : ""}<span class="pl-data">${esc(fmtDiaLongo(p.data))}</span>
          <span class="cresce"><b>${esc(p.tema || "(sem tema)")}</b><br><span class="muted">${esc(nomeFormato(p.formato))} · ${visto(p)}</span></span>${bolinhaS(p.status)}</button>`;
  };
  el.innerHTML = cab("Calendário", `${esc(c.nome)} · tudo do mês, inclusive o que ainda é interno.`, `<button class="btn primario" id="cl-novo">+ Novo post</button>`) + `
    <div class="barra-ferr"><div class="linha"><a class="btn pequeno" href="${esc(base + "/" + nv.ant)}" aria-label="Mês anterior">‹</a><b class="mes-nome">${esc(nv.nome)}</b><a class="btn pequeno" href="${esc(base + "/" + nv.prox)}" aria-label="Próximo mês">›</a></div>
      <div class="linha">${vista === "lista" && enviaveis.length ? `<button class="btn pequeno" id="cl-sel">${modoSel ? "Cancelar" : "Selecionar"}</button>` : ""}<div class="abas-seg"><button data-vista="lista" class="${vista === "lista" ? "on" : ""}">Lista</button><button data-vista="mes" class="${vista === "mes" ? "on" : ""}">Mês</button></div>
        <select id="cl-filtro" aria-label="Filtrar por status" style="width:auto"><option value="">Todos os status</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === filtro ? "selected" : ""}>${esc(v[0])}</option>`).join("")}</select></div></div>
    ${vista === "mes" ? `<div class="cartao">${gradeMes(mes, lista, { datas: R.datasDoMes(mes) })}</div>`
      : `<div class="cartao lista-posts">${modoSel ? `<button class="post-linha sel-todos" id="cl-todos" aria-pressed="false">${caixa(false)}<span class="cresce"><b>Selecionar tudo</b> <span class="muted">· ${enviaveis.length} ainda não ${enviaveis.length === 1 ? "foi" : "foram"} para o cliente</span></span></button>` : ""}${lista.map(linha).join("")
        || `<div class="muted" style="padding:8px 0">Nenhum post${filtro ? " com este status" : ""} em ${esc(nv.nome.toLowerCase())}.</div>`}</div>
      ${modoSel ? `<div class="barra-sel"><span id="cl-cont">Nenhum selecionado</span><button class="btn primario" id="cl-enviar" disabled>Enviar para aprovação</button></div>` : ""}`}`;
  $$("[data-vista]", el).forEach((b) => b.onclick = () => { S.calVista = b.dataset.vista; rotear(); });
  $("#cl-filtro").onchange = (e) => { S.calFiltro = e.target.value; rotear(); };
  $("#cl-novo").onclick = () => P.abrirPostSM(Object.assign(novoPost(c), { data: mes === mesAtual() ? hojeISO() : nv.ini }), rotear);
  if ($("#cl-sel")) $("#cl-sel").onclick = () => { S.calSelecionando = !modoSel; rotear(); };
  if (!modoSel) { $$("[data-post]", el).forEach((b) => b.onclick = () => painelPost(posts.find((x) => x.id === b.dataset.post))); return; }
  const marcar = (b, on) => { b.setAttribute("aria-pressed", on ? "true" : "false"); $(".caixa-sel", b).classList.toggle("on", on); };
  const atualizar = () => {
    const n = sel.size, todos = n === enviaveis.length;
    marcar($("#cl-todos"), todos);
    $("#cl-cont").innerHTML = n ? `<b>${n}</b> ${n === 1 ? "selecionado" : "selecionados"}` : "Nenhum selecionado";
    $("#cl-enviar").disabled = !n;
  };
  $$("[data-post]:not([disabled])", el).forEach((b) => b.onclick = () => {
    const id = b.dataset.post, on = !sel.has(id);
    on ? sel.add(id) : sel.delete(id); marcar(b, on); atualizar();
  });
  $("#cl-todos").onclick = () => {
    const todos = sel.size < enviaveis.length;
    sel.clear(); if (todos) enviaveis.forEach((p) => sel.add(p.id));
    $$("[data-post]:not([disabled])", el).forEach((b) => marcar(b, todos)); atualizar();
  };
  $("#cl-enviar").onclick = () => enviarLote(c, enviaveis.filter((p) => sel.has(p.id)), $("#cl-enviar"));
};

/** Envia vários posts para aprovação de uma vez: um aviso só para o cliente. Sem link do Drive, o post fica de fora. */
async function enviarLote(c, escolhidos, btn) {
  // YAP ainda não gravado vai sem link: a cliente aprova o roteiro e grava.
  const yap = (p) => /^Tipo:\s*YAP/i.test(String(p.roteiro || "")) && !LINK_DRIVE.test(p.link_drive || "");
  const vao = escolhidos.filter((p) => LINK_DRIVE.test(p.link_drive || "") || yap(p)), sem = escolhidos.length - vao.length, nYap = vao.filter(yap).length;
  if (!vao.length) { avisar("Nenhum dos selecionados tem o link do Drive. Coloque o link no post antes de enviar.", "erro"); return; }
  const n = vao.length, dias = prazoDias(c);
  const msg = `Enviar ${n} ${n === 1 ? "post" : "posts"} para aprovação? ${c.nome} passa a ver ${n === 1 ? "este conteúdo" : "estes conteúdos"} e recebe um aviso só, com prazo de ${dias} ${dias === 1 ? "dia" : "dias"} para aprovar.`
    + (nYap ? ` ${nYap === 1 ? "O YAP vai" : `Os ${nYap} YAP vão`} só com o roteiro, para gravar.` : "")
    + (sem ? ` ${sem} ${sem === 1 ? "fica" : "ficam"} de fora porque ainda não ${sem === 1 ? "tem" : "têm"} o link do Drive.` : "");
  if (!(await confirmar(msg, "Enviar para aprovação"))) return;
  btn.disabled = true;
  const prazo = somarDias(hojeISO(), dias);
  let ok = 0;
  for (let i = 0; i < n; i += 8) {
    btn.textContent = `Enviando ${Math.min(i + 8, n)} de ${n}...`;
    const r = await Promise.allSettled(vao.slice(i, i + 8).map((p) => D.atualizar("posts", { id: p.id }, {
      status: "aprovacao", visivel_cliente: true, versao: Math.max(1, Number(p.versao || 1)), prazo_aprovacao: prazo })));
    ok += r.filter((x) => x.status === "fulfilled").length;
  }
  if (ok) await notificar("cliente", c.id, ok === 1 ? `Conteúdo disponível para aprovação: ${vao[0].tema}` : `${ok} conteúdos disponíveis para aprovação`, `#/aprovacoes/${String(vao[0].data).slice(0, 7)}`);
  S.calSelecionando = false;
  if (ok === n) avisar(`${ok} ${ok === 1 ? "post enviado" : "posts enviados"} para aprovação.${sem ? ` ${sem} sem link do Drive ${sem === 1 ? "ficou" : "ficaram"} de fora.` : ""}`, "ok");
  else avisar(`${ok} de ${n} enviados. Os outros não foram, tente de novo.`, "erro");
  rotear();
}

// ================================================================= Ideias
TELAS_CLI_SM.ideias = async (el, args) => {
  const c = clienteAtual(), base = rotaCli(c.id, "ideias");
  const aba = ["ganchos", "pensar"].includes(args[0]) ? args[0] : "";
  const topo = abas(base, [["", "Ideias"], ["pensar", "Para pensar depois"], ["ganchos", "Ganchos e prompts"]], aba);
  if (aba === "ganchos") { el.innerHTML = topo + `<div></div>`; return ROTAS.conteudo(el.lastElementChild); }
  if (aba === "pensar") return telaPensar(el, c, topo);
  const ideias = await D.lista("ideias", { eq: { cliente_id: c.id }, ordem: "-created_at" });
  const f = S.filtroIdeia || "";
  const lista = ideias.filter((i) => !f || i.status === f);
  el.innerHTML = cab("Ideias", `${ideias.length} no banco de ideias de ${esc(c.nome)}.`, `<button class="btn primario" id="id-nova">+ Nova ideia</button>`) + topo + `
    <div class="linha" style="margin-bottom:12px"><select id="id-f" style="width:auto" aria-label="Filtrar por status"><option value="">Todos os status</option>${Object.entries(IDEIA_ST).map(([k, v]) => `<option value="${k}" ${k === f ? "selected" : ""}>${esc(v[0])}</option>`).join("")}</select></div>
    <div class="cartao lista-posts">${lista.map((i) => `<button class="post-linha" data-ideia="${esc(i.id)}"><span class="cresce"><b>${esc(i.titulo || String(i.conteudo || "Ideia").slice(0, 70))}</b><br>
        <span class="muted">${i.autor === "social_media" ? "Sua" : "Do cliente"} · ${esc(tempoRelativo(i.created_at))}${i.categoria ? " · " + esc(i.categoria) : ""}</span></span>${bolinha((IDEIA_ST[i.status] || [i.status])[0], COR_IDEIA[i.status] || "cinza")}</button>`).join("")
      || `<div class="muted" style="padding:8px 0">Nenhuma ideia${f ? " com este status" : " ainda"}.</div>`}</div>`;
  $("#id-f").onchange = (e) => { S.filtroIdeia = e.target.value; rotear(); };
  $$("[data-ideia]", el).forEach((b) => b.onclick = () => A().verIdeia(b.dataset.ideia));
  $("#id-nova").onclick = () => {
    const m = abrirModal("Nova ideia", `<form id="f-ni"><label>Título</label><input type="text" id="ni-t" required>
      <label>Tipo</label><select id="ni-cat">${["Ideia de conteúdo", "Ideia estratégica", "Referência", "Campanha", "Tendência"].map((x) => `<option>${x}</option>`).join("")}</select>
      <label>Descrição</label><textarea id="ni-d"></textarea><label>Link (opcional)</label><input type="url" id="ni-l" placeholder="https://...">
      <div class="modal-rodape"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn primario">Salvar ideia</button></div></form>`);
    $("#f-ni", m).onsubmit = async (ev) => {
      ev.preventDefault();
      const link = $("#ni-l", m).value.trim();
      if (link && !linkSeguro(link)) { avisar("O link precisa começar com https://", "erro"); return; }
      try {
        await D.inserir("ideias", { cliente_id: c.id, autor: "social_media", status: "nova", tipo: "texto", titulo: $("#ni-t", m).value.trim(), categoria: $("#ni-cat", m).value,
          conteudo: $("#ni-d", m).value.trim() || null, link: link || null });
        fecharModal(); avisar("Ideia salva. O cliente vê as ideias em Ideias e Referências.", "ok"); rotear();
      } catch (e) { avisar(erroAmigavel(e), "erro"); }
    };
  };
};

// ================================================================= Para pensar depois (só a social media vê)
// configuracoes.pauta: [{ id, cliente_id, titulo, texto, criado_em, feito }]. Os clientes não leem configuracoes.
async function lerPauta() { const cfg = await D.um("configuracoes", { eq: { id: 1 } }).catch(() => null); return cfg && Array.isArray(cfg.pauta) ? cfg.pauta : []; }
async function mudarPauta(fn) { const lista = fn(await lerPauta()); await D.upsert("configuracoes", { id: 1, pauta: lista }, "id"); }
R.pauta = { ler: lerPauta, mudar: mudarPauta };

async function telaPensar(el, c, topo) {
  const meus = (await lerPauta()).filter((x) => x.cliente_id === c.id);
  const abertos = meus.filter((x) => !x.feito), feitos = meus.filter((x) => x.feito);
  const linha = (x) => `<button class="post-linha" data-pensar="${esc(x.id)}"><span class="cresce"><b>${esc(x.titulo || "Sem título")}</b><br>
      <span class="muted">${esc(x.criado_em ? new Date(x.criado_em).toLocaleDateString("pt-BR") : "")}${x.texto ? " · " + esc(String(x.texto).slice(0, 90)) : ""}</span></span>${x.feito ? bolinha("Resolvido", "verde") : bolinha("Para pensar", "ambar")}</button>`;
  el.innerHTML = cab("Para pensar depois", `Assuntos sem urgência de ${esc(c.nome)}: mudanças futuras, ideias para amadurecer. Só você vê, o cliente não tem acesso.`,
    `<button class="btn primario" id="pp-novo">+ Novo assunto</button>`) + topo + `
    <div class="cartao lista-posts">${abertos.map(linha).join("") || `<div class="muted" style="padding:8px 0">Nada guardado para pensar depois.</div>`}</div>
    ${feitos.length ? `<details class="cartao"><summary>Já resolvidos (${feitos.length})</summary><div class="lista-posts">${feitos.map(linha).join("")}</div></details>` : ""}`;
  const editar = (x) => {
    const novo = !x;
    const m = abrirModal(novo ? "Novo assunto para pensar" : "Para pensar depois", `<form id="f-pp"><label>Assunto</label><input type="text" id="pp-t" required value="${esc((x || {}).titulo || "")}">
      <label>Anotações</label><textarea id="pp-d" rows="6">${esc((x || {}).texto || "")}</textarea>
      ${novo ? "" : `<label class="linha"><input type="checkbox" id="pp-f" ${x.feito ? "checked" : ""} style="width:auto"> Já resolvi</label>`}
      <div class="modal-rodape">${novo ? "" : `<button type="button" class="btn alerta" id="pp-del">Excluir</button>`}<button type="button" class="btn" data-fechar>Cancelar</button><button class="btn primario">Salvar</button></div></form>`);
    $("#f-pp", m).onsubmit = async (ev) => {
      ev.preventDefault();
      const dados = { titulo: $("#pp-t", m).value.trim(), texto: $("#pp-d", m).value.trim() };
      try {
        if (novo) await mudarPauta((l) => [Object.assign({ id: P.uid(), cliente_id: c.id, criado_em: agoraISO(), feito: false }, dados), ...l]);
        else { dados.feito = $("#pp-f", m).checked; await mudarPauta((l) => l.map((y) => (y.id === x.id ? Object.assign({}, y, dados) : y))); }
        fecharModal(); avisar("Salvo.", "ok"); rotear();
      } catch (e) { avisar(erroAmigavel(e), "erro"); }
    };
    if (!novo) $("#pp-del", m).onclick = async () => {
      if (!(await confirmar(`Excluir "${x.titulo || "este assunto"}"? Não dá para desfazer.`, "Excluir", true))) return;
      try { await mudarPauta((l) => l.filter((y) => y.id !== x.id)); avisar("Excluído.", "ok"); rotear(); } catch (e) { avisar(erroAmigavel(e), "erro"); }
    };
  };
  $("#pp-novo").onclick = () => editar(null);
  $$("[data-pensar]", el).forEach((b) => b.onclick = () => editar(meus.find((x) => x.id === b.dataset.pensar)));
}

// ================================================================= Aprovações
TELAS_CLI_SM.aprovacoes = async (el) => {
  const c = clienteAtual(), hoje = hojeISO();
  const posts = await D.lista("posts", { eq: { cliente_id: c.id }, in: { status: ["aprovacao", "ajuste"] }, ordem: "data" });
  const ids = posts.map((p) => p.id);
  const [pedidos, versoes] = ids.length ? await Promise.all([
    D.lista("aprovacoes", { eq: { decisao: "ajuste" }, in: { post_id: ids }, ordem: "-created_at" }), D.lista("post_versoes", { in: { post_id: ids } }),
  ]) : [[], []];
  const grupo = (titulo, lista, vazioTxt) => `<div class="cartao"><div class="entre"><h3 style="margin:0">${esc(titulo)}</h3><span class="muted">${lista.length}</span></div>
    <div class="lista">${lista.map((p) => { const atrasada = p.status === "aprovacao" && p.prazo_aprovacao && p.prazo_aprovacao < hoje, pd = pedidos.find((a) => a.post_id === p.id);
      return `<div class="acao-item"><div class="cresce" data-post="${esc(p.id)}" style="cursor:pointer"><b>${esc(p.tema || "Post")}</b><br><span class="muted">${esc(nomeFormato(p.formato))} · ${esc(fmtDiaLongo(p.data))} · v${Number(p.versao || 1)}${p.prazo_aprovacao ? " · prazo " + esc(R.fmtDataCurta(p.prazo_aprovacao)) : ""}</span>
        ${p.status === "ajuste" && pd ? `<br><span class="pedido">"${esc(String(pd.comentario || "").slice(0, 140))}"${pd.trecho ? ` (${esc(pd.trecho)})` : ""}</span>` : ""}</div>
        <div class="acoes-col">${p.status === "ajuste" ? bolinha("Ajuste pedido", "verm") : atrasada ? bolinha("Atrasada", "verm") : bolinha("No prazo", "ambar")}${A().botoesAcao(p, versoes.filter((v) => v.post_id === p.id))}</div></div>`; }).join("")
      || `<div class="muted">${esc(vazioTxt)}</div>`}</div></div>`;
  el.innerHTML = cab("Aprovações", `O que está com o cliente e o que ele pediu para ajustar. Sem resposta, nada é aprovado sozinho.`) +
    grupo("Ajustes pedidos", posts.filter((p) => p.status === "ajuste"), "Nenhum ajuste pedido.") +
    grupo("Aguardando o cliente", posts.filter((p) => p.status === "aprovacao"), "Nada aguardando o cliente.");
  A().ligarAcoes(el, posts, rotear);
  $$("[data-post]", el).forEach((d) => d.onclick = () => painelPost(posts.find((x) => x.id === d.dataset.post)));
};

// ================================================================= Automações (só os campos: nada é gravado nem enviado)
TELAS_CLI_SM.automacoes = async (el) => {
  const c = clienteAtual(), desde = new Date(Date.now() - 30 * 864e5).toISOString();
  const [autos, envios, posts] = await Promise.all([
    D.lista("ig_automations", { eq: { cliente_id: c.id }, ordem: "nome" }).catch(() => []),
    D.lista("ig_deliveries", { eq: { cliente_id: c.id }, gte: { ts: desde } }, "automation_id,status,canal").catch(() => []),
    D.lista("posts", { eq: { cliente_id: c.id }, gte: { data: somarDias(hojeISO(), -60) }, ordem: "-data", limite: 60 }, "id,tema,data").catch(() => []),
  ]);
  const ok = (id) => envios.filter((x) => (!id || x.automation_id === id) && x.status === "ok").length;
  const erro = (id) => envios.filter((x) => (!id || x.automation_id === id) && x.status === "erro").length;
  const palavras = (a) => String(a.keyword || "").split(",").map((k) => k.trim()).filter(Boolean);
  const onde = (a) => (a.media_ids || []).length ? `${a.media_ids.length} post(s)` : "Todos os posts";
  const num = (n, l) => `<div class="kpi kpi-peq"><div class="n">${n}</div><div class="l">${esc(l)}</div></div>`;
  el.innerHTML = cab("Automações", "Respostas automáticas para quem comenta uma palavra no Instagram.", `<button class="btn primario" id="au-nova">+ Nova automação</button>`) + `
    <div class="faixa info">As automações estão desligadas no portal. Esta tela mostra os campos, mas nada é gravado nem enviado até o Instagram ser conectado.</div>
    <div class="grid g4">${num(autos.filter((a) => a.active).length, "Ativas")}${num(ok(), "DMs em 30 dias")}${num("-", "Cliques")}${num(erro(), "Falhas em 30 dias")}</div>
    <div class="cartao tabela sec"><table><tr><th>Palavra</th><th>Onde</th><th>Resultado</th><th>Status</th></tr>
      ${autos.map((a) => `<tr><td><b>${a.match_any ? "Qualquer palavra" : esc(palavras(a).join(", ") || "-")}</b><br><span class="muted">${esc(a.nome || "")}</span></td><td>${esc(onde(a))}</td>
        <td>${ok(a.id)} DM(s)${erro(a.id) ? `<br>${bolinha(erro(a.id) + " falha(s)", "verm")}` : ""}</td><td>${a.active ? bolinha("Ativa", "verde") : bolinha("Desligada", "cinza")}</td></tr>`).join("")
        || `<tr><td colspan="4" class="muted">Nenhuma automação neste perfil.</td></tr>`}</table></div>`;
  $("#au-nova").onclick = () => {
    const m = abrirModal("Nova automação", `<form id="f-au">
      <div class="faixa info">Disponível quando o Instagram for conectado. Você pode preencher os campos, mas nada é gravado.</div>
      <label>Nome</label><input type="text" id="au-nome" placeholder="Ex.: Lista VIP do lançamento">
      <label>Palavra-chave</label><input type="text" id="au-pal" placeholder="Ex.: QUERO" autocomplete="off"><div id="au-aviso"></div>
      <label>Onde</label><select id="au-onde"><option value="">Todos os posts</option>${posts.map((p) => `<option value="${esc(p.id)}">${esc(R.fmtDataCurta(p.data))} · ${esc(String(p.tema || "Post").slice(0, 60))}</option>`).join("")}</select>
      <label>Resposta pública no comentário</label><input type="text" id="au-pub" placeholder="Ex.: Te mandei no direct!">
      <label>Mensagem da DM</label><textarea id="au-dm" placeholder="O que a pessoa recebe no direct"></textarea>
      <div class="modal-rodape"><button type="button" class="btn" data-fechar>Fechar</button><button type="button" class="btn primario" disabled title="Disponível quando o Instagram for conectado">Salvar</button></div></form>`);
    const usadas = autos.flatMap((a) => palavras(a).map((k) => [k.toUpperCase(), a.nome || "outra automação"]));
    $("#au-pal", m).oninput = () => {
      const k = $("#au-pal", m).value.trim().toUpperCase(), achou = k && usadas.find(([p]) => p === k);
      $("#au-aviso", m).innerHTML = achou ? `<div class="faixa alerta" style="margin:6px 0 0">Essa palavra já é usada na automação "${esc(achou[1])}". Escolha outra palavra.</div>` : "";
    };
  };
};

// ================================================================= Marca
TELAS_CLI_SM.cerebro = (el, args) => ROTAS.cerebro(el, args);
TELAS_CLI_SM.arquivos = (el, args) => TELAS_ADMIN.arquivos(el, args);
TELAS_CLI_SM.briefings = async (el, args) => {
  const c = clienteAtual(), base = rotaCli(c.id, "briefings"), aba = args[0] === "gravacao" ? "gravacao" : "";
  if (args[0] === "preencher") {
    // A social media responde o briefing junto com o cliente: grava de verdade (é a mesma tela do cliente)
    el.innerHTML = `<a class="voltar-tela" href="${esc(base)}">← Briefings</a><div class="faixa info">Você está preenchendo o briefing de <b>${esc(c.nome)}</b>. Cada resposta é gravada na hora, e o cliente vê o mesmo briefing no portal dele.</div><div></div>`;
    return ROTAS["c-onboarding"](el.lastElementChild, { sm: true, voltar: base });
  }
  const [alts, ob, gravs] = await Promise.all([
    D.lista("briefing_alteracoes", { eq: { cliente_id: c.id, status: "pendente" }, ordem: "created_at" }),
    D.um("onboarding", { eq: { cliente_id: c.id } }), D.lista("briefings", { eq: { cliente_id: c.id }, ordem: "prazo" }),
  ]);
  const topo = cab("Briefings", `${esc(c.nome)}: o briefing de entrada e os briefings de gravação.`, `<a class="btn primario" href="${esc(base + "/preencher")}">${(ob || {}).status === "revisado" ? "Editar respostas" : "Preencher pelo cliente"}</a>`) + abas(base, [["", "Briefing do cliente"], ["gravacao", "Briefings de gravação"]], aba);
  if (aba === "gravacao") {
    const ids = gravs.map((b) => b.post_id).filter(Boolean);
    const posts = ids.length ? await D.lista("posts", { in: { id: ids } }, "id,tema,data") : [];
    const ST = { pendente: ["Esperando gravar", "ambar"], gravado: ["Gravado", "azul"], enviado: ["Vídeo enviado", "verde"] };
    el.innerHTML = topo + `<div class="cartao lista-posts">${gravs.map((b) => { const p = posts.find((x) => x.id === b.post_id) || {}; const s = ST[b.status] || [b.status, "cinza"];
      return `<div class="post-linha"><span class="pl-data">${b.prazo ? esc(fmtDiaLongo(b.prazo)) : "sem prazo"}</span><span class="cresce"><b>${esc(p.tema || "Gravação")}</b>${linkSeguro(b.link_envio) ? `<br><a href="${esc(b.link_envio)}" target="_blank" rel="noopener">Vídeo enviado ↗</a>` : ""}</span>${bolinha(s[0], s[1])}</div>`; }).join("")
      || `<div class="muted">Nenhum briefing de gravação.</div>`}</div>`;
    return;
  }
  const resp = (ob && ob.respostas) || {};
  const ST_OB = { rascunho: ["Cliente respondendo", "ambar"], enviado: ["Respondido", "azul"], revisado: ["Revisado por você", "verde"] };
  const so = ob ? ST_OB[ob.status] || [ob.status, "cinza"] : ["Não começou", "cinza"];
  el.innerHTML = topo + A().htmlAlteracoes(alts) + `<div class="cartao"><div class="entre"><h3 style="margin:0">Briefing de entrada</h3><span class="linha">${bolinha(so[0], so[1])}${ob ? `<span class="muted">${ob.progresso || 0}%</span>` : ""}</span></div>
      <div class="lista">${PERGUNTAS_ONBOARDING.map((q) => `<div><b>${esc(q.texto)}</b><br>${String(resp[q.id] || "").trim() ? `<span class="pre">${esc(resp[q.id])}</span>` : `<span class="muted">Sem resposta.</span>`}</div>`).join("")}</div></div>`;
  A().ligarAlteracoes(el, alts);
};

// ================================================================= Resultados
TELAS_CLI_SM.metricas = async (el, args) => {
  const c = clienteAtual(), aba = args[0] === "indicadores" ? "indicadores" : "analise";
  el.innerHTML = abas(rotaCli(c.id, "metricas"), [["analise", "Análise"], ["indicadores", "Relatórios e indicadores"]], aba) + `<div></div>`;
  if (aba === "indicadores") return TELAS_ADMIN.indicadores(el.lastElementChild, args.slice(1));
  return ROTAS.analise(el.lastElementChild, args.slice(1));
};
TELAS_CLI_SM.relatorios = (el, args) => ROTAS.relatorios(el, args);

// ================================================================= Recados e Configurações do cliente
TELAS_CLI_SM.recados = (el, args) => ROTAS["c-recados"](el, args);
TELAS_CLI_SM.config = async (el, args) => {
  const c = clienteAtual(), G = R.gestao;
  const [planos, nAcessos] = await Promise.all([
    D.lista("planos", { ordem: "ordem" }).catch(() => []),
    D.contar("usuarios", { eq: { cliente_id: c.id, papel: "cliente" } }).catch(() => null),
  ]);
  const semAcesso = nAcessos === 0;
  el.innerHTML = `<div class="cartao"><div class="entre"><div><h3 style="margin:0">Cadastro e contrato</h3><span class="muted">${esc(c.plano || "Sem plano")} · ${c.contrato_fim ? "contrato até " + esc(fmtData(c.contrato_fim)) : "sem data de fim"}</span>
        ${nAcessos == null ? "" : `<div style="margin-top:6px">${semAcesso ? bolinha("Sem acesso ao portal", "ambar") : bolinha("Com acesso ao portal", "verde")}</div>`}</div>
      <div class="linha">${semAcesso ? `<button class="btn primario pequeno" id="cf-convite">Enviar convite de acesso</button>` : ""}<button class="btn pequeno" id="cf-editar">Editar cadastro</button><button class="btn pequeno" id="cf-contrato">Contrato</button><button class="btn pequeno" id="cf-vercomo">Ver como cliente</button><button class="btn pequeno fantasma perigo" id="cf-excluir">Excluir cliente</button></div></div></div>
    <div class="cartao" id="cf-equipe"></div><div></div>`;
  R.editorEquipe($("#cf-equipe", el), { titulo: "Equipe do cliente", sub: "Pessoas que trabalham com " + c.nome + ". Os aniversários entram nos lembretes do Customer Success e do Início.",
    lista: R.equipeDoCliente(c), salvar: async (equipe) => {
      const fichas = Object.assign({}, c.fichas && typeof c.fichas === "object" ? c.fichas : {}, { equipe });
      await D.atualizar("clientes", { id: c.id }, { fichas }); c.fichas = fichas;
    } });
  $("#cf-editar", el).onclick = () => G.editarCliente(c, planos);
  $("#cf-contrato", el).onclick = () => G.gerarContrato(c, planos);
  $("#cf-vercomo", el).onclick = () => R.entrarVerComo(c.id);
  $("#cf-excluir", el).onclick = () => G.excluirCliente(c);
  if ($("#cf-convite", el)) $("#cf-convite", el).onclick = () => enviarConvite(c);
  await ROTAS["config-cliente"](el.lastElementChild, args);
};

/** Convite de acesso para um cliente cadastrado sem e-mail: chama client-invite com o mesmo slug e marca a etapa onb2. */
function enviarConvite(c) {
  const m = abrirModal("Enviar convite de acesso", `<form id="f-conv"><p class="muted">${esc(c.nome)} ainda não tem acesso ao portal. O cliente recebe um e-mail para criar a senha.</p>
    <label>E-mail de acesso do cliente</label><input type="email" id="cv-email" required>
    <div class="modal-rodape"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn primario">Enviar convite</button></div></form>`);
  $("#f-conv", m).onsubmit = async (ev) => {
    ev.preventDefault();
    const email = $("#cv-email", m).value.trim(), btn = $("button.primario", m);
    if (!email) return;
    btn.disabled = true; btn.textContent = "Enviando...";
    try {
      const r = await D.funcao("client-invite", { nome: c.nome, slug: c.slug, email, redirect_to: location.origin + location.pathname });
      try {
        const reg = (await R.registros("onboarding", c.id))[0];
        await R.salvarRegistro(c.id, "onboarding", Object.assign({}, R.etapasOnb(reg), { onb2: agoraISO() }));
      } catch (e) { avisar("O convite saiu, mas não consegui marcar a etapa de acesso na Jornada: " + erroAmigavel(e), "erro"); }
      fecharModal(); avisar((r && r.mensagem) || "Convite enviado por e-mail.", "ok"); rotear();
    } catch (e) { btn.disabled = false; btn.textContent = "Enviar convite"; avisar(erroAmigavel(e), "erro"); }
  };
}

R.clienteSM = { painelPost, cab, abas };
})();
