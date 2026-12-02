'use strict';

function guardarTonoLibro(libro, canto, pasos) {
  const guardados = read('misas', libros);
  const actual = guardados.find(b => b.id === libro.id);
  const i = libro.cantos.indexOf(canto);
  if (!actual || actual.cantos[i]?.id !== canto.id || actual.cantos[i].texto !== canto.texto) {
    aviso('La selección cambió. Volvé a abrir el cancionero.');
    return false;
  }
  actual.cantos[i].pasos = pasos;
  if (!save('misas', guardados)) return false;
  canto.pasos = pasos;
  libros = guardados;
  return true;
}
function instantanea(libro) {
  return {version:crypto.randomUUID(), titulo:libro.titulo, fecha:libro.fecha, tipo:libro.tipo || 'misa',
    cantos:libro.cantos.map(c => ({id:c.id, titulo:c.titulo, seccion:c.seccion, texto:textoPreparado(c)}))};
}

let salirDelAtril = () => {};
function verAtril(libro, volver, guardarTono) {
  if (!libro.cantos.length) return perdido();
  document.body.classList.add("modo-atril");
  let indice = 0, activo = true, bloqueo;
  const celular = matchMedia('(max-width:730px), (hover:none) and (max-height:550px)');
  let alternarBarra, botones, inicioDesplazamiento = 0;
  function plegarBarra(plegada) {
    const barra = alternarBarra.parentElement;
    if (plegada && botones.contains(document.activeElement)) alternarBarra.focus({preventScroll:true});
    barra.classList.toggle('plegada', plegada);
    const etiqueta = plegada ? 'Mostrar controles' : 'Ocultar controles';
    alternarBarra.setAttribute('aria-expanded', String(!plegada));
    alternarBarra.setAttribute('aria-label', etiqueta);
    alternarBarra.title = etiqueta;
    inicioDesplazamiento = window.scrollY;
  }
  function plegarAlDesplazar() {
    if (!celular.matches || !alternarBarra || alternarBarra.getAttribute('aria-expanded') === 'false') return;
    const posicion = Math.max(0, window.scrollY);
    inicioDesplazamiento = Math.min(inicioDesplazamiento, posicion);
    if (posicion - inicioDesplazamiento >= 28) plegarBarra(true);
  }
  function ajustarBarra() {
    if (alternarBarra) plegarBarra(false);
  }
  async function mantenerPantalla() {
    if (!activo || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
    try {
      const nuevo = await navigator.wakeLock.request('screen');
      if (!activo) await nuevo.release();
      else bloqueo = nuevo;
    } catch { /* El navegador o el modo de ahorro pueden impedir el bloqueo. */ }
  }
  document.addEventListener('visibilitychange', mantenerPantalla);
  window.addEventListener('pagehide', liberar);
  window.addEventListener('scroll', plegarAlDesplazar, {passive:true});
  celular.addEventListener('change', ajustarBarra);
  function liberar() {
    activo = false;
    document.body.classList.remove("modo-atril");
    bloqueo?.release().catch(() => {});
    document.removeEventListener('visibilitychange', mantenerPantalla);
    window.removeEventListener('pagehide', liberar);
    window.removeEventListener('scroll', plegarAlDesplazar);
    celular.removeEventListener('change', ajustarBarra);
    salirDelAtril = () => {};
  }
  salirDelAtril = liberar;
  mantenerPantalla();
  function mostrar() {
    stop();
    observador?.disconnect();
    const canto = libro.cantos[indice], siguiente = libro.cantos[indice+1];
    const salida = '<a class="primary salir-atril" href="'+esc(volver)+'">← Salir del atril</a>';
    app.innerHTML = '<div class="barra-atril">'+controles(null,salida,true)+
        '<button type="button" class="tool alternar-atril" aria-controls="controles-atril">'+icon('subir')+'</button></div>'+
        '<article class="sheet hoja-centrada"><div class="titulo-atril">'+(libro.titulo ? '<p class="muted">'+
        esc([libro.titulo, (indice+1)+' / '+libro.cantos.length, canto.seccion].filter(Boolean).join(' · '))+'</p>' : '')+
        '<h1 tabindex="-1">'+esc(canto.titulo)+'</h1></div>'+
        fichaMusical(canto)+'</article>'+
        (libro.titulo ? '<div class="paso-vivo">'+
        (siguiente ? '<p>Sigue · '+esc([siguiente.seccion,siguiente.titulo].filter(Boolean).join(' · '))+'</p>' : '')+
        '<div><button class="btn" id="anterior" '+(indice===0?'disabled':'')+'>← Anterior</button>'+
        '<button class="primary" id="siguiente" '+(!siguiente?'disabled':'')+'>Siguiente →</button></div></div>' : '');
    botones = app.querySelector('.barra-atril .actions');
    botones.id = 'controles-atril';
    alternarBarra = app.querySelector('.alternar-atril');
    alternarBarra.onclick = () => plegarBarra(alternarBarra.getAttribute('aria-expanded') === 'true');
    const tono = app.querySelector('.sheet .tono');
    if (tono) {
      const original = tono.querySelector('.original');
      original.textContent = '↺';
      original.setAttribute('aria-label','Restablecer tono');
      original.title = 'Restablecer tono';
      botones.querySelector('#scroll').before(tono);
    }
    const tema = document.querySelector('header .cambiar-tema').cloneNode(true);
    tema.removeAttribute('id');
    tema.lastChild.textContent = '';
    tema.setAttribute('aria-label','Modo noche');
    tema.title = 'Modo noche';
    botones.querySelector('#cols').after(tema);
    if (libro.titulo) {
      app.querySelector('#anterior').onclick = () => { indice--; mostrar(); };
      app.querySelector('#siguiente').onclick = () => { indice++; mostrar(); };
    }
    lectura(true);
    activarTonos([canto],guardarTono,tono);
    app.querySelector('h1').focus({preventScroll:true});
    window.scrollTo(0,0);
    plegarBarra(false);
  }
  mostrar();
}
function compartirEnsayo(libro) {
  const copia = instantanea(libro);
  app.innerHTML = back('misa/'+encodeURIComponent(libro.id),'Volver al cancionero')+
      '<h1>Compartir borrador</h1><p>'+esc(libro.titulo)+' · '+esc(fecha(libro.fecha))+'</p>'+
      '<p>Quienes tengan el enlace podrán ensayar esta versión con los tonos e indicaciones elegidos. El QR del día sigue su propia publicación.</p>'+
      '<button class="primary" id="crear-enlace">Crear enlace de ensayo</button><div id="enlace-ensayo" role="status"></div>';
  const boton = app.querySelector('#crear-enlace'), panel = app.querySelector('#enlace-ensayo');
  boton.onclick = async () => {
    boton.disabled = true;
    panel.textContent = 'Creando enlace…';
    try {
      const r = await fetch(SERVICIO_REPERTORIO+'/ensayos/'+copia.version,{method:'PUT',
        headers:{Authorization:'Bearer '+claveAdministrativa,'Content-Type':'application/json'},
        body:JSON.stringify({libro:copia}),signal:AbortSignal.timeout(15000)});
      if (!r.ok || (await r.json()).id !== copia.version) throw new Error();
      const url = new URL('./',location.href);
      url.hash = 'ensayo/'+copia.version;
      panel.innerHTML = '<label class="field">Enlace para el coro<input readonly value="'+esc(url.href)+'"></label>'+
          '<div class="actions"><button class="btn">Copiar enlace</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text='+
          encodeURIComponent(libro.titulo+' '+url.href)+'">WhatsApp</a><a class="btn" href="'+esc(url.hash)+'">Ver ensayo</a></div>';
      panel.querySelector('button').onclick = async () => {
        try {await navigator.clipboard.writeText(url.href); aviso('Enlace copiado.');}
        catch {panel.querySelector('input').select();}
      };
      boton.hidden = true;
    } catch {panel.textContent = 'No se pudo crear el enlace. Volvé a intentar.';boton.disabled = false;}
  };
}
async function verEnsayo(id,vivo) {
  app.innerHTML = '<h1>Ensayo del coro</h1><div role="status">Cargando borrador…</div>';
  const panel = app.querySelector('[role=status]');
  try {
    const r = await fetch(SERVICIO_REPERTORIO+'/ensayos/'+encodeURIComponent(id),{signal:AbortSignal.timeout(12000)});
    if (!r.ok) throw new Error();
    const {libro} = await r.json();
    if (!panel.isConnected) return;
    libro.cantos = libro.cantos.map((c,i) => ({...c,id:'ensayo/'+id+'/'+i}));
    if (vivo) return verAtril(libro,'#ensayo/'+id);
    panel.innerHTML = '<p>'+esc(fecha(libro.fecha))+'</p><h2>'+esc(libro.titulo)+'</h2>'+
        '<a class="primary" href="#atril-ensayo/'+encodeURIComponent(id)+'">Vista atril</a>'+controles()+
        '<article class="sheet">'+libro.cantos.map(c=>'<section class="piece"><p class="eyebrow">'+
        esc(c.seccion)+'</p><h2>'+esc(c.titulo)+'</h2>'+fichaMusical(c)+'</section>').join('')+'</article>';
    lectura();
    activarTonos(libro.cantos);
  } catch {panel.textContent='No se pudo abrir el ensayo. Revisá el enlace y la conexión.';}
}

function iniciarHistorial(id, editor, guardar) {
  const detalles = app.querySelector('#historial'), panel = detalles.querySelector('div');
  const campos = {titulo:'Título',autor:'Autor/a',spotify:'Spotify',youtube:'YouTube',etiquetas:'Etiquetas',texto:'Letra y acordes'};
  detalles.ontoggle = async () => {
    if (!detalles.open || detalles.dataset.cargado) return;
    panel.textContent = 'Cargando versiones…';
    try {
      const r = await fetch(SERVICIO_REPERTORIO+'/historial/'+encodeURIComponent(id),{
        headers:{Authorization:'Bearer '+claveAdministrativa},signal:AbortSignal.timeout(12000)});
      if (!r.ok) throw new Error();
      const {versiones} = await r.json();
      const original = [...(window.CATALOGO||[]),...(window.MMRC||[]),...(window.COMUNIDAD||[])].reverse().find(c=>c.id===id);
      if (original) versiones.push({revision:0,cancion:original});
      panel.replaceChildren();
      versiones.forEach(({revision,cancion},i) => {
        const anterior = versiones[i+1]?.cancion;
        const cambios = Object.keys(campos).filter(k=>JSON.stringify(cancion[k]||'')!==JSON.stringify(anterior?.[k]||''));
        const fila = document.createElement('details');
        const nombre = revision ? 'Versión '+revision : 'Original del repertorio';
        fila.innerHTML = '<summary>'+nombre+(i===0?' · actual':'')+(cancion.eliminada?' · eliminada':'')+'</summary>';
        if (!cancion.eliminada) {
          if (anterior && revision - versiones[i+1].revision > 1) fila.innerHTML += '<p>Las revisiones intermedias anteriores al historial no están disponibles.</p>';
          if (anterior) fila.innerHTML += '<p>'+esc(cambios.map(k=>campos[k]).join(' · ') || 'Sin cambios de contenido')+'</p>';
          for (const [campo,label] of Object.entries(campos)) {
            const mostrar = dato => Array.isArray(dato) ? dato.join(', ') : dato || '—';
            fila.innerHTML += '<div><strong>'+label+'</strong>'+
                (anterior && cambios.includes(campo) ? '<details><summary>Valor anterior</summary><pre>'+esc(mostrar(anterior[campo]))+'</pre></details>' : '')+
                '<pre>'+esc(mostrar(cancion[campo]))+'</pre></div>';
          }
          if (i>0) {
            const boton = document.createElement('button');
            boton.type='button'; boton.className='tool'; boton.textContent='Restaurar esta versión';
            boton.onclick=()=> {
              if (!editor.isConnected || !confirm('¿Restaurar esta versión en el repertorio compartido?')) return;
              guardar({...cancion,etiquetas:[...new Set(cancion.etiquetas.map(etiquetaActual))]});
            };
            fila.append(boton);
          }
        }
        panel.append(fila);
      });
      if (!versiones.length) panel.textContent='Todavía no hay versiones guardadas.';
      detalles.dataset.cargado='1';
    } catch {panel.textContent='No se pudo cargar el historial. Cerralo y volvé a abrirlo para reintentar.';}
  };
}
