'use strict';
const momentos =
    ['Entrada', 'Salmos', 'Varios de misa', 'Ofrenda', 'Comunión', 'Meditación', 'Salida', 'Especiales'];
const temas = ['Adviento y Navidad', 'Cuaresma y Pascua', 'Espíritu Santo', 'María', 'Adoración', 'Reconciliación'];
const etiquetas = [...momentos, ...temas];
const esc = s => String(s ?? '').replace(
    /[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;'}[c]));
const normal = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const app = document.querySelector('#app');
const read = (k, f) => {
  try {
    return JSON.parse(localStorage.getItem('rc-cantos-' + k)) ?? f
  } catch {
    return f
  }
};
function save(k, v) {
  try {
    localStorage.setItem('rc-cantos-' + k, JSON.stringify(v));
    return true
  } catch {
    alert('El navegador no pudo guardar los cambios. Revisá el espacio disponible.');
    return false
  }
}
let locales = read('locales', []), libros = read('misas', []),
    prefs = read('lectura', {size: 16, doble: false, vel: 32});
const favoritas = new Set(read('favoritas', []));
const etiquetaActual = t => t === 'Cuaresma' ? 'Cuaresma y Pascua' : t;
let observador;
let songs, byId, filter = '', query = '', limite = 60, scrollFrame = 0, timer;
const ordenTitulo = titulo => titulo.replace(/^[^\p{L}\p{N}]+/u, '');
function cargar() {
  const compartidas = [...cambiosCompartidos.values()].map(cambio => cambio.cancion);
  byId = new Map([...(window.CATALOGO || []), ...(window.MMRC || []), ...(window.COMUNIDAD || []),
      ...compartidas].map(s => [s.id, s]));
  for (const [id, cancion] of byId) {
    if (cancion.eliminada) byId.delete(id);
    else byId.set(id, {...cancion, etiquetas:[...new Set(cancion.etiquetas.map(etiquetaActual))]});
  }
  songs = [...byId.values()].sort(
      (a, b) => ordenTitulo(a.titulo).localeCompare(ordenTitulo(b.titulo), 'es', {sensitivity: 'base'}))
}
try {
  incorporarCambios(read('compartidos', []));
} catch {
  // Si la copia local está dañada, al iniciar se vuelve a leer la versión en línea.
}
cargar();
const paths = {
  music: 'M9 17V5l11-2v12 M9 8l11-2 M9 17c0 3-6 5-6 2s6-5 6-2 M20 15c0 3-6 5-6 2s6-5 6-2',
  search: 'M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  plus: 'M12 5v14 M5 12h14',
  next: 'm9 5 7 7-7 7',
  subir: 'm6 11 6-6 6 6 M6 18l6-6 6 6',
  book: 'M3 4q6-2 9 2 3-4 9-2v15q-6-2-9 1-4-3-9-1z M12 6v14',
  cross: 'M10 2h4v6h6v4h-6v10h-4V12H4V8h6z',
  sun:
      'M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  leaf: 'M20 3C7 3 2 9 5 16s17 4 15-13z M4 21 15 10',
  cup: 'M6 3h12v5a6 6 0 0 1-12 0z M12 14v6 M7 21h10',
  heart: 'M12 20 3 11C-1 2 9 1 12 7c3-6 13-5 9 4z',
  door: 'M4 21V3h13v18 M2 21h18 M10 12h1',
  hostia: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M12 8v8 M9 11h6',
  caminar: 'M15.5 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0z M5 13l3-1 3-4 3 1 2 4 4 1 M12 9l-2 6 4 3 1 4 M10 15l-2 4-4 2',
  estrellas: 'm9 3 1.8 5.4L16 10l-5.2 1.7L9 17l-1.8-5.3L2 10l5.2-1.6z M18 12l1.2 3.7L23 17l-3.8 1.2L18 22l-1.2-3.8L13 17l3.8-1.3z M18 2v5 M15.5 4.5h5',
  espinas: 'M2.5 12c0-7 19-9 19-1s-19 11-19 1z M3 13c3-6 14-9 18-2 M4 16c5 2 13 1 16-3 M5 9 4 5l4 3 M11 7l2-4 1 4 M18 8l3-3-1 5 M18 16l2 3-4-2 M9 18l-2 3v-4',
  paloma: 'M2 15l5 1C6 13 4 9 4 5c4 3 7 5 10 6-1-3 0-6 2-8l1 6c1-2 4-2 4 1l2 1-3 1c-2 6-7 8-13 6l-4 2 1-3z',
  maria: 'M3 21c3-3 3-9 4-13 1-4 3-6 5-6s5 2 6 7c1 5 1 9 3 12z M8.5 10c1-1 2.5-3 3-4 1 2 3 3 4 4-.5 3-2 5-3.5 5s-3-2-3.5-5z M8 20l4-4 4 4',
  adoracion: 'M12 2v5 M12 17v5 M2 12h5 M17 12h5 M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0z M12 10v4 M10 12h4',
  manos: 'm2 8 3-4 4 2-4 8-4-2z M22 8l-3-4-4 2 4 8 4-2z M8 8l3-1 3 1 M16 8l-3-1-4 4c1 2 2 2 4 0l5 4-2 2-4-3 M16 17l-2 2-4-3 M14 19l-2 1-6-5',
  spotify: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z M5.5 9q6-3 13 1 M6.5 12q5-2.3 10.5 1 M8 15q4-1.5 8 1',
  youtube: 'M5 5.5h14q3 0 3 3v7q0 3-3 3H5q-3 0-3-3v-7q0-3 3-3z M10 9l5 3-5 3z',
  star: 'm12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z'
};
const icon = k =>
    '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[k] + '"/></svg>';
const symbols = ['door', 'book', 'cross', 'cup', 'hostia', 'heart', 'caminar', 'star', 'estrellas', 'espinas', 'paloma', 'maria', 'adoracion', 'manos'];
const tag = t => '<span class="tag" data-color="' + (Math.max(0, etiquetas.indexOf(t)) % 4) + '">' +
    esc(t) + '</span>';
function aviso(msg) {
  clearTimeout(timer);
  document.querySelector('#aviso').textContent = msg;
  timer = setTimeout(() => document.querySelector('#aviso').textContent = '', 3200)
}
function score() {
  const c = document.querySelector('canvas');
  if (!c) return;
  const w = c.width = 900, h = c.height = 360, x = c.getContext('2d');
  x.translate(-20, 15);
  x.rotate(-.105);
  x.strokeStyle = 'rgba(237,211,170,.34)';
  x.fillStyle = 'rgba(237,211,170,.46)';
  for (let r = 0; r < 3; r++) {
    let y = 46 + r * 126;
    for (let i = 0; i < 5; i++) {
      x.beginPath();
      x.moveTo(0, y + i * 10);
      x.lineTo(w + 60, y + i * 10);
      x.stroke()
    }
    for (let g = 0; g < 5; g++) {
      let base = g * 208 + 17;
      let pitches = [4, 2, 3, 1, 0, 3, 4, 6];
      for (let j = 0; j < 4; j++) {
        let a = base + j * 41, b = y + 5 * pitches[(j + g + r) % 8];
        x.beginPath();
        x.ellipse(a, b, 8, 5, -.38, 0, Math.PI * 2);
        x.fill();
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(a + 7, b);
        x.lineTo(a + 7, b - 36);
        x.stroke();
        if (j === 1) {
          x.beginPath();
          x.moveTo(a + 7, b - 36);
          x.lineTo(a + 48, y + 5 * pitches[(j + 1 + g + r) % 8] - 36);
          x.lineWidth = 5;
          x.stroke()
        }
      }
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(base + 168, y);
      x.lineTo(base + 168, y + 40);
      x.stroke()
    }
  }
}
const prefijoFavoritas = 'favoritas/';
function coincideFiltro(s, valor) {
  const personal = valor.startsWith(prefijoFavoritas);
  const etiqueta = personal ? valor.slice(prefijoFavoritas.length) : valor;
  return (!personal || favoritas.has(s.id)) && (!etiqueta || s.etiquetas.includes(etiqueta));
}
function nombreFiltro(valor) {
  if (valor.startsWith(prefijoFavoritas)) return valor.slice(prefijoFavoritas.length) || 'Todas las favoritas';
  return valor || 'Todas las canciones';
}
function filtro(t) {
  const n = songs.filter(s => coincideFiltro(s,t)).length;
  return '<button class="filter ' + (t === filter ? 'active' : '') + '" data-filter="' + esc(t) +
      '" aria-pressed="' + (t === filter) + '">' +
      icon(t.startsWith(prefijoFavoritas) ? 'star' : symbols[etiquetas.indexOf(t)] || (t ? 'leaf' : 'music')) +
      esc(nombreFiltro(t)) + '<small>' + n + '</small></button>';
}
function opcionFiltro(t) {
  return '<option value="' + esc(t) + '" ' + (filter === t ? 'selected' : '') + '>' + esc(nombreFiltro(t)) + '</option>';
}
function repertorio() {
  const personales = ['', ...etiquetas.filter(t => songs.some(s => favoritas.has(s.id) && s.etiquetas.includes(t)))]
      .map(t => prefijoFavoritas + t);
  if (filter.startsWith(prefijoFavoritas) && !personales.includes(filter)) filter = prefijoFavoritas;
  app.innerHTML =
      '<section class="hero"><canvas aria-hidden="true"></canvas><h1>Cancionero <i>RC Pilar</i></h1><blockquote class="cita-banner">“Alcen la voz y canten con gozo por la grandeza del Señor” <cite>Is 24:14</cite></blockquote><a class="btn" href="#armar">' +
      icon('plus') +
      ' Armar un cancionero</a></section><div class="layout"><aside class="side"><h3>Repertorio</h3>' +
      filtro('') + '<h3>Momentos de la misa</h3>' + momentos.map(filtro).join('') +
      '<h3>Tiempos y devociones</h3>' + temas.map(filtro).join('') + '<h3>Favoritas</h3>' + personales.map(filtro).join('') +
      '</aside><section><div class="heading"><h2>' + esc((filter.startsWith(prefijoFavoritas) && filter !== prefijoFavoritas ? 'Favoritas · ' : '') + nombreFiltro(filter)) +
      '</h2><span id="count" class="count"></span></div><label class="search">' + icon('search') +
      '<input id="buscar" type="search" aria-label="Buscar canción" placeholder="Buscar por título o letra" value="' +
      esc(query) + '"></label><select class="mobile-filter" aria-label="Filtrar por etiqueta">' +
      '<optgroup label="Repertorio">' + ['', ...etiquetas].map(opcionFiltro).join('') +
      '</optgroup><optgroup label="Favoritas">' + personales.map(opcionFiltro).join('') + '</optgroup>' +
      '</select><div id="abecedario" role="group" aria-label="Ir a la inicial"></div><div id="lista"></div></section></div>';
  if (filter.startsWith(prefijoFavoritas)) {
    const seleccion = songs.filter(s => coincideFiltro(s,filter));
    const acciones = document.createElement('div');
    acciones.className = 'actions';
    app.querySelector('#lista').before(acciones);
    botonesPDF(acciones, seleccion, nombreFiltro(filter));
  }
  score();
  lista();
  document.querySelector('#buscar').oninput = e => {
    query = e.target.value;
    limite = 60;
    lista()
  };
  app.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => setFilter(b.dataset.filter));
  app.querySelector('.mobile-filter').onchange = e => setFilter(e.target.value)
}
function setFilter(t) {
  filter = t;
  limite = 60;
  repertorio()
}
const inicial = s => ordenTitulo(s.titulo).normalize('NFC').charAt(0).toLocaleUpperCase('es').replace(/[ÁÉÍÓÚÜ]/g, v => normal(v).toUpperCase());
function lista() {
  const q = normal(query.trim()),
        found = songs.filter(
            s => coincideFiltro(s,filter) &&
                (!q || normal(s.titulo + ' ' + s.texto).includes(q)));
  document.querySelector('#count').textContent =
      found.length + ' ' + (found.length === 1 ? 'canción' : 'canciones');
  const indices = new Map();
  found.forEach((s,i) => { if (!indices.has(inicial(s))) indices.set(inicial(s), i); });
  const alfabeto = app.querySelector('#abecedario');
  const letras = new Set([...indices.keys()].filter(k => !/^[A-ZÑ]$/.test(k)));
  for (const k of 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ') if (indices.has(k)) letras.add(k);
  alfabeto.hidden = !letras.size;
  alfabeto.innerHTML = [...letras].map(k => '<button type="button" aria-label="Ir a '+esc(k)+'">' +
      esc(k)+'</button>').join('');
  alfabeto.onclick = e => {
    const k = e.target.closest('button')?.textContent;
    if (!indices.has(k)) return;
    if (indices.get(k) >= limite) { limite = indices.get(k) + 60; lista(); }
    const grupo = document.getElementById('inicial-'+k);
    grupo.focus({preventScroll:true});
    grupo.scrollIntoView({block:'start'});
  };
  let letter = '';
  const listado = app.querySelector('#lista');
  const volver = '<button type="button" class="volver-buscador" aria-label="Volver al buscador" title="Volver al buscador">' +
      icon('subir') + '</button>';
  listado.innerHTML =
      found.slice(0, limite)
          .map(s => {
            let k = inicial(s),
                divider = k === letter ? '' : '<div class="group-label" tabindex="-1" id="inicial-'+esc(k)+'">' + esc(k) + volver + '</div>';
            letter = k;
            return divider + '<div class="fila-canto"><a class="song" href="#canto/' + encodeURIComponent(s.id) +
                '"><span class="music">' + icon('music') + '</span><div><div class="song-title">' +
                esc(s.titulo) + '</div><div class="tags">' + s.etiquetas.map(tag).join('') +
                [['spotify','Spotify'],['youtube','YouTube']].filter(([campo]) => s[campo]).map(([campo,nombre]) =>
                    '<span class="plataforma" role="img" aria-label="Disponible en '+nombre+'" title="'+nombre+'">'+icon(campo)+'</span>').join('') +
                '</div></div><span class="end">' + icon('next') + '</span></a>' + estrella(s) + '</div>'
          })
          .join('') ||
      (songs.length ? '<p class="empty">No encontramos canciones con esa búsqueda.</p>' :
                      '<p>No se pudo cargar el catálogo.</p>');
  listado.onclick = e => {
    if (!e.target.closest('.volver-buscador')) return;
    const buscador = app.querySelector('#buscar');
    buscador.focus({preventScroll:true});
    buscador.scrollIntoView({block:'center'});
  };
  if (found.length > limite) {
    let b = document.createElement('button');
    b.className = 'btn more';
    b.textContent = 'Ver más canciones';
    b.onclick = () => {
      limite += 60;
      lista()
    };
    document.querySelector('#lista').append(b)
  }
}
const back = (dest, label) => '<a class="back" href="#' + dest + '">← ' + esc(label) + '</a>';
const tonos = read('tonos', {});
// Los libros anteriores usaban el tono del repertorio. Conservar su sonido al independizarlos.
if (libros.some(b => b.cantos.some(c => c.pasos == null))) {
  libros = libros.map(b => ({...b,cantos:b.cantos.map(c => ({...c,pasos:c.pasos ?? tonos[c.id] ?? 0}))}));
  save('misas',libros);
}
function esAcorde(linea) {
  return lineaDeAcordes(linea) !== null;
}
function pasosDe(canto) { return canto.pasos ?? tonos[canto.id] ?? 0; }
function textoPreparado(canto) {
  const nota = canto.indicacion ? '['+canto.indicacion+']\n' : '';
  return nota + textoEnTono(canto.texto,pasosDe(canto));
}
function fichaMusical(canto) {
  const control = canto.texto.split('\n').some(esAcorde) ?
      '<div class="tono" role="group" aria-label="Cambiar tono de '+esc(canto.titulo)+'"><strong>Tono</strong>' +
      '<button class="tool" data-pasos="-1" aria-label="Bajar medio tono">−</button>' +
      '<output aria-live="polite"></output><button class="tool" data-pasos="1" aria-label="Subir medio tono">+</button>' +
      '<button class="tool original" data-pasos="0">Restablecer</button></div>' : '';
  return '<div class="musica">'+control+estrofas(textoPreparado(canto))+'</div>';
}
function activarTonos(cantos, guardarTono, controlAtril) {
  const fichas = [...app.querySelectorAll('.musica')];
  function mostrar(ficha,pasos) {
    const estado = ficha.querySelector('output');
    if (!estado) return;
    const numero = Math.abs(pasos);
    estado.textContent = pasos ? (pasos > 0 ? '+' : '−') +
        (numero / 2).toLocaleString('es-AR') + (numero <= 2 ? ' tono' : ' tonos') : 'Original';
    ficha.querySelector('.original').disabled = !pasos;
  }
  fichas.forEach((ficha,i) => {
    const canto = cantos[i];
    const control = controlAtril || ficha;
    mostrar(control, pasosDe(canto));
    control.querySelectorAll('[data-pasos]').forEach(boton => boton.onclick = () => {
      const cambio = Number(boton.dataset.pasos);
      const pasos = cambio ? pasosDe(canto) + cambio : 0;
      if (guardarTono) {
        if (!guardarTono(canto,pasos)) return;
      } else {
        tonos[canto.id] = pasos;
        save('tonos', tonos);
      }
      fichas.forEach((otra,j) => {
        if (guardarTono ? cantos[j] !== canto : cantos[j].id !== canto.id) return;
        otra.querySelector('.lyrics').outerHTML = estrofas(textoPreparado(cantos[j]));
        mostrar(control === ficha ? otra : control,pasos);
      });
      ajustarVersos(app.querySelector('.sheet'));
    });
  });
}
function letraConAnotaciones(linea) {
  return partesGuitarra(linea).map(p => p.nota ? '<span class="chord">'+esc(p.texto)+'</span>' : esc(p.texto)).join('');
}
function estrofas(texto) {
  texto = unirAnotacionesMultilinea(texto);
  return '<div class="lyrics">' +
      texto.replace(/\r/g, '')
          .trimEnd()
          .split(/\n\s*\n/)
          .map(s => {
            let lines = s.split('\n'), p = '';
            for (let i = 0; i < lines.length; i++) {
              let l = lines[i], ch = esAcorde(l);
              p += '<div class="pair" data-acorde="'+(ch ? '1' : '0')+'">' + (ch ? '<span class="chord">' + esc(l) + '</span>' : letraConAnotaciones(l));
              if (ch && i + 1 < lines.length && !esAcorde(lines[i + 1])) p += '\n' + letraConAnotaciones(lines[++i]);
              p += '</div>'
            }
            return '<div class="verse">' + p + '</div>'
          })
          .join('') +
      '</div>'
}
function controles(cancion, acceso = "", atril = false) {
  const velocidades = atril ? [[16, '0.5x'], [32, '1x'], [52, '1.5x']] :
      [[16, 'Lento'], [32, 'Medio'], [52, 'Rápido']];
  const enlaces = cancion ? enlaceMusical(cancion.spotify, 'Spotify') + enlaceMusical(cancion.youtube, 'YouTube') : '';
  return '<div class="actions">' + acceso + '<button class="tool" id="menos" aria-label="Achicar letra">A−</button><button class="tool" id="mas" aria-label="Agrandar letra">A+</button><button class="tool" id="cols" aria-pressed="' +
      !!prefs.doble +
      '">Dos columnas</button><button class="tool" id="scroll">▶ Desplazar</button><select id="vel" aria-label="Velocidad de desplazamiento">' +
      velocidades.map(
              ([n, v]) => '<option value="' + n + '" ' + (n === prefs.vel ? 'selected' : '') + '>' + v +
                  '</option>')
          .join('') +
      '</select>' + (cancion ? '<button class="tool" id="solo-letra" aria-pressed="false">Ocultar acordes</button>' : '') + enlaces + '</div>'
}
function stop() {
  cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  document.querySelector('.scrollbar')?.remove();
  let b = document.querySelector('#scroll');
  if (b) b.textContent = '▶ Desplazar'
}
function lectura(atril = false) {
  const pantallaAncha = matchMedia('(min-width:750px) and (orientation:landscape)');
  const columnas = document.querySelector('#cols');
  let dobleAtril = atril && read('columnas-atril', true);
  function indicarColumnas() {
    columnas.setAttribute('aria-pressed', atril ? dobleAtril && pantallaAncha.matches : !!prefs.doble);
  }
  let box = app.querySelector('.sheet');
  function apply() {
    box.style.setProperty('--letra', prefs.size + 'px');
    box.classList.toggle('double', atril ? dobleAtril : prefs.doble);
    indicarColumnas();
    ajustarVersos(box)
  }
  apply();
  observador = new ResizeObserver(() => {
    indicarColumnas();
    ajustarVersos(box);
  });
  observador.observe(box);
  for (let [k, d] of [['menos', -1], ['mas', 1]])
    document.getElementById(k).onclick = () => {
      prefs.size = Math.max(11, Math.min(30, prefs.size + d));
      apply();
      save('lectura', prefs)
    };
  columnas.onclick = () => {
    if (atril) {
      if (!pantallaAncha.matches) return aviso('Giralo a horizontal en una pantalla de al menos 750 px para usar dos columnas.');
      dobleAtril = !dobleAtril;
      save('columnas-atril', dobleAtril);
    } else {
      prefs.doble = !prefs.doble;
      save('lectura', prefs);
      if (prefs.doble && !pantallaAncha.matches) aviso('Las dos columnas se activan en tablet apaisada.');
    }
    apply();
  };
  document.querySelector('#vel').onchange = e => {
    prefs.vel = Number(e.target.value);
    save('lectura', prefs)
  };
  document.querySelector('#scroll').onclick = () => {
    if (scrollFrame) {
      stop();
      return
    }
    let b = document.createElement('button');
    b.className = 'scrollbar';
    b.textContent = 'Ⅱ Pausar desplazamiento';
    b.onclick = stop;
    document.body.append(b);
    document.querySelector('#scroll').textContent = 'Ⅱ Pausar';
    let last = 0, rest = 0;
    function move(t) {
      if (last) {
        const velocidad = atril && prefs.vel === 52 ? 1.5 * 32 : prefs.vel;
        rest += Math.min(100, t - last) * velocidad / 1000;
        if (rest >= 1) {
          scrollBy(0, Math.floor(rest));
          rest %= 1
        }
      }
      last = t;
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 1) {
        stop();
        return
      }
      scrollFrame = requestAnimationFrame(move)
    }
    scrollFrame = requestAnimationFrame(move)
  }
}
function estrella(s) {
  const activa = favoritas.has(s.id);
  const label = (activa ? 'Quitar de favoritas' : 'Agregar a favoritas') + ' · ' + s.titulo;
  return '<button class="estrella" data-favorita="' + esc(s.id) + '" aria-pressed="' + activa +
      '" aria-label="' + esc(label) + '" title="' + esc(label) + '">' + icon('star') + '</button>';
}
app.addEventListener('click', e => {
  const boton = e.target.closest('[data-favorita]');
  if (!boton) return;
  const id = boton.dataset.favorita;
  const nuevas = new Set(read('favoritas', [...favoritas]));
  if (nuevas.has(id)) nuevas.delete(id); else nuevas.add(id);
  if (!save('favoritas', [...nuevas])) return;
  favoritas.clear();
  nuevas.forEach(id => favoritas.add(id));
  if (app.querySelector('#lista')) repertorio();
  else boton.outerHTML = estrella(byId.get(id));
  [...app.querySelectorAll('[data-favorita]')].find(b => b.dataset.favorita === id)?.focus({preventScroll:true});
});
function enlaceMusical(valor, nombre) {
  if (!valor || !/^https?:\/\//i.test(valor)) return '';
  return '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc(valor) + '">' + nombre + '</a>';
}
let apiSpotify, reproductorSpotify;
function pistaSpotify(valor) {
  try {
    const url = new URL(valor);
    if (['spoti.fi','spotify.link','spotify.app.link'].includes(url.hostname)) return url.href;
    if (url.hostname !== 'open.spotify.com') return null;
    const pista = url.pathname.match(/^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|artist|album|playlist|episode)\/([a-zA-Z0-9]{22})\/?$/i);
    return pista && 'spotify:' + pista[1] + ':' + pista[2];
  } catch { return null; }
}
function cargarSpotify() {
  if (!apiSpotify) apiSpotify = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fallo = () => {
      clearTimeout(plazo);
      script.remove();
      apiSpotify = null;
      reject(new Error('Spotify no respondió.'));
    };
    const plazo = setTimeout(fallo, 15000);
    window.onSpotifyIframeApiReady = api => { clearTimeout(plazo); resolve(api); };
    script.onerror = fallo;
    script.src = 'https://open.spotify.com/embed/iframe-api/v1';
    document.head.append(script);
  });
  return apiSpotify;
}
function activarSpotify(uri) {
  const boton = app.querySelector('#escuchar'), panel = app.querySelector('#reproductor');
  boton.onclick = async () => {
    if (reproductorSpotify) return reproductorSpotify.togglePlay();
    boton.disabled = true;
    panel.hidden = false;
    panel.textContent = 'Cargando Spotify…';
    try {
      let pista = uri;
      if (!uri.startsWith('spotify:')) {
        const r = await fetch(SERVICIO_REPERTORIO + '/spotify?url=' + encodeURIComponent(uri), {signal:AbortSignal.timeout(15000)});
        if (!r.ok) throw new Error('Enlace no disponible');
        pista = pistaSpotify((await r.json()).url);
        if (!pista?.startsWith('spotify:')) throw new Error('Contenido no disponible');
      }
      const api = await cargarSpotify();
      if (!panel.isConnected) return;
      const elemento = document.createElement('div');
      panel.replaceChildren(elemento);
      api.createController(elemento, {uri:pista, width:'100%', height:152}, control => {
        if (!panel.isConnected) { control.destroy(); return; }
        reproductorSpotify = control;
        boton.disabled = false;
        control.addListener('ready', () => { if (panel.isConnected) control.play(); });
        control.addListener('playback_update', ({data}) => {
          boton.textContent = data.isPaused ? '▶' : 'Ⅱ';
          boton.title = data.isPaused ? 'Reproducir en Spotify' : 'Pausar Spotify';
          boton.setAttribute('aria-label', boton.title);
        });
      });
    } catch {
      boton.disabled = false;
      panel.textContent = 'No se pudo cargar el reproductor. Podés reintentar o abrir el enlace de Spotify.';
    }
  };
}
function canto(id) {
  let s = byId.get(id);
  if (!s) return perdido();
  const pista = pistaSpotify(s.spotify);
  app.innerHTML = back('repertorio', 'Repertorio') + '<div class="tags">' +
      s.etiquetas.map(tag).join('') + '</div><div class="titulo-canto"><h1>' + esc(s.titulo) + '</h1>' +
      '<div class="acciones-titulo">' + estrella(s) + (pista ? '<button id="escuchar" class="estrella" aria-label="Reproducir en Spotify" title="Reproducir en Spotify">▶</button>' : '') + '</div></div>' + (s.autor ? '<p class="muted autor-canto">Autor/a · ' + esc(s.autor) + '</p>' : '') +
      controles(s, '<a class="primary abrir-atril" href="#atril-canto/' + encodeURIComponent(id) + '">Vista atril</a>') + (pista ? '<div id="reproductor" hidden></div>' : '') + '<article class="sheet">' + fichaMusical(s) + '</article><a class="btn" href="#editar/' +
      encodeURIComponent(id) + '">Editar canción</a>';
  lectura();
  activarTonos([s]);
  const botonLetra = app.querySelector('#solo-letra');
  botonLetra.onclick = () => {
    const solo = botonLetra.getAttribute('aria-pressed') !== 'true';
    botonLetra.setAttribute('aria-pressed', String(solo));
    botonLetra.textContent = solo ? 'Mostrar acordes' : 'Ocultar acordes';
    const hoja = app.querySelector('.sheet');
    hoja.innerHTML = solo ? estrofas(soloLetra(s.texto)) : fichaMusical(s);
    if (!solo) activarTonos([s]);
    ajustarVersos(hoja);
  };
  if (pista) activarSpotify(pista);
}
function hoy() {
  const d = new Date();
  return [
    d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')
  ].join('-')
}
function fecha(s) {
  return new Intl.DateTimeFormat('es-AR', {day: 'numeric', month: 'long', year: 'numeric'})
      .format(new Date(s + 'T12:00:00'))
}
const secciones = [
  'Entrada', 'Salmos', 'Aleluya', 'Ofrenda', 'Santo', 'Cordero', 'Comunión', 'Meditación', 'Salida',
  'Especiales', 'Varios de misa'
];
const estandar = secciones.slice(0, 9);
function uid() {
  return globalThis.crypto?.randomUUID?.() ||
      Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
}
function misas() {
  app.innerHTML = '<div class="mast"><h1>Mis cancioneros</h1><a class="primary" href="#armar">' +
      icon('plus') + ' Armar uno</a></div>' +
      '<p class="muted">Tus cancioneros se guardan solo en este navegador de este dispositivo.</p>' +
      (libros.length ? libros
                           .map(
                               b => '<a class="book" href="#misa/' + encodeURIComponent(b.id) +
                                   '"><span class="muted">' + esc(fecha(b.fecha)) + '</span><strong>' +
                                   esc(b.titulo) + '</strong>' + b.cantos.length + ' cantos</a>')
                           .join('') :
                       '<p>Todavía no guardaste un cancionero en este dispositivo.</p>')
}
function selector(s, id, guardada) {
  let pref = s ? songs.filter(
          c => ['Aleluya', 'Santo', 'Cordero'].includes(s) ? normal(c.titulo).includes(normal(s)) :
                                                             c.etiquetas.includes(s)) : [],
      ids = new Set(pref.map(c => c.id));
  let options = l => l.map(
                          c => '<option value="' + esc(c.id) + '" ' + (id === c.id ? 'selected' : '') +
                              '>' + esc(c.titulo) + '</option>')
                         .join('');
  return '<select aria-label="Canción de ' + esc(s) + '"><option value="">Elegir canción…</option>' +
      (guardada && !byId.has(id) ? '<option selected value="' + esc(id) + '">' +
          esc(guardada.titulo) + ' (guardada en esta misa)</option>' : '') +
      (pref.length ? '<optgroup label="Para este momento">' + options(pref) + '</optgroup>' : '') +
      '<optgroup label="Resto del repertorio">' + options(songs.filter(c => !ids.has(c.id))) +
      '</optgroup></select>'
}
function armar(id, duplicar = false) {
  let previo = libros.find(b => b.id === id), draft = read('borrador', null),
      b = previo || draft ||
      {titulo: '', fecha: hoy(), cantos: estandar.map(seccion => ({seccion, id: ''}))};
  if (duplicar) {
    if (!previo) return perdido();
    b = {...previo, fecha:hoy()};
    previo = null;
  }
  let tipo = b.tipo === 'otro' ? 'otro' : 'misa';
  const listas = {};
  app.innerHTML = back('misas', 'Mis cancioneros') + '<h1>' + (duplicar ? 'Duplicar' : previo ? 'Editar' : 'Armar') +
      ' un cancionero</h1><form class="formbox" id="builder"><label class="field">Tipo de cancionero<select name="tipo"><option value="misa">Misa</option><option value="otro">Otro (por ejemplo, Adoración)</option></select></label><label class="field">Título<input name="titulo" placeholder="Misa de la comunidad" maxlength="140" value="' +
      esc(b.titulo) +
      '"></label><label class="field">Fecha<input name="fecha" type="date" required value="' +
      esc(b.fecha) +
      '"></label><h2 id="encabezado-cantos">Cantos de la misa</h2><div id="slots"></div><div class="actions"><select id="sec" aria-label="Momento para agregar">' +
      secciones.map(s => '<option>' + s + '</option>').join('') +
      '</select><button type="button" class="btn" id="add">+ Agregar momento</button></div><button class="primary">Guardar cancionero</button></form>';
  let form = document.querySelector('#builder'), slots = form.querySelector('#slots');
  const guardadas = new Map(b.cantos.filter(c => c.texto).map(c => [c.id, c]));
  function values() {
    return {
      tipo, titulo: form.elements.titulo.value.trim(), fecha: form.elements.fecha.value,
          cantos: [...slots.children].map(
              row => ({seccion: row.dataset.sec, id: row.querySelector('select').value, pasos:Number(row.querySelector('.semitonos').value), indicacion:row.querySelector('.indicacion').value.trim().replace(/^\[|\]$/g,'')}))
    }
  }
  function persist() {
    if (!previo && !duplicar) save('borrador', values())
  }
  const multiples = ['Ofrenda', 'Comunión'];
  const filasDe = seccion => [...slots.children].filter(fila => fila.dataset.sec === seccion);
  function actualizarOpciones() {
    for (const seccion of multiples) {
      const filas = filasDe(seccion);
      filas.forEach((fila, indice) => {
        fila.querySelector('strong').textContent = filas.length > 1 ? seccion + ' ' + (indice + 1) : seccion;
        fila.querySelector('select').setAttribute('aria-label', 'Canción de ' + seccion + ' ' + (indice + 1));
        const boton = fila.querySelector('.agregar-canto');
        boton.hidden = indice !== filas.length - 1 || filas.length >= 3;
      });
      const opcion = [...form.querySelector('#sec').options].find(o => o.value === seccion);
      opcion.disabled = filas.length >= 3;
    }
    const libre = tipo === 'otro';
    form.querySelector('#sec').hidden = libre;
    form.querySelector('#add').disabled = !libre && form.querySelector('#sec').selectedOptions[0].disabled;
    form.querySelector('#add').textContent = libre ? '+ Agregar canción' : '+ Agregar momento';
    form.querySelector('#encabezado-cantos').textContent = libre ? 'Canciones' : 'Cantos de la misa';
    form.elements.titulo.placeholder = libre ? 'Adoración al Santísimo' : 'Misa de la comunidad';
    if (libre) [...slots.children].forEach((fila,i) => {
      fila.querySelector('strong').textContent = 'Canción ' + (i + 1);
      fila.querySelector('select').setAttribute('aria-label', 'Canción ' + (i + 1));
    });
  }
  function agregarMomento(seccion, juntoAlGrupo) {
    const filas = filasDe(seccion);
    if (multiples.includes(seccion) && filas.length >= 3) return;
    const siguiente = juntoAlGrupo && filas.length ? filas[filas.length - 1].nextElementSibling : null;
    const fila = add(seccion, '');
    if (siguiente) slots.insertBefore(fila, siguiente);
    actualizarOpciones();
    persist();
    fila.querySelector('select').focus();
  }
  function add(s, id, seleccion = {}) {
    let r = document.createElement('div');
    r.className = 'slot';
    r.dataset.sec = s;
    r.innerHTML = '<strong>' + esc(s) + '</strong>' + selector(s, id, guardadas.get(id)) +
        '<button class="tool" type="button" aria-label="Quitar este momento">×</button>';
    r.querySelector('button').onclick = () => {
      r.remove();
      actualizarOpciones();
      persist()
    };
    for (const [etiqueta, dir] of [['Subir', -1], ['Bajar', 1]]) {
      let mover = document.createElement('button');
      mover.type = 'button';
      mover.className = 'tool';
      mover.setAttribute('aria-label', etiqueta + ' ' + s);
      mover.textContent = dir < 0 ? '↑' : '↓';
      mover.onclick = () => {
        if (dir < 0 && r.previousElementSibling) slots.insertBefore(r, r.previousElementSibling);
        if (dir > 0 && r.nextElementSibling) slots.insertBefore(r.nextElementSibling, r);
        actualizarOpciones();
        persist()
      };
      r.append(mover)
    }
    if (multiples.includes(s)) {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'btn agregar-canto';
      boton.textContent = '+ Agregar canto de ' + s;
      boton.onclick = () => agregarMomento(s, true);
      r.append(boton);
    }
    const ajustes = document.createElement('div');
    ajustes.className = 'ajustes-canto';
    ajustes.innerHTML = '<label>Tono (semitonos) <input class="semitonos" type="number" step="1"></label>' +
        '<label>Indicación para músicos <input class="indicacion" maxlength="140" placeholder="[Capo 2]"></label>';
    const elemento = r.querySelector('select');
    const tono = ajustes.querySelector('.semitonos'), nota = ajustes.querySelector('.indicacion');
    tono.value = seleccion.pasos ?? tonos[id] ?? 0;
    nota.value = seleccion.indicacion || '';
    ajustes.hidden = !elemento.value;
    elemento.onchange = () => {
      tono.value = tonos[elemento.value] || 0;
      nota.value = '';
      ajustes.hidden = !elemento.value;
      persist();
    };
    r.append(ajustes);
    slots.append(r);
    return r;
  }
  form.elements.tipo.value = tipo;
  form.elements.tipo.onchange = () => {
    listas[tipo] = values().cantos;
    const elegidos = listas[tipo].filter(c => c.id);
    tipo = form.elements.tipo.value;
    const inicial = tipo === 'otro' ? (elegidos.length ? elegidos.map(c => ({...c,seccion:''})) : [{seccion:''}]) :
        estandar.map(seccion => ({seccion}));
    slots.replaceChildren();
    (listas[tipo] || inicial).forEach(c => add(c.seccion, c.id, c));
    actualizarOpciones();
    persist();
  };
  b.cantos.forEach(c => add(c.seccion, c.id, c));
  actualizarOpciones();
  form.oninput = persist;
  form.querySelector('#sec').onchange = actualizarOpciones;
  form.querySelector('#add').onclick = () => agregarMomento(tipo === 'otro' ? '' : form.querySelector('#sec').value, false);
  form.onsubmit = e => {
    e.preventDefault();
    let v = values();
    v.cantos = v.cantos.filter(c => c.id).map(c => {
      const cancion = guardadas.get(c.id) || byId.get(c.id);
      return {...c, titulo: cancion.titulo, texto: cancion.texto};
    });
    for (const seccion of multiples) {
      if (v.cantos.filter(c => c.seccion === seccion).length > 3)
        return aviso('Elegí hasta tres canciones de ' + seccion + '.');
    }
    if (!v.cantos.length) return aviso('Elegí al menos una canción.');
    let nuevo = {...v, titulo: v.titulo || (tipo === 'otro' ? 'Encuentro de adoración' : 'Misa de la comunidad'), id: previo?.id || uid()},
        all = [nuevo, ...read('misas',libros).filter(l => l.id !== nuevo.id)];
    if (!save('misas', all)) return;
    libros = all;
    if (!previo && !duplicar) save('borrador', null);
    location.hash = 'misa/' + nuevo.id
  }
}
function quitarLibroLocal(id) {
  const restantes = read('misas', libros).filter(libro => libro.id !== id);
  if (!save('misas', restantes)) return false;
  libros = restantes;
  return true;
}
function misa(id) {
  let b = libros.find(v => v.id === id);
  if (!b) return perdido();
  app.innerHTML = back('misas', 'Mis cancioneros') + '<div class="eyebrow">' + esc(fecha(b.fecha)) +
      '</div><h1>' + esc(b.titulo) +
      '</h1><div class="actions"><a class="primary" href="#atril/'+encodeURIComponent(id)+'">Vista atril</a>' +
      '<a class="btn" href="#duplicar/'+encodeURIComponent(id)+'">Usar como base</a><a class="btn" href="#compartir/'+encodeURIComponent(id)+'">Compartir borrador</a><button class="btn" id="pdf">↓ Descargar PDF</button><a class="btn" href="#armar/' +
      encodeURIComponent(id) + '">Editar selección</a><a class="btn" href="#publicar/' +
      encodeURIComponent(id) + '">Publicar como cancionero del día</a><a class="btn" href="#administrar-dia">Gestionar publicación</a><button class="tool" id="borrar-libro">Eliminar de este dispositivo</button></div>' + controles() + '<article class="sheet">' +
      b.cantos
          .map(
              c => '<section class="piece"><p class="eyebrow">' + esc(c.seccion) + '</p><h2>' +
                  esc(c.titulo) + '</h2>' + fichaMusical(c) + '</section>')
          .join('') +
      '</article>';
  lectura();
  activarTonos(b.cantos, (c,pasos) => guardarTonoLibro(b,c,pasos));
  document.querySelector('#borrar-libro').onclick = () => {
    if (!confirm('¿Eliminar «'+b.titulo+'» de este dispositivo? Si está publicado, podés retirarlo desde Administración.')) return;
    if (quitarLibroLocal(id)) {
      location.hash = 'misas';
      aviso('Cancionero eliminado de este dispositivo.');
    }
  };
  document.querySelector('#pdf').onclick = () => {
    const cantos = b.cantos.map(c => ({...c, texto: textoPreparado(c)}));
    window.descargarPDF({...b, cantos});
  };
}
let claveAdministrativa = '';
async function validarClave(clave) {
  const salt = Uint8Array.from('a847cbde84380ff2497ffb3c31534a65'.match(/../g), par => parseInt(par, 16));
  const llave = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt, iterations:310000}, llave, 256);
  return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('') === 'a5453d39fa8bcd341cfc258dbd4e89c88fd6665dcaa7fb8e78fe6d819acdc238';
}
function pedirClave() {
  app.innerHTML = back('repertorio', 'Repertorio') +
      '<h1>Acceso a administración</h1><form class="formbox" id="acceso"><label class="field">Contraseña de administración' +
      '<input type="password" name="clave" autocomplete="current-password" required></label>' +
      '<button class="primary">Ingresar</button><p role="status"></p></form>';
  const form = document.querySelector('#acceso');
  const campo = form.elements.clave;
  campo.focus();
  form.onsubmit = async e => {
    e.preventDefault();
    const boton = form.querySelector('button');
    const estado = form.querySelector('[role=status]');
    boton.disabled = true;
    try {
      const ingresada = campo.value;
      const valida = await validarClave(ingresada);
      if (!form.isConnected) return;
      campo.value = '';
      if (valida) {
        claveAdministrativa = ingresada;
        route();
      } else {
        estado.textContent = 'Contraseña incorrecta. Volvé a intentarlo.';
        campo.focus();
      }
    } catch {
      estado.textContent = 'Para verificar la contraseña, abrí la app por HTTPS o en la vista previa local.';
    } finally {
      boton.disabled = false;
    }
  };
}
function pendientesAnteriores() {
  if (!locales.length) return '';
  return '<section class="formbox"><h2>Ediciones anteriores de este dispositivo</h2>' +
      '<p>Elegí una para revisarla y guardarla en el repertorio compartido.</p>' +
      locales.map(c => '<a class="book" href="#pendiente/' + encodeURIComponent(c.id) + '">' +
          esc(c.titulo) + (c.eliminada ? ' · eliminación pendiente' : '') + '</a>').join('') + '</section>';
}
function admin(id, pendiente = null) {
  if (!claveAdministrativa) return pedirClave();
  const publicada = byId.get(id);
  const baja = cambiosCompartidos.get(id)?.cancion;
  const s = (pendiente?.eliminada ? publicada : pendiente) || publicada ||
      {titulo:pendiente?.titulo || baja?.titulo || '', texto:'', etiquetas:[]};
  const revision = cambiosCompartidos.get(id)?.revision || 0;
  const idEdicion = id || uid();
  app.innerHTML =
      '<div class="mast"><h1>Administrar canciones</h1><button class="tool" id="cerrar-admin">Cerrar sesión</button></div><section class="formbox" id="administrar-dia"></section><label class="field">Elegir canción para editar<select id="edicion"><option value="">Nueva canción</option>' +
      [...songs,...[...cambiosCompartidos.values()].map(v=>v.cancion).filter(c=>c.eliminada)]
          .map(
              c => '<option value="' + esc(c.id) + '" ' + (c.id === id ? 'selected' : '') + '>' +
                  esc(c.titulo) + (c.eliminada ? ' (eliminada)' : '') + '</option>')
          .join('') +
      '</select></label>' + (id ? '<details id="historial" class="formbox"><summary>Historial de versiones</summary><div></div></details>' : '') + '<form id="editor" class="formbox"><h2>' +
      (pendiente ? 'Revisar edición pendiente' : id ? 'Editar canción' : 'Nueva canción') +
      '</h2><label class="field">Título<input name="titulo" required maxlength="180" value="' +
      esc(s.titulo) + '"></label>' +
      [['autor','Autor/a'],['spotify','Enlace de Spotify'],['youtube','Enlace de YouTube']].map(([campo, label]) =>
          '<label class="field">' + label + '<input name="' + campo + '" ' +
          (campo === 'autor' ? 'maxlength="180"' : 'type="url" pattern="https?://.+" maxlength="2048" placeholder="https://…"') +
          ' value="' + esc(s[campo]) + '"></label>').join('') + '<fieldset><legend>Etiquetas</legend><div class="checks">' +
      etiquetas
          .map(
              t => '<label><input type="checkbox" name="etiqueta" value="' + esc(t) + '" ' +
                  (s.etiquetas.map(etiquetaActual).includes(t) ? 'checked' : '') + '> ' + esc(t) + '</label>')
          .join('') +
      '</div></fieldset><label class="field">Letra y acordes<span class="muted">Escribí los acordes en la línea superior. Usá espacios para ubicarlos sobre la sílaba y una línea vacía entre estrofas. Escribí las indicaciones para guitarra entre corchetes, por ejemplo [Capo x2].</span><textarea name="texto" required spellcheck="false" wrap="off" placeholder="Do             Sol&#10;Cantemos al Señor">' +
      esc(s.texto) +
      '</textarea></label><div class="actions">' +
      (pendiente?.eliminada ? '' : '<button class="primary">Guardar</button>') +
      '<button type="button" class="btn" id="vista">Vista previa</button>' +
      (id ? '<button type="button" class="tool" id="eliminar">Eliminar canción</button>' : '') +
      '</div><p role="status" id="estado-editor"></p><div id="ensayo"></div></form>' + pendientesAnteriores();
  const respaldo = document.createElement('details');
  respaldo.className = 'formbox';
  app.querySelector('#administrar-dia').after(respaldo);
  panelRespaldo(respaldo);
  administrarDia(app.querySelector('#administrar-dia'));
  document.querySelector('#cerrar-admin').onclick = () => {
    claveAdministrativa = '';
    location.hash = 'admin';
    pedirClave();
  };
  let ed = document.querySelector('#editor');
  app.querySelector('#edicion').onchange = e => location.hash =
      e.target.value ? 'editar/' + encodeURIComponent(e.target.value) : 'admin';
  app.querySelector('#vista').onclick = () => {
    app.querySelector('#ensayo').innerHTML =
        '<h3>' + esc(ed.elements.titulo.value) + '</h3>' + estrofas(ed.elements.texto.value)
  };
  let guardando = false;
  async function publicarCambio(cancion) {
    if (guardando || !claveAdministrativa) return;
    guardando = true;
    const estado = ed.querySelector('#estado-editor');
    ed.querySelectorAll('button').forEach(b => b.disabled = true);
    estado.textContent = 'Guardando en el repertorio compartido…';
    try {
      await guardarCompartida(cancion, revision, claveAdministrativa);
      if (pendiente) {
        const restantes = read('locales', []).filter(c => c.id !== pendiente.id);
        if (save('locales', restantes)) locales = restantes;
      }
      if (ed.isConnected) {
        location.hash = cancion.eliminada ? 'admin' : 'canto/' + encodeURIComponent(cancion.id);
        aviso(cancion.eliminada ? 'Canción eliminada del repertorio compartido.' : 'Canción guardada para todos.');
      }
    } catch (error) {
      estado.textContent = error.name === 'TypeError' || error.name === 'TimeoutError' ?
          'No se pudo confirmar el cambio. El formulario conserva tu edición para reintentar.' : error.message;
      if ((cambiosCompartidos.get(id)?.revision || 0) !== revision) {
        const revisar = document.createElement('button');
        revisar.type = 'button'; revisar.className = 'btn';
        revisar.textContent = 'Cargar versión compartida';
        revisar.onclick = () => {
          if (!confirm('¿Reemplazar este formulario con la versión compartida actual?')) return;
          if (!byId.has(id)) { location.hash = 'admin'; return; }
          if (pendiente) location.hash = 'editar/' + encodeURIComponent(id);
          else admin(id);
        };
        estado.append(' ', revisar);
      }
    } finally {
      guardando = false;
      ed.querySelectorAll('button').forEach(b => b.disabled = false);
    }
  }
  if (id) iniciarHistorial(id, ed, publicarCambio);
  if (id) ed.querySelector('#eliminar').onclick = () => {
    if (confirm('¿Eliminar «' + s.titulo + '» del repertorio para todos? Los cancioneros guardados conservarán la canción.'))
      publicarCambio({id, titulo:s.titulo, eliminada:true});
  };
  ed.onsubmit = e => {
    e.preventDefault();
    if (pendiente?.eliminada) return;
    const f = new FormData(ed), et = f.getAll('etiqueta'), titulo = f.get('titulo').trim();
    const texto = limpiarTextoMusical(f.get('texto')).replace(/\r/g, '').trimEnd();
    if (!titulo || !texto.trim() || !et.length) return aviso('Completá título, letra y al menos una etiqueta.');
    publicarCambio({id:idEdicion, titulo, etiquetas:et, texto, autor:f.get('autor').trim(), spotify:f.get('spotify').trim(), youtube:f.get('youtube').trim()});
  };
}
function perdido() {
  app.innerHTML = back('repertorio', 'Repertorio') +
      '<h1>No se encontró esta página</h1><p>Los cancioneros guardados están disponibles en el navegador donde los armaste.</p>'
}
function route() {
  salirDelAtril();
  reproductorSpotify?.destroy();
  reproductorSpotify = null;
  observador?.disconnect();
  stop();
  let [p = '', raw = ''] = location.hash.slice(1).split('/'), id;
  try {
    id = decodeURIComponent(raw)
  } catch {
    return perdido()
  }
  window.scrollTo(0, 0);
  document.querySelectorAll('nav a').forEach(a => {
    let active = a.hash ===
        '#' +
            ({canto: 'repertorio', misa: 'misas', armar: 'misas', editar: 'admin'}[p] || p ||
             'repertorio');
    a.classList.toggle('active', active);
    if (active)
      a.setAttribute('aria-current', 'page');
    else
      a.removeAttribute('aria-current')
  });
  switch (p) {
    case '':
    case 'repertorio':
      repertorio();
      break;
    case 'canto':
      canto(id);
      break;
    case 'misas':
      misas();
      break;
    case 'armar':
      armar(id);
      break;
    case 'duplicar': armar(id,true); break;
    case 'atril-canto': {
      const cancion = byId.get(id);
      if (cancion) verAtril({cantos:[cancion]}, '#canto/'+encodeURIComponent(id));
      else perdido();
      break;
    }
    case 'atril': case 'vivo': {
      const libro = libros.find(b => b.id === id);
      if (libro) verAtril(libro, '#misa/'+encodeURIComponent(id), (c,pasos) => guardarTonoLibro(libro,c,pasos));
      else perdido();
      break;
    }
    case 'compartir': {
      const libro = libros.find(b => b.id === id);
      if (!libro) perdido(); else if (!claveAdministrativa) pedirClave(); else compartirEnsayo(libro);
      break;
    }
    case 'ensayo': case 'atril-ensayo': case 'vivo-ensayo': verEnsayo(id,p!=='ensayo'); break;
    case 'atril-dia': case 'vivo-dia': verPublicacion(true); break;
    case 'misa':
      misa(id);
      break;
    case 'dia':
      verPublicacion();
      break;
    case 'publicar':
      if (!libros.some(b => b.id === id)) perdido();
      else if (!claveAdministrativa) pedirClave();
      else prepararDia(libros.find(b => b.id === id));
      break;
    case 'administrar-dia':
    case 'admin':
      admin();
      break;
    case 'pendiente': {
      const pendiente = locales.find(c => c.id === id);
      if (!claveAdministrativa) pedirClave();
      else if (pendiente) admin(id, pendiente);
      else perdido();
      break;
    }
    case 'editar':
      byId.has(id) || cambiosCompartidos.has(id) ? admin(id) : perdido();
      break;
    default:
      perdido()
  }
  const titulo = app.querySelector('h1')?.textContent;
  document.title = titulo && titulo !== 'Cancionero RC Pilar' ? titulo + ' · Cancionero RC Pilar' : 'Cancionero RC Pilar';
}
window.addEventListener('pagehide', stop);
async function iniciar() {
  app.textContent = 'Cargando el repertorio…';
  let disponible = true;
  try { await actualizarRepertorio(); } catch { disponible = false; }
  window.addEventListener('hashchange', route);
  route();
  if (!disponible) aviso('No se pudo actualizar el repertorio. Se muestra la última versión disponible.');
}
iniciar();
