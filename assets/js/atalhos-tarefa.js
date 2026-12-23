// =====================================================================
// MACEDO & REIS — Os atalhos da tarefa (21/12/2026)
// O pedido do Samuel, com a tarefa "Encerrar cobrança no Conta Azul e registrar saída na Carteira" na Agenda:
// "produtividade e disposição pra usar o sistema é na base do atalho e interações entre telas, pq não por exemplo eu
// acessar a carteira por aí? na tarefa da agenda? é sobre o sistema ser inteligente e gerar atalhos pra gente".
// A partir da tarefa (o que ela tem ligado, os links da descrição e as palavras do título), as telas do sistema de que
// ela fala, cada uma já no recorte da tarefa: a empresa, o mês, o registro (a regra 2d do CLAUDE.md). A Agenda e as
// Tarefas de cada setor (tarefas-engine.js) mostram; nada é gravado.
// Puro, sem DOM e sem banco (testes: tests/atalhos-tarefa.test.mjs). Só importa a lista dos painéis (modulos.js, puro),
// pro nome de uma tela do sistema escrita na descrição.
// =====================================================================
import { PAINEIS } from './modulos.js';

// a raiz do site, pelo endereço deste arquivo: as Tarefas dos clientes moram em clientes/, e o caminho relativo à página
// daria clientes/clientes/… (a regra do FICHA_DA_EMPRESA do tarefas-engine.js)
export const RAIZ = new URL('../../', import.meta.url).href;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const ehId = v => UUID.test(String(v ?? ''));

// sem acento, minúscula; o "13º" vira "13o" e o "1ª", "1a"
export const normalizar = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[º°]/g, 'o').replace(/ª/g, 'a').toLowerCase();

// o mês da tarefa ('AAAA-MM', o da Agenda) e o da competência fiscal ('MM/AAAA' vira 'AAAA-MM': a PGDAS de novembro
// é a tarefa de dezembro)
export const mesDaTarefa = t => (MES.test(String(t?.competencia || '')) ? t.competencia : null);
export function mesFiscal(t){
  const m = /^(0[1-9]|1[0-2])\/(\d{4})$/.exec(String(t?.competencia_fiscal || '').trim());
  return m ? m[2] + '-' + m[1] : null;
}
const mesBR = ym => (ym ? ym.slice(5, 7) + '/' + ym.slice(0, 4) : '');

// o "?a=1&b=2" de um objeto (o vazio fica de fora)
function consulta(obj){
  const p = Object.entries(obj).filter(([, v]) => v != null && v !== '').map(([k, v]) => k + '=' + encodeURIComponent(v));
  return p.length ? '?' + p.join('&') : '';
}

// as telas: o nome curto do atalho (o que aparece na tarefa)
export const TELAS = {
  alvaras: 'Alvarás', admissao: 'Admissão', rescisao: 'Rescisão', precificacao: 'Precificação', consultoria: 'Consultoria',
  previsao: 'Previsão do mês', fechamento: 'Fechamento', relatorios: 'Relatórios Vivos', faturaveis: 'Faturáveis', reunioes: 'Reuniões',
  carteira: 'Carteira', boletos: 'Boletos', certificados: 'Certificado digital', receita: 'Receita', dominio: 'Domínio',
  contabil: 'Contabilidade', destda: 'SEDIF/DeSTDA', nfseTomadas: 'NFS-e tomadas', nfsePrestadas: 'NFS-e prestadas',
  guias: 'Guias', obrigacoes: 'Obrigações', decimo: '13º salário', ferias: 'Férias', escala: 'Escala 6x1', folha: 'Recibos dos frios',
  convencoes: 'Convenções', comparativo: 'Comparativo', reforma: 'Reforma', fatorR: 'Fator R', irpf: 'IRPF', recorrentes: 'Recorrentes',
  transicao: 'Transição', ficha: 'Ficha', mei: 'Pedido de MEI', drive: 'Drive', regularizacao: 'Regularizações',
  distrato: 'Distrato', kit: 'Kit de boas-vindas', pedido: 'Pedir documentos', enderecoMeis: 'MEIs com o endereço daqui',
  faturamento: 'Faturamento 12 meses',
};

// as telas que abrem já numa empresa pelo endereço, com o nome do parâmetro de cada uma (a mesma das regras abaixo: o
// teste confere). A busca geral usa: "padaria boletos" abre os Boletos já na padaria (21/12/2026)
export const TELAS_NA_EMPRESA = {
  'comercial-carteira.html': 'cliente', 'financeiro-boletos.html': 'empresa', 'fiscal-obrigacoes.html': 'cliente',
  'societario-alvaras.html': 'empresa', 'societario-certificados.html': 'empresa', 'integracao-dominio.html': 'empresa',
  'integracao-receita.html': 'empresa', 'contabil-controle.html': 'empresa', 'fiscal-nfse-tomadas.html': 'empresa',
  'fiscal-nfse-prestadas.html': 'empresa', 'fiscal-comparativo.html': 'cliente', 'dp-folha.html': 'cliente',
  'dp-decimo-terceiro.html': 'empresa', 'dp-ferias.html': 'empresa', 'dp-jornada.html': 'empresa',
  'fiscal-regularizacao.html': 'cliente', 'contabil-dre.html': 'cliente',
};
// o endereço de uma dessas telas já na empresa (null pra tela que não abre numa empresa, ou sem o id)
export function telaNaEmpresa(href, id){
  const param = TELAS_NA_EMPRESA[href];
  return param && ehId(id) ? href + consulta({ [param]: id }) : null;
}

// as janelas da ficha que abrem pelo endereço (23/12/2026), com o nome e as palavras que a busca geral entende: "padaria
// faturamento" abre a ficha da padaria já com os 12 meses. O distrato, só pros sócios, que são quem o gera
export const JANELAS_NA_EMPRESA = [
  { param: 'faturamento', nome: 'Faturamento dos 12 meses', palavras: 'faturamento declaracao relacao' },
  { param: 'panorama', nome: 'Panorama da reunião', palavras: 'panorama apresentacao reuniao' },
  { param: 'kit', nome: 'Kit de boas-vindas', palavras: 'kit boas vindas contrato' },
  { param: 'distrato', nome: 'Distrato', palavras: 'distrato', socios: true },
];
export const janelaNaEmpresa = (param, id) => (JANELAS_NA_EMPRESA.some(j => j.param === param) && ehId(id) ? 'clientes/editar.html' + consulta({ id, [param]: '1' }) : null);

// as telas da empresa, por setor: o "Abrir em" da ficha da empresa (21/12/2026). O nome é o do card no painel
// (modulos.js), menos a Obrigações, que na ficha diz de quê; o endereço, já na empresa
const GRUPOS_DA_EMPRESA = [
  ['Comercial e financeiro', ['comercial-carteira.html', 'financeiro-boletos.html']],
  ['Fiscal', ['fiscal-obrigacoes.html', 'fiscal-nfse-tomadas.html', 'fiscal-nfse-prestadas.html', 'fiscal-regularizacao.html', 'fiscal-comparativo.html']],
  ['Integrações', ['integracao-receita.html', 'integracao-dominio.html']],
  ['Contábil', ['contabil-controle.html', 'contabil-dre.html']],
  ['Departamento pessoal', ['dp-folha.html', 'dp-decimo-terceiro.html', 'dp-ferias.html', 'dp-jornada.html']],
  ['Societário', ['societario-alvaras.html', 'societario-certificados.html']],
];
const NOME_NA_FICHA = { 'fiscal-obrigacoes.html': 'Obrigações fiscais' };
export function telasDaEmpresa(id){
  if (!ehId(id)) return [];
  return GRUPOS_DA_EMPRESA.map(([grupo, hrefs]) => ({
    grupo, telas: hrefs.map(h => ({ href: telaNaEmpresa(h, id), nome: NOME_NA_FICHA[h] || nomeDaPagina(h) || h })),
  }));
}

// a ordem na tarefa: o que é dela (o alvará, a admissão, a proposta, o link da descrição) vem antes; depois a tela que o
// título nomeia; as guias da obrigação; o documento do Drive; a tela que o título sugere; por último, a transição
const ORDEM = { dela: 0, descricao: 1, nomeia: 2, guias: 3, drive: 4, sugere: 5, transicao: 6 };

const SETORES_DAS_TAREFAS = ['dp', 'fiscal', 'contabil', 'financeiro', 'comercial', 'societario'];

// ---------------------------------------------------------------------
// As regras do título. Cada uma: a tela (chave), a expressão (no título sem acento), se o título NOMEIA a tela (forte) ou
// só fala de algo que mora nela (fraca), e o caminho. "c" é o id da empresa da tarefa (ou null) e "t" a tarefa.
// ---------------------------------------------------------------------
const ehSaida = tit => /\bsaida\b/.test(tit);
const REGRAS = [
  // a Carteira: com a empresa e, se o título fala da saída, a janela de registrar a saída já aberta
  { chave: 'carteira', forte: true, re: /\bcarteira\b/,
    caminho: (t, c, tit) => 'comercial-carteira.html' + consulta({ cliente: c, saida: c && ehSaida(tit) ? '1' : null }),
    titulo: (n, t, c, tit) => (c && ehSaida(tit) ? 'Registrar a saída' + (n ? ' de ' + n : '') + ' na Carteira de clientes' : 'Abrir ' + (n || 'a Carteira de clientes') + (n ? ' na Carteira de clientes' : '')) },
  { chave: 'boletos', forte: true, re: /\bboletos?\b/, caminho: (t, c) => 'financeiro-boletos.html' + consulta({ competencia: mesFiscal(t), empresa: c }),
    titulo: (n, t) => 'Abrir os Boletos' + (mesFiscal(t) ? ' de ' + mesBR(mesFiscal(t)) : '') + (n ? ' com ' + n : '') },
  { chave: 'boletos', re: /\bcobrancas?\b|adicional anual/, caminho: (t, c) => 'financeiro-boletos.html' + consulta({ competencia: mesFiscal(t), empresa: c }),
    titulo: n => 'Abrir os Boletos' + (n ? ' com ' + n : '') },
  { chave: 'alvaras', forte: true, re: /\balvaras?\b|\bavcb\b|\bappci\b|\bppci\b|licenca sanitaria/, caminho: (t, c) => 'societario-alvaras.html' + consulta({ empresa: c }),
    titulo: n => 'Abrir os Alvarás' + (n ? ' de ' + n : '') },
  { chave: 'certificados', forte: true, re: /\bcertificados?\b/, caminho: (t, c) => 'societario-certificados.html' + consulta({ empresa: c }),
    titulo: n => 'Abrir os Certificados digitais' + (n ? ' de ' + n : '') },
  { chave: 'dominio', forte: true, re: /\bdominio\b/, caminho: (t, c) => 'integracao-dominio.html' + consulta({ empresa: c }),
    titulo: n => (n ? 'Abrir ' + n + ' em Integrações › Domínio' : 'Abrir Integrações › Domínio') },
  // a situação fiscal federal (a estadual e a municipal a ponte não lê), o PGDAS, a Caixa Postal: o que a ponte da Receita traz
  { chave: 'receita', forte: true, re: /\bpgdas\b|situacao fiscal(?!\s*-?\s*(estadual|municipal))|caixa postal|\be-?cac\b|receita federal/,
    caminho: (t, c) => 'integracao-receita.html' + consulta({ empresa: c }),
    titulo: n => (n ? 'Abrir ' + n + ' em Integrações › Receita' : 'Abrir Integrações › Receita') },
  { chave: 'receita', re: /\bprocuracao\b/, caminho: (t, c) => 'integracao-receita.html' + consulta({ empresa: c }),
    titulo: n => (n ? 'A procuração de ' + n + ' em Integrações › Receita' : 'Abrir Integrações › Receita') },
  // a Regularização: o caso da empresa ou, sem caso, o que a Receita mostra dela (22/12/2026). A situação fiscal vai antes
  // pra Integrações › Receita, que é onde o relatório mora; daqui se abre o caso (a guia do parcelamento é a central da obrigação)
  { chave: 'regularizacao', forte: true, re: /\bregularizac(ao|oes)\b|\badesao (de|do|a|ao) parcelamentos?\b|\bparcelar\b|\bdividas? ativas?\b/,
    caminho: (t, c) => 'fiscal-regularizacao.html' + consulta({ cliente: c }),
    titulo: n => 'Abrir as Regularizações' + (n ? ' com ' + n : '') },
  { chave: 'regularizacao', re: /situacao fiscal(?!\s*-?\s*(estadual|municipal))/, caminho: (t, c) => 'fiscal-regularizacao.html' + consulta({ cliente: c }),
    titulo: n => (n ? 'As pendências de ' + n + ' nas Regularizações' : 'Abrir as Regularizações') },
  { chave: 'contabil', forte: true, re: /\bcontabilidades?\b/, caminho: (t, c) => 'contabil-controle.html' + consulta({ empresa: c }),
    titulo: n => 'Abrir ' + (n ? n + ' no ' : 'o ') + 'Controle das contabilidades' },
  // a DRE que se monta com o cliente (23/12/2026); a "DRE" sozinha é a da contabilidade, na regra de baixo
  { chave: 'dre', forte: true, re: /\bdre\b.*\bclientes?\b|\bdre (simplificad[ao]|gerencial)\b/, caminho: (t, c) => 'contabil-dre.html' + consulta({ cliente: c }),
    titulo: n => 'Abrir a DRE do cliente' + (n ? ' com ' + n : '') },
  // (o "extrato mensal da folha" é do DP, não da contabilidade)
  { chave: 'contabil', re: /\bbalanc(o|ete)s?\b|\bdre\b|\brazao\b(?!\s+social)|\bextratos?\b(?!.*\bfolha\b)|apuracao final|\bconciliac/,
    caminho: (t, c) => 'contabil-controle.html' + consulta({ empresa: c }),
    titulo: n => 'Abrir ' + (n ? n + ' no ' : 'o ') + 'Controle das contabilidades' },
  { chave: 'destda', forte: true, re: /\bsedif\b|\bdestda\b|\bdifal\b/, caminho: t => 'fiscal-destda.html' + consulta({ mes: mesFiscal(t) }),
    titulo: (n, t) => 'Abrir a Conferência SEDIF/DeSTDA' + (mesFiscal(t) ? ' de ' + mesBR(mesFiscal(t)) : '') },
  // a NFS-e: a tomada (as notas que a empresa recebeu) e a prestada (as que ela emitiu: a tarefa "NFS-E <cliente>")
  { chave: 'nfseTomadas', forte: true, re: /\bnfs-?e tomadas?\b|\bservicos? tomados?\b/,
    caminho: (t, c) => 'fiscal-nfse-tomadas.html' + consulta({ empresa: c, competencia: mesFiscal(t) }),
    titulo: (n, t) => 'Abrir as NFS-e tomadas' + (n ? ' de ' + n : '') + (mesFiscal(t) ? ' em ' + mesBR(mesFiscal(t)) : '') },
  // (a "NFS-E <EMPRESA>" começa pela NFS-e; no meio de um texto, como "as notas da Reforma e a NFS-e da NT 009", não é a tela)
  { chave: 'nfsePrestadas', forte: true, re: /^\s*nfs-?e\b(?!.*\btomad)|\bnfs-?e prestadas?\b|\bservicos? prestados?\b|\b(emitir|emissao)( (a|as|da|das|de))? nfs-?e\b/,
    caminho: (t, c) => 'fiscal-nfse-prestadas.html' + consulta({ empresa: c, competencia: mesFiscal(t) }),
    titulo: (n, t) => 'Abrir as NFS-e prestadas' + (n ? ' de ' + n : '') + (mesFiscal(t) ? ' em ' + mesBR(mesFiscal(t)) : '') },
  // a DEISS, a EFD-Reinf e as retenções vêm das notas de serviço tomadas
  { chave: 'nfseTomadas', re: /\bdeiss\b|\breinf\b|\bretenc(ao|oes)\b/,
    caminho: (t, c) => 'fiscal-nfse-tomadas.html' + consulta({ empresa: c, competencia: mesFiscal(t) }),
    titulo: (n, t) => 'Abrir as NFS-e tomadas' + (n ? ' de ' + n : '') + (mesFiscal(t) ? ' em ' + mesBR(mesFiscal(t)) : '') + ' (as retenções)' },
  { chave: 'obrigacoes', forte: true, re: /obrigacoes fiscais/, caminho: (t, c) => 'fiscal-obrigacoes.html' + consulta({ cliente: c }),
    titulo: n => (n ? 'Abrir as obrigações fiscais de ' + n : 'Abrir as Obrigações fiscais') },
  // (o "13º" sozinho, como em "os eventos da folha de novembro e 13º" do eSocial, não é a tela do 13º salário)
  { chave: 'decimo', forte: true, re: /\b13o sal|decimo terceiro/, caminho: (t, c) => 'dp-decimo-terceiro.html' + consulta({ empresa: c }),
    titulo: n => 'Abrir o 13º salário' + (n ? ' de ' + n : '') },
  { chave: 'ferias', forte: true, re: /\bferias\b/, caminho: (t, c) => 'dp-ferias.html' + consulta({ empresa: c }),
    titulo: n => 'Abrir as Férias' + (n ? ' de ' + n : '') },
  { chave: 'escala', forte: true, re: /\b6x1\b|\bescalas?\b|\bjornadas?\b/, caminho: (t, c) => 'dp-jornada.html' + consulta({ empresa: c }),
    titulo: n => 'Abrir a Escala 6x1' + (n ? ' de ' + n : '') },
  { chave: 'folha', forte: true, re: /\bfrios?\b/, caminho: (t, c) => 'dp-folha.html' + consulta({ cliente: c }),
    titulo: n => 'Abrir os Recibos dos frios' + (n ? ' de ' + n : '') },
  { chave: 'convencoes', forte: true, re: /\bconvenc(ao|oes)\b|\bsindicato\b|piso salarial/, caminho: () => 'dp-convencoes.html',
    titulo: () => 'Abrir as Convenções coletivas' },
  { chave: 'comparativo', forte: true, re: /\bcomparativo\b/, caminho: (t, c) => 'fiscal-comparativo.html' + consulta({ cliente: c }),
    titulo: n => 'Abrir o Comparativo tributário' + (n ? ' de ' + n : '') },
  // a escolha do regime (a "Opção tributária (SN / LP / LR)" da transição): o Comparativo é onde ela se estuda
  { chave: 'comparativo', re: /opcao tributaria|regime tributario/, caminho: (t, c) => 'fiscal-comparativo.html' + consulta({ cliente: c }),
    titulo: n => 'Estudar o regime' + (n ? ' de ' + n : '') + ' no Comparativo tributário' },
  { chave: 'reforma', forte: true, re: /reforma tributaria|\bibs\b|\bcbs\b/, caminho: () => 'fiscal-reforma.html', titulo: () => 'Abrir a Reforma Tributária' },
  { chave: 'fatorR', forte: true, re: /\bfator r\b/, caminho: () => 'fator-r.html', titulo: () => 'Abrir o Fator R' },
  // o IRPF dos clientes (a cópia do IRPF do sócio, na transição, é um documento a receber: fica de fora)
  { chave: 'irpf', forte: true, re: /\birpf\b(?!.*\bsocio)|imposto de renda/, caminho: () => 'irpf.html', titulo: () => 'Abrir o IRPF' },
  { chave: 'precificacao', forte: true, re: /\bprecificac|\breajustes?\b/, caminho: () => 'comercial-precificacao.html?aba=carteira',
    titulo: () => 'Abrir a Carteira da Precificação' },
  { chave: 'faturaveis', forte: true, re: /\bfaturar\b|\bfaturave(l|is)\b/, caminho: () => 'financeiro-faturaveis.html', titulo: () => 'Abrir os Faturáveis' },
  { chave: 'consultoria', forte: true, re: /\bconsultorias?\b/, caminho: () => 'comercial-consultorias.html', titulo: () => 'Abrir as Consultorias' },
  { chave: 'reunioes', re: /\breuni(ao|oes)\b/, caminho: () => 'comercial-reunioes.html', titulo: () => 'Abrir as Reuniões' },
  // as tarefas recorrentes do setor: "Vínculo das rotinas contábeis no sistema", "Encerrar obrigações de DP"
  { chave: 'recorrentes', forte: true, re: /\brecorrentes?\b|rotinas (contabeis|de dp|do dp|fiscais|do setor)|obrigacoes (de|do) dp/,
    caminho: (t, c, tit) => setorDasRecorrentes(tit, t) + '-tarefas.html?aba=recorrentes',
    titulo: (n, t, c, tit) => 'Abrir as Tarefas recorrentes do ' + NOME_DO_SETOR[setorDasRecorrentes(tit, t)] },
  // os documentos do escritório com o cliente, que a ficha gera (22/12/2026): o atalho abre a janela deles. O distrato
  // social, o da Junta, é outro (abaixo, na ficha)
  { chave: 'distrato', forte: true, empresa: true, re: /\bdistrato\b(?!\s+(social|da sociedade|da empresa|na junta))/,
    caminho: (t, c) => 'clientes/editar.html' + consulta({ id: c, distrato: '1' }), titulo: n => 'Gerar o distrato' + (n ? ' de ' + n : '') },
  { chave: 'kit', forte: true, empresa: true, re: /kit de boas|contrato de prest|carta de responsabilidade|autorizacao de logo/,
    caminho: (t, c) => 'clientes/editar.html' + consulta({ id: c, kit: '1' }),
    titulo: n => 'Gerar o kit de boas-vindas' + (n ? ' de ' + n : '') + ' (o contrato, a carta e a autorização da logomarca)' },
  // a declaração de faturamento que o banco pede (23/12/2026): a janela da ficha com os 12 meses. Na transição, é o papel que
  // vai pro novo escritório (na saída, abaixo) ou o que vem do anterior (na entrada: aí não é daqui que ele sai)
  { chave: 'faturamento', forte: true, empresa: true, foraDaTransicao: true, re: /\b(declarac(ao|oes)|relac(ao|oes)) (de|do) faturamento\b|\bfaturamento (dos|de) (ultimos )?12 meses\b/,
    caminho: (t, c) => 'clientes/editar.html' + consulta({ id: c, faturamento: '1' }), titulo: n => 'O faturamento dos 12 meses' + (n ? ' de ' + n : '') + ', no papel' },
  // os MEIs com o endereço do escritório na Receita (23/12/2026, a tarefa "Alterações Domicílio Fiscal MEIs"): a consulta que
  // acha quem são e põe a lista nesta tarefa. Só na tarefa sem empresa: a de um cliente é a mudança de endereço dele
  { chave: 'enderecoMeis', forte: true, semEmpresa: true, re: /domicilio fiscal|endereco (do|no|com o) escritorio/,
    caminho: t => 'clientes/index.html' + consulta({ endereco: 'escritorio', tarefa: ehId(t?.id) ? t.id : null }),
    titulo: () => 'Achar na Receita os MEIs com o endereço do escritório e pôr a lista nesta tarefa' },
  // o que mora na ficha da empresa: o cadastro, o contrato social e o distrato social, as senhas e os códigos, a inscrição
  { chave: 'ficha', empresa: true,
    re: /cadastro (do cliente|da empresa)|inativar (o )?cliente|contratos? socia(l|is)|\bdistrato social\b|\bsenhas?\b|codigos? de acesso|inscricao (estadual|municipal)|\bie\b/,
    caminho: (t, c) => 'clientes/editar.html?id=' + encodeURIComponent(c), titulo: n => 'Abrir a ficha' + (n ? ' de ' + n : ' da empresa') },
];

const NOME_DO_SETOR = { dp: 'DP', fiscal: 'Fiscal', contabil: 'Contábil', financeiro: 'Financeiro', comercial: 'Comercial', societario: 'Societário' };
function setorDasRecorrentes(tit, t){
  if (/contab/.test(tit)) return 'contabil';
  if (/\bdp\b/.test(tit)) return 'dp';
  if (/fisca/.test(tit)) return 'fiscal';
  return SETORES_DAS_TAREFAS.includes(t?.setor) ? t.setor : 'fiscal';
}

// ---------------------------------------------------------------------
// Os links da descrição: uma tela do sistema escrita nela ("comercial-consultorias.html?c=…", o endereço inteiro do
// site) e o primeiro documento do Drive (o alvará da renovação). O endereço de outro site não é tela do sistema.
// ---------------------------------------------------------------------
const SITE = 'https://macedo-reis-contabilidade.github.io/macedo-reis-dashboards/';
// a tela do sistema → a chave do atalho (as que não estão aqui ganham o nome do card, pela lista dos painéis)
const PAGINA_CHAVE = {
  'comercial-consultorias.html': 'consultoria', 'dp-admissoes.html': 'admissao', 'dp-rescisoes.html': 'rescisao', 'societario-mei.html': 'mei',
  'clientes/editar.html': 'ficha', 'comercial-carteira.html': 'carteira', 'financeiro-boletos.html': 'boletos', 'societario-alvaras.html': 'alvaras',
  'societario-certificados.html': 'certificados', 'integracao-receita.html': 'receita', 'integracao-dominio.html': 'dominio',
  'contabil-controle.html': 'contabil', 'fiscal-destda.html': 'destda', 'fiscal-nfse-tomadas.html': 'nfseTomadas', 'fiscal-nfse-prestadas.html': 'nfsePrestadas',
  'fiscal-obrigacoes.html': 'obrigacoes', 'dp-decimo-terceiro.html': 'decimo', 'dp-ferias.html': 'ferias', 'dp-jornada.html': 'escala', 'dp-folha.html': 'folha',
  'dp-convencoes.html': 'convencoes', 'fiscal-comparativo.html': 'comparativo', 'fiscal-reforma.html': 'reforma', 'fator-r.html': 'fatorR', 'irpf.html': 'irpf',
  'comercial-precificacao.html': 'precificacao', 'comercial-transicao.html': 'transicao', 'comercial-reunioes.html': 'reunioes',
  'financeiro-faturaveis.html': 'faturaveis', 'fiscal-regularizacao.html': 'regularizacao',
};
// as telas do sistema que um link da descrição pode abrir: as dos painéis e as que não ficam num painel
const FORA_DOS_PAINEIS = { 'clientes/editar.html': 'Ficha', 'relatorios-vivos.html': 'Relatórios Vivos', 'integracao-receita.html': 'Receita',
  'integracao-dominio.html': 'Domínio', 'integracoes.html': 'Integrações', 'noticias.html': 'Notícias', 'clientes/index.html': 'Cadastro de clientes' };
function nomeDaPagina(p){
  if (FORA_DOS_PAINEIS[p]) return FORA_DOS_PAINEIS[p];
  for (const painel of Object.values(PAINEIS)) for (const [pg, nome] of painel.modulos) if (pg === p) return nome;
  return null;
}

const RX_PAGINA = /(https:\/\/macedo-reis-contabilidade\.github\.io\/macedo-reis-dashboards\/)?((?:clientes\/)?[a-z0-9-]+\.html)(\?[A-Za-z0-9_=&%.-]*)?(#[A-Za-z0-9_-]+)?/g;
export function linksDaDescricao(desc){
  const texto = String(desc || ''), out = [];
  for (const m of texto.matchAll(RX_PAGINA)) {
    const antes = texto[m.index - 1];
    // o "x.html" no meio do endereço de outro site não é tela do sistema
    if (!m[1] && antes && /[\w/.:@-]/.test(antes)) continue;
    const pagina = m[2];
    if (pagina === 'agenda.html' || pagina === 'login.html') continue;
    const nome = nomeDaPagina(pagina);
    if (!nome && !PAGINA_CHAVE[pagina]) continue;
    const q = (m[3] || '').replace(/[.&]+$/, ''), h = m[4] || '';
    let chave = PAGINA_CHAVE[pagina] || 'pagina:' + pagina, rotulo = TELAS[chave] || nome;
    if (pagina === 'relatorios-vivos.html') {
      chave = /^#previsao/.test(h) ? 'previsao' : /^#fechamento/.test(h) ? 'fechamento' : 'relatorios';
      rotulo = TELAS[chave];
    }
    out.push({ chave, rotulo, caminho: pagina + (q.length > 1 ? q : '') + h, titulo: 'Abrir ' + (nome || rotulo) + ' (o link da descrição)' });
  }
  return out;
}

const RX_DRIVE = /https:\/\/(?:drive|docs)\.google\.com\/[^\s"'<>()[\]{}]+/;
export function driveDaDescricao(desc){
  const m = RX_DRIVE.exec(String(desc || ''));
  if (!m) return null;
  const url = m[0].replace(/[.,;:!?]+$/, '');
  const rotulo = /\/file\/d\/|docs\.google\.com\/(document|spreadsheets|presentation)\//.test(url) ? 'Documento'
    : /\/folders\//.test(url) ? 'Pasta' : 'Drive';
  return { chave: 'drive', rotulo, caminho: url, externo: true, titulo: 'Abrir ' + (rotulo === 'Pasta' ? 'a pasta' : rotulo === 'Documento' ? 'o documento' : 'o link') + ' do Drive (numa aba nova)' };
}

// ---------------------------------------------------------------------
// Os atalhos de uma tarefa, na ordem; "sem": as chaves que a tela já mostra de outro jeito (a ficha, na janela da tarefa)
// ---------------------------------------------------------------------
// o título sem o nome da empresa da tarefa ("NFS-E <EMPRESA>", "… — EMPRESA"): a empresa "SOLAR DOMÍNIO LTDA" não é a tela
// do Domínio
export function tituloSemEmpresa(titulo, empresa){
  const tit = normalizar(titulo), emp = normalizar(empresa).trim();
  return emp.length >= 4 ? tit.split(emp).join(' ') : tit;
}

// o pedido dos documentos ao cliente que chega (as duas do kit da entrada); a do Pólo, a dos bancos e a dos "documentos
// contábeis recebidos" são outra coisa
const RX_PEDIR_DOCUMENTOS = /\bpedir (os )?documentos do escritorio anterior\b|\bsolicitacao de documentos ao cliente\b/;
// o que o novo escritório pede na saída e sai num papel só: o faturamento, o totalizador das entradas e os parcelamentos (as
// três tarefas do kit de antes e, no de agora, a lista dos documentos fiscais)
const RX_FATURAMENTO_SAIDA = /\bfaturamento dos ultimos 12 meses\b|\bentradas dos ultimos 12 meses\b|\bparcelamentos (existentes|ativos)\b|\bdocumentos e acessos fiscais\b/;

// "t.transicao_tipo" (entrada, saida, cnpj_novo, mei_me) vem de quem leu a transição (empresa-da-tarefa.js); sem ele, vale
// como não se sabe
export function atalhosDaTarefa(t, { sem = [] } = {}){
  if (!t) return [];
  const c = ehId(t.cliente_id) ? t.cliente_id : null;
  const n = String(t.clientes?.nome_principal || '').trim();
  const tit = tituloSemEmpresa(t.titulo, n);
  const lista = [];
  const por = (ordem, pos, a) => lista.push({ externo: false, ...a, ordem, pos });

  // o que é da tarefa: o alvará, a admissão, a rescisão, a proposta, o relatório da semana e do mês
  if (ehId(t.alvara_id)) por(ORDEM.dela, 0, { chave: 'alvaras', rotulo: 'Alvará', caminho: 'societario-alvaras.html?a=' + t.alvara_id, titulo: 'Abrir o alvará desta tarefa' });
  if (ehId(t.admissao_id)) por(ORDEM.dela, 0, { chave: 'admissao', rotulo: 'Admissão', caminho: 'dp-admissoes.html?admissao=' + t.admissao_id, titulo: 'Abrir a admissão desta tarefa' });
  if (ehId(t.rescisao_id)) por(ORDEM.dela, 0, { chave: 'rescisao', rotulo: 'Rescisão', caminho: 'dp-rescisoes.html?rescisao=' + t.rescisao_id, titulo: 'Abrir a rescisão desta tarefa' });
  if (ehId(t.proposta_id)) por(ORDEM.dela, 0, { chave: 'precificacao', rotulo: 'Proposta', caminho: 'comercial-precificacao.html?proposta=' + t.proposta_id, titulo: 'Abrir a proposta desta tarefa' });
  if (t.origem === 'previsao') por(ORDEM.dela, 0, { chave: 'previsao', rotulo: TELAS.previsao, caminho: 'relatorios-vivos.html#previsao', titulo: 'Abrir a Previsão do mês nos Relatórios Vivos' });
  if (t.origem === 'fechamento') por(ORDEM.dela, 0, { chave: 'fechamento', rotulo: TELAS.fechamento, caminho: 'relatorios-vivos.html#fechamento' + (mesDaTarefa(t) ? '-' + mesDaTarefa(t) : ''), titulo: 'Abrir o Fechamento do mês nos Relatórios Vivos' });
  if (t.origem === 'faturamento') por(ORDEM.dela, 0, { chave: 'faturaveis', rotulo: TELAS.faturaveis, caminho: 'financeiro-faturaveis.html', titulo: 'Abrir os Faturáveis' });
  if (t.origem === 'reuniao') por(ORDEM.dela, 0, { chave: 'reunioes', rotulo: TELAS.reunioes, caminho: 'comercial-reunioes.html', titulo: 'Abrir as Reuniões' });

  linksDaDescricao(t.descricao).forEach((a, i) => por(ORDEM.descricao, i, a));

  // as guias da obrigação: a central dela em Obrigações fiscais (a guia do mês, o envio pelo WhatsApp), no mês da tarefa
  if (ehId(t.obrigacao_id) && c) {
    por(ORDEM.guias, 0, { chave: 'guias', rotulo: TELAS.guias,
      caminho: 'fiscal-obrigacoes.html' + consulta({ obrigacao: t.obrigacao_id, cliente: c, mes: mesDaTarefa(t), guias: '1' }),
      titulo: 'As guias desta obrigação' + (n ? ' de ' + n : '') + (mesDaTarefa(t) ? ' no mês ' + mesBR(mesDaTarefa(t)) : '') + ' (arquivar e enviar)' });
  }
  const drive = driveDaDescricao(t.descricao);
  if (drive) por(ORDEM.drive, 0, drive);

  // o "Faturar: <serviço>" fala do serviço a cobrar, não de uma tela ("Faturar: recálculo da retenção")
  for (const r of (t.origem === 'faturamento' ? [] : REGRAS)) {
    const m = r.re.exec(tit);
    if (!m || (r.empresa && !c) || (r.semEmpresa && c) || (r.foraDaTransicao && t.transicao_id)) continue;
    por(r.forte ? ORDEM.nomeia : ORDEM.sugere, m.index, { chave: r.chave, rotulo: TELAS[r.chave], caminho: r.caminho(t, c, tit), titulo: r.titulo(n, t, c, tit) });
  }
  if (ehId(t.transicao_id)) {
    // "Solicitação de documentos ao cliente", "Pedir os documentos do escritório anterior": a janela da transição com o
    // card e a mensagem prontos, que só a da entrada tem (o tipo que não se sabe vai também: sem a janela, abre a transição)
    const pede = !t.transicao_tipo || t.transicao_tipo === 'entrada' ? RX_PEDIR_DOCUMENTOS.exec(tit) : null;
    const leva = t.transicao_tipo === 'saida' ? RX_FATURAMENTO_SAIDA.exec(tit) : null;
    if (leva) por(ORDEM.nomeia, leva.index, { chave: 'faturamento', rotulo: TELAS.faturamento, caminho: 'comercial-transicao.html' + consulta({ transicao: t.transicao_id, faturamento: '1' }), titulo: 'O faturamento, as entradas e os parcelamentos dos 12 meses, num papel só, na transição' });
    else if (pede) por(ORDEM.nomeia, pede.index, { chave: 'pedido', rotulo: TELAS.pedido, caminho: 'comercial-transicao.html' + consulta({ transicao: t.transicao_id, pedir: '1' }), titulo: 'Pedir os documentos ao cliente, na transição (o card e a mensagem prontos)' });
    else por(ORDEM.transicao, 0, { chave: 'transicao', rotulo: TELAS.transicao, caminho: 'comercial-transicao.html?transicao=' + t.transicao_id, titulo: 'Abrir a transição desta tarefa' });
  }

  lista.sort((a, b) => a.ordem - b.ordem || a.pos - b.pos);
  const vistas = new Set(sem), out = [];
  for (const a of lista) {
    if (vistas.has(a.chave)) continue;
    vistas.add(a.chave);
    const { ordem, pos, ...resto } = a;
    out.push(resto);
  }
  return out;
}

// os atalhos que todas as tarefas de um grupo têm iguais (o mesmo endereço): no grupo, eles vão uma vez só, em cima
export function atalhosEmComum(listas){
  if (!listas.length) return [];
  const [primeira, ...outras] = listas;
  return primeira.filter(a => outras.every(l => l.some(b => b.caminho === a.caminho)));
}
export const semOsComuns = (lista, comuns) => lista.filter(a => !comuns.some(b => b.caminho === a.caminho));

export function hrefDoAtalho(a, raiz = RAIZ){
  return a.externo ? a.caminho : raiz + a.caminho;
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SETA = '<svg class="tf-seta" viewBox="0 0 24 24" width="10" height="10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg>';

// os atalhos em HTML: até "max", com o "rotulo" na frente ("Ir para"); o link de fora (o Drive) abre numa aba nova
export function htmlDosAtalhos(lista, { max = Infinity, raiz = RAIZ, rotulo = '' } = {}){
  const vis = (lista || []).slice(0, max);
  if (!vis.length) return '';
  return '<span class="tf-atalhos">' + (rotulo ? '<span class="tf-atalhos-t">' + esc(rotulo) + '</span>' : '')
    + vis.map(a => '<a class="tf-atalho" href="' + esc(hrefDoAtalho(a, raiz)) + '" title="' + esc(a.titulo) + '" aria-label="' + esc(a.titulo) + '" draggable="false"'
      + (a.externo ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + esc(a.rotulo) + SETA + '</a>').join('') + '</span>';
}
