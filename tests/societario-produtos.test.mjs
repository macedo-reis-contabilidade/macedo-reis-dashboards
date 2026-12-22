// Os produtos do societário pro WhatsApp (assets/js/societario-produtos.js, 24/11/2026): a transformação do MEI em ME e
// a abertura de empresa (a constituição de CNPJ). A validade do orçamento (o último dia útil do mês seguinte, pelos
// feriados de rescisao-datas.js), a data por extenso, os valores (os de sempre vêm das linhas do banco, a aba Parâmetros da
// Precificação, cada produto no grupo dele, nunca do código: o repositório é público; o a prazo é a entrada mais a
// parcela, o à vista não passa dele), o que vai pra imagem do orçamento, a mensagem do WhatsApp, o nome dos arquivos e o
// texto da apresentação (sem valor nenhum: serve pra qualquer cliente e pro anúncio). A abertura tem a mesma
// documentação, os mesmos prazos e os mesmos primeiros passos da transformação, sem o desenquadramento (o pedido do
// Samuel). A alteração de empresa (26/11/2026): o que muda decide as etapas, a documentação, o começo dos prazos, o
// que vai no orçamento e o link do formulário (produtoDaSelecao, linkDoFormulario); na empresa que não é cliente do
// escritório (30/11/2026), a documentação e o link levam também os dados de hoje, e o que muda não mexe. A extinção de
// empresa (02/12/2026): as etapas do encerramento, a documentação curta, sem formulário do cliente, e o que não está
// incluso dela (os débitos em aberto). E a base comum das imagens
// (assets/js/imagens-whats.js), que os planos do MEI também usam.
// Os valores daqui são inventados.
// Rodar com: node tests/societario-produtos.test.mjs
import { readFileSync } from 'node:fs';
import { PRODUTOS, produtoDe, SUBTITULO, PRIMEIROS, DOCUMENTOS, CHAVES, DIAS_DA_PARCELA, PAGAMENTO, NOTA_PRAZOS, NAO_INCLUSO,
  NOTA_NAO_INCLUSO, totalDeDias, emPalavras, hojeEmBrasilia, validadeDoOrcamento, porExtenso, lerValor, valoresDosParametros,
  conferirValores, dadosDoOrcamento, mensagemDoProduto, nomeDoArquivo, resumoDosValores, linkDoFormulario, produtoDaSelecao, documentosDaSelecao,
  produtoDaExtincao, NAO_INCLUSO_BAIXA, ALTERACOES, ITENS } from '../assets/js/societario-produtos.js';
import { tipoDe } from '../assets/js/empresa-pedido.js';
import { LARGURA, ALTURA_MAX, ESCRITORIO, COR, FONTES } from '../assets/js/imagens-whats.js';
import { ESCRITORIO as ESCRITORIO_PLANOS } from '../assets/js/mei-planos.js';
import { LARGURA as LARGURA_PLANOS, ALTURA_MAX as ALTURA_PLANOS } from '../assets/js/mei-planos-imagem.js';
import { feriado } from '../assets/js/rescisao-datas.js';
import { NIVEIS, colunasDaDocumentacao, mapaDoProduto } from '../assets/js/societario-produtos-imagem.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const T = PRODUTOS.transformacao, C = PRODUTOS.constituicao, A = PRODUTOS.alteracao, E = PRODUTOS.extincao;

console.log('Os produtos');
chk('quatro: a transformação, a abertura, a alteração e a extinção de empresa, pelo id', igual(Object.keys(PRODUTOS), ['transformacao', 'constituicao', 'alteracao', 'extincao'])
  && produtoDe('constituicao') === C && produtoDe('transformacao') === T && produtoDe('alteracao') === A && produtoDe('extincao') === E
  && produtoDe('nada') === null && produtoDe('toString') === null);
chk('o endereço curto de cada um é o do produto na Vitrine', T.slug === 'transformacao-mei' && C.slug === 'constituicao-cnpj' && A.slug === 'alteracao-empresa'
  && E.slug === 'extincao-empresa');
chk('os títulos', T.titulo === 'Transformação do MEI em ME' && C.titulo === 'Abertura de empresa' && A.titulo === 'Alteração de empresa' && E.titulo === 'Extinção de empresa');
chk('cada um com o grupo dele nos Parâmetros, com as 3 primeiras letras diferentes', T.grupo === 'transformacao_mei' && C.grupo === 'constituicao_cnpj'
  && A.grupo === 'alteracao_empresa' && E.grupo === 'extincao_empresa' && new Set(Object.values(PRODUTOS).map(p => p.grupo.slice(0, 3))).size === 4);

console.log('A abertura: os moldes da transformação, sem o desenquadramento');
chk('a mesma documentação, os mesmos primeiros passos e o mesmo subtítulo',
  C.documentos === DOCUMENTOS && T.documentos === DOCUMENTOS && C.primeiros === PRIMEIROS && T.primeiros === PRIMEIROS && C.subtitulo === SUBTITULO && T.subtitulo === SUBTITULO);
// desde 17/12/2026, a documentação vai na mesma imagem do passo a passo, em todos: o primeiro passo diz que ela está logo abaixo
chk('o envio das informações aponta pra documentação logo abaixo, não pra outra imagem', PRIMEIROS[0].texto === 'A documentação necessária está logo abaixo.'
  && !JSON.stringify(PRODUTOS).includes('próxima imagem'));
chk('as mesmas 4 etapas, com os mesmos prazos e os mesmos títulos', igual(C.etapas.map(e => [e.n, e.titulo, e.dias]), T.etapas.map(e => [e.n, e.titulo, e.dias])));
const textoC = JSON.stringify(C);
chk('nada de desenquadramento nem de MEI na abertura', !/desenquadr/i.test(textoC) && !/\bMEI\b/.test(textoC), textoC.match(/.{0,30}(desenquadr|\bMEI\b).{0,30}/i));
chk('o cadastro na Receita (o DBE) e o CNPJ no registro da Junta', C.etapas[0].itens.includes('Cadastro da empresa na Receita Federal (o DBE)')
  && C.etapas[1].itens.some(i => /emissão do CNPJ/.test(i)));
chk('a opção pelo Simples, quando for o regime escolhido; a Inscrição Estadual, de comércio e indústria',
  C.etapas[1].itens.includes('Opção pelo Simples Nacional, quando for o regime escolhido') && /comércio e indústria/.test(C.etapas[2].itens[0]));
chk('o fim e o começo dos prazos', C.pronto === 'Pronto: a empresa está aberta.' && C.inicio === 'Em até 24 horas depois das informações e do acerto, enviamos a viabilidade à Junta Comercial.');
chk('a transformação segue com o desenquadramento e "passa a ser ME"', T.etapas[0].itens[0] === 'Comunicação do desenquadramento do MEI à Receita Federal'
  && T.pronto === 'Pronto: a empresa passa a ser ME.' && /desenquadramento do MEI/.test(T.inicio));
chk('o rótulo do cliente na janela', T.cliente === 'Cliente (o titular do MEI)' && C.cliente === 'Cliente' && A.cliente === 'Cliente');

console.log('A alteração: o que muda decide as etapas, a documentação e o começo');
const ESCOLHA = { alteracoes: ['fantasia', 'natureza', 'endereco', 'contato'], pedir: ['fantasia', 'endereco', 'area', 'horario', 'contato', 'civil', 'profissao', 'gov'] };
const itensDa = q => q.etapas.map(e => [e.n, e.titulo, e.dias, e.itens]);
chk('só a alteração se escolhe; os outros produtos voltam como são', A.selecionavel === true && produtoDaSelecao(T, ESCOLHA) === T && produtoDaSelecao(C, null) === C && produtoDaSelecao(null, ESCOLHA) === null);
const G = produtoDaSelecao(A, null);
chk('sem nada marcado (a apresentação do anúncio): as 4 etapas, com cada linha dita em geral', igual(itensDa(G), [
  [1, 'Junta Comercial e Receita Federal', 15, ['Envio da viabilidade à Junta Comercial, quando muda o nome, a natureza jurídica, o endereço ou as atividades',
    'Cadastro da alteração na Receita Federal (o DBE)', 'Assinatura da alteração pelo gov.br (o Contrato Social, quando muda a natureza jurídica)']],
  [2, 'Junta Comercial', 5, ['Registro da alteração na Junta Comercial, após a assinatura, com o CNPJ atualizado']],
  [3, 'Receita Estadual (SEFAZ RS)', 2, ['Atualização da Inscrição Estadual (comércio e indústria)']],
  [4, 'Prefeitura Municipal', 2, ['Atualização da inscrição municipal (e do Alvará de Localização, quando muda o endereço)']]]), itensDa(G));
chk('e a documentação de tudo o que a alteração pode pedir, dizendo quando', igual(G.documentos.map(g => [g.grupo, g.itens.length]),
  [['Da empresa, conforme o que muda', 8], ['De cada sócio, quando muda a natureza jurídica ou o quadro de sócios', 5]])
  && G.inicio === A.inicio.geral && G.escopo === '' && /Conforme o que muda/.test(G.docSubtitulo));
const V = produtoDaSelecao(A, ESCOLHA);
chk('o caso: a viabilidade, o DBE e o Contrato Social (muda a natureza jurídica), e o alvará no endereço novo', igual(itensDa(V), [
  [1, 'Junta Comercial e Receita Federal', 15, ['Envio da viabilidade à Junta Comercial', 'Cadastro da alteração na Receita Federal (o DBE)', 'Assinatura do Contrato Social pelo gov.br']],
  [2, 'Junta Comercial', 5, ['Registro da alteração na Junta Comercial, após a assinatura, com o CNPJ atualizado']],
  [3, 'Receita Estadual (SEFAZ RS)', 2, ['Atualização da Inscrição Estadual (comércio e indústria)']],
  [4, 'Prefeitura Municipal', 2, ['Atualização da inscrição municipal e do Alvará de Localização no endereço novo']]]), itensDa(V));
chk('a documentação é só o que se pede (o que o escritório já tem fica fora)', igual(V.documentos.map(g => [g.grupo, g.itens.map(i => i.t)]), [
  ['Da empresa', ['Nome fantasia novo', 'Endereço novo, completo', 'Área total da edificação e área utilizada, no endereço novo', 'Horários e dias de funcionamento',
    'Telefone e e-mail novos']],
  ['De cada sócio', ['Estado civil e, se for casado, o regime de bens e a certidão de casamento', 'Profissão', 'Conta gov.br nível prata ou ouro']]]), V.documentos);
chk('o começo pela viabilidade, o que muda no orçamento e os 24 dias úteis', V.inicio === A.inicio.viabilidade && totalDeDias(V) === 24
  && V.escopo === 'o nome fantasia, a natureza jurídica, o endereço (na mesma cidade) e os contatos (e-mail e telefone)' && /Somente o necessário para esta alteração/.test(V.docSubtitulo));
const SC = produtoDaSelecao(A, { alteracoes: ['contato'] });
chk('só o e-mail e o telefone: sem a viabilidade, a assinatura da alteração e a inscrição municipal, começando pelo DBE',
  igual(SC.etapas[0].itens, ['Cadastro da alteração na Receita Federal (o DBE)', 'Assinatura da alteração pelo gov.br']) && igual(SC.etapas[3].itens, ['Atualização da inscrição municipal'])
  && SC.inicio === A.inicio.dbe && igual(SC.documentos, [{ grupo: 'Da empresa', itens: [{ t: 'Telefone e e-mail novos' }] }]), SC);
chk('outra cidade: a inscrição na prefeitura nova e a baixa na de antes', igual(produtoDaSelecao(A, { alteracoes: ['cidade'] }).etapas[3].itens,
  ['Inscrição na prefeitura da cidade nova (Alvará de Localização) e baixa na prefeitura de antes']));
chk('o escritório que já tem tudo: só confirmar os dados no formulário', igual(produtoDaSelecao(A, { alteracoes: ['contato'], pedir: [] }).documentos,
  [{ grupo: 'Da empresa', itens: [{ t: 'Só confirmar os dados no formulário: o resto o escritório já tem' }] }]) && documentosDaSelecao(null).length === 2);
chk('a lista do que muda e do que se pede é a do formulário (sem o documento do imóvel, desde 26/11/2026; com a empresa e o contrato da que não é cliente, desde 30/11/2026)',
  ALTERACOES.length === 9 && Object.keys(ITENS).length === 15 && !ITENS.imovel && !!ITENS.empresa && !!ITENS.contrato);
// a empresa que não é cliente do escritório: só as atividades mudam, e a documentação pede também os dados de hoje
const FORA = { alteracoes: ['atividades'], cadastro: true };
const F = produtoDaSelecao(A, FORA), SO = produtoDaSelecao(A, { alteracoes: ['atividades'] });
chk('a empresa que não é cliente: a documentação leva os dados de hoje (a empresa, o contrato e cada sócio) e o que muda', igual(F.documentos.map(g => [g.grupo, g.itens.map(i => i.t)]), [
  ['Da empresa', ['Razão social e CNPJ da empresa', 'Contrato social com a última alteração (ou o requerimento de empresário)', 'Descrição de todas as atividades, como vão ficar']],
  ['De cada sócio, ou do titular', ['CNH ou identidade', 'Estado civil e, se for casado, o regime de bens e a certidão de casamento', 'Profissão', 'Endereço completo', 'Conta gov.br nível prata ou ouro']]]), F.documentos);
chk('e o que muda não mexe: as etapas, o começo e o que vai no orçamento são os de quem marcou só as atividades', igual(itensDa(F), itensDa(SO)) && F.escopo === 'as atividades' && SO.escopo === 'as atividades'
  && F.inicio === SO.inicio && F.inicio === A.inicio.viabilidade && igual(SO.documentos, [{ grupo: 'Da empresa', itens: [{ t: 'Descrição de todas as atividades, como vão ficar' }] }]));
chk('o formulário dela leva uns 10 minutos, e a frase da documentação fala dos dados de hoje', F.minutos === 10 && SO.minutos === 5 && /dados atuais da empresa/.test(F.docSubtitulo) && /Somente o necessário para esta alteração/.test(SO.docSubtitulo));
chk('o que o escritório desmarca sai da documentação dela também', igual(produtoDaSelecao(A, { ...FORA, pedir: ['empresa', 'atividades', 'gov'] }).documentos.map(g => [g.grupo, g.itens.length]),
  [['Da empresa', 2], ['De cada sócio, ou do titular', 1]]));
chk('a apresentação do anúncio (sem nada marcado) segue sem os dados de hoje', !JSON.stringify(G.documentos).includes('Razão social e CNPJ') && !JSON.stringify(G.documentos).includes('Contrato social'));
chk('sem preço de sempre: a janela pede pra digitar o do orçamento', /depende do que muda/.test(A.semValores) && T.semValores === undefined && A.minutos === 5);

console.log('A extinção: o encerramento, sem formulário do cliente');
chk('as 5 etapas do encerramento, com 10, 5, 2, 2 e 5 dias úteis (24, o tempo das extinções do escritório)', igual(E.etapas.map(e => [e.n, e.titulo, e.dias]), [
  [1, 'Receita Federal e Junta Comercial', 10], [2, 'Junta Comercial', 5], [3, 'Receita Estadual (SEFAZ RS)', 2], [4, 'Prefeitura Municipal', 2], [5, 'Últimas declarações', 5]])
  && totalDeDias(E) === 24, E.etapas.map(e => [e.n, e.titulo, e.dias]));
chk('o pedido de baixa (o DBE), o distrato pelo gov.br, o CNPJ baixado com o registro, a SEFAZ, a prefeitura e as últimas declarações',
  E.etapas[0].itens.includes('Pedido de baixa na Receita Federal (o DBE)') && /distrato pelo gov\.br/.test(E.etapas[0].itens[1])
  && igual(E.etapas[1].itens, ['Registro do distrato na Junta Comercial e baixa do CNPJ']) && /Inscrição Estadual \(comércio e indústria\)/.test(E.etapas[2].itens[0])
  && /inscrição municipal/.test(E.etapas[3].itens[0]) && E.etapas[4].itens.some(i => /DEFIS de extinção/.test(i)) && E.etapas[4].itens.some(i => /balanço de encerramento/.test(i)),
  E.etapas.map(e => e.itens));
chk('a documentação curta: o contrato social e, de cada sócio, o documento e o gov.br pra assinar o distrato', igual(E.documentos.map(g => [g.grupo, g.itens.map(i => i.t)]), [
  ['Da empresa', ['Contrato social com a última alteração (ou o requerimento de empresário)']],
  ['De cada sócio, ou do titular', ['CNH ou identidade', 'Conta gov.br nível prata ou ouro, para assinar o distrato']]])
  && /Não pedimos a sua senha/.test(E.documentos[1].itens[1].nota) && /já tiver não precisa ser enviado novamente/.test(E.docSubtitulo), E.documentos);
chk('o fim, o começo dos prazos e os primeiros passos de sempre', E.pronto === 'Pronto: a empresa está encerrada.' && /24 horas/.test(E.inicio) && /pedido de baixa/.test(E.inicio)
  && E.primeiros === PRIMEIROS && E.subtitulo !== SUBTITULO && E.cliente === 'Cliente');
const BASE_E = 'https://exemplo.github.io/sistema/comercial-servicos.html';
chk('sem formulário do cliente: o link é vazio, e a mensagem sai sem ele', E.formulario === false && linkDoFormulario(E, BASE_E) === ''
  && !mensagemDoProduto(E, { nome: 'Fulana', quem: 'Samuel', formulario: linkDoFormulario(E, BASE_E) }).includes('formulário'));
const msgE = mensagemDoProduto(E, { nome: 'Fulana de Tal', quem: 'Samuel', validade: '2026-12-31' });
chk('a mensagem fala do encerramento, das 5 etapas e do orçamento à parte', msgE.includes('Segue como funciona, na prática, o encerramento da sua empresa:') && msgE.includes('as 5 etapas')
  && msgE.includes('(vale até 31/12/2026).') && msgE.endsWith('Qualquer dúvida, me chama por aqui!'), msgE);
chk('o que não está incluso é o dela: os débitos em aberto, que encerrar não apaga', igual(E.naoIncluso, ['Impostos, multas e parcelamentos em aberto da empresa, se houver'])
  && /não apaga os débitos/.test(E.notaNaoIncluso) && /inclusive do sócio/.test(E.notaNaoIncluso) && !/Alvará/.test(E.naoIncluso.join(' ')));
chk('não se escolhe nada nela, e o preço de sempre vem do grupo dela, com o zero valendo como vazio', produtoDaSelecao(E, ESCOLHA) === E && E.semValores === undefined
  && igual(valoresDosParametros([{ grupo: 'extincao_empresa', chave: 'Valor à vista', valor: 0 }, { grupo: 'transformacao_mei', chave: 'Valor à vista', valor: 1000 }], E),
    { aVista: null, entrada: null, parcela: null }));

console.log('A validade do orçamento: o último dia útil do mês seguinte');
chk('de 24/11/2026, até 31/12/2026 (uma quinta)', validadeDoOrcamento('2026-11-24') === '2026-12-31', validadeDoOrcamento('2026-11-24'));
chk('o primeiro e o último dia do mês dão o mesmo', validadeDoOrcamento('2026-11-01') === '2026-12-31' && validadeDoOrcamento('2026-11-30') === '2026-12-31');
chk('de dezembro, o fim de janeiro do ano seguinte; 31/01/2027 é domingo, vale até a sexta 29', validadeDoOrcamento('2026-12-15') === '2027-01-29', validadeDoOrcamento('2026-12-15'));
chk('de janeiro, o fim de fevereiro: 28/02/2027 é domingo, vale até a sexta 26', validadeDoOrcamento('2027-01-31') === '2027-02-26', validadeDoOrcamento('2027-01-31'));
chk('o feriado também sai: a Sexta-feira Santa de 30/03/2029, com o sábado 31, deixa a quinta 29',
  feriado('2029-03-30') === 'Sexta-feira Santa' && validadeDoOrcamento('2029-02-10') === '2029-03-29', validadeDoOrcamento('2029-02-10'));
chk('o ano bissexto com o Carnaval: 29/02/2028 é a terça e 28/02 a segunda de Carnaval, vale até a sexta 25',
  feriado('2028-02-29') === 'Carnaval' && feriado('2028-02-28') === 'Carnaval' && validadeDoOrcamento('2028-01-05') === '2028-02-25', validadeDoOrcamento('2028-01-05'));
chk('o bissexto sem feriado: de janeiro de 2032, até a sexta 27/02/2032 (o dia 29 é domingo)', validadeDoOrcamento('2032-01-20') === '2032-02-27',
  validadeDoOrcamento('2032-01-20'));
chk('a data que não existe não tem validade', validadeDoOrcamento('2026-02-30') === null && validadeDoOrcamento('') === null && validadeDoOrcamento('24/11/2026') === null);
chk('hoje em Brasília: às 01h de 25/11 em UTC ainda é 24/11 aqui', hojeEmBrasilia(new Date('2026-11-25T01:00:00Z')) === '2026-11-24');

console.log('A data por extenso');
chk('"24 de Novembro de 2026", com o mês em maiúscula', porExtenso('2026-11-24') === '24 de Novembro de 2026');
chk('o dia sem o zero da frente', porExtenso('2027-01-05') === '5 de Janeiro de 2027' && porExtenso('2026-03-01') === '1 de Março de 2026');
chk('sem data, nada', porExtenso('') === '' && porExtenso(null) === '');

console.log('Os valores');
chk('lê o jeito brasileiro e o número', lerValor('1.234,00') === 1234 && lerValor('987') === 987 && lerValor('R$ 456,50') === 456.5 && lerValor(2468) === 2468);
chk('o vazio e o que não é número', lerValor('') === null && lerValor('abc') === null && lerValor(null) === null && lerValor(-5) === null);
const VALORES = { aVista: 1000, entrada: 700, parcela: 500 };   // inventados
const ok = conferirValores(VALORES);
chk('à vista R$ 1.000, a prazo R$ 1.200 (700 + 500), R$ 200 a menos', ok.aVista === 1000 && ok.aPrazo === 1200 && ok.desconto === 200 && !ok.problemas.length, ok);
chk('a parcela é de 30 dias', DIAS_DA_PARCELA === 30);
const caro = conferirValores({ aVista: '1.500,00', entrada: '700', parcela: '500' });
chk('o à vista acima do a prazo é problema, sem desconto', caro.problemas.includes('O à vista está maior que o a prazo.') && caro.desconto === 0, caro);
const falta = conferirValores({ aVista: '', entrada: '700', parcela: '' });
chk('o que falta é dito', igual(falta.problemas, ['Falta o valor à vista.', 'Falta a parcela dos 30 dias.']) && falta.aPrazo === null, falta);
chk('à vista igual ao a prazo: sem desconto e sem problema', conferirValores({ aVista: 1200, entrada: 700, parcela: 500 }).desconto === 0
  && !conferirValores({ aVista: 1200, entrada: 700, parcela: 500 }).problemas.length);

console.log('Os valores de sempre: do banco (a aba Parâmetros da Precificação), cada produto no grupo dele, nunca do código');
chk('as três chaves das linhas do banco', igual(CHAVES, { aVista: 'Valor à vista', entrada: 'Entrada do a prazo', parcela: 'Parcela do a prazo, em 30 dias' }));
const linhas = [
  { grupo: 'transformacao_mei', chave: 'Valor à vista', valor: 1000 },
  { grupo: 'transformacao_mei', chave: 'Entrada do a prazo', valor: '700.00' },   // o numeric pode vir como texto
  { grupo: 'transformacao_mei', chave: 'Parcela do a prazo, em 30 dias', valor: 500 },
  { grupo: 'constituicao_cnpj', chave: 'Valor à vista', valor: 1100 },
  { grupo: 'constituicao_cnpj', chave: 'Entrada do a prazo', valor: 800 },
  { grupo: 'constituicao_cnpj', chave: 'Parcela do a prazo, em 30 dias', valor: 400 },
  { grupo: 'p01', chave: 'Valor à vista', valor: 9 }                             // outro grupo: fica fora
];
chk('cada produto lê as linhas do grupo dele', igual(valoresDosParametros(linhas, T), VALORES) && igual(valoresDosParametros(linhas, C), { aVista: 1100, entrada: 800, parcela: 400 }),
  [valoresDosParametros(linhas, T), valoresDosParametros(linhas, C)]);
chk('a linha que falta, a vazia e a de zero ficam null', igual(valoresDosParametros([linhas[0], { ...linhas[1], valor: null }, { ...linhas[2], valor: 0 }], T),
  { aVista: 1000, entrada: null, parcela: null }));
chk('sem linha nenhuma, ou sem produto, nada', igual(valoresDosParametros([], C), { aVista: null, entrada: null, parcela: null })
  && igual(valoresDosParametros(null, T), { aVista: null, entrada: null, parcela: null }) && igual(valoresDosParametros(linhas, null), { aVista: null, entrada: null, parcela: null }));
const fonte = readFileSync(new URL('../assets/js/societario-produtos.js', import.meta.url), 'utf8');
chk('o código não tem preço: nenhum valor escrito nas chaves do orçamento', !/\b(aVista|entrada|parcela)\s*:\s*\d/.test(fonte));
const precificacao = readFileSync(new URL('../comercial-precificacao.html', import.meta.url), 'utf8');
chk('a aba Parâmetros da Precificação dá nome aos quatro grupos (pelas 3 primeiras letras, que não batem com as do motor, p01 a p16)',
  /"tra":\s*"Transformação do MEI em ME/.test(precificacao) && /"con":\s*"Constituição de CNPJ/.test(precificacao) && /"alt":\s*"Alteração de empresa/.test(precificacao)
  && /"ext":\s*"Extinção de empresa/.test(precificacao)
  && Object.values(PRODUTOS).every(p => !/^p\d\d$/.test(p.grupo.slice(0, 3))));
const vitrine = readFileSync(new URL('../comercial-servicos.html', import.meta.url), 'utf8');
chk('cada produto tem o material na Vitrine, pelo endereço curto', Object.values(PRODUTOS).every(p => vitrine.includes(`'${p.slug}': {`) && vitrine.includes(`produto: '${p.id}'`)));

console.log('O que vai pra imagem do orçamento');
const d = dadosDoOrcamento({ cliente: '  Fulano   Beltrano da Silva ', dia: '2026-11-24', valores: VALORES });
chk('o cliente, a data e a validade por extenso', d.cliente === 'Fulano Beltrano da Silva' && d.data === '24 de Novembro de 2026' && d.validade === '31 de Dezembro de 2026'
  && d.validadeIso === '2026-12-31', d);
chk('os valores conferidos e os dias da parcela', d.aVista === 1000 && d.entrada === 700 && d.parcela === 500 && d.aPrazo === 1200 && d.desconto === 200 && d.dias === 30);
const r = resumoDosValores(d).replace(/ /g, ' ');
chk('o resumo da janela: o a prazo somado, o desconto e a validade',
  r === 'A prazo: R$ 1.200,00 (entrada de R$ 700,00 + R$ 500,00 em 30 dias). À vista: R$ 1.000,00, R$ 200,00 a menos. Vale até 31/12/2026, o último dia útil do mês seguinte.', r);
const semValores = dadosDoOrcamento({ cliente: 'Fulano', dia: '2026-11-24' });
chk('sem os valores, nenhum vem do código: os três faltam', igual(semValores.problemas, ['Falta o valor à vista.', 'Falta a entrada do a prazo.', 'Falta a parcela dos 30 dias.'])
  && semValores.aVista === null && semValores.aPrazo === null, semValores.problemas);

console.log('A mensagem do WhatsApp');
const msg = mensagemDoProduto(T, { nome: 'Fulano Beltrano da Silva', quem: 'Samuel', validade: '2026-12-31' });
chk('o primeiro nome e quem fala', msg.startsWith('Oi, Fulano! Tudo bem? Aqui é o Samuel, da Macedo & Reis Contabilidade.'), msg.split('\n')[0]);
chk('o que vai em cada imagem e a validade: o passo a passo e a documentação na 1ª, o orçamento à parte', msg.includes('Segue como funciona, na prática, a transformação do seu MEI em ME:')
  && msg.includes('Na 1ª imagem, o passo a passo (os primeiros passos com você e as 4 etapas que fazemos nos órgãos) e a documentação que vamos precisar.') && !msg.includes('Na 2ª')
  && msg.includes('E, em separado, o orçamento, com os prazos de cada etapa e as formas de pagamento (vale até 31/12/2026).') && msg.endsWith('Qualquer dúvida, me chama por aqui!'), msg);
const msgC = mensagemDoProduto(C, { nome: 'Fulano', quem: 'Samuel', validade: '2026-12-31' });
chk('a da abertura fala da abertura da empresa, sem MEI', msgC.includes('Segue como funciona, na prática, a abertura da empresa:') && !/\bMEI\b/.test(msgC), msgC);
chk('a Thalia fala com "a", e sem nome a saudação fica sem', mensagemDoProduto(C, { quem: 'Thalia' }).startsWith('Oi! Tudo bem? Aqui é a Thalia, da Macedo & Reis Contabilidade.'));
chk('sem quem fala, o escritório; sem validade, sem o parêntese', mensagemDoProduto(T, { nome: 'ana' }).startsWith('Oi, Ana! Tudo bem? Aqui é da Macedo & Reis Contabilidade.')
  && mensagemDoProduto(T, { nome: 'ana' }).includes('as formas de pagamento.'));
const msgA = mensagemDoProduto(V, { nome: 'Fulano', quem: 'Samuel', validade: '2026-12-31' });
chk('a da alteração diz o que muda, logo depois da abertura', msgA.includes('Segue como funciona, na prática, a alteração da sua empresa:\nO que muda: o nome fantasia, a natureza jurídica, o endereço (na mesma cidade) e os contatos (e-mail e telefone).')
  && msgA.includes('as 4 etapas'), msgA);
chk('sem nada marcado, a mensagem não diz o que muda', !mensagemDoProduto(G, { nome: 'Fulano' }).includes('O que muda'));

console.log('O formulário do cliente (empresa.html)');
const BASE = 'https://exemplo.github.io/sistema/comercial-servicos.html?s=x#y';
chk('o link do formulário de cada produto, pelo id dele', linkDoFormulario(T, BASE) === 'https://exemplo.github.io/sistema/empresa.html?t=transformacao'
  && linkDoFormulario(C, BASE) === 'https://exemplo.github.io/sistema/empresa.html?t=constituicao' && linkDoFormulario(null, BASE) === '' && linkDoFormulario(C, 'não é endereço') === '');
chk('na alteração, o link leva o que muda e o que o escritório já tem; sem a seleção, o cliente marca',
  linkDoFormulario(A, BASE, ESCOLHA) === 'https://exemplo.github.io/sistema/empresa.html?t=alteracao&m=fantasia,natureza,endereco,contato&n=doc,residencia'
  && linkDoFormulario(A, BASE) === 'https://exemplo.github.io/sistema/empresa.html?t=alteracao' && linkDoFormulario(A, BASE, { alteracoes: [] }) === 'https://exemplo.github.io/sistema/empresa.html?t=alteracao'
  && linkDoFormulario(T, BASE, ESCOLHA) === 'https://exemplo.github.io/sistema/empresa.html?t=transformacao', linkDoFormulario(A, BASE, ESCOLHA));
chk('na empresa que não é cliente, o link leva o c=1 (os dados de hoje), e a mensagem, os 10 minutos',
  linkDoFormulario(A, BASE, FORA) === 'https://exemplo.github.io/sistema/empresa.html?t=alteracao&m=atividades&c=1'
  && linkDoFormulario(A, BASE, { ...FORA, pedir: ['empresa', 'atividades', 'doc', 'civil', 'profissao', 'residencia', 'gov'] }) === 'https://exemplo.github.io/sistema/empresa.html?t=alteracao&m=atividades&n=contrato&c=1'
  && mensagemDoProduto(F, { nome: 'Fulano', quem: 'Samuel', formulario: linkDoFormulario(A, BASE, FORA) }).includes('(leva uns 10 minutos):\nhttps://exemplo.github.io/sistema/empresa.html?t=alteracao&m=atividades&c=1')
  && mensagemDoProduto(F, { nome: 'Fulano', quem: 'Samuel' }).includes('O que muda: as atividades.'), linkDoFormulario(A, BASE, FORA));
const comFormA = mensagemDoProduto(V, { nome: 'Fulano', quem: 'Samuel', formulario: linkDoFormulario(A, BASE, ESCOLHA) });
chk('e a mensagem da alteração diz que leva uns 5 minutos', comFormA.includes('(leva uns 5 minutos):\nhttps://exemplo.github.io/sistema/empresa.html?t=alteracao&m='), comFormA);
chk('todo produto da família com formulário tem o tipo dele no formulário (o id); só a extinção não tem formulário',
  Object.values(PRODUTOS).filter(p => p.formulario !== false).every(p => tipoDe(p.id) === p.id)
  && Object.values(PRODUTOS).filter(p => p.formulario === false).map(p => p.id).join() === 'extincao', Object.values(PRODUTOS).map(p => p.id));
const comForm = mensagemDoProduto(C, { nome: 'Fulano', quem: 'Samuel', validade: '2026-12-31', formulario: linkDoFormulario(C, BASE) });
const linhasForm = comForm.split('\n');
chk('com o link, a mensagem pede o formulário antes da despedida', linhasForm.includes('https://exemplo.github.io/sistema/empresa.html?t=constituicao')
  && comForm.includes('Quando quiser seguir, é só preencher este formulário com as informações e os documentos (leva uns 10 minutos):')
  && linhasForm.indexOf('https://exemplo.github.io/sistema/empresa.html?t=constituicao') < linhasForm.indexOf('Qualquer dúvida, me chama por aqui!') && !/\bMEI\b/.test(comForm), comForm);
chk('sem link (ou com um que não é http), a mensagem fica como era', mensagemDoProduto(C, { nome: 'Fulano' }) === mensagemDoProduto(C, { nome: 'Fulano', formulario: 'javascript:alert(1)' })
  && !mensagemDoProduto(C, { nome: 'Fulano' }).includes('formulário'));

console.log('O nome dos arquivos');
chk('a apresentação (o passo a passo e a documentação), sem o cliente e sem a conta de páginas', nomeDoArquivo(T, 'Fulano Beltrano da Silva', 0) === 'Transformação do MEI em ME.png'
  && nomeDoArquivo(C, 'Fulano', 0) === 'Abertura de empresa.png' && nomeDoArquivo(A, 'Fulano', 0) === 'Alteração de empresa.png' && nomeDoArquivo(E, 'Fulana', 0) === 'Extinção de empresa.png');
chk('o orçamento, com o primeiro nome', nomeDoArquivo(T, 'Fulano Beltrano da Silva', 1) === 'Orçamento - Transformação do MEI em ME - Fulano.png'
  && nomeDoArquivo(T, '', 1) === 'Orçamento - Transformação do MEI em ME.png' && nomeDoArquivo(C, 'Fulano Beltrano', 1) === 'Orçamento - Abertura de empresa - Fulano.png'
  && nomeDoArquivo(A, 'Fulano', 1) === 'Orçamento - Alteração de empresa - Fulano.png' && nomeDoArquivo(E, 'Fulana de Tal', 1) === 'Orçamento - Extinção de empresa - Fulana.png');

console.log('A apresentação: as etapas, a documentação e nenhum valor');
chk('as 4 etapas, na ordem, com os prazos de 15, 5, 2 e 2 dias úteis', igual(T.etapas.map(e => [e.n, e.dias]), [[1, 15], [2, 5], [3, 2], [4, 2]]) && T.etapas.every(e => e.itens.length));
chk('somando, 24 dias úteis: um pouco mais de um mês, nos quatro', totalDeDias(T) === 24 && totalDeDias(C) === 24 && totalDeDias(A) === 24 && totalDeDias(E) === 24
  && emPalavras(24) === 'um pouco mais de um mês');
chk('as palavras do tempo', emPalavras(10) === 'umas 2 semanas' && emPalavras(20) === 'cerca de um mês' && emPalavras(60) === 'uns 3 meses');
chk('a documentação do Samuel: 8 itens da empresa e 5 de cada sócio, com o gov.br prata ou ouro', igual(DOCUMENTOS.map(g => [g.grupo, g.itens.length]), [['Da empresa', 8], ['De cada sócio', 5]])
  && DOCUMENTOS[1].itens.some(i => /gov\.br nível prata ou ouro/.test(i.t) && /Não pedimos a sua senha/.test(i.nota || '')));
// a alteração vai pra imagem pelo produto da seleção (sem nada marcado, o do anúncio)
for (const p of Object.values(PRODUTOS).map(q => produtoDaSelecao(q, null))) {
  const apresentacao = [p.titulo, p.subtitulo, p.obrigatorio, p.pronto, p.docSubtitulo || '', ...p.primeiros.flatMap(x => [x.titulo, x.texto]), ...p.etapas.flatMap(e => [e.titulo, ...e.itens]),
    ...p.documentos.flatMap(g => [g.grupo, ...g.itens.flatMap(i => [i.t, i.nota || ''])])].join(' | ');
  chk(`nada de valor na apresentação (vai pro anúncio): ${p.titulo}`, !/R\$|\d+[.,]\d{2}\b/.test(apresentacao), apresentacao.match(/R\$.{0,20}/));
}
chk('o orçamento diz o pagamento, a nota dos prazos e o que não está incluso',
  /Pix ou dinheiro/.test(PAGAMENTO) && /24 horas/.test(C.inicio) && /24 horas/.test(T.inicio) && /órgãos públicos/.test(NOTA_PRAZOS)
  && igual(NAO_INCLUSO.map(t => t.split(' (')[0]), ['Alvará dos Bombeiros', 'Alvará Sanitário']) && /sem cobrança adicional/.test(NOTA_NAO_INCLUSO));

console.log('A extinção: só a baixa do CNPJ e o empresário individual (14/12/2026)');
chk('sem recorte, a extinção volta como é; os outros produtos não mudam', produtoDaExtincao(E) === E && produtoDaExtincao(E, {}) === E
  && produtoDaExtincao(T, { soBaixa: true, individual: true }) === T && produtoDaExtincao(A, { soBaixa: true }) === A && produtoDaExtincao(null, { soBaixa: true }) === null);
const BX = produtoDaExtincao(E, { soBaixa: true }), EI = produtoDaExtincao(E, { individual: true }), BXI = produtoDaExtincao(E, { soBaixa: true, individual: true });
chk('só a baixa: as duas primeiras etapas (a Receita Federal e a Junta), 15 dias úteis, umas 3 semanas', igual(BX.etapas.map(e => [e.n, e.titulo, e.dias]), [[1, 'Receita Federal e Junta Comercial', 10], [2, 'Junta Comercial', 5]])
  && totalDeDias(BX) === 15 && emPalavras(15) === 'umas 3 semanas' && totalDeDias(E) === 24 && E.etapas.length === 5, BX.etapas);
chk('só a baixa: o título, o fim e o envio da documentação por aqui mesmo', BX.titulo === 'Baixa de CNPJ' && BX.pronto === 'Pronto: o CNPJ está baixado.' && !('umaImagem' in BX)
  && /documentação abaixo/.test(BX.primeiros[0].texto) && BX.docSubtitulo === '' && E.primeiros[0] === PRIMEIROS[0] && BX.primeiros[1] === PRIMEIROS[1]);
const apresBX = [BX.titulo, BX.subtitulo, BX.obrigatorio, BX.pronto, ...BX.etapas.flatMap(e => [e.titulo, ...e.itens])].join(' | ');
chk('só a baixa: nada de SEFAZ, prefeitura e últimas declarações no passo a passo, e não promete a empresa regular', !/SEFAZ|Estadual|Prefeitura|municipal|declara|regular/i.test(apresBX), apresBX);
chk('só a baixa: a SEFAZ, a prefeitura e as últimas declarações vão pro que não está incluso, com os débitos', BX.naoIncluso === NAO_INCLUSO_BAIXA
  && /Inscrição Estadual/.test(BX.naoIncluso[0]) && /municipal/.test(BX.naoIncluso[0]) && /DEFIS de extinção/.test(BX.naoIncluso[1]) && /em aberto/.test(BX.naoIncluso[2])
  && /não apaga os débitos nem as declarações/.test(BX.notaNaoIncluso) && /orçamos à parte/.test(BX.notaNaoIncluso));
chk('empresário individual: sem contrato social, o titular, e o requerimento de extinção no lugar do distrato',
  !JSON.stringify(EI.documentos).includes('Contrato social') && igual(EI.documentos.map(g => g.grupo), ['Da empresa', 'Do titular'])
  && EI.documentos[0].itens[0].t === 'Número do CNPJ' && /assinar a extinção/.test(EI.documentos[1].itens[1].t) && /Não pedimos a sua senha/.test(EI.documentos[1].itens[1].nota)
  && !JSON.stringify(EI.etapas).includes('distrato') && /requerimento de extinção/.test(EI.etapas[0].itens[1]) && /Registro da extinção na Junta/.test(EI.etapas[1].itens[0])
  && EI.etapas.length === 5 && EI.titulo === 'Extinção de empresa', EI.documentos);
chk('a extinção de antes segue com o distrato e o contrato social (o recorte não mexe nela)', /distrato/.test(E.etapas[0].itens[1]) && /Contrato social/.test(E.documentos[0].itens[0].t)
  && E.etapas[0].itens.length === 2 && E.documentos[1].grupo === 'De cada sócio, ou do titular');
chk('os dois juntos: a baixa do MEI desenquadrado', BXI.titulo === 'Baixa de CNPJ' && BXI.etapas.length === 2 && /requerimento de extinção/.test(BXI.etapas[0].itens[1])
  && !JSON.stringify(BXI.documentos).includes('Contrato social') && igual(BXI.recorte, { soBaixa: true, individual: true }));
const msgBX = mensagemDoProduto(BXI, { nome: 'Fulano de Tal', quem: 'Samuel', validade: '2027-01-29' });
chk('a mensagem da baixa: uma imagem com o passo a passo e a documentação, as 2 etapas, e o orçamento à parte',
  msgBX.includes('Segue como funciona, na prática, a baixa do seu CNPJ:') && msgBX.includes('Na 1ª imagem, o passo a passo (os primeiros passos com você e as 2 etapas que fazemos nos órgãos) e a documentação que vamos precisar.')
  && !msgBX.includes('Na 2ª') && msgBX.includes('E, em separado, o orçamento') && msgBX.includes('(vale até 29/01/2027).') && !msgBX.includes('formulário'), msgBX);
chk('os arquivos da baixa: a imagem sem a conta de páginas e o orçamento', nomeDoArquivo(BXI, 'Fulano de Tal', 0) === 'Baixa de CNPJ.png'
  && nomeDoArquivo(BXI, 'Fulano de Tal', 1) === 'Orçamento - Baixa de CNPJ - Fulano.png' && nomeDoArquivo(EI, 'Fulana', 0) === 'Extinção de empresa.png');
chk('os valores da baixa são os do grupo da extinção (digitados quando não há)', BXI.grupo === 'extincao_empresa' && BXI.formulario === false && linkDoFormulario(BXI, 'https://exemplo.github.io/') === '');

console.log('A apresentação: o mapa do caminho e a documentação numa imagem só (17/12/2026)');
// os três jeitos do desenho: vale o primeiro que cabe nos 1600 px (a altura de cada um, só no teste de tela, com a letra)
const LETRAS = n => [n.tit[0], n.sub[0], n.t[0], n.l[0], n.h[0], n.pronto[0], n.doc.i[0], n.doc.nota[0]];
chk('três jeitos, cada um com as letras menores que o anterior, e nenhuma abaixo de 19 px', NIVEIS.length === 3
  && NIVEIS.every((n, i) => !i || LETRAS(n).every((t, k) => t < LETRAS(NIVEIS[i - 1])[k])) && NIVEIS.every(n => LETRAS(n).every(t => t >= 19)), NIVEIS.map(LETRAS));
chk('os desenhos das paradas, a estrada e os marcadores diminuem juntos, e o texto das paradas começa depois da estrada',
  NIVEIS.every((n, i) => !i || (n.esc < NIVEIS[i - 1].esc && n.r < NIVEIS[i - 1].r && n.via[0] < NIVEIS[i - 1].via[0]))
  && NIVEIS.every(n => n.xa < n.xb && n.xb + n.r + 20 < n.xt && 30 + 150 * n.esc + 20 < n.xa - n.via[0] / 2), NIVEIS.map(n => [n.esc, n.xa, n.xb, n.xt]));
// o que o mapa diz de cada produto (o produto da seleção sem nada marcado, o do anúncio)
const MT = mapaDoProduto(T), MC = mapaDoProduto(C), MA = mapaDoProduto(produtoDaSelecao(A, null)), ME = mapaDoProduto(E);
const MARS = mapaDoProduto(produtoDaSelecao(A, { alteracoes: ['endereco'], pedir: null }));
const MBX = mapaDoProduto(produtoDaExtincao(E, { soBaixa: true })), MBXI = mapaDoProduto(produtoDaExtincao(E, { soBaixa: true, individual: true }));
const roteiro = m => m.paradas.map(pa => pa.tipo === 'sua' ? 'você: ' + pa.titulo : pa.n + ': ' + pa.titulo);
chk('a transformação: do MEI (a banquinha) à loja com a placa ME; o envio e o acerto, as 4 etapas e a assinatura do Contrato Social depois da 1ª',
  igual(roteiro(MT), ['você: Envio das informações e acerto', '1: Receita Federal e Junta Comercial', 'você: Assinatura do Contrato Social', '2: Junta Comercial e Simples Nacional', '3: Receita Estadual (SEFAZ RS)', '4: Prefeitura Municipal'])
  && MT.inicio === 'banca' && MT.fim.placa === 'ME' && MT.fim.festa && MT.titulo === 'Transformação do MEI em ME'
  && MT.pronto.titulo === 'Transformação concluída' && MT.pronto.frase === 'A empresa passa a ser ME.' && MT.pronto.prazo === 'Prazo total médio: cerca de 24 dias úteis.', roteiro(MT));
chk('cada etapa com o desenho do órgão, as linhas sem a assinatura (que vira a parada do cliente) e o prazo médio',
  igual(MT.paradas.map(pa => pa.desenho), ['formulario', 'receita', 'assinatura', 'carimbo', 'sefaz', 'prefeitura'])
  && igual(MT.paradas[1].linhas, ['Comunicação do desenquadramento do MEI à Receita Federal.', 'Envio da viabilidade à Junta Comercial.'])
  && igual(MT.paradas.map(pa => pa.tempo || ''), ['Início em até 24 horas.', 'cerca de 15 dias úteis', '', 'cerca de 5 dias úteis', 'cerca de 2 dias úteis', 'cerca de 2 dias úteis'])
  && igual(MT.paradas[2].linhas, ['Pelo gov.br, com a conta nível prata ou ouro.', 'Avisamos quando for o momento.']), MT.paradas);
chk('a abertura: da ideia (a placa no terreno) à empresa aberta', MC.inicio === 'terreno' && MC.fim.placa === 'linhas' && MC.pronto.titulo === 'Abertura concluída'
  && MC.pronto.frase === 'A empresa está aberta.' && MC.paradas[1].desenho === 'receita' && MC.paradas[3].desenho === 'carimbo' && MC.paradas[0].linhas[0].includes('formulário do link'));
chk('a alteração de uma coisa só tem o título dela: a mudança de endereço na mesma cidade sai do caminhão e chega na loja com o alfinete',
  MARS.titulo === 'Alteração de endereço' && MARS.frase.startsWith('Na mesma cidade, em cerca de 24 dias úteis') && MARS.inicio === 'caminhao' && MARS.fim.placa === 'alfinete'
  && MARS.pronto.titulo === 'Alteração concluída' && MARS.pronto.frase === 'A empresa passa a constar no novo endereço.'
  && igual(roteiro(MARS), ['você: Envio das informações e acerto', '1: Junta Comercial e Receita Federal', 'você: Assinatura da alteração', '2: Junta Comercial', '3: Receita Estadual (SEFAZ RS)', '4: Prefeitura Municipal'])
  && /Somente o necessário/.test(MARS.docSub), [MARS.titulo, MARS.frase, roteiro(MARS)]);
const MVARIAS = mapaDoProduto(produtoDaSelecao(A, { alteracoes: ['fantasia', 'contato'], pedir: null }));
chk('a alteração de várias coisas: "Alteração de empresa", com o que muda na frase; sem endereço, a loja com o lápis', MVARIAS.titulo === 'Alteração de empresa'
  && MVARIAS.frase.startsWith('O que muda: o nome fantasia e os contatos (e-mail e telefone). Em cerca de 24 dias úteis') && MVARIAS.inicio === 'lojaAlterar' && MVARIAS.fim.placa === 'linhas', MVARIAS.frase);
chk('a alteração do anúncio (nada marcado): o título de sempre, sem o que muda, e a assinatura da alteração', MA.titulo === 'Alteração de empresa' && MA.frase.startsWith('Em cerca de 24 dias úteis')
  && roteiro(MA).includes('você: Assinatura da alteração') && MA.inicio === 'lojaAlterar');
chk('a extinção: da loja aberta à loja fechada, com a assinatura do distrato e as últimas declarações; sem formulário, a documentação vem por aqui mesmo',
  ME.inicio === 'loja' && ME.fim.fechada && !ME.fim.festa && ME.pronto.titulo === 'Extinção concluída' && ME.pronto.frase === 'A empresa está encerrada.'
  && roteiro(ME).includes('você: Assinatura do distrato') && ME.paradas[ME.paradas.length - 1].desenho === 'declaracoes'
  && /Por aqui mesmo, em foto ou PDF/.test(ME.paradas[0].linhas[0]), roteiro(ME));
chk('só a baixa: as 2 etapas, "Baixa concluída" e o CNPJ baixado; o empresário individual assina o requerimento de extinção',
  MBX.titulo === 'Baixa de CNPJ' && MBX.pronto.titulo === 'Baixa concluída' && MBX.pronto.frase === 'O CNPJ está baixado.' && MBX.pronto.prazo.includes('15 dias úteis')
  && MBX.paradas.filter(pa => pa.tipo === 'nossa').length === 2 && roteiro(MBXI).includes('você: Assinatura do requerimento de extinção'), roteiro(MBXI));
// o tom é formal (17/12/2026): nada de "pra", "pro", "você" nas frases das paradas, nem exclamação; e nenhum valor
for (const m of [MT, MC, MA, MARS, MVARIAS, ME, MBX, MBXI]) {
  const txt = [m.titulo, m.frase, m.pronto.titulo, m.pronto.frase, m.pronto.prazo, m.docSub, ...m.paradas.flatMap(pa => [pa.titulo, ...pa.linhas, pa.tempo || ''])].join(' | ');
  const INFORMAL = /(^|[^\p{L}])(pra|pro|pras|pros|você)(?![\p{L}])|!|R\$|\d+[.,]\d{2}(?!\d)/iu;
  chk(`o tom formal e nenhum valor: ${m.titulo}`, !INFORMAL.test(txt), txt.match(INFORMAL));
}
const [col1, col2] = colunasDaDocumentacao(DOCUMENTOS);
chk('dois grupos: um em cada coluna (da empresa e de cada sócio)', col1.length === 1 && col2.length === 1 && col1[0] === DOCUMENTOS[0] && col2[0] === DOCUMENTOS[1]);
const itens = n => Array.from({ length: n }, (_, i) => ({ t: 'Item ' + (i + 1) }));
const [u1, u2] = colunasDaDocumentacao([{ grupo: 'Da empresa', itens: itens(5) }]);
chk('um grupo com 5 itens: 3 na primeira coluna, com o nome do grupo, e 2 na segunda, sem o nome e alinhados com os da primeira',
  u1[0].grupo === 'Da empresa' && u1[0].itens.length === 3 && u2[0].grupo === '' && u2[0].alinhar === 'Da empresa' && u2[0].itens.map(i => i.t).join() === 'Item 4,Item 5');
chk('um grupo com 3 itens (a mudança de endereço na mesma cidade) fica numa coluna só', colunasDaDocumentacao(documentosDaSelecao({ alteracoes: ['endereco'], pedir: ['endereco', 'area', 'horario'] }))[1].length === 0);
const tres = [{ grupo: 'A', itens: itens(1) }, { grupo: 'B', itens: itens(1) }, { grupo: 'C', itens: itens(1) }];
chk('três grupos: dois na primeira coluna e um na segunda; nenhum, nada', igual(colunasDaDocumentacao(tres).map(c => c.map(g => g.grupo)), [['A', 'B'], ['C']])
  && igual(colunasDaDocumentacao([]), [[], []]) && igual(colunasDaDocumentacao(null), [[], []]));

console.log('A base comum das imagens');
chk('1080 de largura e no máximo 1600 de altura, as mesmas dos planos do MEI', LARGURA === 1080 && ALTURA_MAX === 1600 && LARGURA_PLANOS === LARGURA && ALTURA_PLANOS === ALTURA_MAX);
chk('o rodapé com o registro no CRC, o mesmo dos planos', ESCRITORIO.includes('CRC/RS 006418/O') && ESCRITORIO === ESCRITORIO_PLANOS);
chk('o azul e o champanhe da logo, e as letras do sistema', COR.azul === '#3A70B4' && COR.champ === '#E3A75F' && /Fraunces/.test(FONTES.titulo) && /Manrope/.test(FONTES.texto));

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
