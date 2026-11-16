import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'

const tipos = ['rampa', 'ascensor', 'escalera', 'vereda', 'obstáculo']
const condiciones = ['buena', 'regular', 'mala', 'desconocida']
const formatoFecha = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeStyle: 'short' })

async function api(ruta, { token, method = 'GET', body, signal } = {}) {
  const headers = {}
  if (token) headers.Authorization = 'Bearer ' + token
  if (body) headers['Content-Type'] = 'application/json'
  const respuesta = await fetch('/api' + ruta, { method, headers, signal, body: JSON.stringify(body) })
  const datos = await respuesta.json().catch(() => null)
  if (!respuesta.ok || datos === null) {
    const error = new Error(datos?.error || 'La API no está disponible.')
    error.status = respuesta.status
    throw error
  }
  return datos
}

function Acceso({ iniciar }) {
  const [registro, setRegistro] = useState(false)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function enviar(event) {
    event.preventDefault()
    const formulario = event.currentTarget
    const datos = Object.fromEntries(new FormData(formulario))
    setOcupado(true)
    setError('')
    setAviso('')
    try {
      if (registro) {
        const resultado = await api('/registro', { method: 'POST', body: datos })
        formulario.reset()
        setRegistro(false)
        setAviso(resultado.mensaje)
      } else {
        const resultado = await api('/login', { method: 'POST', body: datos })
        iniciar(resultado.token)
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setOcupado(false)
    }
  }

  return <section className="panel acceso" aria-labelledby="acceso">
    <h2 id="acceso">{registro ? 'Crear cuenta' : 'Iniciar sesión'}</h2>
    <form key={registro} onSubmit={enviar}>
      {registro && <label>Nombre<input name="nombre" autoComplete="name" required maxLength={100} /></label>}
      <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label>Contraseña<input name="password" type="password" required
        minLength={registro ? 8 : undefined} autoComplete={registro ? 'new-password' : 'current-password'} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      {aviso && <p role="status">{aviso}</p>}
      <button disabled={ocupado}>{registro ? 'Registrarme' : 'Entrar'}</button>
    </form>
    <button className="secundario" disabled={ocupado} onClick={() => {
      setRegistro(!registro)
      setAviso('')
      setError('')
    }}>{registro ? 'Volver al inicio de sesión' : 'Crear una cuenta'}</button>
  </section>
}

function Opciones({ valores }) {
  return valores.map(valor => <option key={valor} value={valor}>{valor}</option>)
}

function Puntos({ perfil, pedir }) {
  const [tipo, setTipo] = useState('')
  const [condicion, setCondicion] = useState('')
  const [puntos, setPuntos] = useState([])
  const [revision, setRevision] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [errorLista, setErrorLista] = useState('')
  const [errorAccion, setErrorAccion] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)

  // Cancelamos la consulta anterior al cambiar un filtro.
  useEffect(() => {
    const control = new AbortController()
    const consulta = new URLSearchParams()
    if (tipo) consulta.set('tipo', tipo)
    if (condicion) consulta.set('condicion', condicion)
    setCargando(true)
    setErrorLista('')
    pedir('/puntos?' + consulta, { signal: control.signal })
      .then(datos => { if (!control.signal.aborted) setPuntos(datos) })
      .catch(e => { if (!control.signal.aborted) setErrorLista(e.message) })
      .finally(() => { if (!control.signal.aborted) setCargando(false) })
    return () => control.abort()
  }, [tipo, condicion, revision, pedir])

  async function guardar(ruta, opciones, mensaje, formulario) {
    setOcupado(true)
    setAviso('')
    setErrorAccion('')
    try {
      await pedir(ruta, opciones)
      formulario?.reset()
      if (formulario) {
        setTipo('')
        setCondicion('')
      }
      setAviso(mensaje)
      setRevision(n => n + 1)
    } catch (e) {
      setErrorAccion(e.message)
    } finally {
      setOcupado(false)
    }
  }

  return <div className="tablero">
    <section className="panel">
      <h2>Registrar punto</h2>
      <form onSubmit={event => {
        event.preventDefault()
        const formulario = event.currentTarget
        guardar('/puntos', { method: 'POST', body: Object.fromEntries(new FormData(formulario)) },
          'Punto registrado. Su validación está pendiente.', formulario)
      }}>
        <label>Nombre<input name="nombre" required maxLength={120} /></label>
        <label>Tipo<select name="tipo" defaultValue="" required>
          <option value="" disabled>Elegí un tipo</option><Opciones valores={tipos} />
        </select></label>
        <label>Condición<select name="condicion" defaultValue="desconocida" required>
          <Opciones valores={condiciones} />
        </select></label>
        <label>Dirección o referencia<input name="direccion" required maxLength={255} /></label>
        <button disabled={ocupado}>Guardar punto</button>
      </form>
    </section>
    <section className="panel lista" aria-labelledby="listado">
      <h2 id="listado">Puntos de accesibilidad</h2>
      <p className="nota">Los seis puntos iniciales son ejemplos simulados.</p>
      <div className="filtros">
        <label>Filtrar por tipo<select value={tipo} onChange={e => setTipo(e.target.value)}>
          <option value="">Todos los tipos</option><Opciones valores={tipos} />
        </select></label>
        <label>Filtrar por condición<select value={condicion} onChange={e => setCondicion(e.target.value)}>
          <option value="">Todas las condiciones</option><Opciones valores={condiciones} />
        </select></label>
      </div>
      {aviso && <p role="status">{aviso}</p>}
      {errorAccion && <p className="error" role="alert">{errorAccion}</p>}
      {cargando ? <p role="status">Cargando puntos…</p> : errorLista ?
        <div><p role="alert" className="error">{errorLista}</p>
          <button className="secundario" onClick={() => setRevision(n => n + 1)}>Reintentar</button></div> :
        puntos.length === 0 ? <p role="status">No hay puntos para esos filtros.</p> :
        <ul className="tarjetas">{puntos.map(punto => <li key={punto.id}>
          <div className="encabezado-punto">
            <h3>{punto.nombre}</h3>
            <span className={'estado ' + punto.estado}>{punto.estado}</span>
          </div>
          <p>{punto.direccion}</p>
          <p><strong>Tipo</strong> {punto.tipo} · <strong>Condición</strong> {punto.condicion}</p>
          {punto.condicion === 'desconocida' && <p className="nota">Accesibilidad sin confirmar.</p>}
          <p className="nota">Registrado el <time dateTime={punto.fecha}>{formatoFecha.format(new Date(punto.fecha))}</time></p>
          {perfil.rol === 'admin' && punto.estado === 'pendiente' &&
            <button className="secundario" disabled={ocupado} onClick={() =>
              guardar('/puntos/' + punto.id + '/validar', { method: 'PATCH' }, 'Punto validado.')
            }>Validar punto</button>}
        </li>)}</ul>}
    </section>
  </div>
}

function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem('vamo-token'))
  const [perfil, setPerfil] = useState(null)
  const [error, setError] = useState('')
  const [intento, setIntento] = useState(0)

  function iniciar(nuevoToken) {
    sessionStorage.setItem('vamo-token', nuevoToken)
    setError('')
    setToken(nuevoToken)
  }

  function salir() {
    sessionStorage.removeItem('vamo-token')
    setPerfil(null)
    setError('')
    setToken(null)
  }

  const pedir = React.useCallback(async (ruta, opciones) => {
    try {
      return await api(ruta, { ...opciones, token })
    } catch (e) {
      if (e.status === 401 && !opciones?.signal?.aborted) salir()
      throw e
    }
  }, [token])

  useEffect(() => {
    if (!token) return
    const control = new AbortController()
    pedir('/perfil', { signal: control.signal })
      .then(datos => { if (!control.signal.aborted) setPerfil(datos) })
      .catch(e => { if (!control.signal.aborted && e.status !== 401) setError(e.message) })
    return () => control.abort()
  }, [token, pedir, intento])

  return <>
    <header className="marca"><div className="contenedor">
      <h1>VAMO</h1>
      <p>Viaje Accesible y Movilidad Optimizada</p>
    </div></header>
    <main className="contenedor">
      {!token ? <Acceso iniciar={iniciar} /> : perfil ? <>
        <section className="panel perfil" aria-label="Mi perfil">
          <div><h2>Mi perfil</h2><p>{perfil.nombre} · {perfil.email}</p>
            <p className="nota">Rol: {perfil.rol === 'admin' ? 'Administrador' : 'Usuario'}</p></div>
          <button className="secundario" onClick={salir}>Cerrar sesión</button>
        </section>
        <Puntos perfil={perfil} pedir={pedir} />
      </> : <section className="panel">
        {error ? <><p className="error" role="alert">{error}</p><button onClick={() => {
          setError('')
          setIntento(n => n + 1)
        }}>Reintentar</button></> : <p role="status">Cargando perfil…</p>}
        <button className="secundario" onClick={salir}>Cerrar sesión</button>
      </section>}
    </main>
  </>
}

createRoot(document.getElementById('root')).render(<App />)
