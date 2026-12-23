// Os atalhos da tarefa (assets/js/atalhos-tarefa.js, 21/12/2026): o que a tarefa tem ligado (o alvará, a admissão, a
// proposta, a obrigação, a transição), os links da descrição (uma tela do sistema, o documento do Drive) e as palavras do
// título viram as telas do sistema, já na empresa e no mês da tarefa. Os dados são inventados.
// Rodar com: node tests/atalhos-tarefa.test.mjs
import { atalhosDaTarefa, atalhosEmComum, semOsComuns, htmlDosAtalhos, hrefDoAtalho, linksDaDescricao, driveDaDescricao,
  normalizar, mesFiscal, mesDaTarefa, tituloSemEmpresa, TELAS, RAIZ, TELAS_NA_EMPRESA, telaNaEmpresa, telasDaEmpresa } from '../assets/js/atalhos-tarefa.js';
import { PAINEIS } from '../assets/js/modulos.js';
import { existsSync } from 'node:fs';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const ID = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const EMP = ID(1), OBR = ID(2), ALV = ID(3), TRA = ID(4), PROP = ID(5), ADM = ID(6), CONS = ID(7);
const chaves = l => l.map(a => a.chave).join(',');
const caminho = (l, chave) => (l.find(a => a.chave === chave) || {}).caminho;
const tarefa = o => ({ titulo: '', descricao: '', setor: 'geral', cliente_id: EMP, clientes: { nome_principal: 'EMPRESA EXEMPLO LTDA' }, ...o });

console.log('O exemplo do Samuel (a saída na Carteira):');
{
  const l = atalhosDaTarefa(tarefa({ titulo: 'Encerrar cobrança no Conta Azul e registrar saída na Carteira — EMPRESA EXEMPLO LTDA', setor: 'financeiro', origem: 'processo' }));
  chk('a Carteira primeiro (o título a nomeia), depois os Boletos (a cobrança)', chaves(l) === 'carteira,boletos', chaves(l));
  chk('a Carteira já na empresa e com a janela da saída', caminho(l, 'carteira') === 'comercial-carteira.html?cliente=' + EMP + '&saida=1', caminho(l, 'carteira'));
  chk('os Boletos já na empresa', caminho(l, 'boletos') === 'financeiro-boletos.html?empresa=' + EMP, caminho(l, 'boletos'));
  chk('o título diz o que o atalho faz, com a empresa', l[0].titulo === 'Registrar a saída de EMPRESA EXEMPLO LTDA na Carteira de clientes', l[0].titulo);
  const s = atalhosDaTarefa(tarefa({ titulo: 'Conferir a carteira' }));
  chk('sem falar da saída, a Carteira só na empresa', caminho(s, 'carteira') === 'comercial-carteira.html?cliente=' + EMP, caminho(s, 'carteira'));
  const sem = atalhosDaTarefa({ titulo: 'Revisar a carteira' });
  chk('sem empresa, a Carteira inteira', caminho(sem, 'carteira') === 'comercial-carteira.html' && sem[0].titulo === 'Abrir a Carteira de clientes', sem);
}

console.log('As obrigações fiscais (a tarefa do mês):');
{
  const base = { obrigacao_id: OBR, origem: 'recorrente', setor: 'fiscal', competencia: '2026-12', competencia_fiscal: '11/2026' };
  let l = atalhosDaTarefa(tarefa({ ...base, titulo: 'SEDIF/DESTDA - SIMPLES NACIONAL' }));
  chk('a SEDIF/DeSTDA no mês da competência (11/2026), depois as guias', chaves(l) === 'destda,guias', chaves(l));
  chk('a conferência abre no mês das notas', caminho(l, 'destda') === 'fiscal-destda.html?mes=2026-11', caminho(l, 'destda'));
  chk('as guias: a obrigação, a empresa e o mês da tarefa (o da Agenda), com a janela aberta',
    caminho(l, 'guias') === 'fiscal-obrigacoes.html?obrigacao=' + OBR + '&cliente=' + EMP + '&mes=2026-12&guias=1', caminho(l, 'guias'));
  l = atalhosDaTarefa(tarefa({ ...base, titulo: 'SITUAÇÃO FISCAL - FEDERAL' }));
  chk('a situação fiscal federal leva à Receita da empresa, às guias e, por último, às Regularizações (de onde se abre o caso)', chaves(l) === 'receita,guias,regularizacao'
    && caminho(l, 'receita') === 'integracao-receita.html?empresa=' + EMP && caminho(l, 'regularizacao') === 'fiscal-regularizacao.html?cliente=' + EMP, l);
  l = atalhosDaTarefa(tarefa({ ...base, titulo: 'SITUAÇÃO FISCAL - ESTADUAL' }));
  chk('a estadual não (a ponte não lê): só as guias', chaves(l) === 'guias', chaves(l));
  l = atalhosDaTarefa(tarefa({ ...base, titulo: 'EMISSÃO DA GUIA DE PARCELAMENTO - SIMPLES NACIONAL' }));
  chk('a guia do parcelamento é a central da obrigação, não as Regularizações', chaves(l) === 'guias', chaves(l));
  l = atalhosDaTarefa(tarefa({ titulo: 'ADESÃO DE PARCELAMENTOS', setor: 'fiscal' }));
  chk('a adesão de parcelamentos: as Regularizações da empresa', chaves(l) === 'regularizacao' && caminho(l, 'regularizacao') === 'fiscal-regularizacao.html?cliente=' + EMP, l);
  chk('a dívida ativa também; a autorregularização e o débito próprio da GIA, não',
    chaves(atalhosDaTarefa(tarefa({ titulo: 'Ver a dívida ativa', setor: 'fiscal' }))) === 'regularizacao'
    && !chaves(atalhosDaTarefa(tarefa({ titulo: 'Autorregularização do ICMS do Simples', setor: 'geral' }))).includes('regularizacao')
    && !chaves(atalhosDaTarefa(tarefa({ ...base, titulo: 'GIA - DÉBITO PRÓPRIO, ICMS ST E CRÉDITOS' }))).includes('regularizacao'));
  l = atalhosDaTarefa(tarefa({ ...base, titulo: 'PGDAS' }));
  chk('o PGDAS também leva à Receita', chaves(l) === 'receita,guias', chaves(l));
  l = atalhosDaTarefa(tarefa({ ...base, titulo: 'EFD REINF - MENSAL' }));
  chk('a EFD-Reinf: as guias, depois as NFS-e tomadas do mês (as retenções)', chaves(l) === 'guias,nfseTomadas'
    && caminho(l, 'nfseTomadas') === 'fiscal-nfse-tomadas.html?empresa=' + EMP + '&competencia=2026-11', l);
  l = atalhosDaTarefa(tarefa({ ...base, titulo: 'DEISS - IGREJINHA' }));
  chk('a DEISS: as NFS-e tomadas', chaves(l) === 'guias,nfseTomadas', chaves(l));
  l = atalhosDaTarefa(tarefa({ ...base, titulo: 'NFS-E EMPRESA EXEMPLO LTDA', competencia_fiscal: '12/2026' }));
  chk('a "NFS-E <empresa>": as prestadas do mês', chaves(l) === 'nfsePrestadas,guias' && caminho(l, 'nfsePrestadas') === 'fiscal-nfse-prestadas.html?empresa=' + EMP + '&competencia=2026-12', l);
  l = atalhosDaTarefa(tarefa({ ...base, titulo: 'Conferir as NFS-e tomadas' }));
  chk('"NFS-e tomadas" no título: as tomadas, não as prestadas', chaves(l) === 'nfseTomadas,guias', chaves(l));
  l = atalhosDaTarefa(tarefa({ titulo: 'Notas fiscais da Reforma (NF-e 1.60 em 14/12 e NFS-e da NT 009): o que muda' }));
  chk('a NFS-e no meio de um assunto não é a tela das prestadas', !l.length, l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Emitir NFS-e do mês' }));
  chk('"emitir NFS-e": as prestadas', chaves(l) === 'nfsePrestadas', l);
  l = atalhosDaTarefa(tarefa({ ...base, titulo: 'MIT' }));
  chk('a obrigação sem tela própria: só as guias', chaves(l) === 'guias', chaves(l));
  l = atalhosDaTarefa(tarefa({ ...base, cliente_id: null, clientes: null, titulo: 'MIT' }));
  chk('sem empresa, sem as guias', !l.length, l);
  l = atalhosDaTarefa(tarefa({ ...base, competencia: null, titulo: 'GIA' }));
  chk('sem o mês da tarefa, as guias sem o mês', caminho(l, 'guias') === 'fiscal-obrigacoes.html?obrigacao=' + OBR + '&cliente=' + EMP + '&guias=1', l);
  l = atalhosDaTarefa(tarefa({ ...base, titulo: 'EMISSÃO DA GUIA DE PARCELAMENTOS - ECAC' }));
  chk('o e-CAC: a Receita', chaves(l) === 'receita,guias', chaves(l));
}

console.log('O DP, o contábil, o financeiro:');
{
  let l = atalhosDaTarefa(tarefa({ titulo: '13° SALÁRIO 2° PARCELA E INSS (DEZEMBRO)', setor: 'dp', origem: 'recorrente' }));
  chk('o 13º (com o "°") abre o 13º salário da empresa', chaves(l) === 'decimo' && caminho(l, 'decimo') === 'dp-decimo-terceiro.html?empresa=' + EMP, l);
  l = atalhosDaTarefa(tarefa({ titulo: 'eSocial: anotar os eventos recusados por CPF de dependente (folha de novembro e 13º)', setor: 'dp' }));
  chk('o "13º" sozinho no meio do texto não é o 13º salário', !l.some(a => a.chave === 'decimo'), l);
  l = atalhosDaTarefa(tarefa({ titulo: 'FÉRIAS DE FIM DE ANO (DEZEMBRO)', setor: 'dp' }));
  chk('as férias', chaves(l) === 'ferias' && caminho(l, 'ferias') === 'dp-ferias.html?empresa=' + EMP, l);
  l = atalhosDaTarefa(tarefa({ titulo: 'CÁLCULO PRÓ LABORE, ENVIO ESOCIAL E EMISSÃO GUIA', setor: 'dp', origem: 'recorrente' }));
  chk('o pró-labore não ganha atalho (o trabalho é no Domínio, e a Agenda já diz se está calculado)', !l.length, l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Rever a escala 6x1 com a empresa', setor: 'dp' }));
  chk('a escala', chaves(l) === 'escala' && caminho(l, 'escala') === 'dp-jornada.html?empresa=' + EMP, l);
  l = atalhosDaTarefa(tarefa({ titulo: 'EMISSÃO DE EXTRATOS SICOOB', setor: 'contabil' }));
  chk('os extratos: o Controle das contabilidades da empresa', chaves(l) === 'contabil' && caminho(l, 'contabil') === 'contabil-controle.html?empresa=' + EMP, l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Extrato mensal da folha (desde a abertura, ou dos últimos 5 anos, até o mês de fechamento)', setor: 'dp' }));
  chk('o extrato da folha (do DP) não é o extrato da contabilidade', !l.some(a => a.chave === 'contabil'), l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Opção tributária (SN / LP / LR)', setor: 'fiscal' }));
  chk('a opção tributária: o Comparativo da empresa', chaves(l) === 'comparativo' && caminho(l, 'comparativo') === 'fiscal-comparativo.html?cliente=' + EMP, l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Balanço de encerramento e apuração final', setor: 'contabil' }));
  chk('o balanço: a contabilidade', chaves(l) === 'contabil', chaves(l));
  l = atalhosDaTarefa(tarefa({ titulo: 'Alterar a razão social', setor: 'societario' }));
  chk('a "razão social" não é o razão da contabilidade', !l.some(a => a.chave === 'contabil'), l);
  l = atalhosDaTarefa(tarefa({ titulo: 'GUIAS IRPF', setor: 'contabil' }));
  chk('o IRPF', chaves(l) === 'irpf' && caminho(l, 'irpf') === 'irpf.html', l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Cópia do IRPF do(s) sócio(s)', setor: 'contabil' }));
  chk('a cópia do IRPF do sócio (um documento a receber) não leva ao IRPF', !l.some(a => a.chave === 'irpf'), l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Emissão Boletos Consultorias', setor: 'financeiro', competencia: '2027-01', competencia_fiscal: '12/2026' }));
  chk('os boletos: na competência de dezembro (a que se gera em janeiro) e na empresa', chaves(l) === 'boletos,consultoria'
    && caminho(l, 'boletos') === 'financeiro-boletos.html?competencia=2026-12&empresa=' + EMP, l);
}

console.log('O que a tarefa tem ligado:');
{
  let l = atalhosDaTarefa(tarefa({ titulo: 'Renovar alvará: Localização — EMPRESA EXEMPLO LTDA', alvara_id: ALV, origem: 'alvara', setor: 'societario',
    descricao: 'Vencimento: 10/07/2027.\nDocumento: https://drive.google.com/file/d/AbC_123-x/view?usp=sharing.' }));
  chk('o alvará da tarefa (não a lista) e o documento do Drive', chaves(l) === 'alvaras,drive' && caminho(l, 'alvaras') === 'societario-alvaras.html?a=' + ALV && l[0].rotulo === 'Alvará', l);
  const d = l.find(a => a.chave === 'drive');
  chk('o Drive: o endereço sem o ponto final, numa aba nova, com o rótulo "Documento"', d.caminho === 'https://drive.google.com/file/d/AbC_123-x/view?usp=sharing' && d.externo && d.rotulo === 'Documento', d);
  l = atalhosDaTarefa(tarefa({ titulo: 'Registrar a admissão', admissao_id: ADM }));
  chk('a admissão', caminho(l, 'admissao') === 'dp-admissoes.html?admissao=' + ADM, l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Calcular a rescisão', rescisao_id: ID(8) }));
  chk('a rescisão', caminho(l, 'rescisao') === 'dp-rescisoes.html?rescisao=' + ID(8), l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Apresentar a proposta e o reajuste', proposta_id: PROP }));
  chk('a proposta (e não a Carteira da Precificação)', chaves(l) === 'precificacao' && caminho(l, 'precificacao') === 'comercial-precificacao.html?proposta=' + PROP && l[0].rotulo === 'Proposta', l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Vínculos das obrigações fiscais no sistema', transicao_id: TRA, origem: 'transicao', setor: 'fiscal' }));
  chk('a transição vem por último', chaves(l) === 'obrigacoes,transicao' && caminho(l, 'transicao') === 'comercial-transicao.html?transicao=' + TRA
    && caminho(l, 'obrigacoes') === 'fiscal-obrigacoes.html?cliente=' + EMP, l);
  l = atalhosDaTarefa({ titulo: 'Revisar e mandar a previsão de dezembro no grupo (semana de 14/12 a 20/12)', origem: 'previsao', competencia: '2026-12' });
  chk('a previsão da semana', chaves(l) === 'previsao' && caminho(l, 'previsao') === 'relatorios-vivos.html#previsao', l);
  l = atalhosDaTarefa({ titulo: 'Revisar e mandar o fechamento de novembro no grupo', origem: 'fechamento', competencia: '2026-11' });
  chk('o fechamento do mês', caminho(l, 'fechamento') === 'relatorios-vivos.html#fechamento-2026-11', l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Faturar: Abertura de filial', origem: 'faturamento' }));
  chk('o faturável', chaves(l) === 'faturaveis', chaves(l));
  l = atalhosDaTarefa(tarefa({ titulo: 'Faturar: 1 recálculo da retenção', origem: 'faturamento' }));
  chk('o "Faturar: <serviço>" não lê o serviço como tela', chaves(l) === 'faturaveis', chaves(l));
  l = atalhosDaTarefa(tarefa({ titulo: 'Reunião 14h00 — EMPRESA EXEMPLO LTDA', origem: 'reuniao' }));
  chk('a reunião', chaves(l) === 'reunioes', chaves(l));
}

console.log('Os documentos do escritório com o cliente (o distrato, o kit e o pedido dos documentos):');
{
  const ir = o => atalhosDaTarefa(tarefa(o));
  for (const titulo of ['Distrato de prestação de serviços', 'Distrato e Contrato', 'Distrato: gerar na ficha da empresa (📄 Gerar distrato) e colher as assinaturas']) {
    const l = ir({ titulo, setor: 'comercial', origem: 'transicao', transicao_id: TRA });
    chk('"' + titulo.slice(0, 34) + '": a janela do distrato na ficha da empresa, sem a ficha à parte', chaves(l) === 'distrato,transicao'
      && caminho(l, 'distrato') === 'clientes/editar.html?id=' + EMP + '&distrato=1' && l[0].titulo === 'Gerar o distrato de EMPRESA EXEMPLO LTDA', l);
  }
  for (const titulo of ['Contrato de prest. de serviço + carta de responsabilidade + autorização de logotipo', 'Contrato de prestação de serviços',
    'Kit de boas-vindas: gerar na ficha da empresa e colher as assinaturas', 'Autorização de logomarca']) {
    const l = ir({ titulo, setor: 'comercial' });
    chk('"' + titulo.slice(0, 34) + '": a janela do kit na ficha da empresa', chaves(l) === 'kit' && caminho(l, 'kit') === 'clientes/editar.html?id=' + EMP + '&kit=1'
      && l[0].titulo === 'Gerar o kit de boas-vindas de EMPRESA EXEMPLO LTDA (o contrato, a carta e a autorização da logomarca)', l);
  }
  let l = ir({ titulo: 'Distrato e contrato de prestação de serviços' });
  chk('os dois no mesmo título: os dois, na ordem em que ele fala', chaves(l) === 'distrato,kit', chaves(l));
  for (const titulo of ['Distrato social', 'Registrar o distrato social na Junta', 'Distrato da sociedade e a baixa']) {
    const x = ir({ titulo, setor: 'societario' });
    chk('"' + titulo + '" é o documento da Junta: nunca a janela do distrato do escritório', !x.some(a => a.chave === 'distrato'), x);
  }
  chk('o distrato social mora na ficha', chaves(ir({ titulo: 'Distrato social', setor: 'societario' })) === 'ficha');
  chk('os outros contratos não são o kit', ['Contrato de Aluguel', 'Contrato de Exp. - 45 dias', 'Contrato PJ x PJ', 'Contratos sociais', 'Contrato social consolidado e as alterações',
    'Enviar prorrogação de contrato', 'Estudo Contrato', 'Impressão de 17 páginas de contrato', 'Verificação contratos de empréstimo']
    .every(titulo => !ir({ titulo }).some(a => ['kit', 'distrato'].includes(a.chave))));
  const semEmp = atalhosDaTarefa({ titulo: 'Distrato e contrato de prestação de serviços' });
  chk('sem a empresa, nem o distrato nem o kit (a janela é da ficha)', !semEmp.length, semEmp);

  // o pedido dos documentos: a janela da transição da entrada, no lugar do atalho da transição
  const pedido = 'comercial-transicao.html?transicao=' + TRA + '&pedir=1';
  for (const titulo of ['Solicitação de documentos ao cliente', 'Pedir os documentos do escritório anterior (📨 Pedir documentos, na transição)']) {
    const x = ir({ titulo, setor: 'societario', origem: 'transicao', transicao_id: TRA, transicao_tipo: 'entrada' });
    chk('"' + titulo.slice(0, 34) + '": a janela do pedido, na transição, no lugar do atalho dela', chaves(x) === 'pedido' && caminho(x, 'pedido') === pedido && x[0].rotulo === 'Pedir documentos', x);
  }
  const t = { titulo: 'Solicitação de documentos ao cliente', origem: 'transicao', transicao_id: TRA };
  chk('sem saber o tipo da transição, também (a que não tem a janela só abre a transição)', chaves(ir(t)) === 'pedido');
  chk('sem a empresa, igual: o pedido é da transição', chaves(atalhosDaTarefa(t)) === 'pedido' && caminho(atalhosDaTarefa(t), 'pedido') === pedido);
  chk('na saída, no CNPJ novo e no MEI virando ME (sem a janela do pedido), a transição', ['saida', 'cnpj_novo', 'mei_me']
    .every(transicao_tipo => chaves(ir({ ...t, transicao_tipo })) === 'transicao'));
  chk('sem a transição, nada', !ir({ titulo: t.titulo }).length);
  chk('as outras tarefas que falam de documentos seguem com a transição', ['Solicitação de documentos ao Pólo', 'Análise dos documentos contábeis recebidos', 'Documentos da transformação (contrato social e CNPJ)']
    .every(titulo => !ir({ ...t, titulo, transicao_tipo: 'entrada' }).some(a => a.chave === 'pedido')));
  chk('na própria Transição, que tira os dois, nada', !atalhosDaTarefa(tarefa({ ...t, transicao_tipo: 'entrada' }), { sem: ['transicao', 'pedido'] }).length);

  // o faturamento dos 12 meses (23/12/2026): na saída, a janela da transição, com as entradas e os parcelamentos
  const papel = 'comercial-transicao.html?transicao=' + TRA + '&faturamento=1', daSaida = titulo => ({ titulo, setor: 'fiscal', origem: 'transicao', transicao_id: TRA, transicao_tipo: 'saida' });
  for (const titulo of ['Faturamento dos últimos 12 meses — enviar', 'Relatório mensal totalizador das entradas dos últimos 12 meses — enviar', 'Recibos ou lista de parcelamentos existentes/ativos — enviar', 'Documentos e acessos fiscais pro novo escritório']) {
    const x = ir(daSaida(titulo));
    chk('"' + titulo.slice(0, 34) + '", na saída: o papel dos 12 meses, na transição, no lugar do atalho dela', chaves(x) === 'faturamento' && caminho(x, 'faturamento') === papel && x[0].rotulo === 'Faturamento 12 meses', x);
    chk('  sem a empresa (a saída de duas empresas), igual', caminho(atalhosDaTarefa(daSaida(titulo)), 'faturamento') === papel);
    chk('  na entrada, no CNPJ novo e sem saber o tipo, o papel não é daqui', ['entrada', 'cnpj_novo', 'mei_me', null].every(transicao_tipo => !ir({ ...daSaida(titulo), transicao_tipo }).some(a => a.chave === 'faturamento')));
  }
  chk('na própria Transição, o atalho do faturamento fica (a tela abre a janela dela)', chaves(atalhosDaTarefa(tarefa(daSaida('Faturamento dos últimos 12 meses — enviar')), { sem: ['transicao', 'pedido'] })) === 'faturamento');
  for (const titulo of ['Declaração de faturamento pro banco', 'Relação de faturamento 2026', 'Faturamento de 12 meses']) {
    const x = ir({ titulo });
    chk('"' + titulo + '", fora da transição: a janela da ficha', caminho(x, 'faturamento') === 'clientes/editar.html?id=' + EMP + '&faturamento=1', x);
    chk('  sem a empresa, nada', !atalhosDaTarefa({ titulo }).some(a => a.chave === 'faturamento'));
  }
}

console.log('Os links da descrição:');
{
  const l = atalhosDaTarefa(tarefa({ titulo: 'Consultoria Exemplo: montar a sessão de 07/12', origem: 'consultoria', setor: 'comercial',
    descricao: 'As sessões ficam em Comercial › Consultorias (comercial-consultorias.html?c=' + CONS + ').' }));
  chk('a consultoria pelo link da descrição (com o ?c=), sem repetir a tela', chaves(l) === 'consultoria' && caminho(l, 'consultoria') === 'comercial-consultorias.html?c=' + CONS, l);
  let ls = linksDaDescricao('Veja https://macedo-reis-contabilidade.github.io/macedo-reis-dashboards/clientes/editar.html?id=' + EMP + ' e o relatorios-vivos.html#fechamento-2026-11.');
  chk('o endereço inteiro do site e o hash', ls.length === 2 && ls[0].caminho === 'clientes/editar.html?id=' + EMP && ls[0].chave === 'ficha'
    && ls[1].caminho === 'relatorios-vivos.html#fechamento-2026-11' && ls[1].chave === 'fechamento', ls);
  ls = linksDaDescricao('O manual: https://exemplo.com.br/ajuda/index.html e https://outro.site/dp-ferias.html');
  chk('a página de outro site não é tela do sistema', !ls.length, ls);
  ls = linksDaDescricao('Abra a agenda.html?tarefa=' + ID(9) + ' e a pagina-que-nao-existe.html');
  chk('a Agenda e a página que o sistema não tem ficam de fora', !ls.length, ls);
  ls = linksDaDescricao('Ver fiscal-tarefas.html?aba=recorrentes.');
  chk('a tela de um painel ganha o nome do card; o ponto do fim sai', ls.length === 1 && ls[0].rotulo === 'Tarefas' && ls[0].caminho === 'fiscal-tarefas.html?aba=recorrentes', ls);
  ls = linksDaDescricao('<img src=x onerror=alert(1)>.html "dp-ferias.html?x=1"><script>');
  chk('só o nome de página e os caracteres do endereço passam', ls.every(a => !/[<>"' ]/.test(a.caminho)), ls);
  chk('o Drive: só drive.google.com e docs.google.com, em https',
    !driveDaDescricao('http://drive.google.com/file/d/x/view') && !driveDaDescricao('https://drive.google.com.mal.com/x')
    && driveDaDescricao('https://docs.google.com/spreadsheets/d/x/edit').rotulo === 'Documento'
    && driveDaDescricao('pasta: https://drive.google.com/drive/folders/AbC').rotulo === 'Pasta'
    && !driveDaDescricao('https://dropbox.com/x'));
  const mal = driveDaDescricao('https://drive.google.com/file/d/x"onmouseover="alert(1)/view');
  chk('o Drive para nas aspas', mal && !mal.caminho.includes('"'), mal);
}

console.log('O título e a empresa:');
{
  let l = atalhosDaTarefa(tarefa({ titulo: 'Atualização Domínio — SOLAR DOMÍNIO LTDA', clientes: { nome_principal: 'SOLAR DOMÍNIO LTDA' } }));
  chk('o nome da empresa sai do título antes das regras (e o "Domínio" da tarefa fica)', chaves(l) === 'dominio', l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Ligar pra CARTEIRA FRIOS LTDA', clientes: { nome_principal: 'CARTEIRA FRIOS LTDA' } }));
  chk('a empresa com "carteira" e "frios" no nome não vira a Carteira nem os frios', !l.length, l);
  chk('o nome curto (menos de 4 letras) não é tirado', tituloSemEmpresa('Ver o EG', 'EG') === 'ver o eg');
  l = atalhosDaTarefa(tarefa({ titulo: 'Inativar cliente no Domínio e sistemas', origem: 'processo' }));
  chk('"Inativar cliente no Domínio": o Domínio (nomeado), depois a ficha', chaves(l) === 'dominio,ficha' && caminho(l, 'ficha') === 'clientes/editar.html?id=' + EMP, l);
  l = atalhosDaTarefa({ titulo: 'Contratos sociais', origem: 'transicao', transicao_id: TRA });
  chk('a ficha só com a empresa', chaves(l) === 'transicao', l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Baixar alvará e inscrição municipal' }));
  chk('o alvará e a inscrição: os Alvarás da empresa e a ficha', chaves(l) === 'alvaras,ficha' && caminho(l, 'alvaras') === 'societario-alvaras.html?empresa=' + EMP, l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Certificado Digital (A1)' }));
  chk('o certificado', chaves(l) === 'certificados' && caminho(l, 'certificados') === 'societario-certificados.html?empresa=' + EMP, l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Procuração', origem: 'transicao' }));
  chk('a procuração: a Receita (a procuração do e-CAC)', chaves(l) === 'receita', l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Vínculo das rotinas contábeis no sistema', setor: 'contabil' }));
  chk('as rotinas contábeis: as recorrentes do Contábil', caminho(l, 'recorrentes') === 'contabil-tarefas.html?aba=recorrentes', l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Encerrar obrigações de DP', setor: 'clientes' }));
  chk('as obrigações de DP: as recorrentes do DP', caminho(l, 'recorrentes') === 'dp-tarefas.html?aba=recorrentes', l);
  l = atalhosDaTarefa(tarefa({ titulo: 'Faturamento dos últimos 12 meses — enviar' }));
  chk('"faturamento" não é "faturar": o papel dos 12 meses, na ficha, e nunca os Faturáveis', chaves(l) === 'faturamento' && caminho(l, 'faturamento') === 'clientes/editar.html?id=' + EMP + '&faturamento=1', l);
  chk('o título vazio e a tarefa nula', !atalhosDaTarefa(tarefa({ titulo: '' })).length && !atalhosDaTarefa(null).length);
  l = atalhosDaTarefa(tarefa({ titulo: 'Ligar pro cliente', cliente_id: 'nao-e-id' }));
  chk('o id que não é id não entra em endereço nenhum', !l.length, l);
}

console.log('O "sem", o grupo e o HTML:');
{
  const t = tarefa({ titulo: 'Inativar cliente no Domínio e sistemas' });
  chk('o "sem" tira a ficha (a janela da tarefa já tem o link dela)', chaves(atalhosDaTarefa(t, { sem: ['ficha'] })) === 'dominio');
  const base = { obrigacao_id: OBR, competencia: '2026-12', competencia_fiscal: '11/2026', titulo: 'SEDIF/DESTDA - SIMPLES NACIONAL' };
  const l1 = atalhosDaTarefa(tarefa({ ...base })), l2 = atalhosDaTarefa(tarefa({ ...base, cliente_id: ID(11) }));
  const comuns = atalhosEmComum([l1, l2]);
  chk('no grupo, a conferência do mês é a mesma pra todas (vai em cima); as guias, cada uma a sua', chaves(comuns) === 'destda'
    && chaves(semOsComuns(l1, comuns)) === 'guias' && chaves(semOsComuns(l2, comuns)) === 'guias');
  chk('mês diferente no grupo: nada em comum', !atalhosEmComum([l1, atalhosDaTarefa(tarefa({ ...base, competencia_fiscal: '10/2026' }))]).some(a => a.chave === 'destda'));
  chk('o grupo vazio', !atalhosEmComum([]).length);
  const h = htmlDosAtalhos(atalhosDaTarefa(tarefa({ titulo: 'Registrar saída na Carteira', clientes: { nome_principal: 'A & B <x>' } })), { raiz: 'https://site/', rotulo: 'Ir para' });
  chk('o HTML: o link com a raiz, o rótulo na frente, o título e o nome escapados, sem arrastar',
    h.startsWith('<span class="tf-atalhos"><span class="tf-atalhos-t">Ir para</span><a class="tf-atalho" href="https://site/comercial-carteira.html?cliente=' + EMP + '&amp;saida=1"')
    && h.includes('A &amp; B &lt;x&gt;') && !h.includes('<x>') && h.includes('draggable="false"') && !h.includes('target='), h);
  const hd = htmlDosAtalhos([driveDaDescricao('https://drive.google.com/file/d/x/view')], { raiz: 'https://site/' });
  chk('o Drive numa aba nova, com o noopener', hd.includes('href="https://drive.google.com/file/d/x/view"') && hd.includes('target="_blank" rel="noopener noreferrer"'), hd);
  const muitos = atalhosDaTarefa(tarefa({ titulo: 'Inativar cliente no Domínio, na Carteira e nos boletos' }));
  chk('o "max" corta', (htmlDosAtalhos(muitos, { max: 2 }).match(/class="tf-atalho"/g) || []).length === 2 && muitos.length > 2, muitos);
  chk('sem atalho, nada', htmlDosAtalhos([]) === '' && htmlDosAtalhos(null) === '');
  chk('o href: a raiz deste arquivo (dois níveis acima de assets/js)', hrefDoAtalho({ caminho: 'x.html' }) === RAIZ + 'x.html' && RAIZ.endsWith('/') && !RAIZ.includes('assets'));
}

console.log('As telas existem e os meses:');
{
  // toda tela que uma regra pode abrir é um arquivo do site
  const todas = new Set();
  const exemplos = ['Carteira', 'boletos', 'cobrança', 'alvará', 'certificado', 'Domínio', 'PGDAS', 'procuração', 'contabilidade', 'balancete', 'SEDIF',
    'NFS-e tomadas', 'NFS-E X', 'DEISS', 'obrigações fiscais', '13º salário', 'férias', 'escala', 'frios', 'convenção', 'comparativo', 'reforma tributária', 'fator r',
    'IRPF', 'reajuste', 'faturar', 'consultoria', 'reunião', 'rotinas contábeis', 'rotinas de dp', 'rotinas fiscais', 'senha', 'distrato', 'kit de boas-vindas'];
  for (const e of exemplos) atalhosDaTarefa(tarefa({ titulo: e, setor: 'comercial' })).forEach(a => todas.add(a.caminho.split(/[?#]/)[0]));
  const falta = [...todas].filter(p => !existsSync(new URL('../' + p, import.meta.url)));
  chk('todas as ' + todas.size + ' telas das regras existem', !falta.length && todas.size >= 25, falta);
  const telasDosPaineis = Object.values(PAINEIS).flatMap(p => p.modulos.map(m => m[0]));
  chk('os nomes curtos são os das telas', Object.keys(TELAS).length >= 30 && telasDosPaineis.length > 30);
  chk('a competência fiscal vira o mês', mesFiscal({ competencia_fiscal: '11/2026' }) === '2026-11' && mesFiscal({ competencia_fiscal: '13/2026' }) === null && mesFiscal({}) === null);
  chk('o mês da tarefa só no formato', mesDaTarefa({ competencia: '2026-12' }) === '2026-12' && mesDaTarefa({ competencia: '2026-1' }) === null);
  chk('o normalizar: sem acento, o º e o ª', normalizar('13º SALÁRIO, 1ª reunião') === '13o salario, 1a reuniao');
}

console.log('Os MEIs com o endereço do escritório (23/12/2026):');
{
  const l = atalhosDaTarefa({ id: ID(8), titulo: 'Alterações Domicílio Fiscal MEIs', setor: 'clientes', descricao: 'Verificar quais MEIs tem domicílio fiscal com escritório e efetuar alteração de endereço.' });
  chk('a consulta da Receita na lista de clientes, com a tarefa que recebe a lista', chaves(l) === 'enderecoMeis' && l[0].caminho === 'clientes/index.html?endereco=escritorio&tarefa=' + ID(8) && l[0].rotulo === 'MEIs com o endereço daqui', l);
  chk('sem o id da tarefa, só a consulta', caminho(atalhosDaTarefa({ titulo: 'MEIs com o endereço do escritório' }), 'enderecoMeis') === 'clientes/index.html?endereco=escritorio');
  chk('a mudança de endereço de um cliente não é esta consulta', !chaves(atalhosDaTarefa(tarefa({ id: ID(8), titulo: 'Alterar o domicílio fiscal' }))).includes('enderecoMeis'));
}

console.log('As telas que abrem numa empresa (a busca geral):');
{
  // cada tela da lista: o parâmetro é o mesmo que a regra da tarefa usa (o título que a nomeia, com a empresa)
  const pelosTitulos = { 'comercial-carteira.html': 'Carteira', 'financeiro-boletos.html': 'boletos', 'fiscal-obrigacoes.html': 'obrigações fiscais',
    'societario-alvaras.html': 'alvará', 'societario-certificados.html': 'certificado', 'integracao-dominio.html': 'Domínio', 'integracao-receita.html': 'procuração',
    'contabil-controle.html': 'contabilidade', 'fiscal-nfse-tomadas.html': 'NFS-e tomadas', 'fiscal-nfse-prestadas.html': 'NFS-e prestadas',
    'fiscal-comparativo.html': 'comparativo', 'dp-folha.html': 'frios', 'dp-decimo-terceiro.html': '13º salário', 'dp-ferias.html': 'férias', 'dp-jornada.html': 'escala',
    'fiscal-regularizacao.html': 'regularização', 'contabil-dre.html': 'DRE do cliente' };
  chk('as mesmas telas', Object.keys(pelosTitulos).sort().join() === Object.keys(TELAS_NA_EMPRESA).sort().join(), Object.keys(TELAS_NA_EMPRESA));
  for (const [href, tit] of Object.entries(pelosTitulos)) {
    const a = atalhosDaTarefa(tarefa({ titulo: tit, setor: 'comercial' })).find(x => x.caminho.split('?')[0] === href);
    const param = a && (/[?&](cliente|empresa)=/.exec(a.caminho) || [])[1];
    chk(href + ': o parâmetro da regra é o da lista (' + TELAS_NA_EMPRESA[href] + ')', param === TELAS_NA_EMPRESA[href], a && a.caminho);
    chk(href + ': o endereço já na empresa', telaNaEmpresa(href, EMP) === href + '?' + TELAS_NA_EMPRESA[href] + '=' + EMP && existsSync(new URL('../' + href, import.meta.url)));
  }
  chk('a tela que não abre numa empresa e o id que não é um id: nada', telaNaEmpresa('fator-r.html', EMP) === null && telaNaEmpresa('financeiro-boletos.html', 'x') === null && telaNaEmpresa('financeiro-boletos.html', null) === null);
  // o "Abrir em" da ficha: todas as telas, uma vez cada, por setor, com o nome e o endereço já na empresa
  const g = telasDaEmpresa(EMP), todas = g.flatMap(x => x.telas);
  chk('o "Abrir em": as 17 telas, uma vez cada', todas.length === Object.keys(TELAS_NA_EMPRESA).length && new Set(todas.map(t => t.href.split('?')[0])).size === todas.length
    && Object.keys(TELAS_NA_EMPRESA).every(h => todas.some(t => t.href === telaNaEmpresa(h, EMP))), todas.map(t => t.href));
  chk('o "Abrir em": por setor, com o nome do card (a Obrigações diz de quê)', g.map(x => x.grupo).join('|') === 'Comercial e financeiro|Fiscal|Integrações|Contábil|Departamento pessoal|Societário'
    && todas.every(t => t.nome && !t.nome.endsWith('.html')) && todas.some(t => t.nome === 'Obrigações fiscais') && todas.some(t => t.nome === 'Carteira de clientes'), g);
  chk('o "Abrir em" sem o id: nada', telasDaEmpresa(null).length === 0 && telasDaEmpresa('c9').length === 0);
}

if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); }
console.log('\nTudo certo.');
