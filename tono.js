'use strict';

const fundamentales = {do:0, re:2, mi:4, fa:5, sol:7, la:9, si:11, c:0, d:2, e:4, f:5, g:7, a:9, b:11};
const nombresNotas = {
  cifras: ['C C# D D# E F F# G G# A A# B', 'C Db D Eb E F Gb G Ab A Bb B'],
  solfeo: ['Do Do# Re Re# Mi Fa Fa# Sol Sol# La La# Si', 'Do Reb Re Mib Mi Fa Solb Sol Lab La Sib Si']
};
const raiz = '(sol|do|re|mi|fa|la|si|[a-g])([#♯b♭]?)';
const sufijo = '(?:(?:maj|min|sus|dim|add|aug|m|[°º+0-9]|/[0-9]+|\\([#b]?\\d+\\))*)';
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

// Devuelve null para la letra. Conserva la columna inicial de cada símbolo
// mientras haya espacio, incluso si cambia la longitud del acorde anterior.
function lineaDeAcordes(linea, pasos = 0) {
  const fuente = linea.replace(/\t/g, '    ');
  let salida = '', cantidad = 0, finAnterior = 0;
  for (const token of fuente.matchAll(/\[intro\]|\(x\d+\)|\S+/gi)) {
    const marca = token[0];
    let reemplazo = marca;
    if (!/^(?:\[intro\]|intro:|\(x\d+\)|[.()|,:/–—-]+)$/i.test(marca)) {
      // Separadores de compás y paréntesis rodean acordes en varios originales.
      const partes = marca.split(/([|–—-])/);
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
  if (!pasos || pasos % 12 === 0) return texto;
  return texto.split('\n').map(linea => lineaDeAcordes(linea,pasos) ?? linea).join('\n');
}
