# O relógio de outro dia, só dentro dos testes em Python e das páginas que eles abrem (tests/na-data.py). O Python carrega este arquivo
# sozinho, pelo PYTHONPATH, antes do teste; o navegador, a rede e os arquivos seguem no relógio de verdade.
import os

_ms = int(os.environ.get('NA_DATA_MS') or 0)
if _ms:
    import datetime as _d
    import time as _t

    _s = _ms / 1000
    _date, _datetime = _d.date, _d.datetime
    _time, _local, _gm, _strf = _t.time, _t.localtime, _t.gmtime, _t.strftime

    class _Tipo(type):   # o isinstance com uma data criada pela classe de antes continua valendo
        def __instancecheck__(cls, x): return isinstance(x, cls.__mro__[1])

    class date(_date, metaclass=_Tipo):
        @classmethod
        def today(cls): return cls.fromtimestamp(_time() + _s)

    class datetime(_datetime, metaclass=_Tipo):
        @classmethod
        def now(cls, tz=None): return cls.fromtimestamp(_time() + _s, tz)
        @classmethod
        def today(cls): return cls.fromtimestamp(_time() + _s)
        @classmethod
        def utcnow(cls): return cls.fromtimestamp(_time() + _s, _d.timezone.utc).replace(tzinfo=None)

    _d.date, _d.datetime = date, datetime
    _t.time = lambda: _time() + _s
    _t.localtime = lambda s=None: _local(_time() + _s if s is None else s)
    _t.gmtime = lambda s=None: _gm(_time() + _s if s is None else s)
    _t.strftime = lambda f, t=None: _strf(f, _t.localtime() if t is None else t)

    # a página que o teste abre: o Date dela, antes de qualquer script; o teste que para o próprio relógio passa por cima
    _js = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'relogio.mjs'), encoding='utf-8').read().replace('globalThis.process?.env?.NA_DATA_MS', str(_ms))
    try:
        from playwright.sync_api._generated import Browser as _B
        for _nome in ('new_context', 'new_page'):
            def _novo(self, *a, _o=getattr(_B, _nome), **k):
                x = _o(self, *a, **k)
                x.add_init_script(_js)
                return x
            setattr(_B, _nome, _novo)
    except ImportError:
        pass
