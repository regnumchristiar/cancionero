'use strict';
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
const instalar = document.querySelector('#instalar-app');
const ayuda = document.querySelector('#ayuda-instalar');
let solicitud;
if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) instalar.hidden = true;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  solicitud = event;
});
instalar.onclick = async () => {
  if (!solicitud) {
    ayuda.hidden = !ayuda.hidden;
    return;
  }
  const actual = solicitud;
  solicitud = null;
  try { await actual.prompt(); await actual.userChoice; }
  catch { ayuda.hidden = false; }
};
window.addEventListener('appinstalled', () => {
  solicitud = null;
  instalar.hidden = ayuda.hidden = true;
});
