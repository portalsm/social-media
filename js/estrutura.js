// =============================================================================
// estrutura.js: telas gerais da social media na estrutura nova.
//   Início (substitui Dashboard Geral, Painel geral e Clientes), Precisa de você
//   hoje, Meu negócio (CRM e Funil, Propostas, Scripts), Operação (Produto e
//   Lançamento com seletor de cliente) e Configurações (as duas telas juntas).
// As telas antigas continuam por dentro: aqui muda só a organização.
// Último arquivo a carregar: no fim chama P.iniciar().
// =============================================================================
(function () {
"use strict";
const P = window.__portal;
const R = P.R;
const { S, ROTAS, $, $$, esc, hojeISO, mesAtual, somarDias, fmtData, fmtMoeda, avisar, erroAmigavel, abrirModal, fecharModal, clienteAtual } = P;
const { D, CH_ABERTOS, nomeFormato, nomeCliente, corDe, primeiroNome, navMes, caixaCopiar, ligarCopiar, bolinha, rotaCli, TELAS_ADMIN, rotear } = R;
const { cab, abas } = R.clienteSM;

/** Estado de cada cliente numa linha só (bolinha + palavra). */
function estadoCliente(c, d) {
  const hoje = hojeISO(), meus = (l) => l.filter((x) => x.cliente_id === c.id);
  const pend = meus(d.pend), tarefas = meus(d.tarefas);
  if (c.status === "pausado") return ["Pausado", "cinza"];
  if (c.status === "encerrado") return ["Encerrado", "cinza"];
  if (pend.some((p) => p.status === "ajuste")) return ["Ajuste pedido", "verm"];
  if (pend.some((p) => p.status === "aprovacao" && p.prazo_aprovacao && p.prazo_aprovacao < hoje)) return ["Aprovação atrasada", "verm"];
  if (tarefas.some((t) => t.prazo && t.prazo < hoje)) return ["Tarefa atrasada", "verm"];
  if (c.status === "onboarding") return ["Em onboarding", "azul"];
  if (meus(d.alts).length) return ["Briefing para revisar", "ambar"];
  if (pend.some((p) => p.status === "aprovacao")) return ["Com o cliente para aprovar", "ambar"];
  return ["Em dia", "verde"];
}
const metaMes = (c, doMes) => Number((c.escopo || {}).posts_mes || 0) || Number((c.escopo || {}).posts_semana || 0) * 4 || doMes.length;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
function juntar(partes) { const p = partes.filter(Boolean); return p.length <= 1 ? p.join("") : p.slice(0, -1).join(", ") + " e " + p[p.length - 1]; }

async function dadosGerais() {
  const nv = navMes(mesAtual());
  const [postsMes, pend, tarefas, chamados, alts] = await Promise.all([
    D.lista("posts", { gte: { data: nv.ini }, lte: { data: nv.fim } }, "id,cliente_id,status"),
    D.lista("posts", { in: { status: ["aprovacao", "ajuste"] }, ordem: "data" }, "id,cliente_id,status,tema,formato,data,prazo_aprovacao"),
    D.lista("tarefas", { in: { status: ["a_fazer", "em_execucao", "revisao"] }, ordem: "prazo" }),
    D.lista("chamados", { in: { status: CH_ABERTOS } }, "id,cliente_id,categoria,descricao,prazo,status"),
    D.lista("briefing_alteracoes", { eq: { status: "pendente" } }, "id,cliente_id,created_at"),
  ]);
  return { postsMes, pend, tarefas, chamados, alts };
}
function resumoHoje(d) {
  const hoje = hojeISO();
  const ajustes = d.pend.filter((p) => p.status === "ajuste").length;
  const atrasadas = d.pend.filter((p) => p.status === "aprovacao" && p.prazo_aprovacao && p.prazo_aprovacao < hoje).length;
  const tarefasHoje = d.tarefas.filter((t) => t.prazo && t.prazo <= hoje).length;
  return { total: ajustes + atrasadas + tarefasHoje + d.chamados.length + d.alts.length,
    texto: juntar([ajustes && plural(ajustes, "ajuste pedido", "ajustes pedidos"), atrasadas && plural(atrasadas, "aprovação atrasada", "aprovações atrasadas"),
      tarefasHoje && plural(tarefasHoje, "tarefa para hoje", "tarefas para hoje ou atrasadas"), d.chamados.length && plural(d.chamados.length, "chamado aberto", "chamados abertos"),
      d.alts.length && plural(d.alts.length, "alteração de briefing", "alterações de briefing")]) };
}

// ================================================================= Início
TELAS_ADMIN.inicio = async (el) => {
  const [d, anivs] = await Promise.all([dadosGerais(), R.aniversarios(30)]);
  const hoje = hojeISO(), hj = resumoHoje(d);
  const nome = primeiroNome(S.usuario.nome) || "Paula";
  const receita = S.clientes.filter((c) => c.status === "ativo").reduce((s, c) => s + Number(c.valor_mensal || 0), 0);
  const publicados = d.postsMes.filter((p) => p.status === "publicado").length;
  const atrasadas = d.tarefas.filter((t) => !t.lead_id && t.prazo && t.prazo < hoje).length;
  const cartao = (c) => {
    const doMes = d.postsMes.filter((p) => p.cliente_id === c.id), [st, cor] = estadoCliente(c, d);
    return `<div class="cartao cli-card"><div class="cli-topo"><div class="avatar" style="background:${corDe(c.nome)}">${esc((c.nome || "?").trim().charAt(0).toUpperCase())}</div>
        <div class="cresce"><b>${esc(c.nome)}</b><div class="muted">${esc([c.instagram, c.plano].filter(Boolean).join(" · ") || "sem @ e plano")}</div></div></div>
      <div class="cli-st">${bolinha(st, cor)}</div>
      <div class="entre"><span class="muted">${doMes.filter((p) => p.status === "publicado").length} de ${metaMes(c, doMes)} publicados no mês</span><a class="btn pequeno" href="${esc(rotaCli(c.id))}">Entrar</a></div></div>`;
  };
  el.innerHTML = cab(`Olá, ${nome}.`, "", `<button class="btn primario" id="in-novo">+ Novo cliente</button>`) + `
    <div class="faixa-hoje ${hj.total ? "" : "tranquilo"}"><div><b>Precisa de você hoje</b><br><span>${hj.total ? esc(hj.texto) + "." : "Nada urgente hoje."}</span></div>
      ${hj.total ? `<a class="btn" href="#/pendencias">Ver pendências</a>` : ""}</div>
    <div class="entre" style="margin:26px 0 12px"><h2 style="margin:0">Clientes</h2><a class="muted" href="#/clientes">Ver em tabela</a></div>
    <div class="grid g3">${S.clientes.map(cartao).join("") || `<div class="vazio" style="grid-column:1/-1">Nenhum cliente ainda. Comece em "+ Novo cliente".</div>`}</div>
    ${anivs.length ? `<div class="cartao aniv-card"><h3>Próximos aniversários</h3><div class="lista">${anivs.slice(0, 6).map((a) => `<div class="entre"><span><b>${esc(a.nome)}</b> <span class="muted">· ${esc([a.funcao, a.de].filter(Boolean).join(", "))}</span></span>${bolinha(R.quandoAniv(a.data), a.data === hoje ? "terra" : "cinza")}</div>`).join("")}</div>
      ${anivs.length > 6 ? `<a class="muted" href="#/agenda">Ver todos na Agenda</a>` : ""}</div>` : ""}
    <div class="numeros-peq">
      <div><span class="n">${esc(fmtMoeda(receita))}</span><span class="l">Receita recorrente</span></div>
      <div><span class="n">${publicados} de ${d.postsMes.length}</span><span class="l">Publicados no mês</span></div>
      <div><span class="n ${atrasadas ? "down" : ""}">${atrasadas}</span><span class="l">Tarefas atrasadas</span></div></div>`;
  $("#in-novo").onclick = async () => R.gestao.cadastrarCliente(await D.lista("planos", { ordem: "ordem" }).catch(() => []));
};

// ================================================================= Precisa de você hoje (todos os clientes)
TELAS_ADMIN.pendencias = async (el) => {
  const d = await dadosGerais(), hoje = hojeISO();
  const doDia = d.tarefas.filter((t) => t.prazo && t.prazo <= hoje).sort((a, b) => (a.prazo + (a.hora || "99")).localeCompare(b.prazo + (b.hora || "99")));
  const porCliente = S.clientes.map((c) => {
    const itens = [];
    d.pend.filter((p) => p.cliente_id === c.id).forEach((p) => {
      const atrasada = p.status === "aprovacao" && p.prazo_aprovacao && p.prazo_aprovacao < hoje;
      if (p.status === "ajuste" || atrasada) itens.push([p.status === "ajuste" ? "Ajuste pedido" : "Aprovação atrasada", "verm", `${p.tema || "Post"} · ${nomeFormato(p.formato)}`]);
    });
    d.chamados.filter((x) => x.cliente_id === c.id).forEach((x) => itens.push(["Chamado", x.prazo && x.prazo < hoje ? "verm" : "ambar", x.categoria || String(x.descricao || "").slice(0, 80)]));
    d.alts.filter((a) => a.cliente_id === c.id).forEach(() => itens.push(["Briefing", "ambar", "Alteração de briefing para aprovar"]));
    return { c, itens };
  }).filter((x) => x.itens.length);
  el.innerHTML = `<a class="voltar-tela" href="#/inicio">← Início</a>` + cab("Precisa de você hoje", "Tudo o que pede uma ação sua, de todos os clientes.") + `
    <div class="cartao"><h3>Tarefas de hoje</h3><div class="lista">${doDia.map((t) => `<div class="acao-item"><input type="checkbox" data-concluir="${esc(t.id)}" aria-label="Concluir">
        <div class="cresce"><b>${t.hora ? esc(String(t.hora).slice(0, 5)) + " · " : ""}${esc(t.titulo)}</b><br><span class="muted">${t.lead_id ? "Comercial" : esc(nomeCliente(t.cliente_id))}${t.tipo ? " · " + esc(t.tipo) : ""}${t.nota ? " · " + esc(t.nota) : ""}</span></div>
        ${t.prazo < hoje ? bolinha("Atrasada desde " + R.fmtDataCurta(t.prazo), "verm") : t.lead_id ? bolinha("Follow-up", "azul") : bolinha("Hoje", "ambar")}</div>`).join("") || `<div class="muted">Nenhuma tarefa para hoje.</div>`}</div></div>
    ${porCliente.map(({ c, itens }) => `<div class="cartao"><div class="entre"><h3 style="margin:0">${esc(c.nome)}</h3><a class="btn pequeno" href="${esc(rotaCli(c.id))}">Entrar</a></div>
      <div class="lista">${itens.map(([st, cor, txt]) => `<div class="entre"><span>${esc(txt)}</span>${bolinha(st, cor)}</div>`).join("")}</div></div>`).join("")}`;
  $$("[data-concluir]", el).forEach((b) => b.onchange = async () => {
    const t = d.tarefas.find((x) => x.id === b.dataset.concluir);
    try { await D.atualizar("tarefas", { id: t.id }, { status: "concluido" }); avisar(t.lead_id ? "Follow-up feito. Marque o próximo no CRM, em Quadro." : "Tarefa concluída.", "ok"); rotear(); }
    catch (e) { b.checked = false; avisar(erroAmigavel(e), "erro"); }
  });
};

// ================================================================= Meu negócio
const crmLista = TELAS_ADMIN.crm, crmQuadro = TELAS_ADMIN.funil;
TELAS_ADMIN.crm = async (el, args) => {
  const quadro = args[0] === "quadro";
  el.innerHTML = `<div></div>`;
  await (quadro ? crmQuadro : crmLista)(el.firstElementChild, args.slice(1));
  // mesma tela, dois jeitos de ver: título único e a troca Lista | Quadro no topo
  const h1 = $("h1", el); if (h1) h1.textContent = "CRM e Funil";
  const sub = $(".sub", el);
  const troca = document.createElement("div");
  troca.innerHTML = abas("#/crm", [["", "Lista"], ["quadro", "Quadro"]], quadro ? "quadro" : "");
  (sub || h1 || el.firstElementChild).insertAdjacentElement(sub || h1 ? "afterend" : "afterbegin", troca.firstElementChild);
};

TELAS_ADMIN.propostas = async (el) => {
  const [props, leads] = await Promise.all([D.lista("propostas", { ordem: "-created_at" }), D.lista("leads", { ordem: "nome" })]);
  const hoje = hojeISO(), C = R.comercial;
  const leadDe = (id) => leads.find((l) => l.id === id) || null;
  const estado = (p) => { const l = leadDe(p.lead_id) || {};
    if (l.etapa === "cliente") return ["Fechou", "verde"];
    if (l.etapa === "perdido") return ["Perdida", "cinza"];
    if (p.enviada_em && p.validade && p.validade < hoje) return ["Vencida", "verm"];
    return p.enviada_em ? ["Enviada", "azul"] : ["Rascunho", "cinza"]; };
  el.innerHTML = cab("Propostas", "Todas as propostas salvas, do rascunho ao fechamento.", `<button class="btn primario" id="pr-nova">+ Nova proposta</button>`) + `
    <div class="cartao lista-posts">${props.map((p) => { const l = leadDe(p.lead_id), [st, cor] = estado(p);
      return `<button class="post-linha" data-prop="${esc(p.id)}" ${l ? "" : "disabled"}><span class="pl-data">${esc(R.fmtDataCurta(p.created_at))}</span>
        <span class="cresce"><b>${esc(l ? l.nome : "Lead excluído")}</b><br><span class="muted">${p.enviada_em ? "enviada em " + esc(fmtData(p.enviada_em)) : "não enviada"}${p.validade ? " · válida até " + esc(fmtData(p.validade)) : ""}</span></span>${bolinha(st, cor)}</button>`; }).join("")
      || `<div class="muted" style="padding:8px 0">Nenhuma proposta ainda. Elas nascem a partir de um lead.</div>`}</div>`;
  $$("[data-prop]", el).forEach((b) => b.onclick = () => { const p = props.find((x) => x.id === b.dataset.prop), l = leadDe(p.lead_id); if (l) C.abrirProposta(l); });
  $("#pr-nova").onclick = () => {
    const abertos = leads.filter((l) => !["cliente", "perdido"].includes(l.etapa));
    if (!abertos.length) { avisar("Cadastre um lead no CRM primeiro."); return; }
    const m = abrirModal("Nova proposta", `<label>Para qual lead?</label><select id="np-l">${abertos.map((l) => `<option value="${esc(l.id)}">${esc(l.nome)}</option>`).join("")}</select>
      <div class="modal-rodape"><button class="btn" data-fechar>Cancelar</button><button class="btn primario" id="np-ok">Montar proposta</button></div>`);
    $("#np-ok", m).onclick = () => { const l = leadDe($("#np-l", m).value); fecharModal(); C.abrirProposta(l); };
  };
};

TELAS_ADMIN.scripts = async (el) => {
  const [lista, leads] = await Promise.all([D.lista("scripts", { ordem: "ordem" }), D.lista("leads", { ordem: "nome" })]);
  const l = leads.find((x) => x.id === S.scriptLead) || null;
  const preencher = (t) => (l ? String(t || "").replace(/\[nome\]|\[name\]|\[Nome\]/g, primeiroNome(l.nome)).replace(/\[negócio\]|\[negocio\]/gi, l.nome) : String(t || ""));
  el.innerHTML = cab("Scripts", "Mensagens prontas de prospecção e follow-up. Revise os campos entre colchetes antes de mandar.") + `
    <div class="linha" style="margin-bottom:12px"><input type="search" id="sc-busca" placeholder="Buscar situação..." style="max-width:320px">
      <select id="sc-lead" style="width:auto" aria-label="Preencher com o lead"><option value="">Sem lead (texto original)</option>${leads.filter((x) => !["cliente", "perdido"].includes(x.etapa)).map((x) => `<option value="${esc(x.id)}" ${l && l.id === x.id ? "selected" : ""}>${esc(x.nome)}</option>`).join("")}</select></div>
    ${lista.length ? `<div id="sc-lista">${lista.map((s, i) => `<div class="cartao" data-sit="${esc(((s.situacao || "") + " " + (s.objetivo || "")).toLowerCase())}"><b>${esc(s.situacao || "")}</b>${s.objetivo ? ` <span class="muted">· ${esc(s.objetivo)}</span>` : ""}
      ${caixaCopiar("sc-" + i, preencher(s.texto), 80)}</div>`).join("")}</div>` : `<div class="faixa alerta">A tabela scripts está vazia. Cadastre os scripts no banco para eles aparecerem aqui.</div>`}`;
  ligarCopiar(el);
  $("#sc-lead").onchange = (e) => { S.scriptLead = e.target.value || null; rotear(); };
  $("#sc-busca").oninput = () => { const q = $("#sc-busca").value.toLowerCase(); $$("#sc-lista > div", el).forEach((d) => { d.style.display = d.dataset.sit.includes(q) ? "" : "none"; }); };
};

// ================================================================= Operação (Produto e Lançamento são por cliente: o seletor fica no topo)
const comCliente = (fn) => async (el, args) => { if (!clienteAtual()) { el.innerHTML = P.vazio("Cadastre um cliente para começar."); return; } await fn(el, args); };
TELAS_ADMIN.produto = comCliente((el, args) => ROTAS.produto(el, args));
TELAS_ADMIN.lancamento = comCliente((el, args) => ROTAS.lancamento(el, args));

// ================================================================= Agenda (com os aniversários das equipes)
const agendaOrig = TELAS_ADMIN.agenda;
TELAS_ADMIN.agenda = async (el, args) => {
  el.innerHTML = `<div></div><div class="cartao" id="ag-aniv"></div>`;
  const [, anivs] = await Promise.all([agendaOrig(el.firstElementChild, args), R.aniversarios(60)]);
  const hoje = hojeISO(), card = $("#ag-aniv", el);
  card.innerHTML = `<h3>Aniversários dos próximos 60 dias</h3><div class="lista">${anivs.map((a) => `<div class="entre"><span><b>${esc(a.nome)}</b> <span class="muted">· ${esc([a.funcao, a.de].filter(Boolean).join(", "))}</span></span>${bolinha(R.quandoAniv(a.data), a.data === hoje ? "terra" : "cinza")}</div>`).join("")
    || `<div class="muted">Nenhum aniversário nos próximos 60 dias. Cadastre as pessoas em Configurações > Minha equipe e em Configurações do cliente.</div>`}</div>`;
};

// ================================================================= Configurações (as duas telas numa só)
const configPortal = TELAS_ADMIN.configuracoes;
TELAS_ADMIN.configuracoes = async (el, args) => {
  const aba = ["minha-conta", "minha-equipe"].includes(args[0]) ? args[0] : "";
  el.innerHTML = abas("#/configuracoes", [["", "Portal, planos e prompts"], ["minha-conta", "Minha marca"], ["minha-equipe", "Minha equipe"]], aba) + `<div></div>`;
  if (aba === "minha-equipe") {
    const cfg = (await D.um("configuracoes", { eq: { id: 1 } })) || { id: 1 };
    el.lastElementChild.innerHTML = cab("Minha equipe", "Quem trabalha com você. Os aniversários aparecem no Início e na Agenda. Os clientes não veem esta lista.") + `<div class="cartao" id="eq-minha"></div>`;
    R.editorEquipe($("#eq-minha", el), { titulo: "Pessoas", lista: Array.isArray(cfg.equipe) ? cfg.equipe : [],
      salvar: (equipe) => D.upsert("configuracoes", { id: 1, equipe }, "id") });
    return;
  }
  await (aba === "minha-conta" ? ROTAS["minhas-configuracoes"] : configPortal)(el.lastElementChild, args.slice(1));
};

// Tudo registrado: o portal pode começar.
P.iniciar();
})();
