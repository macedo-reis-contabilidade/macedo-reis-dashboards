"""O Domínio de verdade: o banco do Domínio Web (SQL Anywhere 17, o de produção, ao vivo) por ODBC, só leitura.

Cada bloco tem a sua consulta num arquivo em ponte/consultas/ — empresas.sql, folha.sql, fiscal.sql, contabil.sql,
desde a versão 2 do pacote (05/11/2026) faturamento.sql, compras.sql e folha_valores.sql e, desde a versão 3 (também
05/11/2026), origens.sql, cruzamentos.sql, saldos.sql, andamento.sql e encerramento.sql, desde a versão 4
(09/11/2026), jornadas.sql, desde a versão 5 (11/11/2026, o Comparativo tributário), saidas_cfop.sql,
entradas_icms.sql, servicos_iss.sql, piscofins.sql, presumido.sql e resultado.sql e, desde a versão 6 (10/12/2026, os
prazos do DP no vigia), dp_ferias.sql, dp_experiencia.sql, dp_afastamentos.sql e dp_esocial.sql.
Consulta que ainda tem a linha "-- A CONFERIR" não roda: o bloco fica de fora da rodada (vai pro `faltou` do
pacote) e o resto segue. Sem a de empresas, a rodada não manda nada.

O que cada consulta recebe e devolve (o contrato está em fonte.py):
    empresas.sql   sem parâmetro                      -> codigo, documento, nome, ativa
    folha.sql      ? = primeiro dia do mês (date),    -> codigo + os campos do bloco, UMA linha por empresa
    fiscal.sql     ? = último dia do mês (date),         (já contado: COUNT/SUM com GROUP BY da empresa)
    contabil.sql   nessa ordem
    faturamento.sql, compras.sql, folha_valores.sql, origens.sql, cruzamentos.sql, saldos.sql: o mesmo
    saidas_cfop.sql, entradas_icms.sql, servicos_iss.sql, piscofins.sql, presumido.sql, resultado.sql: o mesmo
    andamento.sql  o primeiro e o último dia do mês de hoje (a foto do dia, uma vez por rodada)
    encerramento.sql  ? = 1º de janeiro, ? = 31 de dezembro do ano (uma vez por ano lido)
    jornadas.sql   ? = hoje (date), ? = o salário do art. 8º da EC 141 (numeric) -> uma linha por empresa e GRUPO de
                   empregados (o grupo do contrato, fonte.GRUPO_JORNADAS), já contada (a foto do dia, uma vez por rodada)
    dp_ferias.sql, dp_experiencia.sql, dp_afastamentos.sql, dp_esocial.sql  ? = hoje (date) -> uma linha por empresa,
                   já contada, só das empresas com algum número (a foto do dia, uma vez por rodada)
Se a consulta precisar das datas mais de uma vez, use um WITH no começo que as receba uma vez só.
Os nomes das colunas do resultado têm que ser os do contrato (use AS); maiúscula ou minúscula tanto faz.

O pyodbc só é importado na hora de abrir a conexão — sem ele (nos testes, no Linux), tudo o mais funciona, e uma
rodada em que todas as consultas ainda estão "A CONFERIR" nem tenta conectar.
"""
import calendar
import datetime
import pathlib

from .fonte import Fonte, ConsultaAConferir

MARCA = '-- A CONFERIR'
PASTA_CONSULTAS = pathlib.Path(__file__).with_name('consultas')
TEMPO_CONEXAO = 15    # segundos pra abrir a conexão
TEMPO_CONSULTA = 600  # segundos por consulta, quando o driver aceita (o do SQL Anywhere 17 recusa: fica o do Agendador)
# o que o driver responde quando não aceita pôr a conexão em só leitura (atributo que ele não conhece)
SO_LEITURA_RECUSADA = ('HYC00', 'HY092', 'HY024')


def a_conferir(texto):
    return any(linha.strip().upper().startswith(MARCA) for linha in texto.splitlines())


def limites_do_mes(mes):
    ano, m = (int(x) for x in mes.split('-'))
    return datetime.date(ano, m, 1), datetime.date(ano, m, calendar.monthrange(ano, m)[1])


def abrir_odbc(conexao):
    import pyodbc   # aqui dentro de propósito: os testes rodam sem o pyodbc
    try:
        con = pyodbc.connect(conexao, autocommit=True, readonly=True, timeout=TEMPO_CONEXAO)
    except pyodbc.Error as e:
        if not (e.args and str(e.args[0]) in SO_LEITURA_RECUSADA):
            raise
        # o driver não aceita o modo só leitura na conexão: o usuário externo do Domínio já é só de leitura
        con = pyodbc.connect(conexao, autocommit=True, timeout=TEMPO_CONEXAO)
    # o texto (o nome da empresa, a descrição da tabela) vem do driver já em UTF-16, com os acentos certos, qualquer
    # que seja a página de código do banco e a do Windows (29/10/2026: o risco do acento, da fila de 22/10)
    con.setdecoding(pyodbc.SQL_CHAR, encoding='utf-16le', ctype=pyodbc.SQL_WCHAR)
    try:
        con.timeout = TEMPO_CONSULTA   # o pyodbc pede ao driver (SQLSetConnectAttr) e aplica a cada cursor
        con.cursor().close()
    except pyodbc.Error:
        # 02/11/2026: o driver do SQL Anywhere 17 recusa o tempo-limite na conexão ("Driver not capable", HYC00) —
        # com o login já feito, a conexão dava "não abriu". Sem tempo-limite por consulta: fica o do Agendador
        try:
            con.timeout = 0
        except pyodbc.Error:
            pass
    return con


class FonteDominio(Fonte):
    def __init__(self, conexao, pasta_consultas=None, conectar=None):
        self._conexao = conexao
        self._pasta = pathlib.Path(pasta_consultas) if pasta_consultas else PASTA_CONSULTAS
        self._conectar = conectar or abrir_odbc   # os testes passam uma conexão de mentira
        self._con = None

    def _sql(self, bloco):
        arq = self._pasta / f'{bloco}.sql'
        if not arq.is_file():
            raise ConsultaAConferir(bloco)
        texto = arq.read_text(encoding='utf-8-sig')
        if a_conferir(texto) or not texto.strip():
            raise ConsultaAConferir(bloco)
        return texto

    def _abrir(self):
        if self._con is None:
            self._con = self._conectar(self._conexao)
        return self._con

    def _consultar(self, bloco, parametros=()):
        sql = self._sql(bloco)              # antes de conectar: consulta a conferir nem abre a conexão
        cur = self._abrir().cursor()
        try:
            if parametros:
                cur.execute(sql, list(parametros))
            else:
                cur.execute(sql)
            nomes = [str(d[0]).lower() for d in (cur.description or ())]
            return [dict(zip(nomes, linha)) for linha in cur.fetchall()]
        finally:
            try:
                cur.close()
            except Exception:
                pass

    def empresas(self):
        return self._consultar('empresas')

    def folha(self, mes):
        return self._consultar('folha', limites_do_mes(mes))

    def fiscal(self, mes):
        return self._consultar('fiscal', limites_do_mes(mes))

    def contabil(self, mes):
        return self._consultar('contabil', limites_do_mes(mes))

    def faturamento(self, mes):
        return self._consultar('faturamento', limites_do_mes(mes))

    def compras(self, mes):
        return self._consultar('compras', limites_do_mes(mes))

    def folha_valores(self, mes):
        return self._consultar('folha_valores', limites_do_mes(mes))

    # a versão 3 (05/11/2026): o andamento das contabilidades
    def origens(self, mes):
        return self._consultar('origens', limites_do_mes(mes))

    def cruzamentos(self, mes):
        return self._consultar('cruzamentos', limites_do_mes(mes))

    def saldos(self, mes):
        return self._consultar('saldos', limites_do_mes(mes))

    # a versão 5 (11/11/2026): o que o Comparativo tributário apura pelas notas e pela contabilidade
    def saidas_cfop(self, mes):
        return self._consultar('saidas_cfop', limites_do_mes(mes))

    def entradas_icms(self, mes):
        return self._consultar('entradas_icms', limites_do_mes(mes))

    def servicos_iss(self, mes):
        return self._consultar('servicos_iss', limites_do_mes(mes))

    def piscofins(self, mes):
        return self._consultar('piscofins', limites_do_mes(mes))

    def presumido(self, mes):
        return self._consultar('presumido', limites_do_mes(mes))

    def resultado(self, mes):
        return self._consultar('resultado', limites_do_mes(mes))

    def andamento(self, mes):
        return self._consultar('andamento', limites_do_mes(mes))

    def encerramento(self, ano):
        return self._consultar('encerramento', (datetime.date(int(ano), 1, 1), datetime.date(int(ano), 12, 31)))

    # a versão 4 (09/11/2026): a jornada dos funcionários
    def jornadas(self, hoje, teto):
        return self._consultar('jornadas', (hoje, teto))

    # a versão 6 (10/12/2026): os prazos do DP
    def dp_ferias(self, hoje):
        return self._consultar('dp_ferias', (hoje,))

    def dp_experiencia(self, hoje):
        return self._consultar('dp_experiencia', (hoje,))

    def dp_afastamentos(self, hoje):
        return self._consultar('dp_afastamentos', (hoje,))

    def dp_esocial(self, hoje):
        return self._consultar('dp_esocial', (hoje,))

    def fechar(self):
        if self._con is not None:
            try:
                self._con.close()
            finally:
                self._con = None
