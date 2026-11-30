'use strict';

// El servidor valida la contraseña en cada escritura y conserva la revisión por canción.
const SERVICIO_REPERTORIO = 'https://cancionero-regnum-christi-ar.haleleaf1024.chatgpt.site';
const cambiosCompartidos = new Map();
let escrituraConfirmada = 0;

function incorporarCambios(cambios) {
  if (!Array.isArray(cambios) || !cambios.every(c =>
      c && Number.isInteger(c.revision) && c.revision > 0 && typeof c.cancion?.id === 'string' &&
      typeof c.cancion.titulo === 'string' && (c.cancion.eliminada === true ||
      (typeof c.cancion.texto === 'string' && Array.isArray(c.cancion.etiquetas))))) {
    throw new Error('El servicio devolvió un repertorio ilegible.');
  }
  cambiosCompartidos.clear();
  for (const cambio of cambios) cambiosCompartidos.set(cambio.cancion.id, cambio);
}

function cachearCambios() {
  try {
    localStorage.setItem('rc-cantos-compartidos', JSON.stringify([...cambiosCompartidos.values()]));
  } catch {
    // Un navegador sin almacenamiento disponible igualmente puede usar el repertorio en línea.
  }
}

async function actualizarRepertorio() {
  const anterior = escrituraConfirmada;
  const respuesta = await fetch(SERVICIO_REPERTORIO + '/canciones', {
    cache: 'no-store', credentials:'omit', signal: AbortSignal.timeout(7000)
  });
  if (!respuesta.ok) throw new Error('No se pudo consultar el repertorio compartido.');
  const {cambios} = await respuesta.json();
  if (escrituraConfirmada !== anterior) return;
  incorporarCambios(cambios);
  cachearCambios();
  cargar();
}

async function guardarCompartida(cancion, revision, clave) {
  const respuesta = await fetch(SERVICIO_REPERTORIO + '/canciones', {
    method:'PUT', credentials:'omit', signal:AbortSignal.timeout(15000),
    headers:{Authorization:'Bearer ' + clave, 'Content-Type':'application/json'},
    body:JSON.stringify({cancion, revision})
  });
  if (respuesta.status === 409) {
    await actualizarRepertorio();
    const actual = cambiosCompartidos.get(cancion.id)?.cancion;
    // Una respuesta perdida después de guardar permite reintentar sin duplicar la operación.
    if (actual && actual.eliminada === cancion.eliminada && actual.titulo === cancion.titulo &&
        actual.texto === cancion.texto && ['autor','spotify','youtube'].every(k => (actual[k] || '') === (cancion[k] || '')) &&
         JSON.stringify(actual.etiquetas) === JSON.stringify(cancion.etiquetas)) return;
    throw new Error('Otra persona modificó esta canción. Tus cambios siguen en el formulario. Revisá la versión actual antes de guardar.');
  }
  if (respuesta.status === 401 || respuesta.status === 403)
    throw new Error('El servidor rechazó la contraseña. Cerrá la sesión y volvé a ingresar.');
  if (respuesta.status === 429) throw new Error('Hubo muchos intentos. Esperá un momento y volvé a intentar.');
  if (!respuesta.ok) throw new Error('El servicio no confirmó el cambio. Revisá la conexión y volvé a intentar.');
  const resultado = await respuesta.json();
  if (!Number.isInteger(resultado.revision) || resultado.revision <= revision)
    throw new Error('No se pudo confirmar la nueva revisión de la canción.');
  escrituraConfirmada++;
  cambiosCompartidos.set(cancion.id, {cancion, revision:resultado.revision});
  cachearCambios();
  cargar();
}
