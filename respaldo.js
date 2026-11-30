'use strict';

function botonesPDF(panel, seleccion, titulo, refrescar = false) {
  for (const letras of [false, true]) {
    const boton = document.createElement('button');
    boton.className = 'tool';
    boton.textContent = letras ? 'PDF solo letras' : 'PDF con acordes';
    boton.disabled = !refrescar && !seleccion.length;
    panel.append(boton);
    boton.onclick = async () => {
      boton.disabled = true;
      try {
        if (refrescar) await actualizarRepertorio();
        const cantos = (refrescar ? songs : seleccion).map(s => ({
          ...s, texto:letras ? soloLetra(s.texto) : refrescar ? s.texto : textoPreparado(s)
        }));
        if (!cantos.length) throw new Error('No hay canciones para descargar.');
        descargarPDF({coleccion:true, titulo, fecha:hoy(), cantos}, letras ? 'solo letras' : 'con acordes');
      } catch (e) { aviso(e.message); }
      finally { boton.disabled = false; }
    };
  }
}

function datosCancion(s) {
  return {id:s.id, titulo:s.titulo, texto:s.texto, etiquetas:s.etiquetas,
    autor:s.autor || '', spotify:s.spotify || '', youtube:s.youtube || ''};
}

function leerRespaldo(datos) {
  if (datos?.formato !== 'rc-pilar-repertorio' || datos.version !== 1 || !Array.isArray(datos.canciones))
    throw new Error('Elegí un respaldo JSON del repertorio de Regnum Christi Pilar.');
  const ids = new Set();
  return datos.canciones.map((s,i) => {
    if (!s || typeof s.id !== 'string' || !/^[\w-]{1,200}$/.test(s.id) || ids.has(s.id) ||
        typeof s.titulo !== 'string' || !s.titulo.trim() || s.titulo.length > 180 ||
        typeof s.texto !== 'string' || !s.texto.trim() || s.texto.length > 100000 ||
        !Array.isArray(s.etiquetas) || !s.etiquetas.length || !s.etiquetas.every(t => etiquetas.includes(t)) ||
        (s.autor != null && (typeof s.autor !== 'string' || s.autor.length > 180)) ||
        ['spotify','youtube'].some(k => s[k] != null && (typeof s[k] !== 'string' ||
          (s[k] && (s[k].length > 2048 || !URL.canParse(s[k]) || !/^https?:$/i.test(new URL(s[k]).protocol)))))) {
      throw new Error('Revisá la canción '+(i+1)+' del archivo. Tiene datos inválidos o un identificador repetido.');
    }
    ids.add(s.id);
    return datosCancion(s);
  });
}

function planRespaldo(importadas) {
  const ids = new Set(importadas.map(s => s.id));
  const plan = [];
  function sumar(tipo, cancion) {
    plan.push({tipo, cancion, revision:cambiosCompartidos.get(cancion.id)?.revision || 0});
  }
  for (const s of importadas) {
    const actual = byId.get(s.id);
    if (!actual) sumar('agregar', s);
    else if (JSON.stringify(datosCancion(actual)) !== JSON.stringify(s)) sumar('modificar', s);
  }
  for (const s of songs) if (!ids.has(s.id)) sumar('eliminar', {id:s.id,titulo:s.titulo,eliminada:true});
  return plan;
}

function panelRespaldo(panel) {
  panel.innerHTML = '<summary>Descargas y respaldo del repertorio</summary><div class="actions" data-pdf></div>' +
    '<p>El respaldo JSON guarda las canciones del repertorio compartido, sus acordes, etiquetas, autores y enlaces.</p>' +
    '<button class="btn" data-exportar>Descargar respaldo JSON</button><label class="field">Restaurar repertorio desde JSON' +
    '<input type="file" accept=".json,application/json"></label><p role="status"></p><button class="tool" data-aplicar hidden>Aplicar restauración para todos</button>';
  botonesPDF(panel.querySelector('[data-pdf]'), [], 'Cancionero litúrgico', true);
  const estado = panel.querySelector('[role=status]');
  const archivo = panel.querySelector('input');
  const aplicar = panel.querySelector('[data-aplicar]');
  let plan = [];
  panel.querySelector('[data-exportar]').onclick = async () => {
    try {
      await actualizarRepertorio();
      const datos = {formato:'rc-pilar-repertorio',version:1,fecha:new Date().toISOString(),canciones:songs.map(datosCancion)};
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(new Blob([JSON.stringify(datos,null,2)],{type:'application/json'}));
      enlace.download = 'Repertorio Pilar - '+hoy()+'.json';
      document.body.append(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(() => URL.revokeObjectURL(enlace.href),60000);
      estado.textContent = 'Respaldo generado con '+songs.length+' canciones.';
    } catch (e) { estado.textContent = e.message; }
  };
  archivo.onchange = async () => {
    aplicar.hidden = true;
    plan = [];
    if (!archivo.files.length) return;
    archivo.disabled = true;
    try {
      estado.textContent = 'Comparando el archivo con el repertorio publicado…';
      const importadas = leerRespaldo(JSON.parse(await archivo.files[0].text()));
      await actualizarRepertorio();
      plan = planRespaldo(importadas);
      estado.textContent = plan.length ? ['agregar','modificar','eliminar'].map(tipo =>
        'Para '+tipo+' · '+plan.filter(p => p.tipo === tipo).length).join('   /   ') : 'El repertorio ya coincide con el respaldo.';
      aplicar.hidden = !plan.length;
    } catch (e) { estado.textContent = e.message; }
    finally { archivo.disabled = false; archivo.value = ''; }
  };
  aplicar.onclick = async () => {
    if (!claveAdministrativa || !plan.length || !confirm('¿Aplicar los cambios indicados al repertorio compartido?')) return;
    aplicar.disabled = archivo.disabled = true;
    let guardadas = 0;
    try {
      for (const cambio of plan) {
        if (!panel.isConnected || !claveAdministrativa) throw new Error('Se cerró el panel.');
        estado.textContent = 'Restaurando '+(guardadas+1)+' de '+plan.length+'…';
        await guardarCompartida(cambio.cancion,cambio.revision,claveAdministrativa);
        guardadas++;
      }
      estado.textContent = 'Restauración completa. Cambios aplicados: '+guardadas+'.';
    } catch (e) {
      estado.textContent = 'Restauración interrumpida. Cambios confirmados: '+guardadas+'. '+e.message+' Volvé a seleccionar el respaldo para comparar y continuar.';
    } finally {
      aplicar.hidden = true;
      aplicar.disabled = archivo.disabled = false;
      plan = [];
    }
  };
}
