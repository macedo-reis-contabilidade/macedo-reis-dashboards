"""py -3 -m ponte conferir | rodar [--falso] [--sem-enviar] [--saida arquivo.json] [--meses N]
   py -3 -m ponte receita conferir | rodar [--demonstracao | --falso] [--sem-enviar] [--saida arquivo.json]
                                           [--so servico,servico] [--empresas N]   (a ponte da Receita)
   py -3 -m ponte receita relatorios        (os PDFs do relatório de situação fiscal que faltam, pro Drive — sem o Serpro)
   py -3 -m ponte receita parcelas [--demonstracao | --falso] [--sem-enviar] [--empresas N]
                                            (a guia da parcela do mês dos parcelamentos do Simples e do MEI, pro Drive e
                                             pro andamento da tarefa — ponte/receita/parcelas.py; cada emissão é uma
                                             chamada paga)
   py -3 -m ponte notas rodar [--sem-enviar] [--saida arquivo.json] [--falso] [--tudo] [--empresa CODIGO]
                                            (as notas de compra das empresas autorizadas — ponte/notas/)
   py -3 -m ponte entradas rodar [--sem-enviar] [--falso]
                                            (a data de entrada das notas de fora do RS das empresas da SEDIF/DeSTDA —
                                             ponte/entradas.py)
   py -3 -m ponte sedif rodar [--sem-enviar] [--falso] [--tudo]
                                            (as notas de entrada das empresas da SEDIF/DeSTDA, com os itens, lidas do
                                             XML que a Domínio guarda — ponte/sedif.py)
   py -3 -m ponte catalogo rodar [--sem-enviar] [--falso]
                                            (as notas de venda que o catálogo da Domínio tem e a escrita fiscal não, dos
                                             meses fechados — ponte/catalogo.py, 28/12/2026)
   py -3 -m ponte nfse rodar [--sem-enviar] [--falso] [--tudo] [--empresa ID]
                                            (as NFS-e tomadas e prestadas das empresas da carteira, do Ambiente
                                             Nacional, com a competência e as retenções — ponte/nfse.py; no fim, os
                                             XML pro Drive. --empresa: só a empresa cujo id no sistema começa assim
                                             — os 8 do log bastam —, lida de novo desde o NSU 0)
   py -3 -m ponte nfse xml                  (manda pro Drive da empresa os XML das NFS-e que esperam no PC, sem
                                             perguntar ao Ambiente Nacional — ponte/nfse_drive.py, 09/12/2026)
   py -3 -m ponte chave [--trocar]          (gera a chave da ponte no config.ini e mostra só a impressão digital)
   py -3 -m ponte dominio conexao [--esperar] | tabelas [--procurar termo] [--saida arquivo.txt]
                          | sql "SELECT …" | --arquivo consulta.sql [--mes AAAA-MM] [--linhas N]
                                            (a ligação com o banco do Domínio Web — ponte/dominio.py)
   py -3 -m ponte dominio pedidos [--falso] (o pedido de leitura fora da hora, o botão "Ler o Domínio agora": a tarefa
                                             "Ponte Domínio (pedidos)", de 5 em 5 minutos — ponte/pedidos.py)"""
import argparse
import sys

if sys.version_info < (3, 11):
    sys.exit('A ponte do Domínio pede o Python 3.11 ou mais novo (py -0p mostra os instalados).')

from . import VERSAO, config
from .log import saida_tolerante


def _meses(texto):
    try:
        n = int(texto)
    except ValueError:
        raise argparse.ArgumentTypeError('tem que ser um número inteiro')
    if not 1 <= n <= config.MESES_MAX:
        raise argparse.ArgumentTypeError(f'de 1 a {config.MESES_MAX}')
    return n


def _servicos(texto):
    from .receita import SERVICOS
    lista = [s.strip() for s in texto.split(',') if s.strip()]
    errados = [s for s in lista if s not in SERVICOS]
    if not lista or errados:
        raise argparse.ArgumentTypeError('use um ou mais de: ' + ','.join(SERVICOS)
                                         + (f" (não conheço: {', '.join(errados)})" if errados else ''))
    return list(dict.fromkeys(lista))


def _empresas(texto):
    try:
        n = int(texto)
    except ValueError:
        raise argparse.ArgumentTypeError('tem que ser um número inteiro')
    if n < 1:
        raise argparse.ArgumentTypeError('tem que ser 1 ou mais')
    return n


def _id_da_empresa(texto):
    """O começo do id da empresa no sistema (o do log, entre colchetes): de 8 a 36 letras de a a f, números e hífens."""
    import re
    t = (texto or '').strip().strip('[]').lower()
    if not re.fullmatch(r'[0-9a-f][0-9a-f-]{7,35}', t):
        raise argparse.ArgumentTypeError('tem que ser o começo do id da empresa no sistema, como no log (8 letras ou mais)')
    return t


def _mes(texto):
    import re
    m = re.fullmatch(r'(\d{4})-(\d{2})', texto.strip())
    if not m or not 1 <= int(m.group(2)) <= 12:
        raise argparse.ArgumentTypeError('no formato AAAA-MM (ex.: 2026-09)')
    return texto.strip()


def _linhas(texto):
    from .dominio import LINHAS_MAX
    try:
        n = int(texto)
    except ValueError:
        raise argparse.ArgumentTypeError('tem que ser um número inteiro')
    if not 1 <= n <= LINHAS_MAX:
        raise argparse.ArgumentTypeError(f'de 1 a {LINHAS_MAX}')
    return n


def main(argv=None):
    saida_tolerante()
    p = argparse.ArgumentParser(prog='py -3 -m ponte', description=f'Ponte do Domínio {VERSAO}')
    sub = p.add_subparsers(dest='comando', required=True)
    sub.add_parser('conferir', help='confere o PC, a configuração, a conexão e o sistema — não grava nem manda nada')
    r = sub.add_parser('rodar', help='a rodada: lê o Domínio, monta o pacote, manda, registra')
    r.add_argument('--falso', action='store_true', help='lê do Domínio de mentira (empresas inventadas)')
    r.add_argument('--sem-enviar', action='store_true', help='não manda: mostra o resumo (e grava o pacote com --saida)')
    r.add_argument('--saida', metavar='arquivo.json', help='grava o pacote neste arquivo')
    r.add_argument('--meses', type=_meses, metavar='N',
                   help=f'quantos meses, contando o atual (padrão: o do config.ini, ou {config.MESES_PADRAO}; até {config.MESES_MAX})')
    rec = sub.add_parser('receita', help='a ponte da Receita (Integra Contador do Serpro) — o LEIA-ME explica')
    rsub = rec.add_subparsers(dest='acao', required=True)
    rsub.add_parser('conferir', help='confere a [integra], o certificado, o token e o sistema — não grava nem manda nada')
    rr = rsub.add_parser('rodar', help='a rodada: pede as empresas ao sistema, consulta o Serpro, manda, registra')
    modo = rr.add_mutually_exclusive_group()
    modo.add_argument('--demonstracao', action='store_true',
                      help='usa o ambiente de demonstração do Serpro (respostas fixas, sem custo)')
    modo.add_argument('--falso', action='store_true', help='usa o Serpro de mentira dos testes (só manda pra endereço local)')
    rr.add_argument('--sem-enviar', action='store_true', help='não manda: mostra o resumo (e grava o pacote com --saida)')
    rr.add_argument('--saida', metavar='arquivo.json', help='grava o pacote neste arquivo (sem pasta = na pasta da ponte)')
    rr.add_argument('--so', type=_servicos, metavar='servico,servico',
                    help='roda só estes, agora, fora do calendário: autorizacao,pgdas,faturamento,caixa_postal,situacao_fiscal')
    rr.add_argument('--empresas', type=_empresas, metavar='N', help='só as N primeiras empresas da lista')
    rsub.add_parser('relatorios', help='manda pro Drive os PDFs do relatório de situação fiscal que faltam (sem consultar o Serpro)')
    rp = rsub.add_parser('parcelas', help='a guia da parcela do mês dos parcelamentos do Simples e do MEI (cada emissão é paga)')
    modo_p = rp.add_mutually_exclusive_group()
    modo_p.add_argument('--demonstracao', action='store_true',
                        help='usa o ambiente de demonstração do Serpro (sem custo; nada vai pro sistema)')
    modo_p.add_argument('--falso', action='store_true', help='usa o Serpro de mentira dos testes (só manda pra endereço local)')
    rp.add_argument('--sem-enviar', action='store_true', help='consulta e emite (na produção, as chamadas contam), sem mandar e sem lembrar')
    rp.add_argument('--empresas', type=_empresas, metavar='N', help='só as N primeiras empresas da lista')
    nt = sub.add_parser('notas', help='as notas de compra das empresas autorizadas (ponte/notas/) — o LEIA-ME explica')
    nsub = nt.add_subparsers(dest='acao', required=True)
    nr = nsub.add_parser('rodar', help='pede a lista ao sistema, lê as notas da Domínio, manda, registra')
    nr.add_argument('--sem-enviar', action='store_true', help='lê e conta (todas as autorizadas); não manda nem grava o estado')
    nr.add_argument('--saida', metavar='arquivo.json', help='grava os pacotes neste arquivo (sem pasta = na pasta da ponte)')
    nr.add_argument('--falso', action='store_true', help='lê da Domínio de mentira (só manda pra endereço local)')
    nr.add_argument('--tudo', action='store_true', help='a janela inteira, desde a data da autorização')
    nr.add_argument('--empresa', type=_empresas, metavar='CODIGO', help='só esta empresa (o código do Domínio), se estiver na lista')
    en = sub.add_parser('entradas', help='a data de entrada das notas de fora do RS das empresas da SEDIF/DeSTDA (ponte/entradas.py)')
    esub = en.add_subparsers(dest='acao', required=True)
    er = esub.add_parser('rodar', help='pede a lista ao sistema, lê da Domínio a chave e a data de entrada, manda')
    er.add_argument('--sem-enviar', action='store_true', help='lê e conta; não manda')
    er.add_argument('--falso', action='store_true', help='lê da Domínio de mentira (só manda pra endereço local)')
    sd = sub.add_parser('sedif', help='as notas de entrada das empresas da SEDIF/DeSTDA, com os itens (ponte/sedif.py)')
    ssub = sd.add_subparsers(dest='acao', required=True)
    sr = ssub.add_parser('rodar', help='pede a lista ao sistema, lê da Domínio as notas e o XML que ela guarda, manda')
    sr.add_argument('--sem-enviar', action='store_true', help='lê e conta; não manda nem grava o estado')
    sr.add_argument('--falso', action='store_true', help='lê da Domínio de mentira (só manda pra endereço local)')
    sr.add_argument('--tudo', action='store_true', help='manda de novo as notas da janela, mesmo as que já foram')
    ct = sub.add_parser('catalogo', help='as notas de venda do catálogo da Domínio que não estão na escrita fiscal (ponte/catalogo.py)')
    csub = ct.add_subparsers(dest='acao', required=True)
    cr = csub.add_parser('rodar', help='pede a lista ao sistema, compara o catálogo com a escrita, nota a nota, manda')
    cr.add_argument('--sem-enviar', action='store_true', help='lê e conta; não manda')
    cr.add_argument('--falso', action='store_true', help='lê da Domínio de mentira (só manda pra endereço local)')
    nf = sub.add_parser('nfse', help='as NFS-e tomadas e prestadas das empresas da carteira, do Ambiente Nacional (ponte/nfse.py)')
    nfsub = nf.add_subparsers(dest='acao', required=True)
    nfr = nfsub.add_parser('rodar', help='pede a lista ao sistema, pergunta ao ADN, lê as notas, manda as tomadas e as prestadas')
    nfr.add_argument('--sem-enviar', action='store_true', help='pergunta, lê e conta; não manda nem grava o estado')
    nfr.add_argument('--falso', action='store_true', help='o ADN de mentira (só manda pra endereço local)')
    nfr.add_argument('--tudo', action='store_true', help='lê de novo desde o começo e manda de novo as notas da janela')
    nfr.add_argument('--empresa', type=_id_da_empresa, metavar='ID',
                     help='só a empresa cujo id no sistema começa assim (os 8 do log bastam), lida de novo desde o NSU 0')
    nfsub.add_parser('xml', help='manda pro Drive os XML das NFS-e que esperam no PC, sem perguntar ao ADN (ponte/nfse_drive.py)')
    ch = sub.add_parser('chave', help='gera a chave da ponte (x-chave) no config.ini e mostra só a impressão digital')
    ch.add_argument('--trocar', action='store_true', help='troca a chave que existe (pede confirmação)')
    dom = sub.add_parser('dominio', help='a ligação com o banco do Domínio Web: conexao, tabelas, sql — o LEIA-ME explica')
    dsub = dom.add_subparsers(dest='acao', required=True)
    dc = dsub.add_parser('conexao', help='pergunta o endereço, o usuário e a senha, grava no config.ini e testa')
    dc.add_argument('--esperar', action='store_true', help='no fim, espera o Enter (a janela não fecha antes de ler)')
    dt = dsub.add_parser('tabelas', help='o catálogo do banco (só a estrutura, nenhum dado) num arquivo da pasta da ponte')
    dt.add_argument('--procurar', metavar='termo', help='mostra as tabelas e as colunas cujo nome ou descrição tem o termo')
    dt.add_argument('--saida', metavar='arquivo.txt', help='grava neste arquivo (sem pasta = na pasta da ponte)')
    ds = dsub.add_parser('sql', help='roda uma consulta só de leitura e mostra até 50 linhas — só contagem e soma')
    ds.add_argument('consulta', nargs='?', help='o SELECT, entre aspas')
    ds.add_argument('--arquivo', metavar='consulta.sql', help='lê a consulta deste arquivo')
    ds.add_argument('--mes', type=_mes, metavar='AAAA-MM', help='passa o primeiro e o último dia do mês nos dois ?')
    ds.add_argument('--linhas', type=_linhas, metavar='N', help='quantas linhas mostrar (padrão 50)')
    dp = dsub.add_parser('pedidos', help='olha se pediram a leitura na tela (o botão "Ler o Domínio agora") e, se sim, lê agora')
    dp.add_argument('--falso', action='store_true', help='lê do Domínio de mentira (só fala com um sistema local)')
    args = p.parse_args(argv)

    if args.comando == 'chave':
        from .chave import chave
        return chave(trocar=args.trocar)

    if args.comando == 'dominio':
        from . import dominio
        if args.acao == 'conexao':
            return dominio.conexao(esperar=args.esperar)
        if args.acao == 'tabelas':
            return dominio.tabelas(procurar=args.procurar, saida=args.saida)
        if args.acao == 'pedidos':
            from .pedidos import rodar as rodar_pedidos
            return rodar_pedidos(falso=args.falso)
        if bool(args.consulta) == bool(args.arquivo):
            p.error('dominio sql: passe a consulta entre aspas OU --arquivo consulta.sql')
        return dominio.sql(consulta=args.consulta, arquivo=args.arquivo, mes=args.mes, linhas=args.linhas)

    if args.comando == 'entradas':
        from .entradas import rodar as rodar_entradas
        return rodar_entradas(sem_enviar=args.sem_enviar, falso=args.falso)

    if args.comando == 'sedif':
        from .sedif import rodar as rodar_sedif
        return rodar_sedif(sem_enviar=args.sem_enviar, falso=args.falso, tudo=args.tudo)

    if args.comando == 'catalogo':
        from .catalogo import rodar as rodar_catalogo
        return rodar_catalogo(sem_enviar=args.sem_enviar, falso=args.falso)

    if args.comando == 'nfse':
        if args.acao == 'xml':
            from .nfse_drive import rodar as rodar_xml
            return rodar_xml()
        from .nfse import rodar as rodar_nfse
        return rodar_nfse(sem_enviar=args.sem_enviar, falso=args.falso, tudo=args.tudo, empresa=args.empresa)

    if args.comando == 'notas':
        from .notas.rodada import rodar as rodar_notas
        return rodar_notas(sem_enviar=args.sem_enviar, saida=args.saida, falso=args.falso, tudo=args.tudo,
                           empresa=args.empresa)

    if args.comando == 'receita':
        if args.acao == 'conferir':
            from .receita.conferir import conferir as conferir_receita
            return conferir_receita()
        if args.acao == 'relatorios':
            from .receita.relatorios import rodar as rodar_relatorios
            return rodar_relatorios()
        if args.acao == 'parcelas':
            from .receita.parcelas import rodar as rodar_parcelas
            return rodar_parcelas(demonstracao=args.demonstracao, falso=args.falso, sem_enviar=args.sem_enviar,
                                  empresas_max=args.empresas)
        from .receita.rodada import rodar as rodar_receita
        return rodar_receita(demonstracao=args.demonstracao, falso=args.falso, sem_enviar=args.sem_enviar,
                             saida=args.saida, so=args.so, empresas_max=args.empresas)
    if args.comando == 'conferir':
        from .conferir import conferir
        return conferir()
    from .rodada import rodar
    return rodar(falso=args.falso, sem_enviar=args.sem_enviar, saida=args.saida, meses=args.meses)


if __name__ == '__main__':
    sys.exit(main())
