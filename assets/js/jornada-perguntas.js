// ============================================================================
// MACEDO & REIS — O que as empresas perguntam sobre o fim da escala 6x1, com a resposta do Ministério do Trabalho
// (23/12/2026). A página oficial do MTE sobre o fim da escala tem 86 perguntas e respostas (PERGUNTAS_MTE, lida em
// 23/12/2026); aqui estão as que o cliente faz, com a resposta resumida nas nossas palavras: na dúvida, vale a página.
// Puro, sem tela: quem usa é a Escala 6x1 (dp-jornada.html) e o assistente.
//
// Cada item: { id, p (a pergunta), r (a resposta), mte (os números das perguntas de lá), base (a norma que a página
// cita), nosso (o que é leitura do escritório, não da página — vem dito) }.
// ============================================================================
export const PERGUNTAS_MTE = {
  quantas: 86,
  lidas: '2026-12-23',
  fonte: 'https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/fim-da-escala-6-x-1'
};

export const PERGUNTAS = [
  { id: 'porte', p: 'Vale para empresa pequena e para o MEI?', mte: [26], base: 'EC 141/2026, art. 5º',
    r: 'Vale. MEI, microempresa e empresa de pequeno porte seguem as mesmas datas: 42 horas e 2 folgas por semana desde 16/12/2026. Uma lei complementar pode criar medidas temporárias para elas, mas ainda não existe.' },
  { id: 'dias', p: 'As duas folgas precisam ser no sábado e no domingo?', mte: [6], base: 'Portaria MTE 2.041/2026, art. 4º',
    r: 'Não. São duas folgas de 24 horas por semana, seguidas ou separadas, uma delas de preferência no domingo. A empresa define os dias, respeitada a convenção.' },
  { id: 'domingo', p: 'Dá para abrir no domingo?', mte: [8, 9], base: 'Portaria MTE 2.041/2026, art. 5º; CLT, art. 386',
    r: 'Dá, com a escala de revezamento do mês num quadro à disposição da fiscalização. No comércio, cada um folga pelo menos 1 domingo a cada 3 semanas; nas outras atividades, de preferência 1 a cada 4. Para as mulheres, o revezamento é de 15 em 15 dias.' },
  { id: 'uma', p: 'Pode ter semana com uma folga só?', mte: [12], base: 'Portaria MTE 2.041/2026, art. 4º',
    r: 'Só com convenção ou acordo coletivo que preveja a compensação. Mesmo assim, ninguém passa de 6 dias seguidos de trabalho, e o mês fecha com a média de 2 folgas por semana: 9 folgas (8 em fevereiro de 28 dias).' },
  { id: 'chamar', p: 'Posso chamar o funcionário no dia de folga?', mte: [10], base: 'Portaria MTE 2.041/2026, art. 5º; Lei 605/1949, art. 9º',
    r: 'Só nas atividades em que a lei permite o trabalho no dia de descanso, e dando outra folga na mesma semana. Sem a outra folga, o dia é pago em dobro, e o pagamento não substitui a folga.' },
  { id: 'oito24', p: 'Trabalhar 8h24 por dia dá hora extra?', mte: [15], base: 'STF, ADI 8.041; Portaria MTE 2.041/2026, art. 2º',
    r: 'Não, até 15/12/2027, com as 42 horas em 5 dias iguais e sem convenção ou acordo que diga outra coisa. Para distribuir as horas de forma desigual entre os dias, é preciso negociação coletiva.' },
  { id: 'insalubre', p: 'E quem trabalha em atividade insalubre?', mte: [31], base: 'CLT, arts. 60 e 611-A, XIII',
    r: 'O dia acima de 8 horas, inclusive o de 8h24, pede licença prévia da autoridade ou autorização expressa em convenção ou acordo coletivo. A 12x36 fica fora dessa exigência.' },
  { id: 'salario', p: 'O salário pode cair com menos horas?', mte: [18, 19], base: 'EC 141/2026, art. 2º',
    r: 'Não, nem de forma proporcional às horas, também nos contratos em andamento. Quem recebe por mês já tem a segunda folga dentro do salário.' },
  { id: 'hora', p: 'E quem recebe por hora?', mte: [20], base: 'Portaria MTE 2.041/2026, art. 10',
    r: 'O valor da hora sobe para a remuneração do mês continuar a mesma. O exemplo do Ministério, arredondado para cima: R$ 3.300,00 por mês dão R$ 15,72 por hora com as 42 horas e R$ 16,50 com as 40.' },
  { id: 'escrito', p: 'Precisa de papel assinado com o funcionário?', mte: [36], base: 'Portaria MTE 2.041/2026, art. 6º; CLT, art. 468',
    r: 'Qualquer mudança de horário é comunicada por escrito ao funcionário.',
    nosso: 'peça a assinatura de ciência no comunicado. O Ministério não pede aditivo; se o contrato diz os dias ou o horário, o aditivo assinado pelos dois é o caminho mais seguro.' },
  { id: 'falta', p: 'Faltou sem justificar: perde as duas folgas?', mte: [23], base: 'Portaria MTE 2.041/2026, art. 12; Lei 605/1949, art. 6º',
    r: 'Não. As folgas continuam, e a empresa pode descontar o repouso daquela semana uma vez só. A falta justificada não tem desconto.' },
  { id: 'feriado', p: 'Feriado que cai na folga é pago em dobro?', mte: [24, 86], base: 'Portaria MTE 2.041/2026, art. 12; CLT, art. 468',
    r: 'Não. O pagamento do repouso e o do feriado não se somam, e não há folga extra. Mudar uma folga já programada só para ela cair no feriado, porém, pode ser considerado alteração prejudicial ao funcionário.' },
  { id: 'ferias', p: 'Em que dia as férias podem começar?', mte: [25], base: 'CLT, art. 134, § 3º',
    r: 'Nunca nos 2 dias antes de um feriado ou de uma folga. Com as folgas no sábado e no domingo, o começo fica de segunda a quarta; com folgas separadas, cada uma bloqueia os 2 dias antes dela.' },
  { id: 'banco', p: 'E o banco de horas que já existia?', mte: [35], base: 'Portaria MTE 2.041/2026, art. 13, § 5º',
    r: 'As horas juntadas até 15/12/2026 continuam valendo, compensadas ou pagas como diz o acordo que criou o banco. As de 16/12/2026 em diante seguem os limites novos.' },
  { id: 'multa', p: 'A fiscalização já multa?', mte: [37], base: 'Portaria MTE 2.041/2026, art. 17; CLT, art. 627',
    r: 'Nos primeiros 90 dias desde 16/12/2026 vale a dupla visita: a primeira orienta e pode dar prazo; se continuar errado, vem o auto de infração. Falta de registro, fraude e embaraço à fiscalização ficam fora disso, e o funcionário pode cobrar o que é devido desde 16/12/2026.' },
  { id: 'vale', p: 'O vale-alimentação pode cair com menos dias de trabalho?', mte: [85], base: '',
    r: 'Depende de como ele está na convenção, no contrato ou no regulamento da empresa.' },
  { id: 'aprendiz', p: 'Vale para aprendiz e estagiário?', mte: [82, 83], base: 'CLT, arts. 428 e 432; Lei 11.788/2008, art. 10',
    r: 'Para o aprendiz, sim: 2 folgas por semana, sem reduzir o salário. O estágio segue a lei própria, com até 4 ou 6 horas por dia.' }
];

// "Ministério do Trabalho, perguntas 8 e 9"
export const origemDaResposta = x => 'Ministério do Trabalho, ' + (x.mte.length === 1 ? 'pergunta ' : 'perguntas ') + x.mte.join(' e ');
// a resposta pronta pra colar na conversa com a empresa, com de onde veio
export function textoPraCopiar(x) {
  return '*' + x.p + '*\n' + x.r + (x.nosso ? '\nNossa orientação: ' + x.nosso : '') + '\n\n' + origemDaResposta(x) + ': ' + PERGUNTAS_MTE.fonte;
}
