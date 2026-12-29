"""Roda os testes como se hoje fosse outro dia: a virada do ano, o começo de uma regra nova, um feriado.

    python tests/na-data.py 2027-01-04                      # todos os que dependem da data de hoje
    python tests/na-data.py 2027-01-04 vazio.py plural      # só esses (o nome, ou o começo dele)

O dia muda dentro do teste e da página que ele abre (tests/na-data/); o navegador, a rede e os arquivos seguem no relógio de
verdade. Ficam de fora os testes de tela que param o próprio relógio (o set_fixed_time), porque dão o mesmo em qualquer dia, e os
dois da ponte que comparam a hora de um arquivo, sempre a de verdade, com a de agora. Cada resultado sai na hora, e a saída de cada
teste fica em .harness/na-data/.
"""
import concurrent.futures as cf
import datetime
import os
import pathlib
import re
import subprocess
import sys
import time

RAIZ = pathlib.Path(__file__).resolve().parent.parent
PARADO = re.compile(r'set_fixed_time|clock\.install|pause_at')
HORA_DO_ARQUIVO = {'ponte-nfse.test.py', 'ponte-nfse-teste.test.py'}


def lista(nomes):
    t = RAIZ / 'tests'
    todos = sorted(t.glob('*.test.mjs')) + sorted(t.glob('*.test.py')) + sorted(p for p in (t / 'harness').glob('*.py') if p.name != 'conferir.py')
    if nomes:
        return [p for p in todos if any(p.name.startswith(n) for n in nomes)]
    return [p for p in todos if p.name not in HORA_DO_ARQUIVO and (p.parent.name != 'harness' or not PARADO.search(p.read_text(encoding='utf-8')))]


def main():
    if len(sys.argv) < 2 or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', sys.argv[1]):
        sys.exit(__doc__)
    agora = datetime.datetime.now()
    dia = datetime.datetime.combine(datetime.date.fromisoformat(sys.argv[1]), datetime.time(9, 0))
    base = dict(os.environ, NA_DATA_MS=str(int((dia - agora).total_seconds() * 1000)), PYTHONPATH=str(RAIZ / 'tests' / 'na-data'))
    saidas = RAIZ / '.harness' / 'na-data'
    saidas.mkdir(parents=True, exist_ok=True)
    testes = lista(sys.argv[2:])
    print(f'{len(testes)} testes como se hoje fosse {dia:%d/%m/%Y}, às 9h\n', flush=True)

    def um(p):
        env = dict(base, HARNESS_SITE=f'.harness/site-na-data-{p.stem}')
        if p.parent.name != 'harness':   # o node dos testes; o do Playwright fica no relógio de verdade
            env['NODE_OPTIONS'] = '--import=' + (RAIZ / 'tests' / 'na-data' / 'relogio.mjs').as_uri()
        t0 = time.monotonic()
        try:
            r = subprocess.run((['node'] if p.suffix == '.mjs' else [sys.executable]) + [str(p)], cwd=str(RAIZ), env=env, capture_output=True, timeout=600)
            saida, cod = r.stdout + r.stderr, r.returncode
        except subprocess.TimeoutExpired as e:
            saida, cod = e.stdout or b'', 'tempo'
        (saidas / (p.name + '.txt')).write_bytes(saida)
        subprocess.run(['git', 'clean', '-fdxq', env['HARNESS_SITE']], cwd=str(RAIZ), capture_output=True)
        nota = '' if cod == 0 else f'   ver .harness/na-data/{p.name}.txt'
        print(f"  {p.name.ljust(38)} {'ok' if cod == 0 else 'FALHOU'}  ({round(time.monotonic() - t0)}s){nota}", flush=True)
        return cod == 0

    with cf.ThreadPoolExecutor(4) as ex:
        ok = list(ex.map(um, testes))
    print(f'\n{sum(ok)} de {len(ok)} passaram.')
    sys.exit(0 if all(ok) else 1)


if __name__ == '__main__':
    main()
