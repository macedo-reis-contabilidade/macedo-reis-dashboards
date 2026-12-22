// A empresa da tarefa de transição (assets/js/empresa-da-tarefa.js, 22/12/2026): a tarefa do kit sem a empresa mostra a
// única da transição, ou o nome da transição, e os atalhos abrem nela; a tarefa em si não muda. Os dados são inventados.
// Rodar com: node tests/empresa-da-tarefa.test.mjs
import { transicaoDaLinha, carregarTransicoes, empresaDaTransicao, empresaNaTela, nomeNaTela, comATransicao, transicoesDaBusca } from '../assets/js/empresa-da-tarefa.js';
import { atalhosDaTarefa } from '../assets/js/atalhos-tarefa.js';

let falhas = 0;
const chk = (nome, cond, extra) => { if (!cond) falhas++; console.log((cond ? '  ✓ ' : '  ✗ ') + nome + (!cond && extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const ID = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const PAD = ID(1), LOJ = ID(2), OFI = ID(3), SAI = ID(11), DUAS = ID(12), VAZIA = ID(13), ENT = ID(14);

const linhas = [
  { id: SAI, titulo: ' Padaria do Beto ', tipo: 'saida', transicao_empresas: [{ cliente_id: PAD, clientes: { nome_principal: 'PADARIA EXEMPLO LTDA' } }] },
  { id: DUAS, titulo: 'Loja e Oficina', tipo: 'saida', transicao_empresas: [{ cliente_id: LOJ, clientes: { nome_principal: 'LOJA EXEMPLO LTDA' } }, { cliente_id: OFI, clientes: { nome_principal: 'OFICINA EXEMPLO LTDA' } }] },
  { id: VAZIA, titulo: 'Restaurante da Dora', tipo: 'entrada', transicao_empresas: [] },
  { id: ENT, titulo: 'Padaria nova', tipo: 'entrada', transicao_empresas: [{ cliente_id: PAD, clientes: { nome_principal: 'PADARIA EXEMPLO LTDA' } }] },
];
const trs = new Map(linhas.map(l => [l.id, transicaoDaLinha(l)]));

console.log('A leitura:');
{
  const pedidos = [];
  const banco = resposta => ({ from: tabela => { const q = { tabela }; const c = { select: s => { q.select = s; return c; }, order: (col, o) => { q.ordem = [col, o]; return c; },
    limit: n => { q.limite = n; pedidos.push(q); return typeof resposta === 'function' ? resposta() : Promise.resolve(resposta); } }; return c; } });
  const m = await carregarTransicoes(banco({ data: linhas, error: null }));
  chk('uma leitura só, com as empresas de cada uma, as mais novas primeiro', pedidos.length === 1 && pedidos[0].tabela === 'transicoes'
    && pedidos[0].select === 'id, titulo, tipo, transicao_empresas(cliente_id, clientes(nome_principal))' && pedidos[0].ordem[0] === 'criado_em' && pedidos[0].ordem[1].ascending === false && pedidos[0].limite > 0, pedidos);
  chk('pelo id, com o nome aparado', m.size === 4 && m.get(SAI).titulo === 'Padaria do Beto' && m.get(DUAS).empresas.length === 2);
  chk('a que falha devolve null (a tela segue com o que tinha)', await carregarTransicoes(banco({ data: null, error: { message: 'fora' } })) === null);
  chk('a que rejeita, também', await carregarTransicoes(banco(() => Promise.reject(new Error('rede')))) === null);
  chk('sem nenhuma, o mapa vazio', (await carregarTransicoes(banco({ data: [], error: null }))).size === 0);
  const x = transicaoDaLinha({ id: SAI, transicao_empresas: [{ cliente_id: null }, null, { cliente_id: PAD, clientes: null }] });
  chk('a linha torta não derruba nada', x.titulo === '' && x.tipo === null && x.empresas.length === 1 && x.empresas[0].nome === '', x);
}

console.log('A empresa na tela:');
{
  const nome = (o) => empresaNaTela(o, trs);
  let r = nome({ cliente_id: LOJ, clientes: { nome_principal: 'LOJA EXEMPLO LTDA' }, transicao_id: SAI });
  chk('a da tarefa vem primeiro, mesmo com a transição de outra', r.nome === 'LOJA EXEMPLO LTDA' && r.id === LOJ && r.de === 'tarefa', r);
  r = nome({ cliente_id: null, clientes: null, transicao_id: SAI });
  chk('sem ela, a única da transição', r.nome === 'PADARIA EXEMPLO LTDA' && r.id === PAD && r.de === 'transicao', r);
  r = nome({ cliente_id: null, transicao_id: DUAS });
  chk('com duas na transição, o nome dela (sem o id: não dá pra dizer de qual é)', r.nome === 'Loja e Oficina' && r.id === null && r.de === 'titulo', r);
  r = nome({ cliente_id: null, transicao_id: VAZIA });
  chk('sem nenhuma ligada, o nome da transição', r.nome === 'Restaurante da Dora' && r.de === 'titulo', r);
  chk('sem transição, nada', nome({ cliente_id: null }) === null && nome({}) === null && empresaNaTela(null, trs) === null);
  chk('a transição que não foi lida, nada', nome({ transicao_id: ID(99) }) === null && empresaNaTela({ transicao_id: SAI }, null) === null && empresaNaTela({ transicao_id: SAI }, new Map()) === null);
  chk('a tarefa com a empresa e sem o nome dela (o cadastro que não veio) não ganha o de outra', nome({ cliente_id: LOJ, clientes: null, transicao_id: SAI }) === null);
  chk('o nome só, pra lista e pra ordem', nomeNaTela({ transicao_id: SAI }, trs) === 'PADARIA EXEMPLO LTDA' && nomeNaTela({}, trs) === '');
  chk('a empresa da transição: só quando é uma, com nome', empresaDaTransicao(trs.get(SAI)).id === PAD && empresaDaTransicao(trs.get(DUAS)) === null && empresaDaTransicao(trs.get(VAZIA)) === null
    && empresaDaTransicao(null) === null && empresaDaTransicao({ empresas: [{ id: PAD, nome: '' }] }) === null);
}

console.log('Os atalhos da tarefa com a transição:');
{
  const t = { id: ID(50), titulo: 'Distrato de prestação de serviços', cliente_id: null, clientes: null, transicao_id: SAI, setor: 'comercial' };
  const antes = JSON.stringify(t);
  const c = comATransicao(t, trs);
  chk('a cópia ganha a empresa e o tipo', c.cliente_id === PAD && c.clientes.nome_principal === 'PADARIA EXEMPLO LTDA' && c.transicao_tipo === 'saida', c);
  chk('a tarefa da tela não muda (gravar não liga a empresa)', JSON.stringify(t) === antes && c !== t);
  let l = atalhosDaTarefa(c);
  chk('o distrato já na empresa da transição', l[0].chave === 'distrato' && l[0].caminho === 'clientes/editar.html?id=' + PAD + '&distrato=1', l);
  chk('antes, só a transição', atalhosDaTarefa(t).map(a => a.chave).join(',') === 'transicao');
  chk('com duas empresas, só a transição', atalhosDaTarefa(comATransicao({ ...t, transicao_id: DUAS }, trs)).map(a => a.chave).join(',') === 'transicao');
  const p = { ...t, titulo: 'Solicitação de documentos ao cliente' };
  chk('o pedido dos documentos: a janela na entrada, a transição na saída', atalhosDaTarefa(comATransicao({ ...p, transicao_id: VAZIA }, trs)).map(a => a.chave).join(',') === 'pedido'
    && atalhosDaTarefa(comATransicao(p, trs)).map(a => a.chave).join(',') === 'transicao');
  const com = { ...t, cliente_id: LOJ, clientes: { nome_principal: 'LOJA EXEMPLO LTDA' } };
  chk('a tarefa com empresa fica com a dela', comATransicao(com, trs).cliente_id === LOJ && comATransicao(com, trs).clientes.nome_principal === 'LOJA EXEMPLO LTDA' && comATransicao(com, trs).transicao_tipo === 'saida');
  const semTr = { titulo: 'x' };
  chk('sem transição, a mesma tarefa', comATransicao(semTr, trs) === semTr && comATransicao(t, new Map()) === t && comATransicao(t, null) === t);
}

console.log('A busca pelas transições:');
{
  const b = o => transicoesDaBusca(trs, o).join(',');
  chk('pela empresa achada', b({ termo: 'padaria exemplo', empresas: [PAD] }) === [SAI, ENT].join(','), b({ termo: 'padaria exemplo', empresas: [PAD] }));
  chk('pelo nome da transição, sem acento e sem maiúscula', b({ termo: 'DÓRA' }) === VAZIA && b({ termo: 'oficina' }) === DUAS);
  chk('com menos de 3 letras, só pelas empresas', b({ termo: 'da' }) === '' && b({ termo: 'da', empresas: [OFI] }) === DUAS);
  chk('nada achado, ou nada lido', b({ termo: 'xyz' }) === '' && !transicoesDaBusca(null, { termo: 'padaria' }).length && !transicoesDaBusca(new Map(), {}).length);
}

console.log(falhas ? '\n' + falhas + ' falha(s).' : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
