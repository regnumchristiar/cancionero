'use strict';

const fundamentales = {do:0, re:2, mi:4, fa:5, sol:7, la:9, si:11, c:0, d:2, e:4, f:5, g:7, a:9, b:11};
const nombresNotas = {
  cifras: ['C C# D D# E F F# G G# A A# B', 'C Db D Eb E F Gb G Ab A Bb B'],
  solfeo: ['Do Do# Re Re# Mi Fa Fa# Sol Sol# La La# Si', 'Do Reb Re Mib Mi Fa Solb Sol Lab La Sib Si']
};
const raiz = '(sol|do|re|mi|fa|la|si|[a-g])([#♯b♭]?)';
const sufijo = '(?:(?:maj|min|sus|dim|add|aug|m|[°º+0-9]|/[0-9]+|\\([#b]?\\d+[+-]?\\))*)';
const simbolo = new RegExp('^' + raiz + '(' + sufijo + ')(?:/' + raiz + '(' + sufijo + '))?$', 'i');

function moverNota(nombre, alteracion, pasos) {
  const bemol = ['b','♭'].includes(alteracion);
  const altura = fundamentales[nombre.toLowerCase()] + (bemol ? -1 : alteracion ? 1 : 0);
  const indice = ((altura + pasos) % 12 + 12) % 12;
  const tabla = nombresNotas[nombre.length === 1 ? 'cifras' : 'solfeo'];
  let nota = tabla[bemol || (!alteracion && pasos < 0) ? 1 : 0].split(' ')[indice];
  if (nombre.length > 1 && nombre === nombre.toUpperCase()) nota = nota.replace(/^(Do|Re|Mi|Fa|Sol|La|Si)/, m => m.toUpperCase());
  if (nombre === nombre.toLowerCase()) nota = nota.toLowerCase();
  if (alteracion === '♭' || alteracion === '♯') nota = nota.replace(/b$/, '♭').replace('#', '♯');
  return nota;
}

// Los índices se cuentan sobre el texto original para mantener la alineación al envolver la línea.
function anotacionesGuitarra(texto) {
  const rangos = [];
  let inicio = 0, nivel = 0;
  for (let i = 0; i < texto.length; i++) {
    if (texto[i] === '[') {
      if (nivel++ === 0) inicio = i;
    } else if (texto[i] === ']' && nivel && --nivel === 0) {
      rangos.push([inicio, i + 1]);
    }
  }
  return rangos;
}

function partesGuitarra(texto, desde = 0, hasta = texto.length) {
  const partes = [];
  let cursor = desde;
  for (const [a, b] of anotacionesGuitarra(texto)) {
    if (b <= desde || a >= hasta) continue;
    const ini = Math.max(a, desde), fin = Math.min(b, hasta);
    if (cursor < ini) partes.push({texto:texto.slice(cursor, ini), nota:false});
    partes.push({texto:texto.slice(ini, fin), nota:true});
    cursor = fin;
  }
  if (cursor < hasta) partes.push({texto:texto.slice(cursor, hasta), nota:false});
  return partes;
}

// Las letras copiadas de páginas de acordes suelen traer marcas sin ancho visual.
function limpiarTextoMusical(texto) {
  return texto.replace(/[\u200B-\u200D\u2060\uFEFF]/g, '');
}

function unirAnotacionesMultilinea(texto) {
  texto = limpiarTextoMusical(texto);
  if (!texto.includes('[')) return texto;
  return partesGuitarra(texto).map(p => p.nota ? p.texto.replace(/\r?\n/g, ' ') : p.texto).join('');
}

function tokensMusicales(linea) {
  const tokens = [];
  let inicio = 0;
  for (const parte of partesGuitarra(linea)) {
    if (parte.nota) tokens.push({marca:parte.texto, index:inicio, nota:true});
    else for (const m of parte.texto.matchAll(/\S+/g)) tokens.push({marca:m[0], index:inicio + m.index});
    inicio += parte.texto.length;
  }
  return tokens;
}

// Devuelve null para la letra. Conserva la columna inicial de cada símbolo
// mientras haya espacio, incluso si cambia la longitud del acorde anterior.
function lineaDeAcordes(linea, pasos = 0) {
  linea = limpiarTextoMusical(linea);
  const fuente = linea.replace(/\t/g, '    ');
  let salida = '', cantidad = 0, finAnterior = 0;
  for (const token of tokensMusicales(fuente)) {
    const marca = token.marca;
    let reemplazo = marca;
    if (token.nota) {
      cantidad++;
      const interior = marca.slice(1,-1);
      if (pasos % 12 && simbolo.test(interior))
        reemplazo = '[' + lineaDeAcordes(interior,pasos) + ']';
    } else if (!/^(?:intro:|\(x\d+\)|[.()|,:/–—-]+)$/i.test(marca)) {
      // Separadores de compás y paréntesis rodean acordes en varios originales.
      const partes = marca.split(/([|–—]|-(?!\)))/);
      for (let i = 0; i < partes.length; i += 2) {
        if (!partes[i]) continue;
        const exterior = partes[i].match(/^([(:\[]*)(.*?)([,.:\]]*)$/);
        let [,antes, centro, despues] = exterior;
        if (centro.endsWith(')') && !centro.includes('(')) {
          centro = centro.slice(0,-1);
          despues = ')' + despues;
        }
        const m = simbolo.exec(centro);
        if (!m) return null;
        cantidad++;
        if (pasos % 12) {
          partes[i] = antes + moverNota(m[1],m[2],pasos) + m[3] +
              (m[4] ? '/' + moverNota(m[4],m[5],pasos) + m[6] : '') + despues;
        }
      }
      reemplazo = partes.join('');
    }
    const espacio = Math.max(token.index - salida.length, token.index > finAnterior ? 1 : 0);
    salida += ' '.repeat(espacio) + reemplazo;
    finAnterior = token.index + marca.length;
  }
  return cantidad ? (pasos % 12 ? salida : linea) : null;
}

function textoEnTono(texto, pasos) {
  texto = unirAnotacionesMultilinea(texto);
  if (!pasos || pasos % 12 === 0) return texto;
  return texto.split('\n').map(linea => lineaDeAcordes(linea,pasos) ?? linea).join('\n');
}
