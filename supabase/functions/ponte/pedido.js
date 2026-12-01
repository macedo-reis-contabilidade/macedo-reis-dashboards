// ============================================================
// O pedido de leitura do Domínio fora da hora (30/11/2026, o botão "Ler o Domínio agora" de Integrações › Domínio).
// Quem está na tela pede (dominio_pedir_leitura, no banco); a ponte do PC do escritório olha de 5 em 5 minutos, pega o
// pedido, roda a mesma leitura das 7h e diz como terminou:
//   { versao: 1, tipo: 'dominio', pedido: 'olhar', maquina?, ponte? }  → { ok, pedido: { id, pedido_em } | null }: só
//                                                                        diz se há um pedido (nada muda)
//   { versao: 1, tipo: 'dominio', pedido: 'pegar', maquina?, ponte? }  → o mesmo, e o pedido passa a "lendo"
//   { versao: 1, tipo: 'dominio', pedido: 'fim', id, ok, rodada?, codigo?, erro? }
//                                                                      → { ok, pedido: { id, situacao } | null }
// Quem decide é o banco (dominio_pedido_pegar e dominio_pedido_fim, que só o servidor executa: o pedido que espera há
// mais de 3 horas expira, a leitura que começou depois do pedido já o atende, um pedido por vez). Aqui, só a
// conferência do corpo, montado de novo só com os campos do contrato. Testes: tests/ponte-funcao.test.mjs.
// ============================================================
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONTROLE = /[\u0000-\u001f\u007f]+/g;

export const ACOES_DO_PEDIDO = ['olhar', 'pegar', 'fim'];

// o texto numa linha só, sem caractere de controle, até n caracteres
export function textoLimpo(v, n) {
  return typeof v === 'string' ? v.replace(CONTROLE, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '';
}

const recusa = (erro, campo) => ({ ok: false, erro, campo });

export function validarPedido(corpo) {
  const acao = corpo && corpo.pedido;
  if (!ACOES_DO_PEDIDO.includes(acao)) return recusa('a ação do pedido é olhar, pegar ou fim', 'pedido');
  if (acao !== 'fim') {
    const p = acao === 'olhar' ? { olhar: true } : {};
    const maquina = textoLimpo(corpo.maquina, 60);
    const ponte = textoLimpo(corpo.ponte, 20);
    if (maquina) p.maquina = maquina;
    if (ponte) p.ponte = ponte;
    return { ok: true, acao, p };
  }
  if (typeof corpo.id !== 'string' || !UUID.test(corpo.id)) return recusa('o id do pedido está fora do formato', 'id');
  if (typeof corpo.ok !== 'boolean') return recusa('o ok é verdadeiro ou falso', 'ok');
  if (corpo.rodada != null && (typeof corpo.rodada !== 'string' || !UUID.test(corpo.rodada))) return recusa('a rodada está fora do formato', 'rodada');
  if (corpo.codigo != null && !(Number.isInteger(corpo.codigo) && corpo.codigo >= 0 && corpo.codigo <= 255)) return recusa('o código de saída vai de 0 a 255', 'codigo');
  if (corpo.erro != null && typeof corpo.erro !== 'string') return recusa('o erro é um texto', 'erro');
  const p = { id: corpo.id.toLowerCase(), ok: corpo.ok };
  if (corpo.rodada) p.rodada = corpo.rodada.toLowerCase();
  if (corpo.codigo != null) p.codigo = corpo.codigo;
  const erro = textoLimpo(corpo.erro, 300);
  if (erro && !corpo.ok) p.erro = erro;
  return { ok: true, acao, p };
}
