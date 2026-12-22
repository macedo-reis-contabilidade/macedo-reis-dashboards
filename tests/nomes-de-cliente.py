"""Confere se o que vai pro repositório tem nome, CNPJ ou CPF de cliente (a regra 9 do CLAUDE.md: o repositório é público).

A lista nunca fica aqui. Quem roda a tira do banco na hora, num arquivo FORA do repositório, e a apaga no fim:

    select json_agg(json_build_object('nome', nome_principal, 'fantasia', nome_fantasia, 'documento', documento)) as lista
    from clientes
    (dá pra juntar os sócios, os contatos e os funcionários na mesma lista, só com o "nome")

    python tests/nomes-de-cliente.py <lista>                        # todos os arquivos do git
    python tests/nomes-de-cliente.py <lista> --desde origin/main    # só o que entrou desde um commit (e o texto dos commits)
    python tests/nomes-de-cliente.py <lista> --soltas               # nos arquivos todos, também a palavra própria sozinha

O nome inteiro (a razão social ou o fantasia, com duas palavras ou mais, sem LTDA, ME… e sem o CNPJ e o CPF do MEI) e o
documento valem sempre. A palavra própria sozinha — o nome curto, como a equipe fala da empresa — vale no --desde e no
--soltas: a de 4 letras ou mais, de até 3 empresas, que o repositório quase não escreve (aí vem também a palavra comum:
é pra olhar). No --desde, o que a linha mudada já trazia antes não conta de novo.

Só diz o arquivo, a linha e o começo do nome, nunca o nome inteiro (a saída vai parar em log). Com achado, sai com 1. O
arquivo da lista pode ser o que o conector do Supabase salva: a lista é achada dentro do texto. Não entra no rodar-tudo.py
(sem a lista não há o que conferir).
"""
import collections, json, pathlib, re, subprocess, sys, unicodedata

RAIZ = pathlib.Path(__file__).resolve().parents[1]
BINARIO = re.compile(r'\.(png|ico|jpe?g|pdf|docx|xlsx?|woff2?|zip|webp|gif|svg|mp3)$', re.I)
# o próprio escritório, e o nome de empresa que é palavra de todo dia
DA_CASA = {'macedo reis', 'macedo reis contabilidade', 'diego reis', 'diego reis contabilidade', 'samuel reis', 'dominio sistemas'}
# o que os testes usam: a empresa de mentira que também está no banco e os documentos de exemplo
DE_MENTIRA = {'teste', 'testes', 'exemplo', 'modelo', 'ficticia'}
DE_EXEMPLO = {'52998224725', '12345678909', '11144477735', '12345678000195', '00000000000191', '11222333000181'}
COMUNS = set('''ltda me epp eireli sa cia de da do das dos e em para por com comercio comercial industria industrial servico
servicos restaurante mercado minimercado supermercado padaria pizzaria lancheria transporte transportes agropecuaria calcado
calcados confeccao confeccoes associacao grupo material materiais construcao construcoes contabilidade contabil representacao
representacoes consultoria oficina mecanica clinica center casa bar loja movel moveis alimentos importacao exportacao cnpj mei
filial matriz tres coroas igrejinha gramado canela taquara parobe rolante riozinho sapiranga novo nova hamburgo porto alegre rio
grande sul rs brasil sao santa santo vila centro escola instituto posto auto pecas digital design studio estudio beleza estetica
turismo pousada hotel eventos esporte esportes solucoes sistemas tecnologia participacoes administradora imobiliaria holding
sindicato municipal estadual federal geral prime total master plus'''.split())

def sem_acento(s):
    return unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode()

def palavras(s):
    return re.findall(r'[a-z0-9]+', sem_acento(s).lower())

def ler_lista(arquivo):
    t = pathlib.Path(arquivo).read_text(encoding='utf-8')
    try:
        d = json.loads(t)
        if isinstance(d, dict): t = d.get('result') or t       # o arquivo que o conector do Supabase salva
        elif isinstance(d, list): return d[0]['lista'] if d and isinstance(d[0], dict) and 'lista' in d[0] else d
    except json.JSONDecodeError: pass
    m = re.search(r'\[\s*\{', t)
    if not m: sys.exit('não achei a lista em ' + str(arquivo))
    d, _ = json.JSONDecoder().raw_decode(t[m.start():])
    return d[0]['lista'] if d and 'lista' in d[0] else d

def nome_limpo(s):
    p = palavras(s)
    while p and p[0].isdigit(): p.pop(0)
    while p and (p[-1].isdigit() or p[-1] in ('ltda', 'me', 'epp', 'eireli', 'sa') or p[-2:] == ['s', 'a']):
        p = p[:-2] if p[-2:] == ['s', 'a'] else p[:-1]
    return p

def montar(lista):
    nomes, docs, donos = collections.defaultdict(set), set(), collections.defaultdict(set)
    for i, c in enumerate(lista):
        partes = [nome_limpo(c.get(campo)) for campo in ('nome', 'fantasia')]
        if any(DE_MENTIRA & set(p) or any((' '.join(p) + ' ').startswith(q + ' ') for q in DA_CASA) for p in partes): continue
        doc = re.sub(r'\W', '', str(c.get('documento') or '')).upper()
        if len(doc) in (11, 14) and len(set(doc)) > 1 and doc not in DE_EXEMPLO: docs.add(doc)
        for p in partes:
            if not any(x not in COMUNS and len(x) > 2 for x in p): continue
            if len(p) > 1 and len(' '.join(p)) > 5: nomes[p[0]].add(tuple(p))
            if len(doc) == 14:
                for x in p:
                    if len(x) >= 4 and not x.isdigit() and x not in COMUNS: donos[x].add(i)
    return nomes, docs, {x for x, q in donos.items() if len(q) <= 3}

def da_equipe():
    t = (RAIZ / 'assets/js/equipe.js').read_text(encoding='utf-8')
    return {p for q in re.findall(r"'([A-ZÀ-Ý][a-zà-ÿ]+)'", t) for p in palavras(q)}

def arquivos():
    r = subprocess.run(['git', '-C', str(RAIZ), 'ls-files', '-co', '--exclude-standard'], capture_output=True, encoding='utf-8').stdout
    for f in r.split('\n'):
        if not f or BINARIO.search(f): continue
        try: yield f, [(i, l) for i, l in enumerate((RAIZ / f).read_text(encoding='utf-8').split('\n'), 1)]
        except (UnicodeDecodeError, FileNotFoundError, IsADirectoryError): continue

def desde(ref):
    """as linhas novas de cada arquivo desde o commit (com o que ainda não foi pro commit) e o texto dos commits; e as que saíram"""
    r = subprocess.run(['git', '-C', str(RAIZ), 'diff', '-U0', '--no-color', ref], capture_output=True, encoding='utf-8', errors='replace')
    if r.returncode: sys.exit(r.stderr.strip())
    nome, novas, velhas, n = None, collections.defaultdict(list), collections.defaultdict(list), 0
    for l in r.stdout.split('\n'):
        if l.startswith('+++ '): nome = l[6:] if l[4:6] == 'b/' else None
        elif l.startswith('@@'): n = int(re.search(r'\+(\d+)', l).group(1))
        elif l.startswith('+') and nome:
            novas[nome].append((n, l[1:])); n += 1
        elif l.startswith('-') and nome and not l.startswith('--- '): velhas[nome].append((0, l[1:]))
    soltos = subprocess.run(['git', '-C', str(RAIZ), 'ls-files', '-o', '--exclude-standard'], capture_output=True, encoding='utf-8').stdout
    for f in filter(None, soltos.split('\n')):
        if not BINARIO.search(f): novas[f] = [(i, l) for i, l in enumerate((RAIZ / f).read_text(encoding='utf-8', errors='replace').split('\n'), 1)]
    msg = subprocess.run(['git', '-C', str(RAIZ), 'log', '--format=%h %B', ref + '..HEAD'], capture_output=True, encoding='utf-8').stdout
    if msg.strip(): novas['o texto dos commits'] = [(i, l) for i, l in enumerate(msg.split('\n'), 1)]
    return novas.items(), velhas.items()

def procurar(textos, nomes, docs, soltas, comuns):
    achados = []
    raizes = {d[:8] for d in docs if len(d) == 14}
    for f, linhas in textos:
        toks = [(p, n) for n, l in linhas for p in palavras(l)]
        for i, (p, n) in enumerate(toks):
            for nome in nomes.get(p, ()):
                if len(toks) - i >= len(nome) and all(toks[i + k][0] == nome[k] for k in range(1, len(nome))):
                    achados.append((f, n, 'nome', ' '.join(nome)))
        for n, l in linhas:
            for m in re.findall(r'\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}|\d{3}\.?\d{3}\.?\d{3}-?\d{2}', l):
                d = re.sub(r'\D', '', m)
                if d in docs or (len(d) == 14 and d[:8] in raizes): achados.append((f, n, 'CNPJ' if len(d) == 14 else 'CPF', d))
            for w in re.findall(r'[A-Za-z0-9]{4,}', sem_acento(l)):
                if w.lower() in soltas and comuns[w.lower()] <= 3: achados.append((f, n, 'palavra', w.lower()))
    return achados

def main():
    args = sys.argv[1:]
    if not args or args[0].startswith('--'): sys.exit(__doc__)
    nomes, docs, soltas = montar(ler_lista(args[0]))
    ref = args[args.index('--desde') + 1] if '--desde' in args else None
    todos = dict(arquivos())
    # a palavra que o repositório escreve em minúscula é de uso comum, não é nome
    comuns = collections.Counter(w for ls in todos.values() for _, l in ls for w in re.findall(r'\b[a-z0-9]{4,}\b', sem_acento(l)))
    if not ref and '--soltas' not in args: soltas = set()
    soltas -= da_equipe()
    novas, velhas = desde(ref) if ref else (todos.items(), [])
    antes = collections.Counter((f, tipo, v) for f, _, tipo, v in procurar(velhas, nomes, docs, soltas, comuns))
    por = collections.OrderedDict()
    for f, n, tipo, v in procurar(novas, nomes, docs, soltas, comuns): por.setdefault((f, tipo, v), []).append(n)
    por = {k: ns for k, ns in por.items() if len(ns) > antes[k]}
    for (f, tipo, v), ns in por.items():
        print(f"{f}: linha {', '.join(map(str, sorted(set(ns))[:6]))} · {tipo} {v[:4]}… ({len(v)} letras)")
    print(('nenhum nome nem documento de cliente' if not por else f'{len(por)} pra olhar') + f' · {sum(len(q) for q in nomes.values())} nomes e {len(docs)} documentos na lista')
    sys.exit(1 if por else 0)

if __name__ == '__main__': main()
