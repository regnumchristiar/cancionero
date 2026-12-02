'use strict';

(() => {
  const clave = 'rc-cantos-tema';
  const raiz = document.documentElement;
  const sistema = matchMedia('(prefers-color-scheme: dark)');
  let preferencia;
  try { preferencia = localStorage.getItem(clave); } catch {}

  function aplicar() {
    const noche = preferencia ? preferencia === 'noche' : sistema.matches;
    raiz.dataset.tema = noche ? 'noche' : 'dia';
    document.querySelector('meta[name="theme-color"]').content = noche ? '#201a20' : '#692b3c';
    document.querySelectorAll('.cambiar-tema').forEach(boton => boton.setAttribute('aria-pressed', String(noche)));
  }

  aplicar();
  sistema.addEventListener('change', aplicar);
  document.addEventListener('DOMContentLoaded', () => {
    aplicar();
    document.addEventListener('click', evento => {
      if (!evento.target.closest('.cambiar-tema')) return;
      preferencia = raiz.dataset.tema === 'noche' ? 'dia' : 'noche';
      try { localStorage.setItem(clave, preferencia); } catch {}
      aplicar();
    });
  });
})();
