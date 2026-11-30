'use strict';
const esc = s => String(s ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
(async function mostrar() {
  const panel = document.querySelector('#celebracion');
  try {
    const libro = await leerPublicacion('publicado.json');
    if (!libro) {
      panel.textContent = 'Todavía no hay un cancionerito publicado.';
      return;
    }
    const fecha = new Date(libro.fecha+'T12:00:00').toLocaleDateString('es-AR',{dateStyle:'long'});
    panel.innerHTML = '<h1>'+esc(libro.titulo)+'</h1><p>'+esc(fecha)+'</p><button class="btn" id="pdf-letras">Descargar PDF solo letras</button><article class="sheet">'+letrasAsamblea(libro)+'</article>';
    panel.querySelector('#pdf-letras').onclick = () => pdfAsamblea(libro);
  } catch {
    panel.textContent = 'No se pudo cargar el cancionero. Volvé a intentarlo.';
  }
})();
