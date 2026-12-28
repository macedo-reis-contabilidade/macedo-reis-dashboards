// ============================================================
// MACEDO & REIS — Assistente do escritório: o mesmo balão em todas as telas com login (14/10/2026)
// O auth-guard monta (iniciarAssistente) depois de conferir a sessão: a carinha no canto de toda tela, com a conversa que
// acompanha de tela em tela (a mesma chave da aba, "mr_assistente:escritorio"). A pergunta vai pra Edge Function
// "assistente", que lê tudo do sistema (só leitura, com o login de quem pergunta) e repassa o que é da Reforma pro chat
// da Reforma. Trocou de tela no meio da resposta: a tela nova retoma pelo id da pergunta (assistente_chat).
// Por tela: o nome e o setor (a função sabe onde a pessoa está), as perguntas prontas e o recado do dia — uma vez por dia
// em cada tela, o que ela tem de novo, contado direto do banco, sem IA (na primeira tela do dia, a saudação com a agenda
// de quem entrou; de sexta às 15h até segunda, uma vez por semana, a semana fechada no lugar do recado de uma tela:
// semana-fechada.js). A carinha comemora quando alguém conclui tarefa ou rotina (evento "mr:feito", da agenda e das telas de
// tarefas) e quando uma tela comemora uma conquista (evento "mr:comemorar", o Comparativo tributário: a fase do estudo que
// fechou; com `recado`, diz o texto) e fica discreta quando uma janela está aberta. Na ficha da empresa (clientes/editar.html?id=…), "esta empresa"
// é ela. Uma tela com coisa própria (a Reforma: a ficha, o cálculo, a Base legal; o Comparativo tributário: o estudo aberto,
// 01/11/2026) chama assistenteDaTela({ saudacaoExtra, recadoContexto, exemplos, seguintes, contexto, aoClicar, antes }) —
// antes: o preparo que vai antes de cada pergunta (o Comparativo grava o estudo que estava pra gravar).
// Ações (concluir, remarcar ou passar tarefas, marcar boleto pago, criar tarefa): a resposta traz a proposta e o cartão dela
// (assets/js/assistente-acoes.js) pede a confirmação; a saudação do dia e o recado da Agenda perguntam pelas atrasadas
// ("Revisar as atrasadas": o assistente pergunta, grupo por grupo, o que já foi feito) — e a coluna "Seu dia" da Agenda
// pede a mesma revisão pelo evento "mr:revisar-atrasadas" ({ pessoa }; quem atende marca detail.atendido).
// O vigia do sistema (15/10/2026, assets/js/vigia.js): a saudação do dia diz quanto ele achou pra pessoa conferir e o
// recado de cada tela, o que ele achou ali (na ficha da empresa, o que é dela) — "Ver" abre o cartão do vigia. O que a
// pessoa resolveu no cartão (16/10/2026) não conta nesta máquina até a conferência seguinte, que tira do banco.
// As fontes da Reforma ([CODIGO]) viram link: material → o original no Drive; regra → a Base legal (na tela da Reforma,
// por cima; nas outras, fiscal-reforma.html#regra-COD). Testes de tela: tests/harness/assistente-escritorio.py.
// O chat da equipe (16/10/2026, no lugar do Beep) é a aba "Equipe" do mesmo painel (assets/js/chat-equipe.js): as
// mensagens chegam em qualquer tela, e o número delas soma no balão. As notícias (20/10/2026) são a aba "Notícias"
// (assets/js/noticias.js): o número das novas fica na barra das abas, e a Importante nova vira um recado da carinha.
// A abertura do Painel central (13/11/2026, index.html) fala com o balão por eventos: "mr:ver-vigia" abre o cartão do vigia
// de quem entrou (aqui), "mr:abrir-aba" ({ aba }) abre uma aba do painel e "mr:aba-contador" ({ aba, n }) avisa o número de
// cada aba (os dois em assets/js/assistente.js). Quem atende marca detail.atendido.
// ============================================================

import { supabase } from './supabase.js';
import { montarAssistente, perguntarFuncao, textoParaHtml, escapeHtml } from './assistente.js';
import { nomePorEmail, SOCIOS } from './equipe.js';
import { janelaDeCima } from './janelas.js';
import { cartaoDaAcao } from './assistente-acoes.js';
import { lerAchados, filtrarAchados, eDaTela, novosDesde, lerVisto, semResolvidosAgora, perguntaDeOutro } from './vigia.js';
import { lerSugestoes, valem, lerVistas, marcarVistas, fraseDasSugestoes } from './sugestoes.js';
import { montarChatEquipe } from './chat-equipe.js';
import { montarNoticias } from './noticias.js';

const RAIZ = new URL('../../', import.meta.url);   // a raiz do site (este arquivo mora em assets/js/)

// ---------- a tela ----------
export function caminhoDaTela(href = location.href) {
  const u = new URL(href);
  let c = decodeURIComponent(u.pathname);
  if (c.startsWith(RAIZ.pathname)) c = c.slice(RAIZ.pathname.length);
  c = c.replace(/^\/+/, '');
  if (!c || c.endsWith('/')) c += 'index.html';
  return c;
}
export function setorDaTela(c) {
  if (c.startsWith('clientes/')) return 'clientes';
  if (c === 'fator-r.html') return 'contabil';
  const m = /^(dp|fiscal|contabil|financeiro|comercial|societario|irpf|gestao)[-.]/.exec(c);
  return m ? m[1] : null;
}
const NOME_SETOR = { dp: 'DP', fiscal: 'Fiscal', contabil: 'Contábil', financeiro: 'Financeiro', comercial: 'Comercial', societario: 'Societário', irpf: 'IRPF', gestao: 'Gestão', clientes: 'Clientes' };

// ---------- datas e contas pequenas ----------
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const hojeISO = () => ymd(new Date());
const maisDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const dataBR = iso => String(iso || '').slice(0, 10).split('-').reverse().join('/');
const qtd = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const contar = async q => { try { const { count, error } = await q; return error ? null : (count || 0); } catch (e) { return null; } };
const tarefasAbertas = () => supabase.from('tarefas').select('id', { count: 'exact', head: true }).neq('status', 'concluida');
// as tarefas de quem entrou (Samuel e Diego com o "Ambos"); o nome no filtro como na função: a letra acentuada vira "_"
// (Vit_ria pega Vitória, Vitoria e VITÓRIA)
const daPessoa = q => { const padrao = String(nomePessoa || '').replace(/[^\x00-\x7F]/g, '_'); return socio ? q.or('responsavel.ilike.' + padrao + ',responsavel.ilike.ambos') : q.ilike('responsavel', padrao); };

// ---------- as perguntas prontas, por setor e por tela ----------
const EXEMPLOS_SETOR = {
  dp: ['Quais admissões chegaram e ainda não foram registradas?', 'Alguma rescisão com pagamento até o fim da semana?', 'O que está atrasado no DP?'],
  fiscal: ['O que do fiscal vence esta semana?', 'O que está atrasado no fiscal?', 'Quais casos da Reforma estão sem conclusão?'],
  contabil: ['O que do contábil vence esta semana?', 'O que está atrasado no contábil?'],
  financeiro: ['Quem está devendo boleto e há quantos dias?', 'Quais boletos deste mês ainda não foram pagos?', 'Tem faturável pra entrar no boleto?'],
  comercial: ['Quem entrou e quem saiu da carteira este ano?', 'Quais propostas estão em aberto?', 'Como estão as transições em andamento?'],
  societario: ['Quais alvarás vencem nos próximos 60 dias?', 'O que está atrasado no societário?'],
  irpf: ['Quantas declarações deste ano faltam entregar?', 'Quem ainda não pagou o IRPF?'],
  gestao: ['O que está atrasado no escritório, por pessoa?', 'Quantas tarefas cada um concluiu esta semana?'],
  clientes: ['Quantos clientes temos na carteira, por regime?', 'Quais empresas entraram na carteira este mês?']
};
const EXEMPLOS_GERAIS = ['O que tenho pra hoje?', 'O que está atrasado no escritório, por pessoa?', 'Quais boletos deste mês ainda não foram pagos?'];

// dica(): o recado do dia da tela — contado direto do banco, sem IA; null = nada a dizer hoje
const dicaSetor = setor => async () => {
  const hoje = hojeISO();
  const [nHoje, nAtras] = await Promise.all([contar(tarefasAbertas().eq('setor', setor).eq('prazo', hoje)), contar(tarefasAbertas().eq('setor', setor).lt('prazo', hoje))]);
  if (!nHoje && !nAtras) return null;
  return { texto: NOME_SETOR[setor] + ': ' + [nHoje ? qtd(nHoje, 'tarefa pra hoje', 'tarefas pra hoje') : '', nAtras ? qtd(nAtras, 'atrasada', 'atrasadas') : ''].filter(Boolean).join(' e ') + '.',
    exemplos: nAtras ? ['O que está atrasado no ' + NOME_SETOR[setor] + ', por pessoa?'] : ['O que do ' + NOME_SETOR[setor] + ' vence hoje?'] };
};
const TELAS = {
  'index.html': { nome: 'Painel central', exemplos: EXEMPLOS_GERAIS },
  'agenda.html': { nome: 'Agenda', exemplos: ['O que tenho pra hoje?', 'O que tenho esta semana?', 'O que está atrasado, por pessoa?'],
    // na Agenda, ele pergunta pelas atrasadas de quem entrou
    dica: async () => {
      if (!nomePessoa) return null;
      const n = await contar(daPessoa(tarefasAbertas().lt('prazo', hojeISO())));
      return n ? { texto: 'Você tem ' + qtd(n, 'tarefa atrasada', 'tarefas atrasadas') + '. Alguma já foi feita?', botoes: [{ rotulo: 'Revisar as atrasadas', acao: () => iniciarRevisao() }] } : null;
    } },
  'ajuda.html': { nome: 'Ajuda', exemplos: ['O que mudou no sistema esta semana?', 'Onde vejo os boletos do mês?'] },
  // o feed (20/10/2026): o recado da notícia importante nova é da aba Notícias (assets/js/noticias.js)
  'noticias.html': { nome: 'Notícias', exemplos: ['O que saiu de importante esta semana?', 'O que saiu hoje pro meu setor?', 'Quais clientes a notícia mais importante de hoje alcança?'] },
  'clientes/index.html': { nome: 'Clientes' },
  'clientes/editar.html': { nome: 'Ficha da empresa' },
  'clientes/novo.html': { nome: 'Novo cliente' },
  // pros sócios, a conferência com o Conta Azul (05/11/2026: a ferramenta conferir_boletos da função assistente); quem deve e
  // quem costuma atrasar, a pagamentos_dos_clientes (22/12/2026)
  'financeiro-boletos.html': { nome: 'Boletos', exemplos: () => socio ? ['Quem está devendo boleto e há quantos dias?', 'Os boletos a emitir batem com o que vence no Conta Azul?', 'Quem costuma atrasar?']
    : ['Quem está devendo boleto e há quantos dias?', 'Quais boletos deste mês ainda não foram pagos?', 'Quem costuma atrasar?'],
    // os boletos que vencem este mês são os da competência do mês passado (gerados no começo do mês). Desde 22/12/2026 o
    // banco compara com o Conta Azul (ca_situacao), e o vencido sem pagar entra no recado
    dica: async () => {
      const hoje = hojeISO(), d = new Date(hoje.slice(0, 8) + '01T12:00:00');
      d.setMonth(d.getMonth() - 1);
      const comp = ymd(d).slice(0, 7), mes = MESES[d.getMonth()];
      const { data, error } = await supabase.from('cobrancas_mensais').select('status, vencimento, ca_situacao').eq('competencia', comp);
      if (error) return null;
      if (!data.length) return +hoje.slice(8) >= 8 ? { texto: 'Os boletos de ' + mes + ' (que vencem este mês) ainda não foram gerados.', exemplos: ['Quanto vamos cobrar este mês no total?'] } : null;
      const aEmitir = data.filter(x => x.status === 'a_emitir').length;
      const semana = data.filter(x => (x.status === 'emitido' || x.status === 'enviado') && x.vencimento && x.vencimento >= hoje && x.vencimento <= maisDias(hoje, 7)).length;
      const venceram = data.filter(x => x.ca_situacao === 'aberto' && x.status !== 'pago' && x.status !== 'cancelado' && x.vencimento && x.vencimento < hoje).length;
      const partes = [aEmitir ? qtd(aEmitir, 'boleto a emitir', 'boletos a emitir') : '', semana ? qtd(semana, 'vence nos próximos 7 dias', 'vencem nos próximos 7 dias') : '',
        venceram ? qtd(venceram, 'venceu e ainda não foi pago', 'venceram e ainda não foram pagos') : ''].filter(Boolean);
      return partes.length ? { texto: 'Boletos de ' + mes + ': ' + partes.join(', ') + '.', exemplos: [aEmitir && socio ? 'Os boletos a emitir batem com o que vence no Conta Azul?' : 'Quais boletos deste mês ainda não foram pagos?'] } : null;
    } },
  'financeiro-faturaveis.html': { nome: 'Faturáveis', exemplos: ['O que tem a faturar e de quem?', 'Quanto tem a faturar no total?'],
    dica: async () => { const n = await contar(supabase.from('faturaveis').select('id', { count: 'exact', head: true }).eq('status', 'a_faturar'));
      return n ? { texto: qtd(n, 'serviço extra esperando', 'serviços extras esperando') + ' pra entrar no boleto.', exemplos: ['O que tem a faturar e de quem?'] } : null; } },
  'comercial-carteira.html': { nome: 'Carteira', exemplos: ['Quem está devendo boleto e há quantos dias?', 'Quem entrou e quem saiu da carteira este ano?', 'Quantos clientes temos por segmento?'],
    dica: async () => {
      const hoje = hojeISO(), ini = hoje.slice(0, 8) + '01';
      const [inad, entr, sai] = await Promise.all([
        contar(supabase.from('carteira_info').select('cliente_id', { count: 'exact', head: true }).not('inadimplente_desde', 'is', null).or('saida.is.null,saida.gt.' + hoje)),
        contar(supabase.from('carteira_info').select('cliente_id', { count: 'exact', head: true }).gte('entrada', ini).lte('entrada', hoje)),
        contar(supabase.from('carteira_info').select('cliente_id', { count: 'exact', head: true }).gte('saida', ini).lte('saida', hoje))]);
      const partes = [inad ? qtd(inad, 'cliente inadimplente', 'clientes inadimplentes') : '', entr ? qtd(entr, 'entrada', 'entradas') + ' este mês' : '', sai ? qtd(sai, 'saída', 'saídas') + ' este mês' : ''].filter(Boolean);
      return partes.length ? { texto: 'Carteira: ' + partes.join(', ') + '.', exemplos: inad ? ['Quem está devendo boleto e há quantos dias?'] : ['Quem entrou e quem saiu da carteira este ano?'] } : null;
    } },
  'comercial-precificacao.html': { nome: 'Precificação', exemplos: ['Quais propostas estão em aberto e de quanto?', 'Quantas propostas fechamos este ano?'],
    dica: async () => { const n = await contar(supabase.from('precificacoes').select('id', { count: 'exact', head: true }).in('status', ['recebida', 'calculada', 'apresentada']));
      return n ? { texto: qtd(n, 'proposta em aberto', 'propostas em aberto') + ' (recebida, calculada ou apresentada).', exemplos: ['Quais propostas estão em aberto e de quanto?'] } : null; } },
  'comercial-transicao.html': { nome: 'Transição de clientes', exemplos: ['Como estão as transições em andamento?', 'Quais tarefas de transição estão atrasadas?'],
    dica: async () => {
      const [n, atras] = await Promise.all([contar(supabase.from('transicoes').select('id', { count: 'exact', head: true }).eq('status', 'em_andamento')),
        contar(tarefasAbertas().not('transicao_id', 'is', null).lt('prazo', hojeISO()))]);
      return n ? { texto: qtd(n, 'transição em andamento', 'transições em andamento') + (atras ? ', com ' + qtd(atras, 'tarefa atrasada', 'tarefas atrasadas') : '') + '.', exemplos: ['Como estão as transições em andamento?'] } : null;
    } },
  'comercial-reunioes.html': { nome: 'Reuniões', exemplos: ['Quais reuniões estão marcadas?', 'Quais reuniões foram feitas este mês?'] },
  'dp-admissoes.html': { nome: 'Admissões', exemplos: ['Quais admissões chegaram e ainda não foram registradas?', 'Alguma admissão sem vínculo com o cadastro?'],
    dica: async () => { const n = await contar(supabase.from('admissoes').select('id', { count: 'exact', head: true }).eq('status', 'respondida'));
      return n ? { texto: n === 1 ? '1 admissão chegou e ainda não foi registrada.' : n + ' admissões chegaram e ainda não foram registradas.', exemplos: ['Quais admissões chegaram e ainda não foram registradas?'] } : null; } },
  'dp-rescisoes.html': { nome: 'Rescisões', exemplos: ['Quais rescisões têm pagamento até o fim da semana?', 'Quais rescisões ainda estão a calcular?'],
    dica: async () => {
      const hoje = hojeISO();
      const { data, error } = await supabase.from('rescisoes').select('status, data_acerto').in('status', ['recebida', 'em_andamento']);
      if (error || !data.length) return null;
      const breve = data.filter(x => x.data_acerto && x.data_acerto >= hoje && x.data_acerto <= maisDias(hoje, 5)).length;
      const passou = data.filter(x => x.data_acerto && x.data_acerto < hoje).length;
      const aCalc = data.filter(x => x.status === 'recebida').length;
      const partes = [breve ? qtd(breve, 'rescisão com pagamento nos próximos 5 dias', 'rescisões com pagamento nos próximos 5 dias') : '', passou ? qtd(passou, 'com o prazo de pagamento já passado', 'com o prazo de pagamento já passado') : '',
        aCalc ? qtd(aCalc, 'a calcular', 'a calcular') : ''].filter(Boolean);
      return partes.length ? { texto: 'Rescisões: ' + partes.join(', ') + '.', exemplos: ['Quais rescisões têm pagamento até o fim da semana?'] } : null;
    } },
  'dp-convencoes.html': { nome: 'Convenções coletivas', exemplos: ['Quais convenções vencem este ano?', 'Qual o piso do comércio?'] },
  'dp-custo.html': { nome: 'Custo do funcionário' }, 'dp-folha.html': { nome: 'Folha de pagamento' },
  'fiscal-obrigacoes.html': { nome: 'Obrigações', exemplos: ['Quais obrigações vencem esta semana?', 'Quais obrigações estão atrasadas, por pessoa?'],
    dica: async () => {
      const hoje = hojeISO();
      const [semana, atras] = await Promise.all([contar(tarefasAbertas().not('obrigacao_id', 'is', null).gte('prazo', hoje).lte('prazo', maisDias(hoje, 7))),
        contar(tarefasAbertas().not('obrigacao_id', 'is', null).lt('prazo', hoje))]);
      const partes = [semana ? qtd(semana, 'obrigação vence nos próximos 7 dias', 'obrigações vencem nos próximos 7 dias') : '', atras ? qtd(atras, 'atrasada', 'atrasadas') : ''].filter(Boolean);
      return partes.length ? { texto: partes.join(' e ') + '.', exemplos: ['Quais obrigações vencem esta semana?'] } : null;
    } },
  'fiscal-reforma.html': { nome: 'Reforma Tributária',
    dica: async () => {
      const { data, error } = await supabase.from('rt_casos').select('decisao, prazo_opcao').eq('decisao', 'pendente');
      if (error) return null;
      const prazo = data.map(x => x.prazo_opcao).filter(Boolean).sort()[0];
      const dias = prazo ? Math.round((new Date(prazo + 'T12:00:00') - new Date(hojeISO() + 'T12:00:00')) / 864e5) : null;
      if (!data.length) return null;
      return { texto: qtd(data.length, 'caso da Reforma ainda sem decisão', 'casos da Reforma ainda sem decisão') + (dias != null && dias >= 0 ? ' — faltam ' + qtd(dias, 'dia', 'dias') + ' pro prazo da opção (' + dataBR(prazo) + ')' : '') + '.',
        exemplos: ['Quais casos estão sem conclusão e o que falta em cada um?'] };
    } },
  'fiscal-regularizacao.html': { nome: 'Regularizações', exemplos: ['Quais regularizações estão em aberto?'] },
  'fiscal-xml.html': { nome: 'Notas fiscais (XML)' }, 'fiscal-analise.html': { nome: 'Análise fiscal' }, 'fiscal-clientes.html': { nome: 'Análise por cliente' },
  // as telas de 11/2026 e 12/2026 (19/12/2026: o assistente passou a ler as NFS-e, as guias pagas, os prazos do DP e as consultorias)
  'fiscal-nfse-tomadas.html': { nome: 'NFS-e tomadas', exemplos: ['Quais empresas tiveram NFS-e tomada com retenção no mês passado?', 'De quais empresas a ponte não conseguiu ler as NFS-e?'] },
  'fiscal-nfse-prestadas.html': { nome: 'NFS-e prestadas', exemplos: ['Quanto cada empresa emitiu de NFS-e no mês passado?', 'Alguma NFS-e prestada foi cancelada este mês?'] },
  'fiscal-analisador.html': { nome: 'Analisador de notas' },
  'integracoes.html': { nome: 'Integrações', exemplos: ['Quando a ponte do Domínio leu pela última vez?', 'A ponte da Receita rodou hoje?'] },
  'integracao-dominio.html': { nome: 'Integrações › Domínio', exemplos: ['Quantos funcionários cada empresa tem no Domínio?', 'Quais empresas ficaram sem nota de saída no mês passado?'] },
  'integracao-receita.html': { nome: 'Integrações › Receita Federal', exemplos: ['Quais empresas estão com o DAS sem pagar?', 'Quais procurações vencem nos próximos 30 dias?'] },
  'dp-decimo-terceiro.html': { nome: '13º salário', exemplos: ['Quais empresas ainda estão com a 2ª parcela do 13º em aberto?', 'O que do DP vence esta semana?'] },
  'dp-ferias.html': { nome: 'Férias', exemplos: ['Quais empresas têm férias vencidas no Domínio?', 'Quais férias vencem nos próximos 30 dias?'] },
  'dp-jornada.html': { nome: 'Escala 6x1' },
  'societario-certificados.html': { nome: 'Certificados digitais', exemplos: ['Quais certificados vencem nos próximos 30 dias?', 'Quais clientes ainda não foram avisados do certificado?'] },
  'societario-mei.html': { nome: 'Aberturas de MEI' },
  'comercial-consultorias.html': { nome: 'Consultorias', exemplos: ['Quais são as próximas sessões das consultorias?', 'Alguma sessão já passou e não foi marcada como realizada?'] },
  'comercial-servicos.html': { nome: 'Vitrine de serviços' }, 'atendimento.html': { nome: 'Atendimento' }, 'setores.html': { nome: 'Setores', exemplos: EXEMPLOS_GERAIS },
  'relatorios-vivos.html': { nome: 'Relatórios Vivos', exemplos: ['Quanto entrou de honorários este mês?', 'Quais despesas venceram este mês e ainda não foram pagas?'] },
  'fiscal-destda.html': { nome: 'Conferência SEDIF/DeSTDA' },
  'fiscal-comparativo.html': { nome: 'Comparativo tributário', exemplos: ['Quais empresas já têm estudo no comparativo?', 'O que o comparativo leva em conta?'] },
  'contabil-controle.html': { nome: 'Controle das contabilidades', exemplos: ['Quais empresas ainda têm meses de 2025 a fazer?', 'Quais pendências das contabilidades estão esperando o cliente há mais de 30 dias?'],
    dica: async () => {
      const { count, error } = await supabase.from('contabil_pendencias').select('id', { count: 'exact', head: true }).is('resolvida_em', null);
      if (error || !count) return null;
      return { texto: qtd(count, 'pendência aberta nas contabilidades', 'pendências abertas nas contabilidades') + '.', exemplos: ['Quais pendências das contabilidades estão esperando o cliente?'] };
    } },
  'contabil-dre.html': { nome: 'DRE do cliente' }, 'fator-r.html': { nome: 'Fator R' },
  'societario-alvaras.html': { nome: 'Alvarás', exemplos: ['Quais alvarás vencem nos próximos 60 dias?', 'Algum alvará vencido?'],
    dica: async () => {
      // só os do escritório: os dos Bombeiros ficam de fora (desses o escritório só avisa o cliente), como na tela, pela
      // regra de assets/js/alvaras-abas.js — o vencido sem o "a confirmar" e o encaminhado, o que vence sem o em renovação
      const hoje = hojeISO(), ate = maisDias(hoje, 60);
      const { data, error } = await supabase.from('alvaras').select('id, tipo, orgao, status, vencimento').lte('vencimento', ate);
      if (error) return null;
      const { ehDosBombeiros, vencido, venceAte } = await import('./alvaras-abas.js');
      const doEscritorio = (data || []).filter(a => !ehDosBombeiros(a));
      const venc = doEscritorio.filter(a => vencido(a, hoje)).length, breve = doEscritorio.filter(a => venceAte(a, hoje, ate)).length;
      const partes = [venc ? qtd(venc, 'alvará vencido', 'alvarás vencidos') : '', breve ? qtd(breve, 'vence nos próximos 60 dias', 'vencem nos próximos 60 dias') : ''].filter(Boolean);
      return partes.length ? { texto: partes.join(' e ') + '.', exemplos: ['Quais alvarás vencem nos próximos 60 dias?'] } : null;
    } },
  'irpf-declaracoes.html': { nome: 'Declarações de IRPF', exemplos: ['Quantas declarações deste ano faltam entregar?', 'Quem ainda não pagou o IRPF?'] }
};
// as telas dos setores (hub e Tarefas) contam as tarefas do setor
['dp', 'fiscal', 'contabil', 'financeiro', 'comercial', 'societario', 'irpf', 'gestao'].forEach(s => {
  [s + '.html', s + '-tarefas.html'].forEach(c => { if (!TELAS[c]) TELAS[c] = { nome: c.includes('-tarefas') ? 'Tarefas · ' + NOME_SETOR[s] : NOME_SETOR[s], dica: dicaSetor(s) }; });
});

const nomeDoTitulo = () => String(document.title || '').replace(/\s*[—–-]\s*Macedo\s*&(amp;)?\s*Reis.*$/i, '').replace(/^Macedo\s*&\s*Reis\s*[—–-]\s*/i, '').trim().slice(0, 60);

// ---------- as fontes da Reforma nas respostas ----------
const fontes = { materiais: null, regras: null, carregando: null };
const linkDrive = u => (/^https:\/\/(drive|docs)\.google\.com\//.test(String(u || '')) ? String(u) : null);
function carregarFontes() {
  if (fontes.materiais || fontes.carregando) return fontes.carregando;
  fontes.carregando = Promise.all([
    supabase.from('rt_materiais').select('codigo, titulo, drive_url').eq('ativo', true),
    supabase.from('rt_regras').select('codigo, titulo').eq('ativo', true)
  ]).then(([m, r]) => {
    if (m.error || r.error) { fontes.carregando = null; return; }
    fontes.materiais = new Map((m.data || []).map(x => [x.codigo, x]));
    fontes.regras = new Map((r.data || []).map(x => [x.codigo, x]));
    if (api) api.redesenhar();
  }).catch(() => { fontes.carregando = null; });
  return fontes.carregando;
}
// uma fonte citada ("CODIGO, onde", "regra CODIGO", "regras A e B"): todo código da base vira link — o material abre o
// original no Drive (só endereço do Google), a regra abre a Base legal. Código que não existe fica texto. Chega escapado
function fonteDaReforma(parte) {
  const temRegra = c => fontes.regras.has(c), temMaterial = c => fontes.materiais.has(c);
  const regra = (cod, rot) => '<a class="fonte" href="' + escapeHtml(new URL('fiscal-reforma.html#regra-' + cod, RAIZ).href) + '" data-regra="' + cod + '" title="'
    + escapeHtml('Base legal — ' + (fontes.regras.get(cod).titulo || cod)) + '">' + rot + '</a>';
  const material = cod => {
    const m = fontes.materiais.get(cod), url = linkDrive(m.drive_url);
    const tit = escapeHtml((m.titulo || cod) + (url ? ' — abre o original no Drive' : ''));
    return url ? '<a class="fonte" href="' + escapeHtml(url) + '" target="_blank" rel="noopener" title="' + tit + '">' + cod + '</a>' : '<span class="fonte" title="' + tit + '">' + cod + '</span>';
  };
  const rg = /^(\s*)(regras?\s+)([A-Za-z0-9][A-Za-z0-9-]*)/i.exec(parte);
  let inicio = '', resto = parte;
  if (rg && temRegra(rg[3].toUpperCase())) { inicio = rg[1] + regra(rg[3].toUpperCase(), 'regra ' + rg[3].toUpperCase()); resto = parte.slice(rg[0].length); }
  return inicio + resto.replace(/\b[A-Z0-9]{2,}(?:-[A-Z0-9]+)+\b/g, cod => temRegra(cod) && (rg || !temMaterial(cod)) ? regra(cod, cod) : temMaterial(cod) ? material(cod) : cod);
}
const fontesDoColchete = dentro => dentro.split(/([;·])/).map((p, i) => (i % 2 ? p : fonteDaReforma(p))).join('');
function formatar(texto) {
  if (!fontes.materiais && /\[[^\]\n]*\b[A-Z0-9]{2,}-[A-Z0-9]/.test(String(texto || ''))) carregarFontes();
  return textoParaHtml(texto, fontes.materiais ? { fontes: fontesDoColchete } : {});
}

// ---------- a resposta retomada depois de trocar de tela ----------
// a pergunta segue na função mesmo com a tela fechada; aqui a tela nova lê a linha do histórico (cada um lê as suas)
async function retomar(pedido, aoEtapa) {
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const fim = Date.now() + 170000;
  let semLinha = 0;
  aoEtapa('Terminando a resposta…');
  while (Date.now() < fim) {
    const { data, error } = await supabase.from('assistente_chat').select('situacao, resposta, aviso, fontes').eq('id', pedido).maybeSingle();
    if (!error && data) {
      if (data.situacao === 'ok') return { texto: data.resposta || '', cortada: !!(data.fontes && data.fontes.cortada), acao: (data.fontes && data.fontes.acao) || null };
      if (data.situacao === 'erro') throw new Error(data.aviso || 'Não consegui responder agora. Tente de novo em instantes.');
    } else if (!error && ++semLinha >= 5) return null;   // a pergunta não chegou a sair da tela anterior
    await espera(2000);
  }
  throw new Error('A resposta demorou demais. Tente de novo.');
}

// ---------- a montagem ----------
let api = null, email = '', socio = false, nomePessoa = null, ctxPendente;
let chat = null;   // a aba Equipe (o chat): o cartão da mensagem abre a conversa nela
const tela = {};   // o que a tela registrou (assistenteDaTela)
const caminho = caminhoDaTela();
const setor = setorDaTela(caminho);
const cfg = TELAS[caminho] || {};
const nomeTela = () => cfg.nome || nomeDoTitulo() || caminho;

// a tela registra o que é dela; vale antes ou depois da montagem
export function assistenteDaTela(config = {}) {
  Object.assign(tela, config);
  // o assistente já montado (a tela registrou depois do auth-guard — no PC mais lento, 02/11/2026): a saudação foi
  // desenhada sem o recado da tela; com ele, redesenha a conversa (a saudação junto), senão só as perguntas prontas
  if (api) { if (config.saudacaoExtra != null) api.redesenhar(); else api.atualizar(); }
  return {
    definirContexto(c) { ctxPendente = c || null; if (api) api.definirContexto(ctxPendente); },
    atualizar() { if (api) api.atualizar(); }
  };
}

export function iniciarAssistente({ email: e } = {}) {
  if (api) return api;
  email = String(e || '').toLowerCase();
  socio = SOCIOS.includes(email);
  nomePessoa = nomePorEmail(email);
  try { api = montar(); } catch (err) { console.error('Assistente do escritório fora do ar:', err); api = null; return null; }
  if (ctxPendente !== undefined) api.definirContexto(ctxPendente);
  else if (caminho === 'clientes/editar.html') contextoDaEmpresa();
  vigiaDoEndereco();
  sugestoesDoEndereco();
  lembretesDoEndereco();
  chatDoEndereco();
  setTimeout(recadoDoDia, 1600);
  semanaAsQuinze();
  ligarVida();
  return api;
}
// o botão do recado da manhã no chat (02/11/2026): ?vigia=meus abre o cartão com as pendências de quem entrou e,
// pros sócios, ?vigia=todos, o de todos (o recado do dia não entra por cima: o painel já está aberto)
function vigiaDoEndereco() {
  let v = null;
  try { v = new URLSearchParams(location.search).get('vigia'); } catch (e) { v = null; }
  if (v !== 'meus' && v !== 'todos') return;
  // lido, sai do endereço: recarregar a tela não abre o cartão de novo
  try { const u = new URL(location.href); u.searchParams.delete('vigia'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) { /* fica no endereço */ }
  const todos = v === 'todos' && socio;
  setTimeout(() => abrirVigia({ ver: todos ? 'todos' : 'meus' }, todos ? 'O que o vigia achou, de todos:' : 'As suas pendências no vigia:'), 300);
}

// o botão "Ver as sugestões" do aviso no chat (28/12/2026): ?sugestoes=1 abre o cartão do que o assistente preparou pra quem
// entrou; lido, sai do endereço
function sugestoesDoEndereco() {
  let v = null;
  try { v = new URLSearchParams(location.search).get('sugestoes'); } catch (e) { v = null; }
  if (v !== '1') return;
  try { const u = new URL(location.href); u.searchParams.delete('sugestoes'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) { /* fica no endereço */ }
  setTimeout(abrirSugestoes, 300);
}

// o botão "Ver os lembretes" do lembrete que chega no chat (04/11/2026): ?lembretes=1 abre o cartão dos lembretes que vão
// chegar, cada um com "Cancelar" — é por ele que se para um lembrete que repete
function lembretesDoEndereco() {
  let v = null;
  try { v = new URLSearchParams(location.search).get('lembretes'); } catch (e) { v = null; }
  if (v !== '1') return;
  try { const u = new URL(location.href); u.searchParams.delete('lembretes'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) { /* fica no endereço */ }
  setTimeout(() => { if (api && !api.mostrarAcao({ texto: 'Os seus lembretes:', acao: { tipo: 'lembretes' } })) api.abrir(); }, 300);
}

// o atalho "Chat da equipe" do sistema instalado como aplicativo (20/12/2026, o botão direito no ícone, manifest.webmanifest):
// ?chat=1 abre a aba Equipe do painel; lido, sai do endereço
function chatDoEndereco() {
  let v = null;
  try { v = new URLSearchParams(location.search).get('chat'); } catch (e) { v = null; }
  if (v !== '1') return;
  try { const u = new URL(location.href); u.searchParams.delete('chat'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) { /* fica no endereço */ }
  setTimeout(() => { try { window.dispatchEvent(new CustomEvent('mr:abrir-aba', { detail: { aba: 'equipe' } })); } catch (e) { /* sem o chat */ } }, 300);
}

function montar() {
  return montarAssistente({
    id: 'escritorio',
    nome: 'Assistente do escritório',
    rotulo: 'Perguntar ao assistente do escritório',
    placeholder: 'Pergunte o que precisar…',
    status: () => 'Vê tudo do sistema · ' + nomeTela(),
    saudacao: () => '<p>Oi' + (nomePessoa ? ', ' + escapeHtml(nomePessoa) : '') + '! Eu vejo tudo do sistema — empresas, agenda, boletos, DP, fiscal, comercial — '
      + 'e a base da Reforma, em qualquer tela. Pergunte com as suas palavras.</p><p>Também concluo, remarco e crio tarefas, mando mensagem pra equipe e marco lembretes: eu mostro o que vai mudar, e só vale quando você confirma.</p>' + (tela.saudacaoExtra || ''),
    exemplos: c => (tela.exemplos && tela.exemplos(c)) || (c && c.tipo === 'cliente' ? ['Me resume esta empresa', 'O que está pendente com ela?', 'Ela está em dia com os honorários?', 'Como estão a folha e as notas dela no Domínio?'] : null)
      || (typeof cfg.exemplos === 'function' ? cfg.exemplos() : cfg.exemplos) || EXEMPLOS_SETOR[setor] || EXEMPLOS_GERAIS,
    seguintes: c => (tela.seguintes ? tela.seguintes(c) : c && c.tipo === 'cliente' ? ['O que está pendente com ela?', 'Ela está em dia com os honorários?'] : []),
    recadoContexto: c => (tela.recadoContexto ? tela.recadoContexto(c) : c && c.tipo === 'cliente' ? { texto: 'Quer um resumo de ' + c.nome + '? Eu junto tudo o que o sistema tem dela.', exemplos: ['Me resume esta empresa'] } : null),
    contexto: c => ({ pagina: { caminho, nome: nomeTela(), setor }, ...(c && c.tipo === 'cliente' ? { cliente_id: c.clienteId } : {}), ...(tela.contexto ? tela.contexto(c) || {} : {}) }),
    perguntar: perguntarFuncao(supabase, 'assistente'),
    retomar,
    formatar,
    // a ação proposta na resposta: o cartão pede a confirmação (e grava com o login de quem está na tela); a mensagem
    // enviada pelo cartão abre a conversa na aba Equipe
    cartao: (acao, ajuda) => cartaoDaAcao(acao, { ...ajuda, email, nome: nomePessoa, abrirConversa: id => { if (chat && chat.abrirConversa) chat.abrirConversa(id); } }),
    // na tela da Reforma as respostas citam a base: os códigos vêm antes (nas outras, só quando uma resposta cita); a tela
    // pode ter o preparo dela (o Comparativo tributário grava o estudo que estava pra gravar, pra pergunta ler o da tela)
    antes: () => Promise.all([caminho === 'fiscal-reforma.html' ? carregarFontes() : null, tela.antes ? Promise.resolve().then(tela.antes).catch(() => null) : null]),
    aoClicar: ev => (tela.aoClicar ? tela.aoClicar(ev) : false),
    // a aba do chat da equipe: conversas a dois e grupos, com o aviso no computador; a das notícias: o feed (o número dela
    // fica só na barra das abas, o do balão é do chat)
    abas: [{ id: 'equipe', rotulo: 'Equipe', nome: 'Equipe', montar: (lugar, ctl) => (chat = montarChatEquipe({ supabase, email, el: lugar, ctl })) },
      { id: 'noticias', rotulo: 'Notícias', nome: 'Notícias', montar: (lugar, ctl) => montarNoticias({ supabase, email, el: lugar, ctl }) }]
  });
}

// a ficha da empresa aberta: "esta empresa" é ela
async function contextoDaEmpresa() {
  const id = new URLSearchParams(location.search).get('id');
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return;
  const { data } = await supabase.from('clientes').select('id, nome_principal').eq('id', id).maybeSingle();
  if (data && api) api.definirContexto({ id: 'cliente:' + data.id, tipo: 'cliente', clienteId: data.id, nome: data.nome_principal, rotulo: 'Sobre a empresa aberta', nota: 'Sobre ' });
}

// ---------- vida sem chat ----------
const guardado = {
  ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  gravar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sem armazenamento */ } }
};
// o recado do dia: na primeira tela do dia, a saudação com a agenda de quem entrou; depois, uma vez por dia em cada tela, o
// que ela tem de novo (e o que o vigia achou ali). Nunca com o painel aberto, com pergunta no ar ou com a aba escondida
async function recadoDoDia() {
  if (!api || api.aberto || api.ocupado || document.visibilityState === 'hidden') return;
  const hoje = hojeISO(), base = 'mr_assistente_dia:' + email + ':' + hoje + ':';
  try {
    if (!guardado.ler(base + 'saudacao')) {
      const r = await saudacaoDoDia();
      guardado.gravar(base + 'saudacao', '1');
      if (r) { mostrarRecado({ texto: r.texto, exemplos: r.exemplos, botoes: r.botoes, ms: r.botoes ? 20000 : 15000 }); return; }
    }
    // a sugestão que chegou depois da saudação do dia: uma vez por sugestão, na primeira tela que abrir
    if (await sugestoesNovas()) return;
    // a semana que fecha (de sexta às 15h a domingo) ou que fechou (segunda): uma vez por semana, no lugar do recado da tela
    if (await semanaFechada()) return;
    // as novidades do sistema que entraram desde a última visita à Ajuda: uma vez por leva, conferidas uma vez por dia
    if (!guardado.ler(base + 'novidades')) {
      guardado.gravar(base + 'novidades', '1');
      if (await novidadesDoSistema()) return;
    }
    if (guardado.ler(base + caminho)) return;
    guardado.gravar(base + caminho, '1');
    const [r, v] = await Promise.all([cfg.dica ? cfg.dica().catch(() => null) : null, vigiaDaTela()]);
    const texto = [r && r.texto, v && v.texto].filter(Boolean).join(' ');
    const botoes = [...((r && r.botoes) || []), ...((v && v.botoes) || [])];
    if (texto) mostrarRecado({ texto, exemplos: r && r.exemplos, botoes, ms: botoes.length ? 18000 : 14000 });
  } catch (e) { /* o recado é enfeite: erro aqui não atrapalha a tela */ }
}
// a semana fechada (assets/js/semana-fechada.js, 20/12/2026): como foi a semana de quem entrou — o que concluiu, contra a
// semana de antes, os dias zerados e o total do escritório —, uma vez por semana neste navegador. O módulo só carrega de
// sexta a segunda. A leitura que falha não grava nada (a tela seguinte tenta de novo); a semana sem nada concluído grava e
// fica sem recado. Devolve true quando mostrou
async function semanaFechada() {
  if (!nomePessoa || !api) return false;
  if (![5, 6, 0, 1].includes(new Date(Date.now() - 3 * 3600 * 1000).getUTCDay())) return false;
  const m = await import('./semana-fechada.js').catch(() => null);
  const momento = m && m.momentoDaSemana(new Date());
  if (!momento) return false;
  const chave = m.chaveDaSemana(email, momento.segunda);
  if (guardado.ler(chave)) return false;
  const dados = await m.lerSemanaFechada(supabase, { email, pessoa: nomePessoa, momento });
  if (!dados || guardado.ler(chave)) return false;   // a leitura que falhou, ou outra aba que já mostrou
  guardado.gravar(chave, '1');
  const r = m.textoDaSemanaFechada(dados);
  if (!r) return false;
  if (r.melhor) api.reagir();
  mostrarRecado({ texto: r.texto, ms: 16000 });
  return true;
}
// as novidades do sistema (20/12/2026, assets/js/novidades.js): a Ajuda e o card dela no Painel marcam o que entrou desde a
// última visita de cada um, mas quem não abre a Ajuda não fica sabendo. A carinha diz quantas entraram e a mais recente,
// com o "Ver as novidades", uma vez por leva (a leva contada fica em mr_novidades_avisadas:<e-mail>; o card novo que entra
// depois faz outra leva). Na própria Ajuda, nunca. A página da Ajuda que não abre: nada. Devolve true quando mostrou
async function novidadesDoSistema() {
  if (!api || caminho === 'ajuda.html') return false;
  const nv = await import('./novidades.js').catch(() => null);
  if (!nv) return false;
  const lista = await nv.novidadesDaAjuda().catch(() => []);
  const r = nv.recadoDasNovas(lista, nv.lerVisto(email), nv.lerVisto(email, null, nv.CHAVE_AVISADO));
  if (!r) return false;
  nv.gravarVisto(email, r.avisado, null, nv.CHAVE_AVISADO);
  mostrarRecado({ texto: r.texto, botoes: [{ rotulo: r.k === 1 ? 'Ver na Ajuda' : 'Ver as novidades', acao: () => location.assign(new URL('ajuda.html', RAIZ).href) }], ms: 18000 });
  return true;
}
// na sexta, com a tela aberta desde antes das 15h, a semana fechada chega às 15h (cada aba num instante um pouco diferente,
// até 2 minutos depois, pra só a primeira mostrar; com a aba escondida, quando ela voltar; com o painel aberto ou uma
// pergunta no ar, um minuto depois). window.__semanaEsperaMs (os testes) troca a espera
function semanaAsQuinze() {
  const br = new Date(Date.now() - 3 * 3600 * 1000);
  const teste = typeof window !== 'undefined' && Number.isFinite(window.__semanaEsperaMs) ? window.__semanaEsperaMs : null;
  if (teste == null && (br.getUTCDay() !== 5 || br.getUTCHours() >= 15)) return;
  const ms = teste != null ? teste : Date.UTC(br.getUTCFullYear(), br.getUTCMonth(), br.getUTCDate(), 15) - br.getTime() + Math.floor(Math.random() * 120000);
  const tentar = () => {
    if (document.visibilityState === 'hidden') { document.addEventListener('visibilitychange', tentar, { once: true }); return; }
    if (!api || api.aberto || api.ocupado) { setTimeout(tentar, 60000); return; }
    semanaFechada().catch(() => null);
  };
  setTimeout(tentar, Math.max(0, ms));
}
// mostra o recado; com outro recado na tela (o da empresa aberta, por exemplo) ou uma pergunta no ar, tenta de novo daqui
// a pouco — com o painel aberto, desiste (a pessoa já está conversando)
function mostrarRecado(msg, tentativas = 4) {
  if (!api || api.aberto || document.visibilityState === 'hidden') return;
  if (api.avisar(msg)) return;
  if (tentativas > 1) setTimeout(() => mostrarRecado(msg, tentativas - 1), 9000);
}
async function saudacaoDoDia() {
  const h = new Date().getHours();
  const oi = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  if (!nomePessoa) return { texto: oi + '! Eu vejo tudo do sistema, em qualquer tela — é só perguntar.', exemplos: EXEMPLOS_GERAIS.slice(0, 2) };
  const hoje = hojeISO();
  const [nHoje, nAtras, vig, sug] = await Promise.all([contar(daPessoa(tarefasAbertas().eq('prazo', hoje))), contar(daPessoa(tarefasAbertas().lt('prazo', hoje))), vigiaDaPessoa(), minhasSugestoes()]);
  let t = oi + ', ' + nomePessoa + '! ';
  if (nHoje == null || nAtras == null) t += 'Eu vejo tudo do sistema, em qualquer tela — é só perguntar.';
  else if (!nHoje && !nAtras) t += 'Nenhuma tarefa sua pra hoje nem atrasada.';
  // (sem nada pra hoje, sem o "Hoje você tem 0 tarefas"; com uma atrasada só, "Ela já foi feita?")
  else t += (nHoje ? 'Hoje você tem ' + qtd(nHoje, 'tarefa', 'tarefas') + (nAtras ? ', e ' + qtd(nAtras, 'atrasada', 'atrasadas') : '') + '.'
    : 'Nada pra hoje, mas você tem ' + qtd(nAtras, 'atrasada', 'atrasadas') + '.') + (nAtras ? (nAtras === 1 ? ' Ela já foi feita?' : ' Alguma delas já foi feita?') : '');
  // com atrasadas, ele pergunta: "Revisar as atrasadas" abre a revisão (grupo por grupo, o que já foi feito); com achados
  // do vigia, diz quantos e "Ver o que o vigia achou" abre o cartão
  const botoes = [];
  if (nAtras) botoes.push({ rotulo: 'Revisar as atrasadas', acao: () => iniciarRevisao() });
  if (vig) { t += ' ' + vig.texto; botoes.push(vig.botao); }
  // o que ele preparou pra pessoa vem com o botão na frente: é o que se resolve num clique
  if (sug.length) { t += ' ' + fraseDasSugestoes(sug.length); botoes.unshift(botaoDasSugestoes(sug.length)); marcarVistas(email, sug.map(s => s.id)); }
  return { texto: t, exemplos: ['O que tenho pra hoje?'], ...(botoes.length ? { botoes } : {}) };
}

// ---------- as sugestões (o que o assistente preparou pra cada um: assets/js/sugestoes.js, 28/12/2026) ----------
function abrirSugestoes() {
  if (!api) return;
  if (!api.mostrarAcao({ texto: 'O que eu preparei pra você:', acao: { tipo: 'sugestoes' } })) api.abrir();
}
const botaoDasSugestoes = n => ({ rotulo: n === 1 ? 'Ver a sugestão' : 'Ver as sugestões', acao: abrirSugestoes });
const minhasSugestoes = () => (nomePessoa ? lerSugestoes(supabase, { soAbertas: true }).then(l => valem(l, { nome: nomePessoa, hoje: hojeISO() })).catch(() => []) : Promise.resolve([]));
async function sugestoesNovas() {
  const lista = await minhasSugestoes(), vistas = lerVistas(email), novas = lista.filter(s => !vistas.has(String(s.id)));
  if (!novas.length || !api) return false;
  marcarVistas(email, novas.map(s => s.id));
  mostrarRecado({ texto: novas.length === 1 ? 'Preparei uma sugestão pra você: ' + String(novas[0].titulo).replace(/[.\s]+$/, '') + '.' : fraseDasSugestoes(novas.length), botoes: [botaoDasSugestoes(novas.length)], ms: 20000 });
  return true;
}

// ---------- o vigia (o que ficou pra trás ou desencontrado no sistema: assets/js/vigia.js) ----------
// o cartão do vigia na conversa, sem passar pela IA; acao = o recorte (ver, tela, cliente_id, setor)
function abrirVigia(acao, texto) {
  if (!api) return;
  if (!api.mostrarAcao({ texto, acao: { tipo: 'vigia', ...acao } })) api.abrir();
}
// (sem os resolvidos agora pelo cartão, que só saem do banco na conferência seguinte)
const lerAbertos = () => lerAchados(supabase, { ignorados: false }).then(l => semResolvidosAgora(l, email)).catch(() => null);
// pra saudação do dia: quantos são de quem entrou (dos sócios, também os de "Ambos" e os sem dono)
async function vigiaDaPessoa() {
  const lista = await lerAbertos();
  const meus = lista ? filtrarAchados(lista, { nome: nomePessoa, socio }) : [];
  if (!meus.length) return null;
  const urg = meus.filter(a => a.gravidade === 'alta').length, novos = novosDesde(meus, lerVisto(email));
  const extra = [urg ? qtd(urg, 'urgente', 'urgentes') : '', novos ? qtd(novos, 'nova', 'novas') : ''].filter(Boolean).join(', ');
  return { texto: 'O vigia achou ' + qtd(meus.length, 'coisa', 'coisas') + ' pra você conferir' + (extra ? ' (' + extra + ')' : '') + '.',
    botao: { rotulo: 'Ver o que o vigia achou', acao: () => abrirVigia({ ver: 'meus' }, 'O que o vigia achou pra você conferir:') } };
}
// pro recado da tela: o que o vigia achou aqui — na tela onde se resolve, no hub do setor (o setor todo) e, na ficha da
// empresa, o que é dela. De quem entrou; os sócios e a ficha da empresa, de todos
async function vigiaDaTela() {
  if (!nomePessoa && !socio) return null;
  const hub = /^(dp|fiscal|contabil|financeiro|comercial|societario|irpf|gestao)\.html$/.exec(caminho);
  const naFicha = caminho === 'clientes/editar.html';
  const lista = await lerAbertos();
  if (!lista) return null;
  const vistos = filtrarAchados(lista, { nome: nomePessoa, socio, todos: socio || naFicha }).filter(a => !perguntaDeOutro(a, nomePessoa));
  const daqui = hub ? vistos.filter(a => a.setor === hub[1]) : vistos.filter(a => eDaTela(a, caminho, location.search));
  if (!daqui.length) return null;
  const n = daqui.length, urg = daqui.filter(a => a.gravidade === 'alta').length;
  const onde = naFicha ? 'desta empresa' : hub ? 'no ' + NOME_SETOR[hub[1]] : 'nesta tela';
  const recorte = naFicha ? { cliente_id: new URLSearchParams(location.search).get('id') } : hub ? { setor: hub[1] } : { tela: caminho };
  const texto = n === 1 ? 'O vigia achou uma coisa ' + onde + ': ' + daqui[0].titulo + '.'
    : 'O vigia achou ' + n + ' coisas pra conferir ' + onde + (urg ? ' (' + qtd(urg, 'urgente', 'urgentes') + ')' : '') + '.';
  return { texto, botoes: [{ rotulo: n === 1 ? 'Ver' : 'Ver quais', acao: () => abrirVigia({ ver: socio || naFicha ? 'todos' : 'meus', ...recorte }, 'O que o vigia achou ' + onde + ':') }] };
}
// a revisão das atrasadas de quem está na tela (ou de outra pessoa da equipe), sem passar pela IA
function iniciarRevisao(pessoa = nomePessoa) {
  if (!api || !pessoa) return;
  const texto = pessoa === nomePessoa ? 'Vamos passar as suas atrasadas a limpo: eu pergunto, grupo por grupo, o que já foi feito.' : 'As atrasadas de ' + pessoa + ', grupo por grupo:';
  if (!api.mostrarAcao({ texto, acao: { tipo: 'revisar_atrasadas', pessoa } })) api.abrir();
}

function ligarVida() {
  // comemora quem conclui (agenda, telas de tarefas, rotinas): a carinha sorri e pula; a cada 5 no dia, um recadinho
  window.addEventListener('mr:feito', ev => {
    if (!api) return;
    api.reagir();
    const n = Math.max(1, Math.min(50, +((ev && ev.detail && ev.detail.n) || 1)));
    const k = 'mr_assistente_feitas:' + email + ':' + hojeISO();
    const antes = +(guardado.ler(k) || 0), depois = antes + n;
    guardado.gravar(k, String(depois));
    if (Math.floor(depois / 5) > Math.floor(antes / 5)) api.avisar({ texto: 'Já são ' + Math.floor(depois / 5) * 5 + ' concluídas hoje. Bom ritmo!', ms: 6000 });
  });
  // uma tela comemora uma conquista (o Comparativo tributário: a fase do estudo que fechou) — a carinha pula, sem contar como
  // tarefa concluída; com recado, diz o texto (o estudo pronto pra apresentar)
  window.addEventListener('mr:comemorar', ev => {
    if (!api) return;
    api.reagir();
    const t = ev && ev.detail && ev.detail.recado && ev.detail.texto;
    if (t) api.avisar({ texto: String(t).slice(0, 240), ms: 7000 });
  });
  // a Agenda pede a revisão das atrasadas (o "Revisar com o assistente" da coluna Seu dia): de quem está no filtro, senão
  // de quem entrou. Marca "atendido" pra Agenda não cair na lista dela
  // a busca geral pergunta (20/12/2026: o Ctrl+K com "quais boletos vencem amanhã?", ou a ação "Perguntar ao assistente"):
  // o balão abre na aba do assistente e, com a pergunta, manda; com outra no ar, ela fica na caixa, pra mandar depois.
  // Marca "atendido"
  window.addEventListener('mr:perguntar', ev => {
    if (!api || !ev || !ev.detail) return;
    ev.detail.atendido = true;
    const p = String(ev.detail.pergunta || '').trim().slice(0, 500);
    api.mostrarAba('assistente');
    api.abrir();
    if (!p) return;
    if (!api.ocupado) { api.enviar(p); return; }
    const ta = api.raiz.querySelector('.as-entrada textarea');
    if (ta) { ta.value = p; ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus(); }
  });
  window.addEventListener('mr:revisar-atrasadas', ev => {
    const pessoa = (ev && ev.detail && ev.detail.pessoa) || nomePessoa;
    if (!api || !pessoa) return;
    if (ev.detail) ev.detail.atendido = true;
    iniciarRevisao(pessoa);
  });
  // a abertura do Painel central pede o cartão do vigia (13/11/2026, o "N avisos do vigia"): os de quem entrou.
  // Marca "atendido"; sem o assistente, o Painel abre o endereço com ?vigia=meus
  // Com o cliente_id (20/12/2026, a faixa "num relance" da ficha da empresa), os avisos daquela empresa, de todos — o
  // recorte que o recado da ficha já usa (os dos sócios, a regra do banco tira de quem não é sócio)
  window.addEventListener('mr:ver-vigia', ev => {
    if (!api) return;
    if (ev && ev.detail) ev.detail.atendido = true;
    const cid = ev && ev.detail && ev.detail.cliente_id;
    if (cid) abrirVigia({ ver: 'todos', cliente_id: String(cid) }, 'O que o vigia achou desta empresa:');
    else abrirVigia({ ver: 'meus' }, 'O que o vigia achou pra você conferir:');
  });
  // o Painel central pede o cartão das sugestões (28/12/2026, o "N sugestões pra você"). Marca "atendido"
  window.addEventListener('mr:ver-sugestoes', ev => {
    if (!api) return;
    if (ev && ev.detail) ev.detail.atendido = true;
    abrirSugestoes();
  });
  // uma tela pede pra desligar o que ficou de quem foi pra outro escritório (28/12/2026: o "Encerrar no escritório" da Transição e
  // o plano do "Gerar rotinas do mês"): { setores, clientes: [{ id }] }. Marca "atendido"
  window.addEventListener('mr:encerrar', ev => {
    const d = ev && ev.detail;
    if (!api || !d || !Array.isArray(d.clientes) || !d.clientes.length) return;
    d.atendido = true;
    if (!api.mostrarAcao({ texto: 'O que segue ligado em quem foi pra outro escritório:', acao: { tipo: 'encerrar', setores: d.setores, clientes: d.clientes } })) api.abrir();
  });
  // com uma janela aberta, o balão fica discreto (menor e mais claro) pra não cobrir o canto dela, e a "?" do tour sai
  // (07/12/2026: no celular, a janela alta tem o Salvar bem no canto dela; o html.com-janela, no style.css)
  let t1 = null, t2 = null;
  const conferir = () => {
    try {
      const aberta = !!janelaDeCima(api.raiz);
      api.raiz.classList.toggle('as-sob-janela', aberta);
      document.documentElement.classList.toggle('com-janela', aberta);
    } catch (e) { /* sem janelas.js */ }
  };
  const depois = () => { clearTimeout(t1); clearTimeout(t2); t1 = setTimeout(conferir, 180); t2 = setTimeout(conferir, 900); };
  document.addEventListener('click', depois, true);
  document.addEventListener('keyup', depois, true);
  depois();
  // a janela que a tela abre sozinha, pelo endereço (agenda.html?tarefa=, o link dos avisos do chat), abre sem clique
  // nenhum: confere de novo depois que a tela carregou (20/12/2026)
  setTimeout(conferir, 2500); setTimeout(conferir, 5000);
}
