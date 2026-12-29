// O relógio de outro dia (tests/na-data.py): no node, pelo --import; na página, pelo sitecustomize.py daqui.
(() => {
  const D = Date, off = Number(globalThis.process?.env?.NA_DATA_MS) || 0;
  if (!off || D.naData) return;
  class DataDeOutroDia extends D {
    constructor(...a) { if (a.length) super(...a); else super(D.now() + off); }
    static now() { return D.now() + off; }
  }
  DataDeOutroDia.naData = true;
  Object.defineProperty(DataDeOutroDia, 'name', { value: 'Date' });
  globalThis.Date = DataDeOutroDia;
})();
