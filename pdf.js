/* Exportación A4 sin servicios externos. Las fuentes estándar del PDF mantienen
   el texto seleccionable y los acordes alineados en lectores e impresoras. */
(() => {
  "use strict";

  const ancho = 595, alto = 842, margen = 46, pie = 59;
  const util = ancho - 2 * margen;
  const tinta = "0.10 0.16 0.18";
  const acento = "0.46 0.19 0.10";
  const especiales = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";

  function normalizar(texto) {
    return String(texto ?? "").normalize("NFC").replace(/\u00a0/g, " ")
      .replace(/♯/g, "#").replace(/♭/g, "b").replace(/→/g, ">");
  }

  // El PDF usa WinAnsi. Las cadenas hexadecimales evitan ambigüedad al
  // incluir acentos, paréntesis o barras en letras importadas de Word.
  function hex(texto) {
    let resultado = "";
    for (const caracter of normalizar(texto)) {
      const codigo = caracter.codePointAt(0);
      const indice = especiales.indexOf(caracter);
      const byte = codigo <= 255 ? codigo : indice >= 0 ? 128 + indice : 63;
      resultado += byte.toString(16).padStart(2, "0");
    }
    return "<" + resultado + ">";
  }

  function fechaLegible(fecha) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return normalizar(fecha);
    return new Date(fecha + "T12:00:00").toLocaleDateString("es-AR",
      { day: "numeric", month: "long", year: "numeric" });
  }

  function lineasDeTitulo(texto, fuente, limite) {
    const contexto = document.createElement("canvas").getContext("2d");
    contexto.font = fuente;
    const lineas = [];
    let actual = "";
    for (const palabra of normalizar(texto).trim().split(/\s+/)) {
      const candidato = actual ? actual + " " + palabra : palabra;
      if (actual && contexto.measureText(candidato).width > limite) {
        lineas.push(actual);
        actual = "";
      }
      for (const letra of (actual ? " " : "") + palabra) {
        if (actual && contexto.measureText(actual + letra).width > limite) {
          lineas.push(actual);
          actual = "";
        }
        actual += letra;
      }
    }
    return [...lineas, actual];
  }

  function expandirTabs(linea) {
    let cadena = "";
    for (const caracter of linea) {
      cadena += caracter === "\t" ? " ".repeat(8 - cadena.length % 8) : caracter;
    }
    return cadena.trimEnd();
  }

  // Un mismo corte para letra y cifrado mantiene las dos líneas sincronizadas.
  function fragmentar(lineas, limite) {
    const fragmentos = [];
    const largo = Math.max(...lineas.map(linea => linea.length));
    for (let inicio = 0; inicio < largo;) {
      let fin = Math.min(inicio + limite, largo);
      if (fin < largo) {
        for (let i = fin; i > inicio + limite / 2; i--) {
          if (lineas.every(linea => !linea[i - 1]?.trim() || !linea[i]?.trim())) {
            fin = i;
            break;
          }
        }
      }
      fragmentos.push(lineas.map(linea => linea.slice(inicio, fin)));
      inicio = fin;
    }
    return fragmentos;
  }

  function paginasDeMisa(misa, coleccion) {
    const util = coleccion ? 242 : ancho - 2 * margen;
    const puntos = coleccion ? 9 : 10.8;
    const destinos = [];
    let columna = 0;
    function avanzar() {
      if (coleccion && columna === 0) {
        columna = 1;
        y = alto - 85;
      } else nuevaPagina();
    }
    const paginas = [];
    let y, pagina;
    function texto(valor, x, altura, fuente, puntos, color = tinta) {
      x += columna * 262;
      pagina.push(`BT /${fuente} ${puntos} Tf ${color} rg 1 0 0 1 ${x} ${altura} Tm ${hex(valor)} Tj ET`);
    }
    function regla(altura) {
      pagina.push(`0.83 0.82 0.78 RG 0.6 w ${margen} ${altura} m ${ancho - margen} ${altura} l S`);
    }
    function nuevaPagina() {
      columna = 0;
      pagina = [];
      paginas.push(pagina);
      texto("REGNUM CHRISTI", margen, alto - 43, "SansBold", 9, acento);
      texto("CANCIONERO", ancho - margen - 60, alto - 43, "Sans", 9);
      regla(alto - 54);
      y = alto - 85;
    }
    nuevaPagina();
    if (!coleccion) {
    for (const linea of lineasDeTitulo(misa.titulo || "Cancionerito de misa", "bold 25px Times", util)) {
      if (y - 32 < pie) nuevaPagina();
      texto(linea, margen, y, "SerifBold", 25);
      y -= 30;
    }
    if (y - 29 < pie) nuevaPagina();
    texto(fechaLegible(misa.fecha), margen, y + 2, "Sans", 11);
    y -= 29;

    }
    for (const canto of misa.cantos) {
      const titulos = lineasDeTitulo(canto.titulo, "bold 18px Times", util);
      if (y < pie + 62 + 21 * titulos.length) avanzar();
      destinos.push({pag:paginas.length - 1, x:margen + columna * 262, y:y + 12});
      if (canto.seccion) {
      texto(normalizar(canto.seccion).toLocaleUpperCase("es-AR"), margen, y, "SansBold", 9, acento);
      y -= 23;
      }
      for (const linea of titulos) {
        if (y < pie + 22) avanzar();
        texto(linea, margen, y, "SerifBold", 18);
        y -= 21;
      }
      if (coleccion && canto.autor) {
        for (const linea of lineasDeTitulo(canto.autor, "10px Arial", util)) {
          if (y < pie + 22) avanzar();
          texto(linea, margen, y, "Sans", 10);
          y -= 14;
        }
      }
      y -= 3;
      const lineas = normalizar(unirAnotacionesMultilinea(canto.texto)).replace(/\r\n?/g, "\n").split("\n").map(expandirTabs);
      for (let i = 0; i < lineas.length; i++) {
        const linea = lineas[i];
        if (!linea.trim()) {
          if (y > pie + 11) y -= 9;
          continue;
        }
        const cifrado = lineaDeAcordes(linea) !== null;
        const par = [linea];
        if (cifrado && lineas[i + 1]?.trim() && lineaDeAcordes(lineas[i + 1]) === null) par.push(lineas[++i]);
        let columna = 0;
        for (const bloque of fragmentar(par, Math.floor(util / (puntos * 0.6)))) {
          if (y < pie + 14 * (bloque.length - 1)) {
            avanzar();
            for (const sub of lineasDeTitulo(canto.titulo + " (continuación)", "bold 12px Times", util)) {
              texto(sub, margen, y, "SerifBold", 12);
              y -= 18;
            }
          }
          bloque.forEach((sub, indice) => {
            const esNota = indice === 0 && cifrado;
            let x = margen;
            const partes = esNota ? [{texto:sub, nota:true}] : partesGuitarra(par[indice], columna, columna + sub.length);
            for (const parte of partes) {
              texto(parte.texto, x, y, parte.nota ? "MonoBold" : "Mono", puntos, parte.nota ? acento : tinta);
              x += parte.texto.length * puntos * 0.6;
            }
            y -= 14;
          });
          columna += Math.max(...bloque.map(sub => sub.length));
        }
      }
      y -= 18;
    }
    columna = 0;
    const enlaces = [];
    if (coleccion) {
      const indice = [];
      let col = 0, fila = 0;
      misa.cantos.forEach((canto, i) => {
        const lineas = lineasDeTitulo(canto.titulo, "11px Arial", 208);
        if (fila + lineas.length > 44) { fila = 0; col++; }
        const n = Math.floor(col / 2);
        if (!indice[n]) {
          pagina = [];
          indice.push(pagina);
          texto(misa.titulo, margen, 790, "SerifBold", 24);
          texto("Índice de canciones", margen, 765, "Sans", 12, acento);
        }
        const x = margen + col % 2 * 262, top = 735 - fila * 15;
        lineas.forEach((l,j) => texto(l, x, top - j*15, "Sans", 11));
        enlaces.push({pag:n, rect:[x, top-(lineas.length-1)*15-3, x+242, top+11], destino:destinos[i]});
        fila += lineas.length;
      });
      for (const e of enlaces) {
        e.destino.pag += indice.length;
        pagina = indice[e.pag];
        texto(String(e.destino.pag + 1), e.rect[2]-20, e.rect[3]-11, "Sans", 10, acento);
      }
      paginas.unshift(...indice);
    }
    paginas.forEach((p, i) => {
      pagina = p;
      regla(44);
      texto(coleccion ? "Regnum Christi Pilar" : "Cancionero de misa", margen, 28, "Sans", 9);
      texto(`${i + 1} / ${paginas.length}`, ancho - margen - 34, 28, "Sans", 9);
    });
    return {paginas:paginas.map(p => p.join("\n")), enlaces};
  }

  function generarPDF(misa) {
    const {paginas, enlaces} = paginasDeMisa(misa, misa.coleccion);
    const objetos = ["<< /Type /Catalog /Pages 2 0 R >>", ""];
    const fuentes = { Sans: "Helvetica", SansBold: "Helvetica-Bold",
      SerifBold: "Times-Bold", Mono: "Courier", MonoBold: "Courier-Bold" };
    const referencias = Object.entries(fuentes).map(([nombre, base]) => {
      const id = objetos.push(`<< /Type /Font /Subtype /Type1 /BaseFont /${base} /Encoding /WinAnsiEncoding >>`);
      return `/${nombre} ${id} 0 R`;
    }).join(" ");
    const hijos = paginas.map(contenido => {
      const flujo = objetos.push(`<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`);
      const id = objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ancho} ${alto}] /Resources << /Font << ${referencias} >> >> /Contents ${flujo} 0 R >>`);
      return `${id} 0 R`;
    });
    const porPagina = new Map();
    for (const {pag, rect, destino} of enlaces) {
      const id = objetos.push(`<< /Type /Annot /Subtype /Link /Rect [${rect.join(" ")}] /Border [0 0 0] /Dest [${hijos[destino.pag]} /XYZ ${destino.x} ${destino.y} null] >>`);
      if (!porPagina.has(pag)) porPagina.set(pag, []);
      porPagina.get(pag).push(id + " 0 R");
    }
    for (const [pag, refs] of porPagina) {
      const pos = parseInt(hijos[pag],10)-1;
      objetos[pos] = objetos[pos].replace(/>>$/, "/Annots ["+refs.join(" ")+"] >>");
    }
    objetos[1] = `<< /Type /Pages /Count ${hijos.length} /Kids [${hijos.join(" ")}] >>`;
    // Todos los comandos y cadenas codificadas son ASCII. Los offsets del xref
    // coinciden en bytes con las longitudes de las cadenas JavaScript.
    let archivo = "%PDF-1.4\n";
    const entradas = ["0000000000 65535 f \n"];
    objetos.forEach((objeto, i) => {
      entradas.push(String(archivo.length).padStart(10, "0") + " 00000 n \n");
      archivo += `${i + 1} 0 obj\n${objeto}\nendobj\n`;
    });
    const offset = archivo.length;
    archivo += `xref\n0 ${entradas.length}\n${entradas.join("")}trailer\n<< /Size ${entradas.length} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`;
    return new Blob([archivo], { type: "application/pdf" });
  }

  window.descargarPDF = function (misa, variante) {
    const blob = generarPDF(misa);
    const enlace = document.createElement("a");
    const url = URL.createObjectURL(blob);
    enlace.href = url;
    enlace.download = [misa.titulo || "Cancionerito", misa.fecha, variante].filter(Boolean).join(" - ")
      .replace(/[/:*?"<>|\\]/g, "-").slice(0, 160) + ".pdf";
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return blob;
  };
})();
