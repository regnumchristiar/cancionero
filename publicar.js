// GitHub valida el permiso de escritura. La credencial vive solo durante la solicitud.
function prepararPublicacion() {
  const panel = document.querySelector('#publicacion');
  if (!locales.length) {
    panel.textContent = 'Cuando guardes una canción, acá podrás publicarla para toda la comunidad.';
    return;
  }
  panel.innerHTML = '<form><p>Hay ' + locales.length +
      ' ediciones locales. Para publicarlas usá un token de GitHub con permiso de escritura de contenido en regnumchristiar/cancionero.</p><label class="field">Token de publicación<input name="token" type="password" autocomplete="off" required></label><button class="primary">Publicar cambios</button><p role="status"></p></form>';
  const form = panel.querySelector('form');
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    const status = form.querySelector('[role=status]');
    const endpoint = 'https://api.github.com/repos/regnumchristiar/cancionero/contents/comunidad.js';
    const headers = {
      Authorization: 'Bearer ' + form.elements.token.value.trim(),
      Accept: 'application/vnd.github+json'
    };
    form.elements.token.value = '';
    button.disabled = true;
    status.textContent = 'Comprobando la versión publicada…';
    try {
      const response = await fetch(endpoint + '?ref=main', {headers, cache: 'no-store'});
      if (!response.ok)
        throw new Error('Revisá el acceso al repositorio, la rama main y el token de publicación.');
      const archivo = await response.json();
      const bytes = Uint8Array.from(atob(archivo.content), c => c.charCodeAt(0));
      const contenido = new TextDecoder().decode(bytes).trim();
      const registro = contenido.match(/^window\.COMUNIDAD\s*=\s*([\s\S]+?)\s*;?$/);
      if (!registro) throw new Error('El archivo compartido tiene un formato inesperado.');
      const actuales = new Map(JSON.parse(registro[1]).map(s => [s.id, s]));
      const originales = new Map((window.COMUNIDAD || []).map(s => [s.id, s]));
      for (const cancion of locales) {
        const actual = JSON.stringify(actuales.get(cancion.id));
        if (actual !== JSON.stringify(originales.get(cancion.id)) && actual !== JSON.stringify(cancion))
          throw new Error(
              'Otra persona editó «' + cancion.titulo +
              '». Revisá la versión publicada antes de combinar los cambios.');
        actuales.set(cancion.id, cancion);
      }
      const salida = 'window.COMUNIDAD = ' + JSON.stringify([...actuales.values()], null, 2) + ';\n';
      const content =
          btoa(Array.from(new TextEncoder().encode(salida), b => String.fromCharCode(b)).join(''));
      const put = await fetch(endpoint, {
        method: 'PUT',
        headers: {...headers, 'Content-Type': 'application/json'},
        body: JSON.stringify(
            {branch: 'main', sha: archivo.sha, message: 'Actualizar canciones de la comunidad', content})
      });
      if (!put.ok)
        throw new Error(
            put.status === 409 ? 'Hubo una edición simultánea. Volvé a intentar.' :
                                 'GitHub rechazó la publicación. Revisá los permisos de escritura.');
      window.COMUNIDAD = [...actuales.values()];
      if (save('locales', [])) locales = [];
      cargar();
      panel.textContent =
          'Cambios recibidos por GitHub. Estarán visibles para todos al finalizar la publicación de Pages.';
    } catch (e) {
      status.textContent =
          e.message || 'No se pudo publicar. Las ediciones siguen guardadas en este dispositivo.';
    } finally {
      button.disabled = false
    }
  };
}
