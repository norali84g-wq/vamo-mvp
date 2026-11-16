import express from 'express'
import mysql from 'mysql2/promise'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

const app = express()
const secret = process.env.JWT_SECRET
if (!secret || secret.length < 32 || secret.startsWith('reemplazar-')) {
  throw new Error('Generá JWT_SECRET como indica el README.')
}

const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  timezone: 'Z',
})

// Las fechas TIMESTAMP se leen en UTC antes de enviarlas a React.
db.on('connection', conexion => {
  conexion.query("SET time_zone = '+00:00'")
})

const tipos = ['rampa', 'ascensor', 'escalera', 'vereda', 'obstáculo']
const condiciones = ['buena', 'regular', 'mala', 'desconocida']
const texto = value => typeof value === 'string' ? value.trim() : ''
const correo = value => texto(value).toLowerCase()
const emailValido = value => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
const camposPunto = 'id, nombre, tipo, condicion, direccion, fecha, estado'
app.use(express.json({ limit: '10kb' }))

// El token firmado identifica al usuario y conserva su rol hasta que vence.
function autenticar(req, res, next) {
  const token = req.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  try {
    req.sesion = jwt.verify(token, secret, { algorithms: ['HS256'] })
  } catch {
    return res.status(401).json({ error: 'Iniciá sesión para continuar.' })
  }
  next()
}

function soloAdmin(req, res, next) {
  if (req.sesion.rol !== 'admin') {
    return res.status(403).json({ error: 'Solo un administrador puede validar puntos.' })
  }
  next()
}

app.post('/api/registro', async (req, res) => {
  const { nombre, email, password } = req.body ?? {}
  const nombreLimpio = texto(nombre)
  const emailLimpio = correo(email)
  if (!nombreLimpio || nombreLimpio.length > 100 || !emailValido(emailLimpio)) {
    return res.status(400).json({ error: 'Ingresá un nombre y un email válido.' })
  }
  if (typeof password !== 'string' || password.trim().length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ error: 'Usá al menos 8 caracteres y un máximo de 72 bytes.' })
  }

  const hash = await bcrypt.hash(password, 10)
  try {
    // El índice UNIQUE también evita duplicados si llegan dos registros a la vez.
    await db.execute('INSERT INTO usuarios (nombre, email, password_hash) VALUES (?, ?, ?)',
      [nombreLimpio, emailLimpio, hash])
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Ese email ya está registrado.' })
    }
    throw error
  }
  res.status(201).json({ mensaje: 'Cuenta creada. Ya podés iniciar sesión.' })
})

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body ?? {}
  const emailLimpio = correo(email)
  if (!emailValido(emailLimpio) || typeof password !== 'string' || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ error: 'Ingresá un email y una contraseña válidos.' })
  }
  const [[usuario]] = await db.execute('SELECT id, rol, password_hash FROM usuarios WHERE email = ?', [emailLimpio])
  if (!usuario || !await bcrypt.compare(password, usuario.password_hash)) {
    return res.status(401).json({ error: 'Email o contraseña incorrectos.' })
  }
  const token = jwt.sign({ rol: usuario.rol }, secret, {
    subject: String(usuario.id), algorithm: 'HS256', expiresIn: '2h',
  })
  res.json({ token })
})

app.get('/api/perfil', autenticar, async (req, res) => {
  const [[usuario]] = await db.execute('SELECT id, nombre, email, rol FROM usuarios WHERE id = ?', [req.sesion.sub])
  if (!usuario) return res.status(401).json({ error: 'La cuenta ya no está disponible.' })
  res.json(usuario)
})

app.get('/api/puntos', autenticar, async (req, res) => {
  const { tipo, condicion } = req.query
  const filtros = []
  const valores = []
  if (tipo !== undefined) {
    if (!tipos.includes(tipo)) return res.status(400).json({ error: 'Tipo inválido.' })
    filtros.push('tipo = ?')
    valores.push(tipo)
  }
  if (condicion !== undefined) {
    if (!condiciones.includes(condicion)) return res.status(400).json({ error: 'Condición inválida.' })
    filtros.push('condicion = ?')
    valores.push(condicion)
  }

  // Solo se agregan fragmentos SQL fijos. Los valores viajan como parámetros.
  const where = filtros.length ? ' WHERE ' + filtros.join(' AND ') : ''
  const [puntos] = await db.execute('SELECT ' + camposPunto + ' FROM puntos' + where + ' ORDER BY fecha DESC, id DESC', valores)
  res.json(puntos)
})

app.post('/api/puntos', autenticar, async (req, res) => {
  const { nombre, tipo, condicion, direccion } = req.body ?? {}
  const nombreLimpio = texto(nombre)
  const direccionLimpia = texto(direccion)
  if (!nombreLimpio || nombreLimpio.length > 120 || !direccionLimpia || direccionLimpia.length > 255 ||
      !tipos.includes(tipo) || !condiciones.includes(condicion)) {
    return res.status(400).json({ error: 'Completá el nombre, tipo, condición y dirección.' })
  }
  // MySQL asigna la fecha y el estado inicial. El cliente no decide el estado.
  const [resultado] = await db.execute('INSERT INTO puntos (nombre, tipo, condicion, direccion) VALUES (?, ?, ?, ?)',
    [nombreLimpio, tipo, condicion, direccionLimpia])
  const [[punto]] = await db.execute('SELECT ' + camposPunto + ' FROM puntos WHERE id = ?', [resultado.insertId])
  res.status(201).json(punto)
})

app.patch('/api/puntos/:id/validar', autenticar, soloAdmin, async (req, res) => {
  const id = Number(req.params.id)
  if (!/^\d+$/.test(req.params.id) || !Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Identificador inválido.' })
  }
  await db.execute("UPDATE puntos SET estado = 'validado' WHERE id = ?", [id])
  const [[punto]] = await db.execute('SELECT ' + camposPunto + ' FROM puntos WHERE id = ?', [id])
  if (!punto) return res.status(404).json({ error: 'Punto inexistente.' })
  res.json(punto)
})

app.use((req, res) => res.status(404).json({ error: 'Ruta inexistente.' }))
app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido.' })
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Solicitud demasiado grande.' })
  console.error(error.code || error.message)
  res.status(500).json({ error: 'Ocurrió un error en el servidor.' })
})

try {
  await db.query('SELECT id FROM usuarios LIMIT 1')
  await db.query('SELECT id FROM puntos LIMIT 1')
  app.listen(3001, '127.0.0.1', () => console.log('API VAMO en http://127.0.0.1:3001'))
} catch (error) {
  console.error('Revisá MySQL, la importación del SQL y tu .env:', error.message)
  await db.end()
  process.exitCode = 1
}
