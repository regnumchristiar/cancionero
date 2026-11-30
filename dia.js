// Las dos vistas leen la misma instantánea. Solo una publicación explícita la reemplaza.
const enlaceAsamblea = 'https://regnumchristiar.github.io/cancionero/hoy/';
const momentosAsamblea = ['Entrada', 'Ofrenda', 'Comunión', 'Meditación', 'Salida'];

function soloLetra(texto) {
  return unirAnotacionesMultilinea(texto).split(/\r?\n/).flatMap(linea => {
        const l = partesGuitarra(linea).map(p => {
          if (!p.nota) return p.texto;
          return simbolo.test(p.texto.slice(1, -1)) ? '' : ' ';
        }).join('').replace(/ +([,.;:!?])/g, '$1').trim();
        if (!l && linea.trim()) return [];

        const musical = l.trim().replace(/\s+(?:R\.|\(Interior\)\.)$/i,'').replace(/^\(En (.+)\)$/i,'$1');
        if (/^(?:capo\s+\d+|RE\* es DO corrido dos trastes)\.?$/i.test(musical)) return [];
        return lineaDeAcordes(musical) === null ? [l.replace(/[ \t]{2,}/g, ' ')] : [];
      })
        .join('\n').replace(/\n{3,}/g,'\n\n').trim();
}

function cantosParaAsamblea(libro) {
  return libro.cantos.filter(c => libro.tipo === 'otro' || momentosAsamblea.includes(c.seccion))
      .map(c => ({...c, texto:soloLetra(c.texto)}))
      .filter(c => c.texto);
}

function pdfAsamblea(libro) {
  descargarPDF({...libro, cantos:cantosParaAsamblea(libro)}, 'solo letras');
}

function letrasAsamblea(libro) {
  const cantos = cantosParaAsamblea(libro);
  const grupos = new Map();
  cantos.forEach((c,i) => {
    const nombre = c.seccion || 'Canciones';
    if (!grupos.has(nombre)) grupos.set(nombre,[]);
    grupos.get(nombre).push({c,i});
  });
  const indice = '<div class="indice-asamblea" aria-label="Ir a un canto">' + [...grupos].map(([nombre,lista]) =>
      lista.length === 1 ? '<a class="btn" href="#asamblea-'+lista[0].i+'">'+esc(lista[0].c.seccion || lista[0].c.titulo)+'</a>' :
      '<details><summary class="btn">'+esc(nombre)+'</summary>'+lista.map(({c,i}) =>
          '<a href="#asamblea-'+i+'">'+esc(c.titulo)+'</a>').join('')+'</details>').join('')+'</div>';
  return (cantos.length ? (document.querySelector('#celebracion') ? indice : '') : '') + cantos.map((c,i) => '<section id="asamblea-'+i+'" class="piece">' +
      (c.seccion ? '<p class="eyebrow">'+esc(c.seccion)+'</p>' : '') +
      '<h2>'+esc(c.titulo)+'</h2><div class="letra-publica">'+esc(c.texto)+'</div></section>').join('') ||
      '<p>Esta celebración no tiene cantos con letra para la asamblea.</p>';
}

const servicioDia = 'https://cancionero-regnum-christi-ar.haleleaf1024.chatgpt.site/dia';

async function consultarDia() {
  const respuesta = await fetch(servicioDia, {cache:'no-store', credentials:'omit', signal:AbortSignal.timeout(12000)});
  if (!respuesta.ok) throw new Error('No se pudo consultar la publicación actual.');
  const datos = await respuesta.json();
  if (!Object.hasOwn(datos, 'libro')) throw new Error('Respuesta de publicación inválida.');
  return datos;
}

async function leerPublicacion(url) {
  const vigente = await consultarDia();
  return vigente.blanqueada ? null : vigente.libro || leerAnterior(url);
}

async function leerAnterior(url) {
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

async function verPublicacion(vivo = false) {
  app.innerHTML = '<h1>Cancionero del día</h1><div id="dia-activo" aria-live="polite">Cargando…</div>';
  const panel = app.querySelector('#dia-activo');
  try {
    const libro = await leerPublicacion('hoy/publicado.json');
    if (!panel.isConnected) return;
    if (!libro) {
      panel.textContent = 'Todavía no hay un cancionerito publicado.';
      return;
    }
    const cantos = libro.cantos.map((c,i) => ({...c,id:'dia/'+(libro.version || libro.fecha)+'/'+i+'/'+c.id}));
    if (vivo) return enVivo({...libro,cantos}, '#dia');
    panel.innerHTML = '<div class="eyebrow">'+esc(fecha(libro.fecha))+'</div><h2>'+esc(libro.titulo)+'</h2>'+
        '<details><summary>Enlace y QR para la asamblea</summary>'+accesoAsamblea()+'</details><div class="actions"><a class="primary" href="#vivo-dia">En vivo</a><button class="btn" id="pdf-letras">Descargar PDF solo letras</button><button class="btn" id="pdf-acordes">Descargar PDF con acordes</button></div>'+controles()+
        '<article class="sheet">'+cantos.map(c => '<section class="piece">'+
        (c.seccion ? '<p class="eyebrow">'+esc(c.seccion)+'</p>' : '')+'<h2>'+esc(c.titulo)+'</h2>'+
        fichaMusical(c)+'</section>').join('')+'</article>';
    panel.querySelector('#pdf-letras').onclick = () => pdfAsamblea(libro);
    panel.querySelector('#pdf-acordes').onclick = () => descargarPDF({...libro,
      cantos:cantos.map(c => ({...c, texto:textoEnTono(c.texto, tonos[c.id] || 0)}))}, 'con acordes');
    lectura();
    activarTonos(cantos);
  } catch {
    if (panel.isConnected) panel.textContent = 'No se pudo cargar el cancionero del día. Volvé a intentarlo.';
  }
}

function prepararDia(libro) {
  // Publicar el tono elegido ahora, sin incluir el resto de los libros o preferencias del navegador.
  const copia = {...instantanea(libro), origenId:libro.id};
  app.innerHTML = back('misa/'+encodeURIComponent(libro.id),'Volver al cancionerito')+
      '<h1>Publicar cancionero del día</h1><h2>'+esc(libro.titulo)+'</h2><p>'+esc(fecha(libro.fecha))+
      '</p><details><summary>Vista previa de las letras para la asamblea</summary><article class="sheet">'+
      letrasAsamblea(copia)+'</article></details><form class="formbox" id="publicar-dia">'+
      '<p>Este cancionerito reemplazará la publicación anterior. El enlace y el QR seguirán siendo los mismos.</p>'+
      '<button class="primary">Publicar cancionerito</button><p role="status"></p></form>'+accesoAsamblea();
  const form = app.querySelector('#publicar-dia');
  form.onsubmit = async e => {
    e.preventDefault();
    const boton = form.querySelector('button'), estado = form.querySelector('[role=status]');
    boton.disabled = true;
    try {
      estado.textContent = 'Consultando la publicación actual…';
      const estadoDia = await consultarDia();
      const vigente = estadoDia.libro;
      const anterior = vigente || (!estadoDia.blanqueada && await leerAnterior('hoy/publicado.json'));
      if (!form.isConnected) return;
      if (vigente?.version !== copia.version && anterior &&
          !confirm('¿Reemplazar «'+anterior.titulo+'» por «'+copia.titulo+'» en el enlace público?')) {
        estado.textContent = 'Publicación cancelada.';
        return;
      }
      estado.textContent = 'Publicando…';
      const respuesta = await fetch(servicioDia, {
        method:'PUT', credentials:'omit', signal:AbortSignal.timeout(15000),
        headers:{Authorization:'Bearer '+claveAdministrativa,'Content-Type':'application/json'},
        body:JSON.stringify({libro:copia, anterior:vigente?.version ?? null})
      });
      if (!respuesta.ok) {
        const detalle = await respuesta.json().catch(() => ({}));
        throw new Error(detalle.error || 'No se pudo confirmar la publicación. Volvé a intentar.');
      }
      const guardada = await respuesta.json();
      if (guardada.version !== copia.version) throw new Error('No se pudo confirmar la versión publicada.');
      estado.textContent = 'Publicado. La asamblea ya puede abrir el enlace o escanear el QR.';
    } catch(error) {estado.textContent = error.message}
    finally {boton.disabled = false}
  };
}

async function administrarDia(panel) {
  panel.innerHTML = '<h2>Cancionerito publicado</h2><div aria-live="polite">Cargando…</div>';
  const contenido = panel.querySelector('div');
  try {
    const datos = await consultarDia();
    const libro = datos.blanqueada ? null : datos.libro || await leerAnterior('hoy/publicado.json');
    if (!panel.isConnected) return;
    if (!libro) {
      contenido.textContent = 'No hay ningún cancionerito publicado. El QR está listo para la próxima celebración.';
      return;
    }
    const local = libro.origenId && libros.find(b => b.id === libro.origenId);
    contenido.innerHTML = '<h3>'+esc(libro.titulo)+'</h3><p>'+esc(fecha(libro.fecha))+' · '+
        libro.cantos.length+' cantos</p><div class="actions"><a class="btn" href="#dia">Ver cancionerito</a>'+
        '<button class="tool" data-retirar>Despublicar y blanquear el QR</button>'+
        (local ? '<button class="tool" data-retirar data-local>Eliminar también de este dispositivo</button>' : '')+
        '</div><p role="status"></p>';
    for (const boton of contenido.querySelectorAll('[data-retirar]')) boton.onclick = async () => {
      const tambienLocal = boton.hasAttribute('data-local');
      if (!confirm('¿Retirar «'+libro.titulo+'» del enlace público'+
          (tambienLocal ? ' y eliminar «'+local.titulo+'» de este dispositivo' : '')+'? El QR quedará sin celebración.')) return;
      const botones = contenido.querySelectorAll('button');
      botones.forEach(b => b.disabled = true);
      const estado = contenido.querySelector('[role=status]');
      try {
        estado.textContent = 'Retirando la publicación…';
        const r = await fetch(servicioDia, {method:'PUT', credentials:'omit', signal:AbortSignal.timeout(15000),
          headers:{Authorization:'Bearer '+claveAdministrativa,'Content-Type':'application/json'},
          body:JSON.stringify({libro:null, anterior:datos.libro?.version ?? null})});
        if (r.status === 409) {
          aviso('Otra persona cambió la publicación. Revisá el cancionerito actual.');
          return administrarDia(panel);
        }
        if (!r.ok || (await r.json()).version !== null) throw new Error('No se pudo confirmar la baja. Revisá la conexión y la clave.');
        if (tambienLocal) quitarLibroLocal(local.id);
        await administrarDia(panel);
      } catch (e) { estado.textContent = e.message; }
      finally { botones.forEach(b => b.disabled = false); }
    };
  } catch {
    contenido.innerHTML = '<p>No se pudo consultar la publicación.</p><button class="btn">Volver a intentar</button>';
    contenido.querySelector('button').onclick = () => administrarDia(panel);
  }
}
