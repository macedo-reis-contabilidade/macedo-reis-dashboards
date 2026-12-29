"""A NFS-e Nacional (e o evento dela) do XML que o Ambiente Nacional distribui, lida como o importador dos XMLs do sistema
lê (assets/js/importar-xml.js: o parseNfseNacional, o retencoesNfse e o parseEventoNfseNacional): a nota, o item do
serviço, a competência e as retenções com os mesmos campos e as mesmas regras, pra o banco gravar como a importação
grava. É o que a ponte das NFS-e tomadas (ponte/nfse.py) manda. Só a biblioteca padrão.

    ler(bruto) -> {'tipo': 'nfse', 'notas': [{'chave', 'doc': {...}, 'itens': [{...}]}]}
               |  {'tipo': 'evento', 'chave', 'evento', 'cancela', 'homologado'}
               Ilegivel quando não abre ou não é uma NFS-e Nacional nem um evento dela (o importador não grava)

O XML mesmo nunca sai do PC: daqui sai só o que a tela usa. XML com DOCTYPE ou ENTITY não é lido. O resultado é o do
importador, campo a campo: tests/harness/nfse-leitor.py roda os mesmos XMLs nos dois (o do sistema, no Chromium). Mudou a
leitura lá, mude aqui (e o LEITOR, pra ponte mandar de novo o que já mandou).
"""
import re
import xml.etree.ElementTree as ET

from .nfe import _dig, _filho, _num, _num_ou_nulo, _primeiro, _trim, _txt, doc_xml, RX_DATA
from .notas.xml import Ilegivel, abrir

LEITOR = '1'            # muda quando o que sai daqui muda: a ponte manda de novo as notas que já mandou

# a chave: o município, o ambiente e o tipo da inscrição (9), a inscrição federal (14, o CNPJ com letras), o número, o mês e a
# série da DPS (22), o código (4) e o dígito. O código aceita letras desde o leiaute 1.02 (a NT 009, em produção desde a noite de
# 08/12/2026; o XSD oficial, TSChaveNFSe); a chave de antes, só com dígitos nele, segue valendo
RX_CHAVE_NFSE = re.compile(r'\d{9}[0-9A-Z]{14}\d{22}[0-9A-Z]{4}\d')
CHAVES = 2              # muda quando o leitor passa a aceitar uma chave que recusava: a ponte lê de novo desde o NSU 0, uma vez,
                        # e manda só as notas que faltavam (ponte/nfse.py, o Estado)
UF_IBGE = {'11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO', '21': 'MA', '22': 'PI',
           '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES',
           '33': 'RJ', '35': 'SP', '41': 'PR', '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF'}
TP_RET_ISS = (1, 2, 3)                    # 1 não retido · 2 retido pelo tomador · 3 retido pelo intermediário
TP_RET_PCC = tuple(range(10))             # quais de PIS, Cofins e CSLL foram retidos (NT SE/CGNFS-e 007/2026)
# o cancelamento, por substituição, deferido por análise fiscal e de ofício (o 105105, o indeferido, não cancela)
EVENTOS_DE_CANCELAMENTO = ('101101', '105102', '105104', '305101')
RAIZES_DE_EVENTO = ('procEventoNFe', 'evento', 'retEnvEvento')


def _local(tag):
    return tag.rsplit('}', 1)[-1] if isinstance(tag, str) else ''


def _chave(s):
    """O chaveXml do importador: maiúsculas, só letras e números."""
    return re.sub(r'[^0-9A-Z]', '', str(s if s is not None else '').upper())


def _data(s):
    """O dataDe do importador: os 10 primeiros caracteres, sem as pontas, no formato AAAA-MM-DD; senão None."""
    d = _trim(s or '')[:10]
    return d if RX_DATA.fullmatch(d) else None


def _uf_do_ibge(c):
    return UF_IBGE.get(_dig(c)[:2])


def _codigo_em(v, aceitos):
    """O codigoEm do importador: o código de uma lista fechada, só os dígitos (1 ou 2), um dos aceitos; senão None."""
    t = _trim(v if v is not None else '')
    if not re.fullmatch(r'[0-9]{1,2}', t):
        return None
    n = int(t)
    return n if n in aceitos else None


def _crt(op_sn):
    """O crtDe do importador pelo opSimpNac: 2 MEI → 4 · 3 ME/EPP do Simples → 1 · outro → 3; sem ele, None."""
    if not op_sn:
        return None
    return 4 if op_sn == '2' else 1 if op_sn == '3' else 3


def retencoes(inf, dps):
    """O retencoesNfse do importador: a competência, o ISS retido (e por quem), o IRRF, a contribuição previdenciária, o PIS,
    a Cofins e a CSLL retidos (somados no vRetCSLL), o tipo da retenção deles e o total. O ausente fica None."""
    v_dps, v_nfse = _filho(dps, 'valores'), _filho(inf, 'valores')
    tp_iss = _codigo_em(_txt(v_dps, 'tpRetISSQN'), TP_RET_ISS)
    return {
        'data_competencia': _data(_txt(dps, 'dCompet')),
        'iss_retido_por': tp_iss,
        'iss_retido': 0 if tp_iss == 1 else _num_ou_nulo(_txt(v_nfse, 'vISSQN')) if tp_iss else None,
        'ret_irrf': _num_ou_nulo(_txt(v_dps, 'vRetIRRF')),
        'ret_inss': _num_ou_nulo(_txt(v_dps, 'vRetCP')),
        'ret_pcc': _num_ou_nulo(_txt(v_dps, 'vRetCSLL')),
        'ret_pcc_tipo': _codigo_em(_txt(v_dps, 'tpRetPisCofins'), TP_RET_PCC),
        'ret_total': _num_ou_nulo(_txt(v_nfse, 'vTotalRet')),
    }


def _item_servico(codigo, descricao, v_serv, desconto, pis_cst, v_pis, v_cofins):
    return {
        'n_item': 1, 'codigo': codigo or None, 'descricao': descricao or 'Serviço', 'ncm': None, 'cest': None, 'cfop': None,
        'unidade': 'SV', 'quantidade': 1, 'valor_unitario': v_serv, 'valor_total': v_serv, 'desconto': desconto,
        'icms_origem': None, 'icms_cst': None, 'csosn': None, 'pis_cst': pis_cst or None, 'cofins_cst': pis_cst or None,
        'icms_valor': 0, 'icms_st_valor': 0, 'ipi_valor': 0, 'pis_valor': v_pis, 'cofins_valor': v_cofins,
        'icms_base': None, 'icms_aliquota': None, 'icms_st_base': None,
    }


def _todos(raiz, nome):
    """Os elementos com o nome, na ordem do documento, a raiz também (o getElementsByTagNameNS do documento)."""
    return [e for e in raiz.iter() if _local(e.tag) == nome]


def _nota(inf):
    chave = _chave(re.sub(r'^NFS', '', str(inf.get('Id') or ''), flags=re.I))
    if not RX_CHAVE_NFSE.fullmatch(chave):
        raise Ilegivel('chave da NFS-e inválida')
    emit = _filho(inf, 'emit')
    dps = _primeiro(inf, 'infDPS')
    prest, toma = _filho(dps, 'prest'), _filho(dps, 'toma')
    serv, v_dps = _filho(dps, 'serv'), _filho(dps, 'valores')
    data = _data(_txt(dps, 'dhEmi')) or _data(_txt(dps, 'dCompet')) or _data(_txt(inf, 'dhProc'))
    if not data:
        raise Ilegivel('data de emissão ausente')
    ender_emit = _primeiro(emit, 'enderNac')
    # o tomador: CNPJ, CPF ou NIF (exterior); sem <toma> = não identificado (fica como PF, sem documento)
    dest_tipo, dest_doc, dest_uf = 'PF', None, None
    if toma is not None:
        if _txt(toma, 'CNPJ'):
            dest_tipo, dest_doc = 'PJ', doc_xml(_txt(toma, 'CNPJ'))
        elif _txt(toma, 'CPF'):
            dest_tipo, dest_doc = 'PF', doc_xml(_txt(toma, 'CPF'))
        elif _txt(toma, 'NIF') is not None or _primeiro(toma, 'cNaoNIF') is not None:
            dest_tipo, dest_doc = 'EX', _txt(toma, 'NIF') or None
        end_nac = _primeiro(toma, 'endNac')
        dest_uf = _uf_do_ibge(_txt(end_nac, 'cMun')) if end_nac is not None else \
            ('EX' if _primeiro(toma, 'endExt') is not None else None)
    op_sn = _txt(_primeiro(prest, 'regTrib'), 'opSimpNac')
    v_serv = _num(_txt(_primeiro(v_dps, 'vServPrest'), 'vServ'))
    desc_inc, desc_cond = _num(_txt(v_dps, 'vDescIncond')), _num(_txt(v_dps, 'vDescCond'))
    pc = _primeiro(v_dps, 'piscofins')
    c_serv = _primeiro(serv, 'cServ')
    itens = [_item_servico(_txt(c_serv, 'cTribNac'), _txt(c_serv, 'xDescServ'), v_serv, desc_inc + desc_cond,
                           _txt(pc, 'CST'), _num(_txt(pc, 'vPis')), _num(_txt(pc, 'vCofins')))]
    doc = {
        'modelo': 'nfse', 'serie': _txt(dps, 'serie'), 'numero': _txt(inf, 'nNFSe'), 'data_emissao': data,
        'tp_nf': None, 'finalidade': None, 'natureza_operacao': _txt(inf, 'xTribNac') or 'Serviço',
        'emit_doc': doc_xml(_txt(emit, 'CNPJ') or _txt(emit, 'CPF')) or None, 'emit_nome': _txt(emit, 'xNome'),
        'emit_uf': _txt(ender_emit, 'UF') or _uf_do_ibge(_txt(ender_emit, 'cMun')), 'emit_municipio': _txt(inf, 'xLocEmi'),
        'emit_ie': None, 'emit_crt': _crt(op_sn),
        'dest_doc': dest_doc, 'dest_tipo': dest_tipo, 'dest_nome': _txt(toma, 'xNome'), 'dest_uf': dest_uf,
        'dest_municipio': None, 'dest_ie': None, 'dest_ind_ie': None,
        'valor_total': max(0, v_serv - desc_inc), 'valor_produtos': v_serv, 'valor_desconto': desc_inc + desc_cond,
        'valor_frete': 0, 'icms': 0, 'icms_st': 0, 'ipi': 0, 'pis': _num(_txt(pc, 'vPis')), 'cofins': _num(_txt(pc, 'vCofins')),
        'cfop_principal': None, 'status': 'autorizada',
        **retencoes(inf, dps),
    }
    return {'chave': chave, 'doc': doc, 'itens': itens}


def ler(bruto):
    b = abrir(bruto)
    if b'<!DOCTYPE' in b[:4096].upper() or b'<!ENTITY' in b.upper():
        raise Ilegivel('tem DOCTYPE ou ENTITY')
    try:
        raiz = ET.fromstring(b)
    except ET.ParseError:
        raise Ilegivel('não é XML')
    rl = _local(raiz.tag)
    if rl in RAIZES_DE_EVENTO or (_primeiro(raiz, 'infEvento', True) is not None and _primeiro(raiz, 'chNFSe', True) is not None):
        if _primeiro(raiz, 'chNFSe', True) is None:
            raise Ilegivel('é um evento de NF-e')
        tipo = next((_local(e.tag)[1:] for e in raiz.iter() if re.fullmatch(r'e[0-9]{6}', _local(e.tag))), None)
        chave = _chave(_txt(raiz, 'chNFSe'))
        inf_ev = _primeiro(raiz, 'infEvento', True)
        return {'tipo': 'evento', 'chave': chave if RX_CHAVE_NFSE.fullmatch(chave) else None, 'evento': tipo,
                'cancela': tipo in EVENTOS_DE_CANCELAMENTO,
                'homologado': bool(_txt(inf_ev, 'dhProc') or _txt(inf_ev, 'nSeqEvento'))}
    if rl == 'pedRegEvento':
        raise Ilegivel('pedido de evento sem processamento')
    infs = _todos(raiz, 'infNFSe')
    if not infs:
        raise Ilegivel('não é NFS-e Nacional')
    return {'tipo': 'nfse', 'notas': [_nota(inf) for inf in infs]}
