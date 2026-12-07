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
  bolinha, bolinhaS, rotaCli, TELAS_ADMIN, TELAS_CLI_SM, rotear, agoraISO, tipoCal, etiquetaCal, tituloCal, vertical, LINK_DRIVE, prazoDias, notificar } = R;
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
/** Slides do roteiro ("Slide 1: ...", "Tela 2 (cta): ..."), com as linhas seguintes até o próximo slide. */
function slidesDoRoteiro(r) {
  const out = []; let atual = null;
  String(r || "").split("\n").forEach((l) => {
    const m = l.match(/^\s*(?:slide|tela)\s*(\d+)[^:]*:\s*(.*)$/i);
    if (m) { atual = { n: Number(m[1]), texto: m[2].trim() }; out.push(atual); }
    else if (/^\s*(legenda|hashtags?)\s*:/i.test(l)) atual = null;
    else if (atual && l.trim()) atual.texto += (atual.texto ? "\n" : "") + l.trim();
  });
  return out;
}
/** Roteiro de reels em blocos. Campos de controle viram chips; o briefing de gravação fica recolhido. */
const META_ROT = ["tipo", "público", "publico", "série", "serie", "episódio", "episodio", "modelo usado", "tempo estimado", "duração", "duracao"];
function roteiroEmBlocos(r) {
  const campos = []; let ult = null;
  String(r || "").split("\n").forEach((l) => {
    const m = l.match(/^([A-Za-zÀ-ú][A-Za-zÀ-ú ]{1,30}):\s*(.*)$/);
    if (m) { ult = { k: m[1].trim(), v: m[2].trim() }; campos.push(ult); }
    else if (l.trim()) { if (ult) ult.v += (ult.v ? "\n" : "") + l.trim(); else { ult = { k: "", v: l.trim() }; campos.push(ult); } }
  });
  if (campos.filter((x) => x.k).length < 2) return "";
  const tempo = campos.find((x) => /^(tempo estimado|duração|duracao)$/i.test(x.k));
  const chips = campos.filter((x) => META_ROT.includes(x.k.toLowerCase()) && x !== tempo && x.v).map((x) => `<span class="rb-chip">${esc(x.k)}: ${esc(x.v)}</span>`);
  if (tempo && tempo.v) chips.unshift(`<span class="rb-chip forte">${esc(tempo.v)}</span>`);
  const briefing = campos.find((x) => /^(briefing de grava|como gravar)/i.test(x.k));
  const blocos = campos.filter((x) => !META_ROT.includes(x.k.toLowerCase()) && x !== briefing);
  return `${chips.length ? `<div class="rb-chips">${chips.join("")}</div>` : ""}
    <div class="rb-lista">${blocos.map((x) => `<div class="rb">${x.k ? `<span class="rb-rot">${esc(x.k)}</span>` : ""}<div class="rb-txt">${esc(x.v)}</div></div>`).join("")}</div>
    ${briefing ? `<details class="rb-brief"><summary>Briefing de gravação</summary><div class="rb-txt">${esc(briefing.v)}</div></details>` : ""}`;
}
async function urlsDasImagens(p) {
  const ms = (Array.isArray(p.midias) ? p.midias : []).filter((m) => m && m.tipo !== "video" && !/\.(mp4|mov|webm)$/i.test(m.caminho || m.url || ""));
  return (await Promise.all(ms.map(async (m) => m.src || m.url || (m.caminho ? await D.urlArquivo("midias", m.caminho).catch(() => "") : "")))).filter(Boolean);
}
/** Área "Arte": imagens em ordem, ou o rascunho de cada slide a partir do roteiro, com setas, contador e miniaturas. */
function arteCarrossel(p, imagens, capa, c) {
  const perfil = c && c.instagram ? (String(c.instagram).startsWith("@") ? c.instagram : "@" + c.instagram).toUpperCase() : "";
  const tema = tituloCal(p).toUpperCase().slice(0, 28);
  let slides = [];
  if (imagens.length) slides = imagens.map((u) => ({ img: u }));
  else if (p.formato === "carrossel") {
    const rs = slidesDoRoteiro(p.roteiro), n = rs.length;
    slides = rs.map((s, i) => ({ texto: s.texto, cls: i === n - 1 && n > 1 ? "ult" : (i === 0 || i === n - 2) ? "terra" : "creme",
      topo: [perfil, `${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`, tema].filter(Boolean).join(" · ") }));
  }
  if (!slides.length) return `<div class="pp-arte${vertical(p) ? " v" : ""}" style="background:${capa ? `url('${esc(capa)}') center/cover` : "var(--terracota)"}">${capa ? "" : `<span>${esc(nomeFormato(p.formato))}</span>`}</div>`;
  const n = slides.length, v = vertical(p) && imagens.length ? " v" : "";
  return `<div class="car" data-n="${n}">
      <div class="car-palco${v}"><div class="car-trilho">${slides.map((s, i) => s.img ? `<img src="${esc(s.img)}" alt="Slide ${i + 1} de ${n}">`
        : `<div class="car-slide ${s.cls}"><span class="cs-topo">${esc(s.topo)}</span><span class="cs-txt">${esc(s.texto)}</span></div>`).join("")}</div>
      ${n > 1 ? `<button class="car-seta e" data-car="-1" aria-label="Slide anterior">‹</button><button class="car-seta d" data-car="1" aria-label="Próximo slide">›</button>` : ""}</div>
      ${n > 1 ? `<div class="car-cont"><span class="car-num">1 de ${n}</span></div>
      <div class="car-tira">${slides.map((s, i) => `<button class="car-mini ${s.img ? "" : s.cls}${i ? "" : " on"}" data-ir="${i}" aria-label="Ir para o slide ${i + 1}"${s.img ? ` style="background-image:url('${esc(s.img)}')"` : ""}>${s.img ? "" : String(i + 1)}</button>`).join("")}</div>` : ""}
    </div>`;
}
function ligarCarrossel(raiz) {
  const car = $(".car", raiz); if (!car) return;
  const n = Number(car.dataset.n); let i = 0;
  const ir = (k) => { i = Math.max(0, Math.min(n - 1, k)); $(".car-trilho", car).style.transform = `translateX(-${i * 100}%)`;
    if ($(".car-num", car)) $(".car-num", car).textContent = `${i + 1} de ${n}`;
    $$(".car-mini", car).forEach((b, k2) => b.classList.toggle("on", k2 === i)); };
  $$("[data-car]", car).forEach((b) => b.onclick = () => ir(i + Number(b.dataset.car)));
  $$("[data-ir]", car).forEach((b) => b.onclick = () => ir(Number(b.dataset.ir)));
}
async function painelPost(p, depois = rotear) {
  const c = clienteAtual();
  const [capa, versoes, imagens] = await Promise.all([capaUrl(p).catch(() => ""), D.lista("post_versoes", { eq: { post_id: p.id }, ordem: "created_at" }).catch(() => []), urlsDasImagens(p).catch(() => [])]);
  const bloco = (titulo, texto, vazioTxt) => `<div class="pp-bloco"><h4>${esc(titulo)}</h4>${String(texto || "").trim() ? `<div class="pp-texto">${esc(texto)}</div>` : `<div class="muted">${esc(vazioTxt)}</div>`}</div>`;
  const nTelas = imagens.length || slidesDoRoteiro(p.roteiro).length;
  const et = etiquetaCal(p), nf = nomeFormato(p.formato);
  const etiquetas = [p.formato === "carrossel" ? `Carrossel${p.estrategia ? " " + p.estrategia : ""}${nTelas ? ` · ${nTelas} telas` : ""}` : et === nf ? nf : `${nf} · ${et}`,
    p.formato !== "carrossel" && p.estrategia ? p.estrategia : "", p.pilar ? `Pilar: ${p.pilar}` : ""].filter(Boolean);
  const blocos = p.formato === "reels" ? roteiroEmBlocos(p.roteiro) : "";
  const painel = abrirPainelLateral(`<div class="modal-topo"><div><div class="pp-tags">${etiquetas.map((t) => `<span class="pp-tag">${esc(t)}</span>`).join("")}${bolinhaS(p.status)}</div><h2>${esc(tituloCal(p))}</h2></div><button class="fechar" data-fechar aria-label="Fechar">×</button></div>
    <div class="muted" style="margin:-4px 0 14px">${esc(fmtDiaLongo(p.data))} · versão ${Number(p.versao || 1)} · ${visto(p)}</div>
    <div class="pp-bloco"><h4>Arte</h4>${arteCarrossel(p, imagens, capa, c)}
      <div style="margin-top:8px">${linkSeguro(p.link_drive) ? `<a href="${esc(p.link_drive)}" target="_blank" rel="noopener">Pasta no Drive ↗</a>` : `<span class="muted">Sem link do Drive ainda.</span>`}</div></div>
    ${blocos ? `<div class="pp-bloco"><h4>Roteiro</h4>${blocos}</div>` : bloco("Roteiro", p.roteiro, "Sem roteiro ainda.")}
    ${bloco("Legenda", p.legenda, "Sem legenda ainda.")}
    <div class="pp-bloco"><h4>Versões</h4>${versoes.length ? `<div class="lista">${versoes.map((v) => `<div><b>v${Number(v.versao || 1)}</b> <span class="muted">${esc(fmtData(v.created_at))}</span><br>${esc(String(v.motivo || "").replace(/^ajuste pedido: /, "Ajuste pedido: "))}</div>`).join("")}</div>`
      : `<div class="muted">Só a versão atual.</div>`}</div>
    <div class="pp-bloco pp-auto"><div class="entre"><h4 style="margin:0">Automação de comentário</h4><label class="chave-off" title="Disponível quando o Instagram for conectado"><input type="checkbox" disabled><span></span></label></div>
      <div class="muted" style="margin:6px 0 4px">Disponível quando o Instagram for conectado. Por enquanto nada é gravado nem enviado.</div>
      <label>Palavra-chave</label><input type="text" disabled placeholder="Ex.: QUERO">
      <label>Mensagem da DM</label><textarea disabled placeholder="O que a pessoa recebe no direct depois de comentar a palavra"></textarea></div>
    <div class="modal-rodape" id="pp-acoes">${A().botoesAcao(p, versoes)}<button class="btn pequeno" id="pp-editar">Editar post</button></div>`);
  ligarCarrossel(painel);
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
  el.innerHTML = cab("Resumo", "O que precisa de você e o andamento do mês.", `<button class="btn primario" id="rs-novo">+ Novo post</button>`) + `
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
const MESES_EXT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS_CURTOS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
/** Segunda-feira da semana de uma data ISO. */
function segundaDe(iso) { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); }
/** Semana que abre primeiro: a atual; no sábado e no domingo, a próxima. */
function semanaInicial(iso) { const dow = new Date(iso + "T12:00:00").getDay(); return segundaDe(dow === 0 || dow === 6 ? somarDias(iso, 2) : iso); }
/** Miniatura da capa: imagem se houver, senão um bloco na cor do tipo. */
function miniCapa(p, url, extra = "") {
  const t = tipoCal(p);
  return `<span class="mc mc-${t}${vertical(p) ? " v" : ""}${extra ? " " + extra : ""}"${url ? ` style="background-image:url('${esc(url)}')"` : ""}>${url ? "" : `<i>${esc(t === "story" ? "Story" : t === "teste" ? etiquetaCal(p) : etiquetaCal(p).split(" · ")[0])}</i>`}</span>`;
}
TELAS_CLI_SM.calendario = async (el, args) => {
  const c = clienteAtual(), mes = mesDe(args), nv = navMes(mes);
  const vista = S.calVista || "lista", filtro = S.calFiltro || "";
  if (vista === "semana" && (!S.calSemana || (S.calSemanaMes && S.calSemanaMes !== mes))) S.calSemana = semanaInicial(mes === mesAtual() ? hojeISO() : nv.ini);
  S.calSemanaMes = mes;
  const semIni = S.calSemana, semFim = vista === "semana" ? somarDias(semIni, 6) : null;
  const posts = await D.lista("posts", { eq: { cliente_id: c.id }, gte: { data: vista === "semana" ? semIni : nv.ini }, lte: { data: vista === "semana" ? semFim : nv.fim }, ordem: "data" });
  const lista = posts.filter((p) => !filtro || p.status === filtro);
  const capas = {};
  await Promise.all(lista.map(async (p) => { if (p.capa || (Array.isArray(p.midias) && p.midias.length)) capas[p.id] = await capaUrl(p).catch(() => ""); }));
  const base = rotaCli(c.id, "calendario");
  const enviaveis = lista.filter(enviavel);
  const modoSel = vista === "lista" && !!S.calSelecionando && enviaveis.length > 0;
  const sel = new Set();
  const caixa = (on) => `<span class="caixa-sel${on ? " on" : ""}" aria-hidden="true"></span>`;
  const stTxt = (p) => (STATUS[p.status] || [p.status])[0];
  const linha = (p) => {
    const pode = modoSel && enviavel(p);
    return `<button class="post-linha${modoSel && !pode ? " pl-fora" : ""}" data-post="${esc(p.id)}"${modoSel && !pode ? " disabled" : ""}${pode ? ' aria-pressed="false"' : ""}>${modoSel ? (pode ? caixa(false) : `<span class="caixa-vaga"></span>`) : ""}${miniCapa(p, capas[p.id], "pl-capa")}<span class="pl-data">${esc(fmtDiaLongo(p.data))}</span>
          <span class="cresce"><b>${esc(p.tema || "(sem tema)")}</b><br><span class="muted">${esc(nomeFormato(p.formato))} · ${visto(p)}</span></span>${bolinhaS(p.status)}</button>`;
  };
  // ----- visão Semana: uma coluna por dia (sábado e domingo só com post)
  const perfil = c.instagram ? (String(c.instagram).startsWith("@") ? c.instagram : "@" + c.instagram).toUpperCase() : "";
  const semana = () => {
    const dias = [...Array(7)].map((_, i) => somarDias(semIni, i)).filter((d, i) => i < 5 || lista.some((p) => p.data === d));
    return `<div class="sem-grade" style="--cols:${dias.length}">${dias.map((d) => {
      const doDia = lista.filter((p) => p.data === d), feed = doDia.filter((p) => tipoCal(p) === "feed"), testes = doDia.filter((p) => tipoCal(p) === "teste"), stories = doDia.filter((p) => tipoCal(p) === "story");
      const dt = new Date(d + "T12:00:00");
      return `<div class="sem-col${d === hojeISO() ? " hoje" : ""}">
        <div class="sem-top"><b>${DIAS_CURTOS[(dt.getDay() + 6) % 7]} ${String(dt.getDate()).padStart(2, "0")}</b><span>${doDia.length} ${doDia.length === 1 ? "item" : "itens"}</span></div>
        ${feed.map((p) => capas[p.id] ? `<button class="sem-feed com-capa" data-post="${esc(p.id)}" style="background-image:url('${esc(capas[p.id])}')"><span class="sf-st"><i></i>${esc(stTxt(p))}</span></button>`
          : `<button class="sem-feed" data-post="${esc(p.id)}"><span class="sf-top"><span>${esc(etiquetaCal(p))}</span><span>${esc(perfil)}</span></span><span class="sf-tit">${esc(tituloCal(p))}</span><span class="sf-st"><i></i>Feed · ${esc(stTxt(p))}</span></button>`).join("")
          || `<button class="sem-vazio" data-novo="${esc(d)}">Sem post de feed neste dia<br><b>+ adicionar</b></button>`}
        ${testes.length ? `<div><div class="sem-rot">Reels de teste</div><div class="sem-reels">${testes.map((p, i) => `<button class="sr-th" data-post="${esc(p.id)}" title="${esc(tituloCal(p))}"${capas[p.id] ? ` style="background-image:url('${esc(capas[p.id])}')"` : ""}>${capas[p.id] ? "" : `<b>${esc(etiquetaCal(p).startsWith("T") ? etiquetaCal(p) : "T" + (i + 1))}</b><i></i>`}</button>`).join("")}</div>
          <ol class="sem-lista">${testes.map((p) => `<li><button data-post="${esc(p.id)}">${esc(tituloCal(p))}</button></li>`).join("")}</ol></div>` : ""}
        ${stories.map((p) => `<button class="sem-story" data-post="${esc(p.id)}"><span class="ss-th"${capas[p.id] ? ` style="background-image:url('${esc(capas[p.id])}')"` : ""}></span><span><small>Story</small>${esc(tituloCal(p))}</span></button>`).join("")}
      </div>`; }).join("")}</div>`;
  };
  const tituloSemana = () => {
    const ult = somarDias(semIni, lista.some((p) => p.data > somarDias(semIni, 4)) ? 6 : 4);
    const a = new Date(semIni + "T12:00:00"), b = new Date(ult + "T12:00:00");
    const txt = a.getMonth() === b.getMonth() ? `${a.getDate()} a ${b.getDate()} de ${MESES_EXT[b.getMonth()]}` : `${a.getDate()} de ${MESES_EXT[a.getMonth()]} a ${b.getDate()} de ${MESES_EXT[b.getMonth()]}`;
    return `Semana de <span class="dest">${esc(txt)}</span>`;
  };
  const navTopo = vista === "semana"
    ? `<div class="linha"><button class="btn pequeno" id="sem-ant" aria-label="Semana anterior">‹</button><h2 class="mes-nome sem-titulo">${tituloSemana()}</h2><button class="btn pequeno" id="sem-prox" aria-label="Próxima semana">›</button></div>`
    : `<div class="linha"><a class="btn pequeno" href="${esc(base + "/" + nv.ant)}" aria-label="Mês anterior">‹</a><b class="mes-nome">${esc(nv.nome)}</b><a class="btn pequeno" href="${esc(base + "/" + nv.prox)}" aria-label="Próximo mês">›</a></div>`;
  const mini = (p) => `<button class="mini-capa" data-post="${esc(p.id)}" title="${esc((p.tema || "") + " · " + stTxt(p))}">${miniCapa(p, capas[p.id])}</button>`;
  el.innerHTML = cab("Calendário", `${esc(c.nome)} · tudo do mês, inclusive o que ainda é interno.`, `<button class="btn primario" id="cl-novo">+ Novo post</button>`) + `
    <div class="barra-ferr">${navTopo}
      <div class="linha">${vista === "lista" && enviaveis.length ? `<button class="btn pequeno" id="cl-sel">${modoSel ? "Cancelar" : "Selecionar"}</button>` : ""}<div class="abas-seg"><button data-vista="lista" class="${vista === "lista" ? "on" : ""}">Lista</button><button data-vista="semana" class="${vista === "semana" ? "on" : ""}">Semana</button><button data-vista="mes" class="${vista === "mes" ? "on" : ""}">Mês</button></div>
        <select id="cl-filtro" aria-label="Filtrar por status" style="width:auto"><option value="">Todos os status</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === filtro ? "selected" : ""}>${esc(v[0])}</option>`).join("")}</select></div></div>
    ${vista === "semana" ? semana()
      : vista === "mes" ? `<div class="cartao cal-capas">${gradeMes(mes, lista, { datas: R.datasDoMes(mes), mini })}</div>`
      : `<div class="cartao lista-posts">${modoSel ? `<button class="post-linha sel-todos" id="cl-todos" aria-pressed="false">${caixa(false)}<span class="cresce"><b>Selecionar tudo</b> <span class="muted">· ${enviaveis.length} ainda não ${enviaveis.length === 1 ? "foi" : "foram"} para o cliente</span></span></button>` : ""}${lista.map(linha).join("")
        || `<div class="muted" style="padding:8px 0">Nenhum post${filtro ? " com este status" : ""} em ${esc(nv.nome.toLowerCase())}.</div>`}</div>
      ${modoSel ? `<div class="barra-sel"><span id="cl-cont">Nenhum selecionado</span><button class="btn primario" id="cl-enviar" disabled>Enviar para aprovação</button></div>` : ""}`}`;
  $$("[data-vista]", el).forEach((b) => b.onclick = () => { S.calVista = b.dataset.vista; rotear(); });
  $("#cl-filtro").onchange = (e) => { S.calFiltro = e.target.value; rotear(); };
  $("#cl-novo").onclick = () => P.abrirPostSM(Object.assign(novoPost(c), { data: mes === mesAtual() ? hojeISO() : nv.ini }), rotear);
  const irSemana = (dias) => { S.calSemana = somarDias(semIni, dias); const m = S.calSemana.slice(0, 7); S.calSemanaMes = m; if (m !== mes) location.hash = base + "/" + m; else rotear(); };
  if ($("#sem-ant")) { $("#sem-ant").onclick = () => irSemana(-7); $("#sem-prox").onclick = () => irSemana(7); }
  $$("[data-novo]", el).forEach((b) => b.onclick = () => P.abrirPostSM(Object.assign(novoPost(c), { data: b.dataset.novo }), rotear));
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

// ================================================================= arrastar (mouse e caneta; no toque há botões)
/** Arrasta itens com o mouse. Clique simples continua abrindo o post; só vira arraste depois de 6px. */
function arrastavel(raiz, sel, { alvo, soltar }) {
  raiz.addEventListener("pointerdown", (e0) => {
    if (e0.pointerType === "touch" || e0.button !== 0) return;
    const it = e0.target.closest(sel); if (!it || !raiz.contains(it) || e0.target.closest("select,a,.fd-setas")) return;
    let on = false;
    const limpar = () => $$(".solta-aqui", raiz).forEach((x) => x.classList.remove("solta-aqui"));
    const mv = (e) => {
      if (!on) { if (Math.hypot(e.clientX - e0.clientX, e.clientY - e0.clientY) < 6) return; on = true; it.classList.add("arrastando"); document.body.classList.add("sem-selecao"); }
      limpar(); const sob = document.elementFromPoint(e.clientX, e.clientY), a = sob && alvo(sob); if (a) a.classList.add("solta-aqui");
    };
    const up = (e) => {
      window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up);
      if (!on) return;
      it.classList.remove("arrastando"); document.body.classList.remove("sem-selecao"); limpar();
      const bloq = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener("click", bloq, { capture: true, once: true }); setTimeout(() => window.removeEventListener("click", bloq, true), 50);
      const sob = document.elementFromPoint(e.clientX, e.clientY);
      soltar(it, sob && alvo(sob));
    };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  });
}

// ================================================================= Feed: ordem do mês e prévia do perfil
const ehFeed = (p) => tipoCal(p) === "feed" && p.formato !== "stories";
TELAS_CLI_SM.feed = async (el, args) => {
  const c = clienteAtual(), mes = mesDe(args), nv = navMes(mes), base = rotaCli(c.id, "feed");
  const [doMes, antes] = await Promise.all([
    D.lista("posts", { eq: { cliente_id: c.id }, gte: { data: nv.ini }, lte: { data: nv.fim }, ordem: "-data" }),
    D.lista("posts", { eq: { cliente_id: c.id }, lte: { data: somarDias(nv.ini, -1) }, ordem: "-data", limite: 40 }).catch(() => []),
  ]);
  let feed = doMes.filter(ehFeed).sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
  const velhos = antes.filter(ehFeed).slice(0, 9);
  const capas = {};
  await Promise.all([...feed, ...velhos].map(async (p) => { if (p.capa || (Array.isArray(p.midias) && p.midias.length)) capas[p.id] = await capaUrl(p).catch(() => ""); }));
  const datas = feed.map((p) => p.data); // as datas ficam no lugar; o post muda de posição
  const perfil = c.instagram ? (String(c.instagram).startsWith("@") ? c.instagram : "@" + c.instagram) : "@perfil";
  const enviaveis = () => feed.filter(enviavel);
  const mesNome = MESES_EXT[Number(mes.slice(5, 7)) - 1];
  const linhaF = (p, i) => `<div class="fd-item" data-id="${esc(p.id)}">
      <span class="fd-pega" aria-hidden="true">⋮⋮</span>${miniCapa(p, capas[p.id], "fd-capa")}
      <button class="fd-txt" data-post="${esc(p.id)}"><b>${esc(tituloCal(p))}</b><span class="muted">${esc(fmtDiaLongo(datas[i]))} · ${esc(etiquetaCal(p))}</span></button>
      ${bolinhaS(p.status)}
      <span class="fd-setas"><button data-sobe="${i}" aria-label="Subir" ${i ? "" : "disabled"}>↑</button><button data-desce="${i}" aria-label="Descer" ${i < feed.length - 1 ? "" : "disabled"}>↓</button></span></div>`;
  const celula = (p, novo) => `<div class="fd-cel${novo ? " novo" : ""}" ${capas[p.id] ? `style="background-image:url('${esc(capas[p.id])}')"` : ""}>${capas[p.id] ? "" : `<span>${esc(tituloCal(p).slice(0, 40))}</span>`}${novo ? `<i>NOVO</i>` : ""}</div>`;
  const original = feed.map((p) => p.id).join();
  const desenhar = () => {
    const mudou = feed.map((p) => p.id).join() !== original, nEnv = enviaveis().length;
    el.innerHTML = cab("Feed", `${esc(c.nome)} · a ordem do mês e como o perfil vai ficar.`) + `
      <div class="barra-ferr"><div class="linha"><a class="btn pequeno" href="${esc(base + "/" + nv.ant)}" aria-label="Mês anterior">‹</a><b class="mes-nome">${esc(nv.nome)}</b><a class="btn pequeno" href="${esc(base + "/" + nv.prox)}" aria-label="Próximo mês">›</a></div></div>
      <div class="fd-grade">
        <div>
          <div class="cartao fd-lista">${feed.length ? `<p class="muted fd-dica">Arraste para mudar a ordem. As datas ficam no lugar e o post assume a data da nova posição.</p>${feed.map(linhaF).join("")}`
            : `<div class="muted">Nenhum post de feed em ${esc(nv.nome.toLowerCase())}. Reels de teste e stories não entram aqui.</div>`}</div>
          ${mudou ? `<div class="fd-salvar"><span>A ordem mudou.</span><span class="linha"><button class="btn pequeno" id="fd-desfazer">Desfazer</button><button class="btn primario" id="fd-gravar">Salvar nova ordem</button></span></div>` : ""}
          ${feed.length ? `<div class="fd-conjunto"><b>Aprovar o conjunto, não post por post</b><p>O cliente vê o feed do mês inteiro de uma vez e aprova a sequência.${nEnv ? "" : " Tudo deste mês já foi enviado."}</p>
            <button class="btn primario" id="fd-enviar" ${nEnv && !mudou ? "" : "disabled"}>Enviar feed de ${esc(mesNome)} para aprovação</button>${mudou ? `<span class="muted fd-obs">Salve a ordem antes de enviar.</span>` : ""}</div>` : ""}
        </div>
        <div class="fd-celular"><div class="fd-tela">
          <div class="fd-perfil"><span class="fd-foto">${esc((c.nome || "?").trim()[0] || "?")}</span>
            <div class="fd-num"><b>${feed.length + velhos.length}</b><span>posts</span></div><div class="fd-num"><b>-</b><span>seguidores</span></div><div class="fd-num"><b>-</b><span>seguindo</span></div></div>
          <div class="fd-nome"><b>${esc(c.nome || "")}</b><span>${esc(perfil)}</span></div>
          <div class="fd-ig">${feed.map((p) => celula(p, true)).join("")}${velhos.map((p) => celula(p, false)).join("")}${!feed.length && !velhos.length ? `<div class="fd-vazio muted">Sem posts de feed ainda.</div>` : ""}</div>
        </div></div>
      </div>`;
    $$("[data-post]", el).forEach((b) => b.onclick = () => painelPost(feed.find((x) => x.id === b.dataset.post), rotear));
    const troca = (i, j) => { [feed[i], feed[j]] = [feed[j], feed[i]]; desenhar(); };
    $$("[data-sobe]", el).forEach((b) => b.onclick = () => troca(+b.dataset.sobe, +b.dataset.sobe - 1));
    $$("[data-desce]", el).forEach((b) => b.onclick = () => troca(+b.dataset.desce, +b.dataset.desce + 1));
    if ($("#fd-desfazer", el)) $("#fd-desfazer", el).onclick = () => { const ord = original.split(","); feed.sort((a, b) => ord.indexOf(a.id) - ord.indexOf(b.id)); desenhar(); };
    if ($("#fd-gravar", el)) $("#fd-gravar", el).onclick = async (ev) => { const btG = ev.currentTarget;
      const mudam = feed.map((p, i) => [p, datas[i]]).filter(([p, d]) => p.data !== d);
      if (!mudam.length) { desenhar(); return; }
      if (!(await confirmar(`Trocar a data de ${mudam.length} ${mudam.length === 1 ? "post" : "posts"}? ${mudam.map(([p, d]) => `"${tituloCal(p).slice(0, 40)}" vai para ${fmtDiaLongo(d)}`).join("; ")}.`, "Salvar nova ordem"))) return;
      btG.disabled = true;
      const r = await Promise.allSettled(mudam.map(([p, d]) => D.atualizar("posts", { id: p.id }, { data: d })));
      const ok = r.filter((x) => x.status === "fulfilled").length;
      avisar(ok === mudam.length ? "Nova ordem salva." : `${ok} de ${mudam.length} salvos. Tente de novo.`, ok === mudam.length ? "ok" : "erro"); rotear();
    };
    if ($("#fd-enviar", el)) $("#fd-enviar", el).onclick = (ev) => enviarLote(c, enviaveis(), ev.currentTarget);
    const lista = $(".fd-lista", el);
    if (lista && feed.length > 1) arrastavel(lista, ".fd-item", {
      alvo: (x) => x.closest(".fd-item"),
      soltar: (it, alvoIt) => { if (!alvoIt || alvoIt === it) return; const i = feed.findIndex((p) => p.id === it.dataset.id), j = feed.findIndex((p) => p.id === alvoIt.dataset.id); const [m] = feed.splice(i, 1); feed.splice(j, 0, m); desenhar(); },
    });
  };
  desenhar();
};

// ================================================================= Kanban: produção do mês por etapa
/* Regra das colunas (só campos que já existem):
   Publicado = status publicado · Agendado = status agendado, ou aprovado com design e vídeo prontos (ou que não se aplicam)
   Aprovação = status aprovacao ou ajuste, ou interno com tudo pronto (falta só enviar)
   Vídeo = vídeo não iniciado ou em edição (e design pronto ou não se aplica) · Design = design não iniciado ou em andamento
   Conteúdo = status_conteudo em criação · Ideia = pauta (status ou status_conteudo) */
const COLS_KB = [["ideia", "Ideia"], ["conteudo", "Conteúdo"], ["design", "Design"], ["video", "Vídeo"], ["aprovacao", "Aprovação"], ["agendado", "Agendado"], ["publicado", "Publicado"]];
const pendente = (v) => ["nao_iniciado", "em_andamento", "em_edicao"].includes(v);
function colunaKB(p) {
  if (p.status === "publicado") return "publicado";
  if (p.status === "agendado") return "agendado";
  if (["aprovacao", "ajuste"].includes(p.status)) return "aprovacao";
  const interno = INTERNOS.includes(p.status) || p.status === "planejado";
  if (interno && (p.status === "pauta" || p.status_conteudo === "pauta" || !p.status_conteudo)) return "ideia";
  if (interno && p.status_conteudo === "em_criacao") return "conteudo";
  if (pendente(p.status_design)) return "design";
  if (pendente(p.status_video)) return "video";
  return interno ? "aprovacao" : "agendado";
}
const pronto = (v) => (v === "nao_se_aplica" || !v ? v || "nao_se_aplica" : "finalizado");
/** O que muda no post ao soltar numa coluna. Aprovação passa pelo envio normal (link do Drive e aviso ao cliente). */
function mudancaKB(p, col) {
  const vid = p.formato === "reels";
  switch (col) {
    case "ideia": return { status: "pauta", status_conteudo: "pauta" };
    case "conteudo": return { status: "producao", status_conteudo: "em_criacao" };
    case "design": return Object.assign({ status_conteudo: "finalizado", status_design: p.status_design === "em_andamento" ? "em_andamento" : "nao_iniciado" }, INTERNOS.includes(p.status) && p.status !== "producao" ? { status: "producao" } : {});
    case "video": return Object.assign({ status_conteudo: "finalizado", status_design: pronto(p.status_design), status_video: p.status_video === "em_edicao" ? "em_edicao" : "nao_iniciado" }, INTERNOS.includes(p.status) && p.status !== "producao" ? { status: "producao" } : {});
    case "agendado": return { status: "agendado", status_conteudo: "finalizado", status_design: pronto(p.status_design), status_video: vid ? pronto(p.status_video || "finalizado") : pronto(p.status_video) };
    case "publicado": return { status: "publicado", status_conteudo: "finalizado", status_design: pronto(p.status_design), status_video: pronto(p.status_video) };
    default: return null;
  }
}
const COR_ESTR = { autoridade: ["#FDE6D3", "#A4501A"], conexao: ["#FBE3DA", "#8E3F1F"], venda: ["#FCD9C5", "#7A3412"], objecao: ["#F5E6C8", "#7A5718"] };
const chaveEstr = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ões$|oes$/, "ao").trim();
TELAS_CLI_SM.kanban = async (el, args) => {
  const c = clienteAtual(), mes = mesDe(args), nv = navMes(mes), base = rotaCli(c.id, "kanban");
  const posts = await D.lista("posts", { eq: { cliente_id: c.id }, gte: { data: nv.ini }, lte: { data: nv.fim }, ordem: "data" });
  const capas = {};
  await Promise.all(posts.map(async (p) => { if (p.capa || (Array.isArray(p.midias) && p.midias.length)) capas[p.id] = await capaUrl(p).catch(() => ""); }));
  const semanas = [...new Set(posts.map((p) => segundaDe(p.data)))].sort();
  const fSem = semanas.includes(S.kbSemana) ? S.kbSemana : "", fFmt = S.kbFormato || "";
  const vis = posts.filter((p) => (!fSem || segundaDe(p.data) === fSem) && (!fFmt || (fFmt === "teste" ? tipoCal(p) === "teste" : fFmt === "story" ? tipoCal(p) === "story" : tipoCal(p) === "feed" && p.formato === fFmt)));
  const fmts = [...new Set(posts.filter((p) => tipoCal(p) === "feed").map((p) => p.formato))];
  const rotSem = (s) => { const f = somarDias(s, 6), a = new Date(s + "T12:00:00"), b = new Date(f + "T12:00:00"); return `${a.getDate()} a ${b.getDate()}${a.getMonth() !== b.getMonth() ? " de " + MESES_EXT[b.getMonth()] : ""}`; };
  const cartao = (p) => {
    const [bg, cor] = COR_ESTR[chaveEstr(p.estrategia)] || [];
    const dt = new Date(p.data + "T12:00:00");
    return `<div class="kb-card" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(tituloCal(p))}">
      ${miniCapa(p, capas[p.id], vertical(p) ? "kb-th v" : "kb-th")}
      <div class="kb-info"><span class="kb-data">${DIAS_CURTOS[(dt.getDay() + 6) % 7]} ${dt.getDate()} · ${esc(etiquetaCal(p))}</span>
        <b>${esc(tituloCal(p))}</b>
        ${p.estrategia ? `<span class="kb-estr" ${bg ? `style="background:${bg};color:${cor}"` : ""}>${esc(p.estrategia)}</span>` : ""}
        <select class="kb-mover" aria-label="Mover para"><option value="">Mover para...</option>${COLS_KB.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></div></div>`;
  };
  el.innerHTML = cab("Kanban", `${esc(c.nome)} · em que etapa está cada conteúdo do mês.`) + `
    <div class="barra-ferr"><div class="linha"><a class="btn pequeno" href="${esc(base + "/" + nv.ant)}" aria-label="Mês anterior">‹</a><b class="mes-nome">${esc(nv.nome)}</b><a class="btn pequeno" href="${esc(base + "/" + nv.prox)}" aria-label="Próximo mês">›</a></div>
      <div class="linha"><select id="kb-sem" aria-label="Filtrar por semana" style="width:auto"><option value="">Todas as semanas</option>${semanas.map((s) => `<option value="${s}" ${s === fSem ? "selected" : ""}>Semana de ${rotSem(s)}</option>`).join("")}</select>
        <select id="kb-fmt" aria-label="Filtrar por formato" style="width:auto"><option value="">Todos os formatos</option>${fmts.map((f) => `<option value="${f}" ${f === fFmt ? "selected" : ""}>${esc(nomeFormato(f))}</option>`).join("")}
          ${posts.some((p) => tipoCal(p) === "teste") ? `<option value="teste" ${fFmt === "teste" ? "selected" : ""}>Reels de teste</option>` : ""}${posts.some((p) => tipoCal(p) === "story") ? `<option value="story" ${fFmt === "story" ? "selected" : ""}>Stories</option>` : ""}</select></div></div>
    <div class="kb-quadro">${COLS_KB.map(([k, n]) => { const ps = vis.filter((p) => colunaKB(p) === k);
      return `<section class="kb-col" data-col="${k}"><header><b>${n}</b><span>${ps.length}</span></header><div class="kb-cards">${ps.map(cartao).join("") || `<div class="kb-vazio">Nada aqui</div>`}</div></section>`; }).join("")}</div>`;
  $("#kb-sem").onchange = (e) => { S.kbSemana = e.target.value; rotear(); };
  $("#kb-fmt").onchange = (e) => { S.kbFormato = e.target.value; rotear(); };
  const achar = (id) => posts.find((x) => x.id === id);
  const mover = async (p, col) => {
    if (!p || !col || colunaKB(p) === col) return;
    const nome = COLS_KB.find(([k]) => k === col)[1];
    if (col === "aprovacao") { if (!enviavel(p)) { avisar("Este post já passou pelo cliente. Para pedir aprovação de novo, abra o post.", "erro"); return; } await enviarLote(c, [p], { set textContent(_) {}, disabled: false }); return; }
    const m = mudancaKB(p, col); if (!m) return;
    const sai = ["agendado", "publicado"].includes(col) && ["aprovacao", "ajuste"].includes(p.status) ? " Ele ainda está com o cliente: confirme só se já foi aprovado por fora." : "";
    if (!(await confirmar(`Mover "${tituloCal(p).slice(0, 50)}" para ${nome}?${sai}`, "Mover"))) return;
    try { await D.atualizar("posts", { id: p.id }, m); avisar(`Movido para ${nome}.`, "ok"); } catch (e) { avisar(erroAmigavel(e), "erro"); }
    rotear();
  };
  $$(".kb-card", el).forEach((cd) => {
    cd.onclick = (e) => { if (e.target.closest(".kb-mover")) return; painelPost(achar(cd.dataset.id), rotear); };
    cd.onkeydown = (e) => { if (e.key === "Enter" && e.target === cd) painelPost(achar(cd.dataset.id), rotear); };
    $(".kb-mover", cd).onchange = (e) => { const v = e.target.value; e.target.value = ""; mover(achar(cd.dataset.id), v); };
  });
  arrastavel($(".kb-quadro", el), ".kb-card", { alvo: (x) => x.closest(".kb-col"), soltar: (it, col) => col && mover(achar(it.dataset.id), col.dataset.col) });
};

// ================================================================= Agendamentos da DM (só onde existe a página de agendamento)
const PAGINAS_AGENDA = { "f7b8cc97-f172-4e4c-a7fe-1c8c6196ca67": "agendar-nati.html" };
const ST_AGENDA = [["agendado", "Agendado"], ["atendido", "Atendido"], ["faltou", "Faltou"], ["cancelado", "Cancelado"]];
TELAS_CLI_SM.agendamentos = async (el) => {
  const c = clienteAtual(), pagina = PAGINAS_AGENDA[c.id];
  if (!pagina) { location.hash = rotaCli(c.id, "resumo"); return; }
  const base = location.href.split("#")[0].replace(/[^/]*$/, "");
  const link = base + pagina;
  const passados = !!S.agPassados;
  let rows = [];
  try { rows = await D.lista("agendamentos", Object.assign({ eq: { cliente_id: c.id }, ordem: "inicio" }, passados ? {} : { gte: { inicio: new Date(Date.now() - 3600000).toISOString() } })); }
  catch (e) { rows = null; }
  const tz = "America/Sao_Paulo";
  const fDia = new Intl.DateTimeFormat("pt-BR", { timeZone: tz, weekday: "long", day: "numeric", month: "long" });
  const fHora = new Intl.DateTimeFormat("pt-BR", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
  const grupos = new Map();
  (rows || []).forEach((r) => { const k = fDia.format(new Date(r.inicio)); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(r); });
  const nAg = (rows || []).filter((r) => r.status === "agendado").length;
  const zap = (w) => { const d = String(w || "").replace(/\D/g, ""); return d.length <= 11 ? "55" + d : d; };
  const ig = (i) => String(i || "").replace(/^@/, "");
  el.innerHTML = cab("Agendamentos da DM", `${esc(c.nome)} · quem marcou a conversa pela página dos stories.`) + `
    <div class="cartao ag-link"><div><b>Link para os stories</b><span class="muted">É este link que vai no sticker. Até 3 pessoas por horário.</span></div>
      <div class="ag-copiar"><input type="text" id="ag-url" readonly value="${esc(link)}"><button class="btn primario pequeno" id="ag-copiar">Copiar</button><a class="btn pequeno" href="${esc(link)}" target="_blank" rel="noopener">Abrir ↗</a></div></div>
    <div class="barra-ferr"><div class="linha"><b>${nAg} ${nAg === 1 ? "agendado" : "agendados"}</b></div>
      <div class="linha"><label class="ag-chk"><input type="checkbox" id="ag-pass" ${passados ? "checked" : ""}> Mostrar horários que já passaram</label><button class="btn pequeno" id="ag-atual">Atualizar</button></div></div>
    ${rows === null ? `<div class="cartao muted">Não consegui carregar os agendamentos agora. Tente atualizar.</div>`
      : !rows.length ? `<div class="cartao muted">Ninguém agendou ainda${passados ? "" : " para os próximos horários"}.</div>`
      : [...grupos].map(([dia, rs]) => `<h3 class="ag-dia">${esc(dia)}</h3><div class="cartao ag-lista">${rs.map((r) => `<div class="ag-item${r.status === "cancelado" ? " cancelado" : ""}">
          <span class="ag-hora">${esc(fHora.format(new Date(r.inicio)))}</span>
          <span class="ag-quem"><b>${esc(r.nome || "Sem nome")}</b><span><a href="https://ig.me/m/${encodeURIComponent(ig(r.instagram))}" target="_blank" rel="noopener">@${esc(ig(r.instagram))}</a> · <a href="https://wa.me/${esc(zap(r.whatsapp))}" target="_blank" rel="noopener">${esc(r.whatsapp || "")}</a></span></span>
          <select data-ag="${esc(r.id)}" aria-label="Status de ${esc(r.nome || "agendamento")}">${ST_AGENDA.map(([k, n]) => `<option value="${k}" ${k === r.status ? "selected" : ""}>${n}</option>`).join("")}</select></div>`).join("")}</div>`).join("")}`;
  $("#ag-copiar").onclick = async () => { try { await navigator.clipboard.writeText(link); } catch (_) { $("#ag-url").select(); document.execCommand("copy"); } avisar("Link copiado.", "ok"); };
  $("#ag-pass").onchange = (e) => { S.agPassados = e.target.checked; rotear(); };
  $("#ag-atual").onclick = () => rotear();
  $$("[data-ag]", el).forEach((s) => s.onchange = async () => {
    const r = rows.find((x) => x.id === s.dataset.ag), antes = r.status; s.disabled = true;
    try { await D.atualizar("agendamentos", { id: r.id }, { status: s.value }); r.status = s.value; avisar("Status atualizado.", "ok"); rotear(); }
    catch (e) { s.value = antes; s.disabled = false; avisar(erroAmigavel(e), "erro"); }
  });
};

TELAS_CLI_SM.agendamentos.para = (c) => !!PAGINAS_AGENDA[c.id];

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

R.clienteSM = { painelPost, cab, abas, miniCapa };
})();
