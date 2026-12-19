// O cadastro pela Receita (19/12/2026): o que o lote "Puxar dados da Receita" da Base mestre (clientes/index.html)
// tira da consulta pública do CNPJ (BrasilAPI) para cada empresa da carteira de hoje.
// - Preenche SÓ o que está vazio no cadastro: o CNAE principal e os secundários, a natureza jurídica, o capital
//   social, o porte, o nome fantasia, a data de abertura e o endereço.
// - O endereço só entra quando o que o cadastro já tem dele confere com o da Receita (a cidade, a UF, o CEP, a rua e o
//   número, cada um comparado só quando os dois têm): um endereço pela metade não ganha o pedaço de outro endereço.
// - Nunca muda a razão social, o regime, o e-mail, o telefone nem os sócios: o que destoa vira aviso no relatório do lote
//   (a situação cadastral que não é ATIVA, o regime que a Receita mostra diferente, o endereço que não confere).
// Puro (sem DOM e sem rede): a página faz a consulta e grava. Teste: tests/receita-cadastro.test.mjs.

// A BrasilAPI manda o CNAE como número: a subclasse 0121-1/01 chega 121101, sem o zero da frente — 6 dígitos ganham o
// zero antes de formatar.
export const formatarCnae = c => { let d = String(c ?? '').replace(/\D/g, ''); if (d.length === 6) d = '0' + d; return d.length === 7 ? `${d.slice(0, 4)}-${d.slice(4, 5)}/${d.slice(5)}` : String(c ?? ''); };

export const vazio = v => v == null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);

const limpo = v => { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); return s ? s : null; };
const digitos = v => String(v ?? '').replace(/\D/g, '');
export const normTexto = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[()[\].,;:'"\-/º°ª]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

// "RUA JOÃO DA SILVA" e "R. Joao da Silva" são a mesma rua: o tipo do logradouro sai da frente antes de comparar.
const TIPOS_DE_RUA = new Set(['rua', 'r', 'avenida', 'av', 'ave', 'travessa', 'tv', 'trav', 'estrada', 'est', 'rodovia', 'rod',
  'alameda', 'al', 'praca', 'pc', 'pca', 'linha', 'beco', 'servidao', 'largo', 'via', 'viela', 'acesso', 'loteamento', 'lot']);
const semTipo = v => { const p = normTexto(v).split(' ').filter(Boolean); while (p.length > 1 && TIPOS_DE_RUA.has(p[0])) p.shift(); return p.join(' '); };
const mesmaRua = (a, b) => { const x = semTipo(a), y = semTipo(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };
const mesmoNumero = (a, b) => { const x = digitos(a), y = digitos(b); return x && y ? x === y : normTexto(a) === normTexto(b); };

export function portePelaReceita(j) {
  if (j && j.opcao_pelo_mei === true) return 'MEI';
  const s = String((j && j.porte) || '').toUpperCase();
  if (s.includes('MICRO')) return 'ME';
  if (s.includes('PEQUENO')) return 'EPP';
  if (s.includes('DEMAIS')) return 'Demais';
  return null;
}

export const CAMPOS_ENDERECO = ['cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf'];
const ROTULO = {
  cnae_principal: 'CNAE principal', cnaes_secundarios: 'CNAEs secundários', natureza_juridica: 'natureza jurídica',
  capital_social: 'capital social', porte_empresa: 'porte', nome_fantasia: 'nome fantasia', data_abertura: 'data de abertura',
  cep: 'CEP', logradouro: 'rua', numero: 'número', complemento: 'complemento', bairro: 'bairro', cidade: 'cidade', uf: 'UF'
};
export const rotuloDoCampo = k => ROTULO[k] || k;

// As colunas que o lote lê do cadastro (nunca as credenciais).
export const COLUNAS_DO_LOTE = 'id, nome_principal, documento, regime_tributario, cnae_principal, cnaes_secundarios, natureza_juridica, '
  + 'capital_social, porte_empresa, nome_fantasia, data_abertura, cep, logradouro, numero, complemento, bairro, cidade, uf';

export function enderecoDaReceita(j) {
  const uf = limpo(j && j.uf);
  const cep = digitos(j && j.cep);
  return {
    cep: cep.length === 8 ? cep : null,
    logradouro: limpo([j && j.descricao_tipo_de_logradouro, j && j.logradouro].filter(Boolean).join(' ')),
    numero: limpo(j && j.numero),
    complemento: limpo(j && j.complemento),
    bairro: limpo(j && j.bairro),
    cidade: limpo(j && j.municipio),
    uf: uf ? uf.toUpperCase().slice(0, 2) : null
  };
}

// O endereço do cadastro e o da Receita: 'diferente' (com o porquê) quando um pedaço que os dois têm não confere.
export function confrontarEndereco(c, r) {
  const tem = k => !vazio(c[k]) && !vazio(r[k]);
  if (tem('uf') && normTexto(c.uf) !== normTexto(r.uf)) return { confere: false, motivo: 'a UF do cadastro é outra' };
  if (tem('cidade') && normTexto(c.cidade) !== normTexto(r.cidade)) return { confere: false, motivo: 'a cidade do cadastro é outra' };
  if (tem('cep') && digitos(c.cep) !== digitos(r.cep)) return { confere: false, motivo: 'o CEP do cadastro é outro' };
  if (tem('logradouro') && !mesmaRua(c.logradouro, r.logradouro)) return { confere: false, motivo: 'a rua do cadastro é outra' };
  if (tem('numero') && !mesmoNumero(c.numero, r.numero)) return { confere: false, motivo: 'o número do cadastro é outro' };
  return { confere: true, motivo: null };
}

// O que a Receita diz que o cadastro não diz igual: só aviso, nada é gravado por isso.
export function avisosDaReceita(c, j) {
  const avisos = [];
  const sit = limpo(j && j.descricao_situacao_cadastral);
  if (sit && sit.toUpperCase() !== 'ATIVA') {
    const desde = /^\d{4}-\d{2}-\d{2}$/.test(String(j.data_situacao_cadastral || '')) ? ' desde ' + j.data_situacao_cadastral.split('-').reverse().join('/') : '';
    avisos.push('na Receita a situação cadastral é ' + sit.toUpperCase() + desde);
  }
  const reg = String((c && c.regime_tributario) || '');
  const mei = j && typeof j.opcao_pelo_mei === 'boolean' ? j.opcao_pelo_mei : null;
  const simples = j && typeof j.opcao_pelo_simples === 'boolean' ? j.opcao_pelo_simples : null;
  if (reg === 'MEI' && mei === false) avisos.push('no cadastro é MEI, e na Receita não é mais MEI');
  else if (reg && reg !== 'MEI' && mei === true) avisos.push('no cadastro é ' + reg + ', e na Receita é MEI');
  else if (reg === 'Simples Nacional' && simples === false) avisos.push('no cadastro é do Simples, e na Receita não é optante pelo Simples');
  else if ((reg === 'Lucro Presumido' || reg === 'Lucro Real') && simples === true) avisos.push('no cadastro é ' + reg + ', e na Receita é optante pelo Simples');
  return avisos;
}

// O que o lote grava numa empresa: { upd, campos, endereco: 'preenchido' | 'completo' | 'diferente' | 'sem', motivo, avisos }.
export function preenchimentoPelaReceita(c, j) {
  const upd = {};
  if (vazio(c.cnae_principal) && j.cnae_fiscal) upd.cnae_principal = formatarCnae(j.cnae_fiscal) + (j.cnae_fiscal_descricao ? ' - ' + j.cnae_fiscal_descricao : '');
  if (vazio(c.cnaes_secundarios) && Array.isArray(j.cnaes_secundarios)) {
    const lista = j.cnaes_secundarios.filter(x => x && x.codigo).map(x => formatarCnae(x.codigo) + (x.descricao ? ' - ' + x.descricao : ''));
    if (lista.length) upd.cnaes_secundarios = lista;
  }
  if (vazio(c.natureza_juridica) && limpo(j.natureza_juridica)) upd.natureza_juridica = limpo(j.natureza_juridica);
  if (c.capital_social == null && j.capital_social != null && Number(j.capital_social) > 0) upd.capital_social = Number(j.capital_social);
  if (vazio(c.porte_empresa)) { const p = portePelaReceita(j); if (p) upd.porte_empresa = p; }
  if (vazio(c.nome_fantasia) && limpo(j.nome_fantasia)) upd.nome_fantasia = limpo(j.nome_fantasia);
  if (vazio(c.data_abertura) && /^\d{4}-\d{2}-\d{2}$/.test(String(j.data_inicio_atividade || ''))) upd.data_abertura = j.data_inicio_atividade;

  const r = enderecoDaReceita(j);
  const faltam = CAMPOS_ENDERECO.filter(k => vazio(c[k]) && !vazio(r[k]));
  let endereco = 'completo', motivo = null;
  if (CAMPOS_ENDERECO.every(k => vazio(r[k]))) endereco = 'sem';
  else {
    const conf = confrontarEndereco(c, r);
    if (!conf.confere) { endereco = 'diferente'; motivo = conf.motivo; }
    else if (faltam.length) { faltam.forEach(k => { upd[k] = r[k]; }); endereco = 'preenchido'; }
  }

  return { upd, campos: Object.keys(upd).map(rotuloDoCampo), endereco, motivo, avisos: avisosDaReceita(c, j) };
}

// A carteira de hoje: a linha de carteira_info com a entrada e sem a saída, ou com a saída depois de hoje
// (a mesma regra da Carteira e das Integrações). hoje = 'AAAA-MM-DD'.
export const naCarteiraHoje = (ci, hoje) => !!(ci && ci.entrada) && (!ci.saida || String(ci.saida) > String(hoje));
