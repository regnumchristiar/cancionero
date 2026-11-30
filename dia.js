// Las dos vistas leen la misma instantánea. Solo una publicación explícita la reemplaza.
const enlaceAsamblea = 'https://regnumchristiar.github.io/cancionero/hoy/';
const momentosAsamblea = ['Entrada', 'Ofrenda', 'Comunión', 'Meditación', 'Salida'];

function cantosParaAsamblea(libro) {
  return libro.cantos.filter(c => libro.tipo === 'otro' || momentosAsamblea.includes(c.seccion))
      .map(c => ({...c, texto:c.texto.split(/\r?\n/).filter(l => {
        const musical = l.trim().replace(/\s+(?:R\.|\(Interior\)\.)$/i,'').replace(/^\(En (.+)\)$/i,'$1');
        if (/^(?:capo\s+\d+|RE\* es DO corrido dos trastes)\.?$/i.test(musical)) return false;
        return lineaDeAcordes(musical) === null;
      })
        .map(l => l.replace(/\[([^\]]+)\]/g,(marca,contenido) => lineaDeAcordes(contenido) === null ? marca : '').trim())
        .join('\n').replace(/\n{3,}/g,'\n\n').trim()}))
      .filter(c => c.texto);
}

function letrasAsamblea(libro) {
  const cantos = cantosParaAsamblea(libro);
  return cantos.map(c => '<section class="piece">' +
      (c.seccion ? '<p class="eyebrow">'+esc(c.seccion)+'</p>' : '') +
      '<h2>'+esc(c.titulo)+'</h2><div class="letra-publica">'+esc(c.texto)+'</div></section>').join('') ||
      '<p>Esta celebración no tiene cantos con letra para la asamblea.</p>';
}

async function leerPublicacion(url) {
  const respuesta = await fetch(url,{cache:'no-store'});
  if (!respuesta.ok) throw new Error('No se pudo cargar la publicación.');
  const libro = await respuesta.json();
  if (libro !== null && (!libro.titulo || !Array.isArray(libro.cantos))) throw new Error('Publicación inválida.');
  return libro;
}

function accesoAsamblea() {
  return '<div class="acciones-dia"><a class="btn" href="hoy/">Ver letras para la asamblea</a>' +
      '<a class="btn" href="hoy/qr.png" download="QR-cancionero-del-dia.png">Descargar QR</a></div>' +
      '<img class="qr-dia" src="hoy/qr.png" alt="Código QR del enlace permanente para la asamblea">' +
      '<a class="back" href="'+enlaceAsamblea+'">'+enlaceAsamblea+'</a>';
}

async function verPublicacion() {
  app.innerHTML = '<h1>Cancionero del día</h1><div id="dia-activo" aria-live="polite">Cargando…</div>';
  const panel = app.querySelector('#dia-activo');
  try {
    const libro = await leerPublicacion('hoy/publicado.json');
    if (!panel.isConnected) return;
    if (!libro) {
      panel.textContent = 'Todavía no hay un cancionerito publicado.';
      return;
    }
    const cantos = libro.cantos.map(c => ({...c,id:'dia/'+(libro.version || libro.fecha)+'/'+c.id}));
    panel.innerHTML = '<div class="eyebrow">'+esc(fecha(libro.fecha))+'</div><h2>'+esc(libro.titulo)+'</h2>'+
        '<details><summary>Enlace y QR para la asamblea</summary>'+accesoAsamblea()+'</details>'+controles()+
        '<article class="sheet">'+cantos.map(c => '<section class="piece">'+
        (c.seccion ? '<p class="eyebrow">'+esc(c.seccion)+'</p>' : '')+'<h2>'+esc(c.titulo)+'</h2>'+
        fichaMusical(c)+'</section>').join('')+'</article>';
    lectura();
    activarTonos(cantos);
  } catch {
    if (panel.isConnected) panel.textContent = 'No se pudo cargar el cancionero del día. Volvé a intentarlo.';
  }
}

function prepararDia(libro) {
  // Publicar el tono elegido ahora, sin incluir el resto de los libros o preferencias del navegador.
  const copia = {version:uid(), titulo:libro.titulo, fecha:libro.fecha, tipo:libro.tipo || 'misa',
    cantos:libro.cantos.map(c => ({id:c.id, titulo:c.titulo, seccion:c.seccion,
      texto:textoEnTono(c.texto, tonos[c.id] || 0)}))};
  app.innerHTML = back('misa/'+encodeURIComponent(libro.id),'Volver al cancionerito')+
      '<h1>Publicar cancionero del día</h1><h2>'+esc(libro.titulo)+'</h2><p>'+esc(fecha(libro.fecha))+
      '</p><details><summary>Vista previa de las letras para la asamblea</summary><article class="sheet">'+
      letrasAsamblea(copia)+'</article></details><form class="formbox" id="publicar-dia">'+
      '<p>Este cancionerito reemplazará la publicación anterior. El enlace y el QR seguirán siendo los mismos.</p>'+
      '<label class="field">Token de GitHub con permiso de escritura<input name="token" type="password" autocomplete="off" required></label>'+
      '<button class="primary">Publicar cancionerito</button><p role="status"></p></form>'+accesoAsamblea();
  const form = app.querySelector('#publicar-dia');
  form.onsubmit = async e => {
    e.preventDefault();
    const boton = form.querySelector('button'), estado = form.querySelector('[role=status]');
    boton.disabled = true;
    const headers = {Authorization:'Bearer '+form.elements.token.value.trim(), Accept:'application/vnd.github+json'};
    form.elements.token.value = '';
    const url = 'https://api.github.com/repos/regnumchristiar/cancionero/contents/hoy/publicado.json';
    try {
      estado.textContent = 'Consultando la publicación actual…';
      const actual = await fetch(url+'?ref=main',{headers,cache:'no-store'});
      if (!actual.ok) throw new Error('Revisá el acceso de escritura y que la app esté instalada en el repositorio regnumchristiar/cancionero.');
      const archivo = await actual.json();
      const anterior = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(archivo.content), c => c.charCodeAt(0))));
      if (!form.isConnected) return;
      if (anterior && !confirm('¿Reemplazar «'+anterior.titulo+'» por «'+copia.titulo+'» en el enlace público?')) {
        estado.textContent = 'Publicación cancelada.';
        return;
      }
      const bytes = new TextEncoder().encode(JSON.stringify(copia));
      const content = btoa(Array.from(bytes,b => String.fromCharCode(b)).join(''));
      const respuesta = await fetch(url,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},
        body:JSON.stringify({branch:'main',sha:archivo.sha,content,message:'Publicar cancionero del día'})});
      if (!respuesta.ok) throw new Error(respuesta.status === 409 ? 'La publicación cambió mientras editabas. Volvé a intentar.' :
          'GitHub rechazó la publicación. Revisá el permiso de escritura.');
      estado.textContent = 'GitHub recibió el cancionerito. El enlace y el QR mostrarán esta versión cuando termine la actualización de Pages.';
    } catch(error) {estado.textContent = error.message}
    finally {boton.disabled = false}
  };
}
