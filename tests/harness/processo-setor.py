"""Teste do setor das tarefas do Registrar processo (15/12/2026): a tarefa do DP nascia com o setor 'departamento_pessoal'
(o valor dos setores contratados), que a tela de Tarefas do DP não lê ('dp'); e a tarefa sugerida do Comercial na
transformação não tinha a opção do setor dela, e o seletor ficava no primeiro da lista, o Societário.

    python tests/harness/processo-setor.py

Confere, na ficha da empresa (clientes/editar.html), no Registrar processo:
  1. a lista dos setores de cada tarefa tem o DP como 'dp' e o Comercial, e não tem o 'departamento_pessoal';
  2. na extinção, a "Encerrar obrigações de DP" vem no DP;
  3. na transformação, a "Revisar pró-labore…" vem no DP e a "Precificar honorários do novo porte…" no Comercial;
  e sem erro de JavaScript.
Termina com código 1 se alguma checagem falhar.
Pré-requisito: pip install playwright e python -m playwright install chromium
"""
import sys, pathlib
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from conferir import montar_site, servir

TOUR = "(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('mr_tour_') ? 'ok' : g.call(this, k); }; })()"

falhas = 0
def ok(cond, msg):
    global falhas
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: falhas += 1

def main():
    from playwright.sync_api import sync_playwright
    montar_site()
    srv, porta = servir(); base = f'http://127.0.0.1:{porta}/'
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        erros = []
        p = b.new_page(viewport={'width': 1400, 'height': 1000})
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.route('**/cdnjs.cloudflare.com/**', lambda r: r.abort())
        p.add_init_script(TOUR)
        p.goto(base + 'clientes/editar.html?id=c1')
        p.wait_for_selector('#formArea:not([hidden])', timeout=8000)
        p.click('#btnRegistrarProcesso')
        p.wait_for_selector('#procOverlay.is-open', timeout=3000)

        def tarefas(tipo):
            p.select_option('#procTipo', tipo)
            p.wait_for_timeout(200)
            return p.evaluate("""() => [...document.querySelectorAll('#procTarefas .pt-setor')].map(s => {
                const linha = s.closest('.proc-task');
                const titulo = linha ? (linha.querySelector('.pt-titulo') || {}).value : '';
                return { titulo: String(titulo || '').trim(), setor: s.value, opcoes: [...s.options].map(o => o.value) };
              })""")

        ext = tarefas('EXTINÇÃO')
        ok(len(ext) > 0, f'a extinção sugere as tarefas ({len(ext)})')
        opcoes = ext[0]['opcoes'] if ext else []
        ok('dp' in opcoes and 'comercial' in opcoes and 'departamento_pessoal' not in opcoes,
           f"os setores das tarefas: o DP é 'dp', o Comercial tem a opção, sem 'departamento_pessoal' ({opcoes})")
        dp = [t for t in ext if 'obrigações de DP' in t['titulo']]
        ok(len(dp) == 1 and dp[0]['setor'] == 'dp', f'extinção: a "Encerrar obrigações de DP" vem no DP ({dp})')

        tra = tarefas('TRANSFORMAÇÃO')
        pro = [t for t in tra if 'pró-labore' in t['titulo']]
        ok(len(pro) == 1 and pro[0]['setor'] == 'dp', f'transformação: a "Revisar pró-labore…" vem no DP ({pro})')
        com = [t for t in tra if t['titulo'].startswith('Precificar honorários')]
        ok(len(com) == 1 and com[0]['setor'] == 'comercial', f'transformação: a "Precificar honorários…" vem no Comercial ({com})')

        ok(not erros, f'sem erro de JavaScript ({erros[:3]})')
        b.close()
    srv.shutdown()
    print('\nResultado: ' + ('TUDO OK' if not falhas else f'{falhas} FALHA(S)'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
