// =============================================================================
// nucleo.js: base da reforma do portal.
//   - menus do Portal do Cliente e do Painel Administrativo
//   - moldura (topo, menu, barra de cliente), roteador e contadores
//   - peças comuns às telas novas (status, etiquetas, calendário, capas)
//   - modo de teste local: dados de exemplo das tabelas novas e os mesmos
//     gatilhos do banco (no modo real quem faz isso é o próprio banco)
// Depende de js/app.js (window.__portal). As telas ficam em cliente.js e admin.js.
// =============================================================================
(function () {
"use strict";
const P = window.__portal;
const { S, ROTAS, GANCHO, $, $$, esc, hojeISO, mesAtual, somarDias, fmtDataCurta, nomeMes, avisar, erroAmigavel,
  abrirModal, fecharModal, confirmar, clienteAtual, ehSM, sair, logoHtml } = P;
// D muda depois do login (real ou teste): sempre pega a camada ativa
const D = new Proxy({}, { get: (_, k) => { const d = P.D; const v = d[k]; return typeof v === "function" ? v.bind(d) : v; } });

// ----------------------------------------------------------------- constantes
const STATUS = {
  pauta: ["Pauta (interno)", "t-cinza"], producao: ["Em produção (interno)", "t-cinza"], revisao: ["Revisão interna", "t-cinza"],
  planejado: ["Planejado", "t-azul"], aprovacao: ["Aguardando aprovação", "t-ambar"], ajuste: ["Revisão solicitada", "t-verm"],
  aprovado: ["Aprovado", "t-verde"], agendado: ["Agendado", "t-verde"], publicado: ["Publicado", "t-terra"],
};
const INTERNOS = ["pauta", "producao", "revisao"];
const CH_STATUS = { novo: "Novo", em_analise: "Em análise", em_execucao: "Em execução", aguardando_cliente: "Aguardando cliente", concluido: "Concluído" };
const CH_SIMPLES = { novo: "Recebida", em_analise: "Em análise", em_execucao: "Em andamento", aguardando_cliente: "Esperando você", concluido: "Concluída" };
const CH_ABERTOS = ["novo", "em_analise", "em_execucao", "aguardando_cliente"];
const PRIO = { alta: "Alta", media: "Média", baixa: "Baixa" };
const PRIO_COR = { alta: "t-verm", media: "t-ambar", baixa: "" };
const TAREFA_ST = { a_fazer: "A fazer", em_execucao: "Em execução", revisao: "Revisão", concluido: "Concluído" };
const IDEIA_ST = {
  nova: ["Nova ideia", "t-azul"], em_analise: ["Em análise", "t-ambar"], aprovada: ["Aprovada para planejamento", "t-verde"],
  nao_selecionada: ["Não selecionada", "t-cinza"], virou_pauta: ["Incorporada ao calendário", "t-terra"], arquivada: ["Arquivada", "t-cinza"],
};
const FORMATOS = { carrossel: "Carrossel", reels: "Reels", post: "Post", stories: "Stories" };
const ICO_FORMATO = { carrossel: "▤ Carrossel", reels: "▶ Reels", post: "▢ Post", stories: "◔ Stories" };
const ETAPAS_ONB = ["Cliente cadastrado e plano vinculado", "Acesso individual liberado", "Mensagem de boas-vindas enviada", "Briefing liberado",
  "Briefing respondido pelo cliente", "Briefing analisado e complementado", "Reunião de alinhamento", "Cérebro da Marca e estratégia prontos"];
const CATS_ARQ = ["Identidade visual", "Logotipos", "Fotos", "Vídeos", "Documentos compartilhados", "Materiais de campanhas", "Briefing", "Planejamentos", "Relatórios", "Conteúdos aprovados"];
const LINK_DRIVE = /^https:\/\/(drive|docs)\.google\.com\//;

const MENU_C = [["inicio", "Início"], ["calendario", "Calendário Editorial"], ["aprovacoes", "Aprovações"], ["briefing", "Briefing"], ["ideias", "Ideias e Referências"],
  ["relatorios", "Relatórios"], ["arquivos", "Arquivos"], ["solicitacoes", "Solicitações"], ["notificacoes", "Notificações"], ["conta", "Minha Conta"]];
// Painel da social media: menu lateral em seções. [título da seção ou null; "" = linha antes, itens]
const NAV_A = [
  [null, [["inicio", "Início"]]],
  ["Meu negócio", [["crm", "CRM e Funil"], ["cs", "Customer Success"], ["propostas", "Propostas"], ["scripts", "Scripts"]]],
  ["Operação", [["operacao", "Operação do Mês"], ["produto", "Produto"], ["lancamento", "Lançamento"], ["agenda", "Agenda"]]],
  ["", [["configuracoes", "Configurações"]]],
];
// Dentro de um cliente (#/c/<id>/<tela>): abas em 4 grupos numa barra, abaixo do topo do cliente
const NAV_CLI = [
  ["Conteúdo", [["calendario", "Calendário"], ["kanban", "Kanban"], ["feed", "Feed"], ["ideias", "Ideias"], ["aprovacoes", "Aprovações"]]],
  ["Marca", [["cerebro", "Cérebro"], ["briefings", "Briefings"], ["arquivos", "Arquivos"]]],
  ["Resultados", [["metricas", "Métricas"], ["relatorios", "Relatórios"]]],
  ["Gestão", [["resumo", "Resumo"], ["jornada", "Jornada"], ["recados", "Recados"], ["automacoes", "Automações"], ["config", "Configurações"]]],
];
// Telas da seção Operação que trabalham com um cliente: ganham o seletor de cliente no topo
const COM_SELETOR = ["operacao", "produto", "lancamento"];
// Endereços antigos (avisos, links salvos, telas antigas) levam à tela nova. "@" = dentro do cliente aberto.
const ANTIGAS = { dashboard: "inicio", painel: "inicio", "minhas-configuracoes": "configuracoes/minha-conta", funil: "crm/quadro",
  onboarding: "@jornada", planejamento: "@jornada/fichas", conteudos: "@calendario", "calendario-geral": "@calendario", calendario: "@calendario",
  producao: "@tarefas", chamados: "@chamados", cerebro: "@cerebro", conteudo: "@ideias/ganchos", analise: "@metricas/analise",
  indicadores: "@metricas/indicadores", relatorios: "@relatorios", "config-cliente": "@config", automacoes: "@automacoes", instagram: "@automacoes",
  arquivos: "@arquivos", aprovacoes: "@aprovacoes", ideias: "@ideias", briefing: "@briefings", solicitacoes: "@chamados", recados: "@recados" };
// Telas do menu do cliente que a social media pode esconder (ids antigos em clientes.telas_visiveis)
const TELA_ANTIGA = { ideias: "ideias", relatorios: "resultados", arquivos: "acervo" };

// ----------------------------------------------------------------- peças
const tag = (t, c = "") => `<span class="tag ${c}">${esc(t)}</span>`;
const tagS = (s) => { const x = STATUS[s] || [s, "t-cinza"]; return `<span class="tag ${x[1]}">${esc(x[0])}</span>`; };
// Status da área da social media: sempre bolinha + palavra (verde, ambar, verm, azul, terra, cinza)
const bolinha = (t, cor = "cinza") => `<span class="bol bol-${cor}"><i></i>${esc(t)}</span>`;
const COR_DA_TAG = { "t-verde": "verde", "t-ambar": "ambar", "t-verm": "verm", "t-azul": "azul", "t-terra": "terra", "t-cinza": "cinza" };
const bolinhaS = (s) => { const x = STATUS[s] || [s, "t-cinza"]; return bolinha(x[0], COR_DA_TAG[x[1]] || "cinza"); };
const rotaCli = (cid, tela = "resumo", ...resto) => "#/" + ["c", cid, tela, ...resto].filter(Boolean).join("/");
const nomeFormato = (f) => FORMATOS[f] || (f ? String(f).charAt(0).toUpperCase() + String(f).slice(1) : "Post");
const nomeCliente = (id) => ((S.clientes.find((c) => c.id === id) || {}).nome || "Cliente");
const prazoDias = (c) => Number(((c || {}).escopo || {}).prazo_aprovacao_dias || 2);
const rodadas = (c) => Number(((c || {}).escopo || {}).rodadas_ajuste || 2);
const usadasRodadas = (versoes) => (versoes || []).filter((v) => String(v.motivo || "").startsWith("ajuste pedido")).length;
const agoraISO = () => new Date().toISOString();
const comHistorico = (ch, texto) => [...(Array.isArray(ch.historico) ? ch.historico : []), { em: agoraISO(), o: texto }];
const fmtDiaLongo = (iso) => new Date(String(iso).slice(0, 10) + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" });
const linkSeguro = (u) => (/^https?:\/\//i.test(String(u || "")) ? String(u) : "");
const CORES = ["#B5562E", "#8E3F1F", "#E07B39", "#5A2E1C", "#A4501A", "#C9764A", "#9A5A40", "#7A3412", "#D9703A", "#6F4A35"];
function corDe(texto) { let h = 0; for (const ch of String(texto || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return CORES[h % CORES.length]; }
const gradiente = (texto) => `linear-gradient(160deg,${corDe(texto)},#2B2420)`;
function primeiroNome(t) { return String(t || "").trim().split(/\s+/)[0] || ""; }

/** URL da capa de um post (capa no bucket midias; sem capa, a primeira mídia; senão vazio). */
async function capaUrl(p) {
  if (p.capa) { if (/^(data:|blob:|https?:)/.test(p.capa)) return p.capa; return await D.urlArquivo("midias", p.capa); }
  const m = (Array.isArray(p.midias) ? p.midias : [])[0];
  if (!m) return "";
  if (m.src) return m.src;
  if (m.url) return m.url;
  if (m.caminho) return await D.urlArquivo("midias", m.caminho);
  return "";
}

/** Grade de um mês (segunda a domingo). Cada post vira um botão data-post. */
function gradeMes(mes, posts, opcoes = {}) {
  const [a, m] = mes.split("-").map(Number);
  const ini = new Date(a, m - 1, 1), dow = (ini.getDay() + 6) % 7, dias = new Date(a, m, 0).getDate();
  const nomes = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  let h = `<div class="cal-cab">${nomes.map((n) => `<div>${n}</div>`).join("")}</div><div class="cal">`;
  for (let i = 0; i < dow; i++) h += `<div class="dia fora"></div>`;
  for (let d = 1; d <= dias; d++) {
    const iso = `${mes}-${String(d).padStart(2, "0")}`;
    h += `<div class="dia ${iso === hojeISO() ? "hoje" : ""}"><div class="n">${d}</div>${(opcoes.datas || []).filter((x) => x.data === iso).map((x) =>
      `<span class="data-esp ${x.tipo}" title="${esc(TIPO_DATA[x.tipo] + ": " + x.nome)}">${esc(x.nome)}</span>`).join("")}${posts.filter((p) => p.data === iso).map((p) => opcoes.mini ? opcoes.mini(p) :
      `<button class="chip ${(STATUS[p.status] || [, "t-cinza"])[1]}" data-post="${esc(p.id)}" title="${esc(p.tema || "")}">${opcoes.comCliente ? esc(primeiroNome(nomeCliente(p.cliente_id))) + ": " : ""}${esc(nomeFormato(p.formato))}: ${esc(String(p.tema || "").slice(0, 28))}</button>`).join("")}</div>`;
  }
  return h + "</div>";
}
// ----------------------------------------------------------------- tipos de post no calendário
// Separa pelo prefixo do título ("[Teste 1]", "[Story]", "[YAP]") e pelo formato.
const tipoCal = (p) => (p.formato === "stories" || /^\[Story\]/i.test(p.tema || "") ? "story"
  : /^\[Teste ?\d*\]/i.test(p.tema || "") || /^Tipo:\s*reels de teste/i.test(p.roteiro || "") ? "teste" : "feed");
function etiquetaCal(p) {
  const t = String(p.tema || ""); let m = t.match(/^\[YAP\]\s*Episódio\s*(\d+)/i);
  if (m) return "YAP · EP " + m[1];
  if (/^\[YAP\]\s*Spin-off/i.test(t)) return "YAP · Spin-off";
  if (/^\[YAP\]/i.test(t)) return "YAP";
  m = t.match(/^\[Teste ?(\d+)\]/i); if (m) return "T" + m[1];
  return nomeFormato(p.formato);
}
const tituloCal = (p) => String(p.tema || "(sem tema)").replace(/^\[(YAP|Story|Teste ?\d*)\]\s*/i, "").replace(/^(Episódio\s*\d+|Spin-off)\s*·\s*/i, "");
const vertical = (p) => ["reels", "stories"].includes(p.formato);
// ----------------------------------------------------------------- registro único por cliente em operacao
// O checklist do Onboarding (mes = 'onboarding') e os materiais do Planejamento (mes = 'planejamento') ficam
// numa linha só por cliente, no campo checklist. A coluna etapa precisa existir em operacao_modelo (regra do
// banco), então usamos a primeira chave do modelo. Só a administração lê e grava esta tabela.
let chaveBase = null;
async function chaveRegistro() {
  if (chaveBase) return chaveBase;
  const m = await D.lista("operacao_modelo", { ordem: "ordem", limite: 1 }, "chave");
  if (!m.length) throw { erro: "A tabela operacao_modelo está vazia: cadastre as etapas da operação primeiro." };
  chaveBase = m[0].chave;
  return chaveBase;
}
const registros = (mes, cid = null) => D.lista("operacao", { eq: cid ? { mes, cliente_id: cid } : { mes }, ordem: "feita_em" });
async function salvarRegistro(cid, mes, checklist, extra = {}) {
  const ex = (await registros(mes, cid))[0];
  if (ex) return D.atualizar("operacao", { id: ex.id }, Object.assign({ checklist }, extra));
  return D.inserir("operacao", Object.assign({ cliente_id: cid, mes, etapa: await chaveRegistro(), feita: false, checklist }, extra));
}
/** Etapas do onboarding marcadas: { onb1: "data", ... } */
const etapasOnb = (r) => (r && r.checklist && typeof r.checklist === "object" && !Array.isArray(r.checklist) ? r.checklist : {});
/** Materiais do planejamento: [{ id, nome, link, compartilhado, compartilhado_em }] */
const materiaisPlan = (r) => (r && Array.isArray(r.checklist) ? r.checklist.filter((x) => x && typeof x === "object") : []);

// ----------------------------------------------------------------- datas importantes (feriados e datas comerciais)
// Calculadas para qualquer ano, inclusive as móveis (Páscoa, Carnaval, Dia das Mães, Black Friday).
const TIPO_DATA = { feriado: "Feriado nacional", facultativo: "Ponto facultativo", comercial: "Data comercial", area: "Data da nossa área" };
function pascoa(ano) {   // algoritmo de Meeus/Jones/Butcher (calendário gregoriano)
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}
/** n-ésimo dia da semana do mês (dow: 0 domingo ... 6 sábado). */
function enesimo(ano, mes, dow, n) {
  const d = new Date(Date.UTC(ano, mes - 1, 1)); const delta = (dow - d.getUTCDay() + 7) % 7;
  d.setUTCDate(1 + delta + (n - 1) * 7); return d.toISOString().slice(0, 10);
}
function datasEspeciais(ano) {
  const f = (mmdd) => `${ano}-${mmdd}`, p = pascoa(ano), mais = (iso, n) => somarDias(iso, n);
  const blackFriday = mais(enesimo(ano, 11, 4, 4), 1);   // a sexta depois da quarta quinta-feira de novembro
  return [
    [f("01-01"), "Confraternização Universal", "feriado"], [mais(p, -48), "Carnaval", "facultativo"], [mais(p, -47), "Carnaval", "facultativo"],
    [mais(p, -46), "Quarta-feira de Cinzas", "facultativo"], [mais(p, -2), "Sexta-feira Santa", "feriado"], [p, "Páscoa", "comercial"],
    [f("04-21"), "Tiradentes", "feriado"], [f("05-01"), "Dia do Trabalho", "feriado"], [mais(p, 60), "Corpus Christi", "facultativo"],
    [f("09-07"), "Independência do Brasil", "feriado"], [f("10-12"), "Nossa Senhora Aparecida", "feriado"], [f("11-02"), "Finados", "feriado"],
    [f("11-15"), "Proclamação da República", "feriado"], [f("11-20"), "Consciência Negra", "feriado"], [f("12-25"), "Natal", "feriado"],
    [f("03-08"), "Dia Internacional da Mulher", "comercial"], [f("03-15"), "Dia do Consumidor (Semana do Consumidor)", "comercial"],
    [enesimo(ano, 5, 0, 2), "Dia das Mães", "comercial"], [f("06-12"), "Dia dos Namorados", "comercial"], [f("06-24"), "São João (festas juninas)", "comercial"],
    [f("07-20"), "Dia do Amigo", "comercial"], [f("07-26"), "Dia dos Avós", "comercial"], [enesimo(ano, 8, 0, 2), "Dia dos Pais", "comercial"],
    [f("09-15"), "Dia do Cliente", "comercial"], [f("10-12"), "Dia das Crianças", "comercial"], [f("10-31"), "Halloween", "comercial"],
    [f("11-19"), "Dia da Mulher Empreendedora", "comercial"], [blackFriday, "Black Friday", "comercial"], [mais(blackFriday, 3), "Cyber Monday", "comercial"],
    [f("12-24"), "Véspera de Natal", "comercial"], [f("12-31"), "Véspera de Ano-Novo", "comercial"],
    [f("01-08"), "Dia do Fotógrafo", "area"], [f("02-01"), "Dia do Publicitário", "area"], [f("05-08"), "Dia do Profissional de Marketing", "area"],
    [f("06-30"), "Dia Mundial das Redes Sociais", "area"], [f("10-05"), "Dia do Empreendedor", "area"], [f("10-06"), "Aniversário do Instagram", "area"],
    [f("11-05"), "Dia do Designer", "area"],
  ].map(([data, nome, tipo]) => ({ data, nome, tipo })).sort((x, y) => x.data.localeCompare(y.data));
}
const datasDoMes = (mes) => datasEspeciais(Number(mes.slice(0, 4))).filter((x) => x.data.startsWith(mes));

function navMes(mes) {
  const [a, m] = mes.split("-").map(Number);
  return { ant: new Date(a, m - 2, 15).toISOString().slice(0, 7), prox: new Date(a, m, 15).toISOString().slice(0, 7),
    ini: mes + "-01", fim: `${mes}-${String(new Date(a, m, 0).getDate()).padStart(2, "0")}`,
    nome: (() => { const n = nomeMes(mes); return n.charAt(0).toUpperCase() + n.slice(1); })() };
}

/** Caixa de texto só para ler, com botão Copiar. */
function caixaCopiar(id, texto, altura = 160) {
  return `<textarea id="${id}" readonly class="caixa-copiar" style="min-height:${altura}px">${esc(texto)}</textarea>
    <div class="linha" style="justify-content:flex-end;margin-top:6px"><button class="btn primario pequeno" data-copiar="${id}">Copiar</button></div>`;
}
function ligarCopiar(raiz) {
  $$("[data-copiar]", raiz).forEach((b) => b.onclick = async () => {
    const el = document.getElementById(b.dataset.copiar);
    try { await navigator.clipboard.writeText(el.value); } catch (_) { el.select(); document.execCommand("copy"); }
    avisar("Copiado.", "ok");
  });
}

/** Notificação dentro do portal (só a administração grava direto; as do cliente o banco cria). */
async function notificar(para, clienteId, texto, link = null) {
  try { await D.inserir("notificacoes", { para, cliente_id: clienteId, texto, link, lida: false }); }
  catch (e) { console.warn("notificação não gravada", e); }
}

// ----------------------------------------------------------------- moldura
/** Fecha janelas por cima da tela (visualizador de post) ao trocar de tela ou sair. */
function fecharSobrepostos() { $$(".viewer").forEach((v) => v.remove()); document.body.style.overflow = ""; }
/** Menu da social media em seções. Dentro do cliente: voltar, seletor de cliente e o menu do cliente. */
function menuSM(tela, ctx) {
  const secoes = ctx ? NAV_CLI : NAV_A;
  const href = (k) => (ctx ? rotaCli(ctx.cliente.id, k) : "#/" + k);
  const itens = secoes.map(([titulo, lista]) => `${titulo === "" ? `<hr class="menu-linha">` : titulo ? `<div class="menu-sec">${esc(titulo)}</div>` : ""}
    ${lista.map(([k, l]) => `<a href="${href(k)}" class="${tela === k ? "on" : ""}" data-menu="${k}">${esc(l)}<em class="escondido"></em></a>`).join("")}`).join("");
  if (!ctx) return itens;
  return `<a class="menu-voltar" href="#/inicio">← Todos os clientes</a>
    <label class="menu-troca"><span class="so-leitor">Trocar de cliente</span><select id="troca-cli">${S.clientes.map((c) => `<option value="${esc(c.id)}" ${c.id === ctx.cliente.id ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select></label>
    ${itens}`;
}
/** Cadência em uma linha curta: tira os parênteses e para no primeiro ponto. */
function cadenciaCurta(t) { return String(t || "").replace(/s*([^)]*)/g, "").split(/.s/)[0].trim(); }
/** Topo do espaço do cliente (faixa rosa) e as abas em grupos. Os contadores chegam depois. */
const NAV_VISTA = ["calendario", "kanban", "feed", "ideias", "aprovacoes", "cerebro", "arquivos", "metricas"];
const NAV_MAIS = ["briefings", "relatorios", "resumo", "jornada", "recados", "agendamentos", "automacoes", "config"];
const nomeNav = (k) => { if (k === "agendamentos") return "Agendamentos da DM"; for (const [, l] of NAV_CLI) for (const [kk, n] of l) if (kk === k) return n; return k; };
function topoCliente(c, tela) {
  const ig = c.instagram ? (String(c.instagram).startsWith("@") ? c.instagram : "@" + c.instagram) : "";
  const sub = [ig, c.plano, cadenciaCurta(c.cadencia)].filter(Boolean).map(esc).join(" · ");
  const item = (k) => `<a href="${rotaCli(c.id, k)}" class="${tela === k ? "on" : ""}" data-menu="${k}"${tela === k ? ' aria-current="page"' : ""}>${esc(nomeNav(k))}<em class="escondido"></em></a>`;
  const vista = NAV_VISTA.filter((k) => TELAS_CLI_SM[k]), mais = NAV_MAIS.filter((k) => TELAS_CLI_SM[k] && (!TELAS_CLI_SM[k].para || TELAS_CLI_SM[k].para(c)));
  const noMais = mais.includes(tela);
  return `<section class="topo-cli">
      <div class="tc-id"><a class="tc-foto" href="${rotaCli(c.id, "resumo")}" aria-label="Resumo de ${esc(c.nome)}">${esc(String(c.nome || "?").trim().charAt(0).toUpperCase())}</a>
        <div class="tc-txt"><a class="tc-voltar" href="#/inicio">Todos os clientes</a><h1 class="tc-nome">${esc(c.nome)}</h1>${sub ? `<div class="tc-sub">${sub}</div>` : ""}</div></div>
      <p class="tc-cont"><b id="tc-apr">-</b> aprovados · <b id="tc-cli">-</b> com o cliente · <b id="tc-pub">-</b> publicados</p>
    </section>
    <nav class="nav-cli" aria-label="Seções do cliente"><div class="nc-trilho">${vista.map(item).join("")}</div>
      ${mais.length ? `<div class="nc-mais"><button type="button" class="nc-mais-bt${noMais ? " on" : ""}" id="nc-mais" aria-haspopup="true" aria-expanded="false">${noMais ? esc(nomeNav(tela)) : "Mais"}<em class="escondido" id="nc-mais-n"></em> <span aria-hidden="true">▾</span></button>
        <div class="nc-menu" id="nc-menu" role="menu" hidden>${mais.map(item).join("")}</div></div>` : ""}</nav>`;
}
let maisGlobal = false;
function ligarMais() {
  const bt = $("#nc-mais"), menu = $("#nc-menu"); if (!bt) return;
  const abrir = (on) => { menu.hidden = !on; bt.setAttribute("aria-expanded", on ? "true" : "false"); };
  bt.onclick = (e) => { e.stopPropagation(); abrir(menu.hidden); };
  menu.onclick = () => abrir(false);
  if (maisGlobal) return; maisGlobal = true;
  document.addEventListener("click", (e) => { const m = $("#nc-menu"); if (m && !m.hidden && !e.target.closest(".nc-mais")) { m.hidden = true; $("#nc-mais").setAttribute("aria-expanded", "false"); } });
  document.addEventListener("keydown", (e) => { const m = $("#nc-menu"); if (e.key === "Escape" && m && !m.hidden) { m.hidden = true; $("#nc-mais").setAttribute("aria-expanded", "false"); $("#nc-mais").focus(); } });
}
/** Soma no botão "Mais" as contagens dos itens que estão dentro dele. */
function somarMais() {
  const n = $("#nc-mais-n"); if (!n) return;
  const t = $$("#nc-menu [data-menu] em").reduce((s, e) => s + (e.classList.contains("escondido") ? 0 : Number(e.textContent) || 0), 0);
  n.textContent = t; n.classList.toggle("escondido", !t);
}
async function contadoresCliente(c) {
  const nv = navMes(mesAtual());
  try {
    const ps = await D.lista("posts", { eq: { cliente_id: c.id }, gte: { data: nv.ini }, lte: { data: nv.fim } }, "id,status");
    const n = (sts) => ps.filter((p) => sts.includes(p.status)).length;
    const pon = (id, v) => { const e = $(id); if (e) e.textContent = v; };
    pon("#tc-apr", n(["aprovado", "agendado"])); pon("#tc-cli", n(["aprovacao", "ajuste"])); pon("#tc-pub", n(["publicado"]));
  } catch (_) { /* sem contadores */ }
}
function moldura(tela, ctx = null) {
  fecharSobrepostos();
  const sm = ehSM() && !S.verComo;
  const menu = sm ? [] : MENU_C.filter(([k]) => visivelCliente(k, clienteAtual()));
  const nome = esc(String(S.usuario.nome || S.usuario.email || "").trim());
  $("#app").innerHTML = `
    ${S.verComo ? `<div class="faixa-vercomo">Você está vendo o portal como <b>${esc((clienteAtual() || {}).nome || "")}</b>. É só visualização: nada é gravado, menos aprovar conteúdos e marcar notificações. <button class="btn pequeno" id="sair-vercomo">Voltar ao painel</button></div>` : ""}
    <header class="topo-ps">
      <a class="marca-link" href="#/inicio" aria-label="Início">${logoHtml("menu")}</a>
      <span class="espaco"></span>
      ${sm ? "" : `<span class="tag t-cinza so-largo">${esc((clienteAtual() || {}).nome || "")}</span>`}
      <button class="sino" id="sino" aria-label="Notificações">Notificações <i id="sino-n">0</i></button>
      <span class="quem so-largo" title="${nome}">${nome}</span>
      <button class="btn pequeno" id="btn-sair">Sair</button>
    </header>
    <div class="app-ps${ctx ? " sem-menu" : ""}">
      ${ctx ? "" : `<nav class="menu-ps ${sm ? "menu-sm" : ""}" id="menu-ps">${sm ? menuSM(tela, ctx) : `<div class="tit">Menu do cliente</div>
        ${menu.map(([k, l]) => `<a href="#/${k}" class="${tela === k ? "on" : ""}" data-menu="${k}">${esc(l)}<em class="escondido"></em></a>`).join("")}`}
        ${S.modo === "local" ? `<p class="muted" style="padding:10px">Modo de teste local: dados fictícios.</p>` : ""}
      </nav>`}
      ${ctx ? `<main class="main-ps menu-cli">${topoCliente(ctx.cliente, tela)}<div id="conteudo"><p class="muted">Carregando...</p></div></main>` : `<main class="main-ps" id="conteudo"><p class="muted">Carregando...</p></main>`}
    </div>`;
  $("#btn-sair").onclick = () => { fecharSobrepostos(); sair(); };
  if ($("#sair-vercomo")) $("#sair-vercomo").onclick = () => sairVerComo();
  if ($("#troca-cli")) $("#troca-cli").onchange = async (ev) => {
    const novo = ev.target.value;
    if (S.sujo && !(await confirmar("Você tem alterações não salvas. Trocar de cliente mesmo assim?", "Trocar", true))) { ev.target.value = ctx.cliente.id; return; }
    S.sujo = false;
    location.hash = rotaCli(novo, ctx.sub);
  };
  if (ctx) { contadoresCliente(ctx.cliente); ligarMais(); }
  $("#sino").onclick = () => { if (sm) painelNotificacoesAdmin(); else location.hash = "#/notificacoes"; };
  const ativo = $(".menu-ps a.on, .nc-trilho a.on");
  if (ativo && ativo.scrollIntoView && window.innerWidth < 820) ativo.scrollIntoView({ block: "nearest", inline: "center" });
  return $("#conteudo");
}

function visivelCliente(k, c) {
  if (!c || !TELA_ANTIGA[k]) return true;
  const vis = c.telas_visiveis;
  return !Array.isArray(vis) || !vis.length || vis.includes(TELA_ANTIGA[k]);
}

/** Barra de clientes fixa (administração). Troca o cliente e recarrega a tela. */
function barraCliente(semTodos) {
  if (semTodos && !S.clienteId && S.clientes.length) S.clienteId = S.clientes[0].id;
  const el = document.createElement("div");
  el.className = "barcli";
  el.innerHTML = `<span class="muted">Cliente:</span>${semTodos ? "" : `<button class="${S.clienteId ? "" : "on"}" data-cli="">Todos</button>`}
    ${S.clientes.map((c) => `<button class="${S.clienteId === c.id ? "on" : ""}" data-cli="${esc(c.id)}">${esc(c.nome)}</button>`).join("") || `<span class="muted">Nenhum cliente cadastrado.</span>`}`;
  $$("[data-cli]", el).forEach((b) => b.onclick = async () => {
    if (S.sujo && !(await confirmar("Você tem alterações não salvas. Trocar de cliente mesmo assim?", "Trocar", true))) return;
    S.sujo = false;
    S.clienteId = b.dataset.cli || null;
    try { localStorage.setItem("portal-cliente", S.clienteId || ""); } catch (_) { /* sem storage */ }
    rotear();
  });
  return el;
}

// ----------------------------------------------------------------- aniversários das equipes
// Minha equipe: configuracoes.equipe. Equipe do cliente: clientes.fichas.equipe.
// Cada pessoa: { id, nome, funcao, aniversario: "MM-DD" } (sem ano: ninguém precisa contar a idade).
const equipeDoCliente = (c) => (Array.isArray(((c || {}).fichas || {}).equipe) ? c.fichas.equipe : []);
function mmddDe(texto) {
  const m = String(texto || "").trim().match(/^(\d{1,2})\s*\/\s*(\d{1,2})$/);
  if (!m) return null;
  const d = Number(m[1]), mes = Number(m[2]), max = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1];
  if (!max || d < 1 || d > max) return null;
  return `${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
const ddmm = (mmdd) => (mmdd ? `${mmdd.slice(3, 5)}/${mmdd.slice(0, 2)}` : "");
/** Próxima vez que o dia chega (hoje conta). 29/02 cai em 28/02 nos anos comuns. */
function proximoAniversario(mmdd) {
  const hoje = hojeISO(), ano = Number(hoje.slice(0, 4));
  const em = (a) => { const bissexto = (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0; return `${a}-${mmdd === "02-29" && !bissexto ? "02-28" : mmdd}`; };
  return em(ano) >= hoje ? em(ano) : em(ano + 1);
}
/** Aniversários dos próximos dias: minha equipe e as equipes dos clientes. */
async function aniversarios(dias = 30, { minha = true, clientes = true } = {}) {
  const lim = somarDias(hojeISO(), dias), lista = [];
  if (minha) {
    const cfg = await D.um("configuracoes", { eq: { id: 1 } }).catch(() => null);
    (cfg && Array.isArray(cfg.equipe) ? cfg.equipe : []).forEach((p) => p.aniversario && lista.push({ nome: p.nome, funcao: p.funcao, de: "Minha equipe", data: proximoAniversario(p.aniversario) }));
  }
  if (clientes) S.clientes.forEach((c) => equipeDoCliente(c).forEach((p) => p.aniversario && lista.push({ nome: p.nome, funcao: p.funcao, de: c.nome, cliente_id: c.id, data: proximoAniversario(p.aniversario) })));
  return lista.filter((x) => x.data <= lim).sort((a, b) => a.data.localeCompare(b.data) || String(a.nome).localeCompare(String(b.nome)));
}
/** Texto curto do dia: "hoje", "amanhã" ou "sex., 12 de dez.". */
const quandoAniv = (iso) => (iso === hojeISO() ? "hoje" : iso === somarDias(hojeISO(), 1) ? "amanhã" : fmtDiaLongo(iso));

/** Lista editável de pessoas com aniversário. salvar(novaLista) grava onde a tela quiser. */
function editorEquipe(el, { titulo, sub, lista, salvar }) {
  const pessoas = (Array.isArray(lista) ? lista : []).slice().sort((a, b) => String(a.nome || "").localeCompare(String(b.nome || "")));
  el.innerHTML = `<div class="entre"><div><h3 style="margin:0">${esc(titulo)}</h3>${sub ? `<span class="muted">${esc(sub)}</span>` : ""}</div><button class="btn pequeno" data-eq-nova>+ Adicionar pessoa</button></div>
    <div class="lista" style="margin-top:8px">${pessoas.map((p) => `<div class="entre"><span><b>${esc(p.nome || "")}</b>${p.funcao ? ` <span class="muted">· ${esc(p.funcao)}</span>` : ""}</span>
      <span class="linha">${p.aniversario ? bolinha("Aniversário " + ddmm(p.aniversario), proximoAniversario(p.aniversario) <= somarDias(hojeISO(), 30) ? "terra" : "cinza") : `<span class="muted">sem aniversário</span>`}
        <button class="btn pequeno fantasma" data-eq-editar="${esc(p.id)}">Editar</button></span></div>`).join("") || `<div class="muted">Ninguém cadastrado ainda.</div>`}</div>`;
  const formulario = (p) => {
    const m = abrirModal(p ? "Editar pessoa" : "Adicionar pessoa", `<form id="f-eq"><label>Nome</label><input type="text" id="eq-nome" required value="${esc((p || {}).nome || "")}">
      <label>Função (opcional)</label><input type="text" id="eq-funcao" placeholder="Ex.: designer, sócia, atendente" value="${esc((p || {}).funcao || "")}">
      <label>Aniversário (dia/mês)</label><input type="text" id="eq-aniv" inputmode="numeric" placeholder="Ex.: 12/03" value="${esc(ddmm((p || {}).aniversario))}">
      <div class="modal-rodape">${p ? `<button type="button" class="btn perigo" id="eq-remover">Remover</button>` : ""}<button type="button" class="btn" data-fechar>Cancelar</button><button class="btn primario">Salvar</button></div></form>`);
    const gravar = async (nova, texto) => { try { await salvar(nova); fecharModal(); avisar(texto, "ok"); rotear(); } catch (e) { avisar(erroAmigavel(e), "erro"); } };
    $("#f-eq", m).onsubmit = (ev) => {
      ev.preventDefault();
      const txt = $("#eq-aniv", m).value.trim(), aniv = txt ? mmddDe(txt) : null;
      if (txt && !aniv) { avisar("Escreva o aniversário como dia/mês, por exemplo 12/03.", "erro"); return; }
      const dados = { id: (p || {}).id || P.uid(), nome: $("#eq-nome", m).value.trim(), funcao: $("#eq-funcao", m).value.trim() || null, aniversario: aniv };
      gravar(p ? pessoas.map((x) => (x.id === p.id ? dados : x)) : [...pessoas, dados], "Pessoa salva.");
    };
    if ($("#eq-remover", m)) $("#eq-remover", m).onclick = async () => {
      if (!(await confirmar(`Remover ${p.nome} da equipe?`, "Remover", true))) return;
      gravar(pessoas.filter((x) => x.id !== p.id), "Pessoa removida.");
    };
  };
  $("[data-eq-nova]", el).onclick = () => formulario(null);
  $$("[data-eq-editar]", el).forEach((b) => b.onclick = () => formulario(pessoas.find((x) => x.id === b.dataset.eqEditar)));
}

/** Seletor de cliente compacto (telas da seção Operação que trabalham com um cliente). */
function seletorCliente() {
  if (!clienteAtual() && S.clientes.length) S.clienteId = S.clientes[0].id;
  const el = document.createElement("div");
  el.className = "seletor-cli";
  el.innerHTML = S.clientes.length ? `<span class="muted">Cliente</span><select aria-label="Cliente">${S.clientes.map((c) => `<option value="${esc(c.id)}" ${S.clienteId === c.id ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select>`
    : `<span class="muted">Nenhum cliente cadastrado.</span>`;
  const sel = $("select", el);
  if (sel) sel.onchange = async () => {
    if (S.sujo && !(await confirmar("Você tem alterações não salvas. Trocar de cliente mesmo assim?", "Trocar", true))) { sel.value = S.clienteId; return; }
    S.sujo = false;
    S.clienteId = sel.value;
    try { localStorage.setItem("portal-cliente", S.clienteId || ""); } catch (_) { /* sem storage */ }
    rotear();
  };
  return el;
}

// ----------------------------------------------------------------- contadores
async function atualizarContadores() {
  const marcar = (k, n) => { const em = $(`[data-menu="${k}"] em`); if (em) { em.textContent = n; em.classList.toggle("escondido", !n); } somarMais(); };
  try {
    if (ehSM() && !S.verComo) {
      const cid = $(".menu-cli") ? S.clienteId : null;
      const [notif, apr, br] = await Promise.all([
        D.contar("notificacoes", { eq: { para: "admin", lida: false } }),
        cid ? D.contar("posts", { eq: { cliente_id: cid, status: "aprovacao" } }) : 0,
        cid ? D.contar("briefing_alteracoes", { eq: { cliente_id: cid, status: "pendente" } }) : 0,
      ]);
      $("#sino-n") && ($("#sino-n").textContent = notif);
      marcar("aprovacoes", apr); marcar("briefings", br);
    } else {
      const cid = S.verComo || S.usuario.cliente_id;
      const [notif, apr] = await Promise.all([
        D.contar("notificacoes", { eq: { para: "cliente", cliente_id: cid, lida: false } }),
        D.contar("posts", { eq: { cliente_id: cid, status: "aprovacao", visivel_cliente: true } }),
      ]);
      $("#sino-n") && ($("#sino-n").textContent = notif);
      marcar("notificacoes", notif); marcar("aprovacoes", apr);
    }
  } catch (e) { console.warn("contadores", e); }
}

/** Notificações da administração (painel no sino). */
async function painelNotificacoesAdmin() {
  let lista = [];
  try { lista = await D.lista("notificacoes", { eq: { para: "admin" }, ordem: "-created_at", limite: 60 }); } catch (e) { avisar(erroAmigavel(e), "erro"); return; }
  const m = abrirModal("Notificações da administração", `<div class="lista">${lista.map((n) => `<div class="entre">
      <span>${n.lida ? "" : bolinha("nova", "terra") + " "}${n.link ? `<a href="${esc(n.link)}" data-fechar data-notif-cli="${esc(n.cliente_id || "")}">${esc(n.texto)}</a>` : esc(n.texto)}<br><span class="muted">${esc(nomeCliente(n.cliente_id))}</span></span>
      <span class="muted">${esc(P.tempoRelativo(n.created_at))}</span></div>`).join("") || `<div class="muted">Nada por aqui.</div>`}</div>
    <div class="modal-rodape"><button class="btn" data-fechar>Fechar</button>${lista.some((n) => !n.lida) ? `<button class="btn primario" id="ler-todas">Marcar todas como lidas</button>` : ""}</div>`);
  // O aviso é de um cliente: o link antigo (#/onboarding, #/conteudos...) abre a tela nova dentro dele
  $$("[data-notif-cli]", m).forEach((a) => a.addEventListener("click", () => { if (a.dataset.notifCli && S.clientes.some((c) => c.id === a.dataset.notifCli)) S.clienteId = a.dataset.notifCli; }));
  const b = $("#ler-todas", m);
  if (b) b.onclick = async () => {
    try { await D.atualizar("notificacoes", { para: "admin", lida: false }, { lida: true }); fecharModal(); atualizarContadores(); avisar("Notificações marcadas como lidas.", "ok"); }
    catch (e) { avisar(erroAmigavel(e), "erro"); }
  };
}

// ----------------------------------------------------------------- roteador
const TELAS_CLIENTE = {};   // preenchido por cliente.js
const TELAS_ADMIN = {};     // preenchido por admin.js e estrutura.js
const TELAS_CLI_SM = {};    // telas da social media dentro de um cliente (#/c/<id>/<tela>): cliente-sm.js

/** Endereço antigo para o novo (ou null). */
function enderecoNovo(partes) {
  let destino = ANTIGAS[partes[0]];
  if (!destino) return null;
  if (destino[0] === "@") destino = clienteAtual() ? `c/${S.clienteId}/${destino.slice(1)}` : "inicio";
  return "#/" + [destino, ...partes.slice(1)].join("/");
}

async function rotear() {
  if (!S.usuario) return;
  if (S.sujo && location.hash !== GANCHO.rotaAnterior) {
    const ok = await confirmar("Você tem alterações não salvas. Sair desta tela mesmo assim?", "Sair sem salvar", true);
    if (!ok) { history.replaceState(null, "", GANCHO.rotaAnterior); return; }
    S.sujo = false;
  }
  GANCHO.rotaAnterior = location.hash;
  fecharModal();
  let partes = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  let tela = partes[0] || "";
  let fn = null, args = partes.slice(1), ctx = null;

  if (S.verComo) S.clienteId = S.verComo;
  if (ehSM() && !S.verComo) {
    const novo = enderecoNovo(partes);
    if (novo) {
      history.replaceState(null, "", novo);
      GANCHO.rotaAnterior = novo;
      partes = novo.replace(/^#\/?/, "").split("/").filter(Boolean);
      tela = partes[0]; args = partes.slice(1);
    }
    const cli = tela === "c" ? S.clientes.find((c) => c.id === partes[1]) : null;
    if (cli) {
      S.clienteId = cli.id;
      try { localStorage.setItem("portal-cliente", cli.id); } catch (_) { /* sem storage */ }
      tela = TELAS_CLI_SM[partes[2]] ? partes[2] : "resumo";
      fn = TELAS_CLI_SM[tela]; args = partes.slice(3);
      ctx = { cliente: cli, sub: tela };
    } else if (tela !== "c" && TELAS_ADMIN[tela]) fn = TELAS_ADMIN[tela];
    else { tela = "inicio"; fn = TELAS_ADMIN.inicio; args = []; }
  } else {
    const c = clienteAtual();
    if (!c) { $("#app").innerHTML = `<div class="tela-cheia-centro"><div class="caixa-login"><p>Não encontrei o seu cadastro. Fale com a sua social media.</p><button class="btn bloco" id="sair2">Sair</button></div></div>`; $("#sair2").onclick = () => sair(); return; }
    if (!tela) {
      let ob = null;
      try { ob = await D.um("onboarding", { eq: { cliente_id: c.id } }); } catch (_) { ob = null; }
      tela = (!ob || ob.status === "rascunho") ? "briefing" : "inicio";
    }
    if (!TELAS_CLIENTE[tela] || !visivelCliente(tela, c)) tela = "inicio";
    fn = TELAS_CLIENTE[tela];
  }
  S.telaAtual = tela;
  const alvo = moldura(tela, ctx);
  let area = alvo;
  if (ehSM() && !S.verComo && !ctx && COM_SELETOR.includes(tela)) {
    alvo.innerHTML = "";
    alvo.appendChild(seletorCliente());
    area = document.createElement("div");
    alvo.appendChild(area);
  }
  try { await fn(area, args); }
  catch (e) { console.error(e); area.innerHTML = `<div class="vazio">Não consegui carregar esta tela. ${esc(erroAmigavel(e))}</div>`; }
  atualizarContadores();
  window.scrollTo(0, 0);
}

/** Aviso padrão para telas que chegam numa próxima fase. */
function emBreve(titulo, sub, fase, atalhos = []) {
  return async (el) => {
    el.innerHTML = `<h1>${esc(titulo)}</h1><p class="sub">${esc(sub)}</p>
      <div class="faixa info">Esta tela será reformada na ${esc(fase)}. ${atalhos.length ? "Enquanto isso, use as telas atuais:" : ""}</div>
      ${atalhos.length ? `<div class="linha">${atalhos.map(([h, n]) => `<a class="btn" href="${h}">${esc(n)}</a>`).join("")}</div>` : ""}`;
  };
}

// ----------------------------------------------------------------- Ver como cliente (só leitura)
// Enquanto estiver ligado, qualquer gravação é bloqueada antes de sair do navegador.
const ESCRITAS = ["inserir", "atualizar", "upsert", "apagar", "funcao", "enviarArquivo"];
function travarEscritas(d) {
  if (!d || d.__travado) return;
  d.__livre = {};   // escritas sem trava: só para as exceções (aprovar e marcar notificações)
  for (const k of ESCRITAS) {
    const original = d[k];
    if (typeof original !== "function") continue;
    d.__livre[k] = original;
    d[k] = function (...a) { if (S.verComo) return Promise.reject({ erro: "Você está no modo Ver como cliente: é só visualização, nada é gravado." }); return original.apply(this, a); };
  }
  d.__travado = true;
}
function entrarVerComo(cid) {
  if (!ehSM() || !S.clientes.find((c) => c.id === cid)) return;
  travarEscritas(P.D);
  S.verComo = cid; S.clienteId = cid;
  location.hash = "#/inicio"; rotear();
}
function sairVerComo() { const cid = S.verComo; S.verComo = null; location.hash = cid ? rotaCli(cid, "config") : "#/inicio"; rotear(); }

GANCHO.moldura = moldura;
GANCHO.rotear = rotear;

// ----------------------------------------------------------------- modo de teste local
// Mesmo comportamento dos gatilhos do banco (aplicar_aprovacao, avisar_*), só na memória do navegador.
function linhaLocal(t, tabela, dados) {
  const l = Object.assign({ id: P.uid(), created_at: agoraISO() }, dados);
  (t[tabela] = t[tabela] || []).push(l);
  return l;
}
const PADROES = {
  posts: { visivel_cliente: false, status: "pauta", status_conteudo: "pauta", status_design: "nao_se_aplica", status_video: "nao_se_aplica", versao: 1, rede: "instagram" },
  chamados: { visivel_cliente: true, historico: [], status: "novo", prioridade: "media" },
  notificacoes: { lida: false }, tarefas: { status: "a_fazer", prioridade: "media" }, ideias: { status: "nova", autor: "cliente", tipo: "texto" },
  agenda: { compartilhado: false }, arquivos: { enviado_pelo_cliente: false }, briefing_alteracoes: { status: "pendente" },
  estrategias_mes: { status: "rascunho" }, relatorios: { publicado: false, tipo: "mensal" }, operacao: { feita: false, checklist: [] },
};
GANCHO.gatilhos = (tabela, l, antigo) => {
  const t = P.D.t;
  if (!t) return;
  if (!antigo && PADROES[tabela]) for (const [k, v] of Object.entries(PADROES[tabela])) if (l[k] === undefined) l[k] = JSON.parse(JSON.stringify(v));
  const nomeCli = (id) => ((t.clientes || []).find((c) => c.id === id) || {}).nome || "Cliente";
  if (tabela === "aprovacoes" && !antigo) {
    const p = (t.posts || []).find((x) => x.id === l.post_id);
    if (!p) return;
    linhaLocal(t, "post_versoes", { post_id: p.id, cliente_id: p.cliente_id, versao: p.versao || 1, legenda: p.legenda, roteiro: p.roteiro, capa: p.capa, link_drive: p.link_drive,
      motivo: l.decisao === "aprovado" ? "aprovado pelo cliente" : "ajuste pedido: " + (l.comentario || "") });
    if (l.decisao === "ajuste") {
      linhaLocal(t, "chamados", { cliente_id: l.cliente_id, origem: "aprovacao", categoria: "Revisão de conteúdo", descricao: (p.tema || "Post") + (l.trecho ? ` (${l.trecho})` : "") + ": " + (l.comentario || ""),
        prioridade: "alta", prazo: somarDias(hojeISO(), 2), ref_tipo: "post", ref_id: p.id, status: "novo", visivel_cliente: true, historico: [{ em: agoraISO(), o: "Aberto automaticamente pelo pedido de ajuste do cliente" }] });
      linhaLocal(t, "tarefas", { cliente_id: l.cliente_id, post_id: p.id, titulo: "Ajuste: " + (p.tema || "post"), tipo: "Revisar materiais", prioridade: "alta", prazo: somarDias(hojeISO(), 2), status: "a_fazer" });
      linhaLocal(t, "notificacoes", { para: "admin", cliente_id: l.cliente_id, texto: `${nomeCli(l.cliente_id)} pediu ajuste em "${p.tema || "post"}"`, lida: false });
    } else linhaLocal(t, "notificacoes", { para: "admin", cliente_id: l.cliente_id, texto: `${nomeCli(l.cliente_id)} aprovou "${p.tema || "post"}"`, lida: false });
  }
  if (tabela === "briefing_alteracoes" && !antigo) {
    linhaLocal(t, "chamados", { cliente_id: l.cliente_id, origem: "briefing", categoria: "Alteração de briefing", descricao: Object.keys(l.campos || {}).length + " campo(s) para revisar",
      prioridade: "media", prazo: somarDias(hojeISO(), 3), ref_tipo: "briefing_alteracao", ref_id: l.id, status: "novo", visivel_cliente: true, historico: [] });
    linhaLocal(t, "notificacoes", { para: "admin", cliente_id: l.cliente_id, texto: `${nomeCli(l.cliente_id)} propôs mudanças no briefing`, lida: false });
  }
  if (tabela === "chamados" && !antigo && l.origem === "solicitacao")
    linhaLocal(t, "notificacoes", { para: "admin", cliente_id: l.cliente_id, texto: `${nomeCli(l.cliente_id)} abriu uma solicitação`, lida: false });
  if (tabela === "ideias" && !antigo && l.autor === "cliente") {
    linhaLocal(t, "chamados", { cliente_id: l.cliente_id, origem: "ideia", categoria: "Nova ideia enviada", descricao: l.titulo || String(l.conteudo || "").slice(0, 80),
      prioridade: "baixa", prazo: somarDias(hojeISO(), 7), ref_tipo: "ideia", ref_id: l.id, status: "novo", visivel_cliente: true, historico: [] });
    linhaLocal(t, "notificacoes", { para: "admin", cliente_id: l.cliente_id, texto: `${nomeCli(l.cliente_id)} enviou uma nova ideia`, lida: false });
  }
  if (tabela === "estrategias_mes" && antigo) {
    if (l.status === "enviada" && antigo.status !== "enviada") linhaLocal(t, "notificacoes", { para: "cliente", cliente_id: l.cliente_id, texto: "A estratégia do mês está pronta para você aprovar", lida: false });
    else if (["aprovada", "ajuste"].includes(l.status) && antigo.status === "enviada")
      linhaLocal(t, "notificacoes", { para: "admin", cliente_id: l.cliente_id, texto: `${nomeCli(l.cliente_id)} ${l.status === "aprovada" ? "aprovou a estratégia de " : "pediu ajuste na estratégia de "}${l.mes}`, lida: false });
  }
  if (tabela === "relatorios" && antigo && l.publicado && !antigo.publicado)
    linhaLocal(t, "notificacoes", { para: "cliente", cliente_id: l.cliente_id, texto: l.tipo === "quinzenal" ? "Sua análise quinzenal está disponível" : "Seu relatório do mês está disponível", lida: false });
};

/** Dados de exemplo das tabelas novas (fictícios, só no modo de teste). */
GANCHO.exemplo = (t, C) => {
  const hoje = hojeISO(), ag = (d) => somarDias(hoje, d), ts = (d, h = "10:00") => somarDias(hoje, d) + "T" + h + ":00Z";
  const C2 = "exemplo-0002", C3 = "exemplo-0003";
  const base = t.clientes[0];
  Object.assign(base, { contrato_inicio: ag(-70), contrato_fim: ag(295), aniversario: ag(9), nicho: "Alimentação para quem trabalha fora", publico: "Mulheres de 28 a 45 anos que trabalham fora",
    cadencia: "5 posts por semana, segunda a sexta", cta: "Comenta LANCHE", escopo: Object.assign({}, base.escopo, { posts_mes: 20, rodadas_ajuste: 2, prazo_aprovacao_dias: 2 }) });
  t.clientes.push(Object.assign({}, JSON.parse(JSON.stringify(base)), { id: C2, slug: "cliente-exemplo-2", nome: "Studio Exemplo", instagram: "@studio_exemplo", plano: "Plano B", valor_mensal: 2500,
    contrato_inicio: ag(-30), contrato_fim: ag(40), aniversario: null, escopo: { posts_mes: 12, rodadas_ajuste: 2, prazo_aprovacao_dias: 3 } }));
  t.clientes.push(Object.assign({}, JSON.parse(JSON.stringify(base)), { id: C3, slug: "cliente-exemplo-3", nome: "Ateliê Exemplo", instagram: "@atelie_exemplo", plano: "Plano A", valor_mensal: 2000,
    status: "onboarding", contrato_inicio: ag(-3), contrato_fim: ag(362), aniversario: null, escopo: { posts_mes: 12, rodadas_ajuste: 2, prazo_aprovacao_dias: 2 } }));
  // posts: o que o cliente vê e o que é interno
  t.posts.forEach((p) => {
    p.visivel_cliente = !INTERNOS.includes(p.status);
    p.link_drive = p.visivel_cliente ? "https://drive.google.com/drive/folders/EXEMPLO-" + p.id : null;
    p.objetivo = p.objetivo || ["Alcance", "Conexão", "Autoridade", "Venda"][p.id.length % 4];
    p.nivel_consciencia = ["Inconsciente", "Consciente do problema", "Consciente da solução"][Number(p.id.slice(-1)) % 3];
    p.status_conteudo = p.visivel_cliente ? "finalizado" : "em_criacao";
  });
  const p3 = t.posts.find((p) => p.id === "post-3");
  t.posts.push(
    Object.assign({}, JSON.parse(JSON.stringify(p3)), { id: "post-9", data: ag(12), tema: "Nossa rotina de domingo (planejado)", status: "planejado", versao: 1, mudancas: null, prazo_aprovacao: null, midias: [], link_drive: null }),
    Object.assign({}, JSON.parse(JSON.stringify(p3)), { id: "post-10", data: ag(4), tema: "Marmitas da semana em 20 minutos", status: "ajuste", versao: 1, mudancas: null, formato: "reels" }),
    { id: "post-11", cliente_id: C2, data: ag(2), formato: "carrossel", tema: "Mitos sobre alongamento", status: "aprovacao", versao: 1, visivel_cliente: true, legenda: "Alongar antes do treino é obrigatório? Vamos aos fatos.",
      midias: [], link_drive: "https://drive.google.com/drive/folders/EXEMPLO-11", prazo_aprovacao: ag(-1), pilar: "Educação", funil: "topo", nivel_consciencia: "Consciente do problema", status_conteudo: "finalizado" },
    { id: "post-12", cliente_id: C2, data: ag(6), formato: "reels", tema: "Um dia no studio", status: "producao", versao: 1, visivel_cliente: false, legenda: "", midias: [], pilar: "Bastidores", funil: "meio", status_conteudo: "em_criacao" },
    { id: "post-13", cliente_id: C3, data: ag(10), formato: "post", tema: "Apresentação do ateliê", status: "pauta", versao: 1, visivel_cliente: false, legenda: "", midias: [], pilar: "Marca", funil: "topo", status_conteudo: "pauta" },
  );
  t.post_versoes = [
    { id: "pv-1", post_id: "post-3", cliente_id: C, versao: 1, legenda: "Primeira versão", motivo: "ajuste pedido: Ajuste no design (Slide 3): trocar a foto do slide 3 pela da marmita", created_at: ts(-3) },
    { id: "pv-2", post_id: "post-10", cliente_id: C, versao: 1, motivo: "ajuste pedido: Ajuste na legenda: tirar o preço da legenda, ele mudou", created_at: ts(-1) },
  ];
  t.aprovacoes.push({ id: "ap-1", post_id: "post-10", cliente_id: C, decisao: "ajuste", comentario: "Ajuste na legenda: tirar o preço da legenda, ele mudou", trecho: "Legenda", autor_id: "local-cliente", created_at: ts(-1) });
  t.chamados = [
    { id: "ch-1", cliente_id: C, origem: "aprovacao", categoria: "Revisão de conteúdo", descricao: "Marmitas da semana em 20 minutos (Legenda): tirar o preço da legenda, ele mudou", prioridade: "alta", prazo: ag(1),
      status: "em_execucao", ref_tipo: "post", ref_id: "post-10", visivel_cliente: true, created_at: ts(-1), historico: [{ em: ts(-1), o: "Aberto automaticamente pelo pedido de ajuste do cliente" }, { em: ts(0, "09:00"), o: "Status: Em execução" }] },
    { id: "ch-2", cliente_id: C2, origem: "sistema", categoria: "Pendência de aprovação", descricao: "Carrossel \"Mitos sobre alongamento\" aguardando aprovação além do prazo", prioridade: "media", prazo: ag(1),
      status: "novo", ref_tipo: "post", ref_id: "post-11", visivel_cliente: false, created_at: ts(0, "08:00"), historico: [{ em: ts(0, "08:00"), o: "Alerta automático de prazo vencido" }] },
    { id: "ch-3", cliente_id: C, origem: "ideia", categoria: "Nova ideia enviada", descricao: "Lancheira da volta às aulas", prioridade: "baixa", prazo: ag(6), status: "novo", ref_tipo: "ideia", ref_id: "id-1", visivel_cliente: true, created_at: ts(-1), historico: [] },
    { id: "ch-4", cliente_id: C, origem: "solicitacao", categoria: "Solicitação de informação", descricao: "Quando sai o relatório do mês?", prioridade: "media", prazo: ag(2), status: "concluido", visivel_cliente: true, created_at: ts(-6),
      historico: [{ em: ts(-6), o: "Aberta pelo cliente" }, { em: ts(-5), o: "Status: Concluído" }] },
  ];
  t.tarefas = [
    { id: "t-1", cliente_id: C, post_id: "post-10", titulo: "Ajuste: Marmitas da semana em 20 minutos", tipo: "Revisar materiais", responsavel: "Social media", prioridade: "alta", prazo: ag(1), status: "em_execucao", created_at: ts(-1) },
    { id: "t-2", cliente_id: C, titulo: "Roteiro: Como funciona o acompanhamento", tipo: "Escrever roteiros", responsavel: "Social media", prioridade: "baixa", prazo: hoje, status: "a_fazer", created_at: ts(-2) },
    { id: "t-3", cliente_id: C2, titulo: "Editar vídeo: Um dia no studio", tipo: "Editar vídeos", responsavel: "Editora", prioridade: "alta", prazo: ag(-1), status: "a_fazer", created_at: ts(-4) },
    { id: "t-4", cliente_id: C3, titulo: "Analisar briefing do Ateliê", tipo: "Analisar briefing", responsavel: "Social media", prioridade: "alta", prazo: ag(2), status: "a_fazer", created_at: ts(-1) },
    { id: "t-5", cliente_id: C2, titulo: "Criar artes: carrossel mitos", tipo: "Criar artes", responsavel: "Designer", prioridade: "media", prazo: ag(-5), status: "concluido", created_at: ts(-8) },
    { id: "t-6", cliente_id: null, lead_id: "lead-1", titulo: "Follow-up: Doceria Exemplo (WhatsApp)", tipo: "Follow-up comercial", responsavel: "Social media", prioridade: "media", prazo: hoje, hora: "16:00", nota: "Perguntar se viu a proposta", status: "a_fazer", created_at: ts(-2) },
  ];
  t.notificacoes = [
    { id: "n-1", para: "cliente", cliente_id: C, texto: "3 conteúdos aguardando sua aprovação", link: "#/aprovacoes", lida: false, created_at: ts(0, "08:00") },
    { id: "n-2", para: "cliente", cliente_id: C, texto: "Seu relatório do mês está disponível", link: "#/relatorios", lida: true, created_at: ts(-10) },
    { id: "n-3", para: "cliente", cliente_id: C, texto: "Nova resposta na ideia \"Lancheira da volta às aulas\"", link: "#/ideias", lida: false, created_at: ts(-1) },
    { id: "n-4", para: "admin", cliente_id: C2, texto: "Studio Exemplo: aprovação atrasada", lida: false, created_at: ts(0, "08:00") },
    { id: "n-5", para: "admin", cliente_id: C, texto: "Cliente Exemplo pediu ajuste em \"Marmitas da semana em 20 minutos\"", lida: false, created_at: ts(-1) },
    { id: "n-6", para: "admin", cliente_id: C, texto: "Cliente Exemplo enviou uma nova ideia", lida: false, created_at: ts(-1) },
  ];
  t.agenda = [
    { id: "g-1", cliente_id: C, data: ag(4), hora: "10:00", titulo: "Reunião de alinhamento do próximo mês", tipo: "Reunião", compartilhado: true },
    { id: "g-2", cliente_id: C3, data: ag(2), hora: "14:00", titulo: "Onboarding: apresentação do portal", tipo: "Onboarding", compartilhado: true },
    { id: "g-3", cliente_id: C2, data: ag(1), hora: "09:00", titulo: "Prazo interno: ajustes do reels", tipo: "Prazo interno", compartilhado: false },
  ];
  t.arquivos = [
    { id: "ar-1", cliente_id: C, categoria: "Identidade visual", nome: "Manual da marca (exemplo)", link: "https://drive.google.com/drive/folders/EXEMPLO-manual", enviado_pelo_cliente: false, created_at: ts(-40) },
    { id: "ar-2", cliente_id: C, categoria: "Planejamentos", nome: "Planejamento do trimestre (exemplo)", link: "https://drive.google.com/drive/folders/EXEMPLO-plan", enviado_pelo_cliente: false, created_at: ts(-20) },
  ];
  t.briefing_alteracoes = [
    { id: "ba-1", cliente_id: C, campos: { q3: { antes: (t.onboarding[0].respostas || {}).q3 || "", depois: "Vendo o acompanhamento mensal por R$ 390. As pessoas chamam no direct e eu mando o link de pagamento." } },
      motivo: "Reajuste de preço", status: "pendente", criado_por: "local-cliente", created_at: ts(-1) },
  ];
  t.ideias.forEach((i) => Object.assign(i, { autor: "cliente", titulo: "Lancheira da volta às aulas", categoria: "Ideia de conteúdo", link: null }));
  t.ideias.push({ id: "id-2", cliente_id: C, tipo: "texto", autor: "social_media", titulo: "Série \"Lanche sem frescura\"", categoria: "Ideia estratégica",
    conteudo: "Quadro semanal desmontando mitos de lanche saudável. Pode virar linha editorial fixa.", status: "em_analise", created_at: ts(-4) });
  t.ideia_comentarios = [
    { id: "ic-1", ideia_id: "id-2", cliente_id: C, autor_papel: "social_media", texto: "O que você acha de gravar você mesma explicando?", created_at: ts(-4) },
    { id: "ic-2", ideia_id: "id-1", cliente_id: C, autor_papel: "social_media", texto: "Amei! Vou colocar no planejamento do mês que vem.", created_at: ts(-1) },
  ];
  t.estrategias_mes = [{ id: "em-1", cliente_id: C, mes: somarDias(hoje.slice(0, 8) + "15", 30).slice(0, 7), link_apresentacao: "https://docs.google.com/presentation/d/EXEMPLO",
    resumo: "Entendimento, estratégia, calendário e próximos passos do próximo mês.", status: "enviada", enviada_em: ts(-1) }];
  const marcadas = (n, quando) => Object.fromEntries(ETAPAS_ONB.slice(0, n).map((_, i) => ["onb" + (i + 1), quando]));
  t.operacao = [{ id: "onb-c1", cliente_id: C, mes: "onboarding", etapa: "briefing", feita: true, feita_em: ts(-60), checklist: marcadas(8, ts(-60)) },
    { id: "onb-c3", cliente_id: C3, mes: "onboarding", etapa: "briefing", feita: false, feita_em: null, checklist: marcadas(5, ts(-2)) }];
  t.onboarding.push({ cliente_id: C2, respostas: { q1: "Studio Exemplo (fictício)" }, progresso: 100, status: "revisado", pendencias: [] },
    { cliente_id: C3, respostas: { q1: "Ateliê Exemplo (fictício)" }, progresso: 40, status: "rascunho", pendencias: [] });
  t.ig_automations.forEach((a) => { a.cliente_id = a.cliente_id || C; });
  base.fichas = Object.assign({}, base.fichas, { equipe: [{ id: "eq-1", nome: "Ana Exemplo", funcao: "sócia", aniversario: ag(3).slice(5) }, { id: "eq-2", nome: "Bruno Exemplo", funcao: "atendente", aniversario: null }] });
  if (t.configuracoes && t.configuracoes[0]) t.configuracoes[0].equipe = [{ id: "eq-m1", nome: "Designer Exemplo", funcao: "designer", aniversario: hoje.slice(5) }];
};

// ----------------------------------------------------------------- exporta
P.R = { D, STATUS, INTERNOS, CH_STATUS, CH_SIMPLES, CH_ABERTOS, PRIO, PRIO_COR, TAREFA_ST, IDEIA_ST, FORMATOS, ICO_FORMATO, ETAPAS_ONB, CATS_ARQ, LINK_DRIVE,
  tag, tagS, nomeFormato, nomeCliente, prazoDias, rodadas, usadasRodadas, agoraISO, comHistorico, fmtDiaLongo, linkSeguro, corDe, gradiente, primeiroNome,
  capaUrl, gradeMes, navMes, tipoCal, etiquetaCal, tituloCal, vertical, caixaCopiar, ligarCopiar, notificar, barraCliente, seletorCliente, atualizarContadores, emBreve, TELAS_CLIENTE, TELAS_ADMIN, TELAS_CLI_SM,
  rotear, fmtDataCurta, mesAtual, bolinha, bolinhaS, rotaCli, equipeDoCliente, aniversarios, proximoAniversario, quandoAniv, ddmm, editorEquipe,
  entrarVerComo, sairVerComo, datasEspeciais, datasDoMes, TIPO_DATA, registros, salvarRegistro, etapasOnb, materiaisPlan };
})();
