// Reparte cada par de líneas con los mismos cortes para conservar la posición de los acordes.
function ajustarVersos(contenedor) {
  const bloque = contenedor.querySelector('.lyrics');
  if (!bloque || !bloque.clientWidth) return;
  const pares = contenedor.querySelectorAll('.pair');
  if (contenedor.classList.contains('hoja-centrada')) {
    let anchoContenido = 0;
    for (const par of pares) {
      if (par.dataset.original === undefined) par.dataset.original = par.textContent;
      for (const fila of par.dataset.original.replace(/\t/g, '    ').split('\n')) {
        anchoContenido = Math.max(anchoContenido, fila.trimEnd().length);
      }
    }
    contenedor.style.setProperty('--ancho-columna', (anchoContenido + 1) + 'ch');
  }
  const estilo = getComputedStyle(bloque);
  const medida = document.createElement('canvas').getContext('2d');
  medida.font = estilo.fontSize + ' ' + estilo.fontFamily;
  const columnas = parseInt(estilo.columnCount, 10) || 1;
  const ancho = (bloque.clientWidth - (columnas - 1) * (parseFloat(estilo.columnGap) || 0)) / columnas;
  const maximo = Math.max(12, Math.floor(ancho / medida.measureText('M').width) - 1);

  for (const par of pares) {
    if (par.dataset.original === undefined) {
      par.dataset.original = par.textContent;
    }
    if (Number(par.dataset.ancho) === maximo) continue;
    par.dataset.ancho = maximo;
    const tieneAcordes = par.dataset.acorde === '1';
    const filas = par.dataset.original.replace(/\t/g, '    ').split('\n');
    const letra = tieneAcordes ? filas[1] || '' : filas[0];
    const acordes = tieneAcordes ? filas[0] : '';
    const largo = Math.max(letra.length, acordes.length);
    const frag = document.createDocumentFragment();
    let inicio = 0;
    while (inicio < largo) {
      let fin = Math.min(inicio + maximo, largo);
      if (fin < largo) {
        let corte = fin;
        // Un acorde compuesto y su sílaba deben pasar juntos a la línea siguiente.
        while (corte > inicio &&
               ((letra[corte - 1]?.trim() && letra[corte]?.trim()) ||
                (acordes[corte - 1]?.trim() && acordes[corte]?.trim())))
          corte--;
        if (corte > inicio && (letra.slice(inicio, corte).trim() || acordes.slice(inicio, corte).trim()))
          fin = corte;
      }
      const grupo = document.createElement('div');
      const notas = acordes.slice(inicio, fin).trimEnd();
      if (notas) {
        const linea = document.createElement('div');
        linea.className = 'chord';
        linea.textContent = notas;
        grupo.append(linea);
      }
      for (const parte of partesGuitarra(letra, inicio, Math.min(fin, letra.length))) {
        if (parte.nota) {
          const nota = document.createElement('span');
          nota.className = 'chord';
          nota.textContent = parte.texto;
          grupo.append(nota);
        } else grupo.append(document.createTextNode(parte.texto));
      }
      frag.append(grupo);
      inicio = fin;
    }
    par.replaceChildren(frag);
  }
}
