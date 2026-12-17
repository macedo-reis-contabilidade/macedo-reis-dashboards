// ============================================================================
// MACEDO & REIS — A mensagem da abertura de MEI pro WhatsApp (17/12/2026, pedido do Samuel na Vitrine de serviços:
// "preciso de um check-list aqui com link pra enviar pro whats do cliente pra poder proceder com a abertura de MEI em nome
// da pessoa" e "é la que preciso que apareça, pra quando precisar mandar pra alguem eu só ir la").
//
// O botão "📲 Abertura de MEI pro WhatsApp" do cartão da Abertura de MEI abre esta janela: a mensagem pronta, com o link
// do formulário público (mei.html) e o que a pessoa precisa ter em mãos, na ordem das perguntas do formulário
// (assets/js/mei-abertura.js). A senha do gov.br não é pedida (a decisão do Samuel de 04/11/2026): a mensagem só diz que
// a conta tem de ser prata ou ouro. Sem imagens: a janela é a base comum do material da Vitrine (janela-whats.js, com
// semImagens). Nada é gravado. Quando a pessoa envia, o pedido vira tarefa na Agenda (o gatilho mei_sincronizar_tarefa),
// e a tarefa abre a ficha com as respostas.
// ============================================================================
import { criarJanelaWhats, ROTULO } from './janela-whats.js';
import { primeiroNome } from './mei-planos.js';

// o endereço do formulário a partir da página aberta (a Vitrine fica na raiz do site, ao lado do mei.html)
export const linkDoFormularioMei = base => new URL('mei.html', base).href;

// a mensagem pro WhatsApp; sem o nome, a saudação sem nome
export function mensagemDaAberturaMei({ nome, link } = {}) {
  const pn = primeiroNome(nome);
  return [
    pn ? 'Olá, ' + pn + '! Tudo bem?' : 'Olá! Tudo bem?',
    '',
    'Para abrirmos o seu MEI, preencha o formulário neste link (leva uns 10 minutos):',
    String(link || ''),
    '',
    'Antes de começar, tenha em mãos:',
    '☐ Sua conta gov.br nível prata ou ouro (é com ela que o MEI é aberto)',
    '☐ Documento com foto (RG ou CNH), frente e verso; pode ser foto do celular',
    '☐ Comprovante de endereço, se tiver',
    '☐ CPF, telefone e e-mail',
    '☐ Seu endereço residencial e, se o negócio funcionar em outro lugar, o endereço do negócio',
    '☐ Uma descrição do que a empresa vai fazer e de como você vai trabalhar',
    '',
    'O formulário também pergunta se você tem ou já teve empresa no seu nome, se está recebendo seguro-desemprego e se '
      + 'declarou Imposto de Renda nos últimos 2 anos. Nome fantasia e capital social são opcionais.',
    '',
    'Assim que você enviar, conferimos tudo e retornamos com o próximo passo.'
  ].join('\n');
}

let janela = null;
function criar() {
  return criarJanelaWhats({
    id: 'am', ov: 'ovAberturaMei', titulo: 'Abertura de MEI pro WhatsApp', foco: 'amNome', semImagens: true,
    campos: `
      <label style="display:block; margin:6px 0 2px;"><span style="display:block; ${ROTULO} margin-bottom:4px;">Nome da pessoa (opcional: vai na saudação)</span>
        <input id="amNome" class="input" type="text" maxlength="120" autocomplete="off" style="width:100%; max-width:420px;"></label>
      <p style="margin:8px 0 0; font-size:12.5px; color:var(--text-muted); line-height:1.5;">Quando a pessoa enviar, o pedido chega na Agenda como tarefa do Societário, com prioridade alta e o link das respostas e dos documentos. A ficha fica em Societário › Aberturas de MEI.</p>
      <p style="margin:6px 0 0; font-size:12.5px; line-height:1.5;"><span style="color:var(--text-muted);">O formulário:</span> <a id="amLink" href="mei.html" target="_blank" rel="noopener" style="color:var(--brand-light); word-break:break-all;"></a></p>`,
    instrucao: 'Copie a mensagem e cole na conversa do WhatsApp com a pessoa.',
    ligar(j) {
      document.getElementById('amNome').addEventListener('input', () => j.redesenharDepois());
    },
    iniciar(s, opc) {
      s.st.link = linkDoFormularioMei(opc.base || location.href);
      document.getElementById('amNome').value = opc.nome || '';
      const a = document.getElementById('amLink');
      a.href = s.st.link; a.textContent = s.st.link;
    },
    async gerar(s) {
      return {
        canvases: [],
        mensagem: mensagemDaAberturaMei({ nome: document.getElementById('amNome').value, link: s.st.link }),
        pronto: 'Mensagem pronta: copie e cole na conversa.'
      };
    },
    legenda: () => '', nomeDoArquivo: () => ''
  });
}

// abre a janela. opc: { nome?, base? } (base: o endereço da página, pro link; sem ela, o da página aberta)
export function abrirAberturaMei(opc = {}) {
  if (!janela) janela = criar();
  return janela.abrir(opc);
}
