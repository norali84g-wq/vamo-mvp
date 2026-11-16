# VAMO · MVP para la defensa

VAMO significa Viaje Accesible y Movilidad Optimizada.

## Cómo funcionan las tres partes

React muestra las pantallas y hace pedidos a la API REST. Express recibe esos pedidos, controla qué puede hacer cada cuenta y consulta o actualiza MySQL. MySQL guarda los usuarios y los puntos, por eso siguen disponibles al reiniciar la app.

Al iniciar sesión, Express verifica la contraseña con bcrypt y entrega un JWT firmado. React manda ese token en cada pedido privado. Cuando alguien intenta validar un punto, primero se comprueba el token y luego el rol. Si el rol es usuario, Express responde 403 antes de hacer cambios en MySQL.

La condición describe el punto. El estado indica si fue revisado. Si la condición es desconocida, la ficha muestra «Accesibilidad sin confirmar», incluso después de validar.

## 1. Estructura

```text
VAMO-MVP/
  backend/
    server.js          API REST, MySQL y permisos
  database/
    vamo.sql           Tablas y datos de prueba
  frontend/
    main.jsx           Pantallas y llamadas a la API
    styles.css         Estilos
  .env.example         Modelo de configuración
  .gitignore
  index.html
  package.json
  vite.config.js
  README.md
```

## 2. Base MySQL

Usá MySQL Server 8 y un usuario con permiso para crear la base e importar tablas. Si usás MySQL Workbench, conectate al servidor, abrí `database/vamo.sql` y ejecutá el script completo. Si tenés el cliente de MySQL en el PATH, podés importarlo desde PowerShell. Ejecutá desde la carpeta del proyecto extraída.

```powershell
mysql.exe --default-character-set=utf8mb4 --host=127.0.0.1 --port=3306 --user=root -p --execute="source database/vamo.sql"
```

Si MySQL está en otro puerto o usás otra cuenta, reemplazá los valores tanto en el comando como en el archivo `.env`. Si el cliente no está en el PATH, usá Workbench o la ruta completa a `mysql.exe`. Workbench es el cliente gráfico y necesita un servidor MySQL activo.

| Cuenta de demo | Email | Contraseña |
|---|---|---|
| Administrador | admin@vamo.test | VamoDemo2026! |
| Usuario | usuario@vamo.test | VamoDemo2026! |

Importar el SQL de nuevo conserva el estado de los puntos ya existentes. En una base nueva hay seis puntos simulados.

## 3 y 4. Código completo

El backend está en `backend/server.js`. El frontend está en `frontend/main.jsx`, con sus estilos en `frontend/styles.css`.

| Método y ruta | Permiso | Resultado habitual |
|---|---|---|
| POST /api/registro | Público | 201 |
| POST /api/login | Público | 200 y un JWT |
| GET /api/perfil | Sesión válida | 200 y perfil |
| GET /api/puntos | Sesión válida | 200 y lista |
| POST /api/puntos | Sesión válida | 201 y punto pendiente |
| PATCH /api/puntos/:id/validar | Administrador | 200 y punto validado |

## 5. Instalar y ejecutar en Windows

Requisitos locales: Node.js 22 o 24, npm y servidor MySQL activo. En PowerShell, desde la carpeta del proyecto, después de importar el SQL:

```powershell
node --version
npm.cmd install
Copy-Item .env.example .env
$jwtDemo = node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
$configVamo = (Get-Content .env) -replace '^JWT_SECRET=.*$', "JWT_SECRET=$jwtDemo"
[IO.File]::WriteAllLines((Resolve-Path .env).Path, [string[]]$configVamo, [Text.UTF8Encoding]::new($false))
notepad .env
```

Completá `DB_USER`, `DB_PASSWORD` y, si hace falta, `DB_PORT`. Guardá y cerrá el bloc de notas. La clave que va en `DB_PASSWORD` es la del servidor MySQL. Las dos cuentas de la tabla son para entrar a VAMO.

Terminal 1, en la carpeta del proyecto:

```powershell
npm.cmd run api
```

Terminal 2, en la misma carpeta:

```powershell
npm.cmd run dev
```

Abrí http://127.0.0.1:5173. Dejá abiertas las dos terminales. Vite sirve React en el puerto 5173 y reenvía los pedidos `/api` a Express en el puerto 3001. El primer `npm install` requiere acceso al registro de npm. Con las dependencias ya instaladas y la base local, la demo puede funcionar sin internet.

## 6. Ocho pruebas manuales

| # | Qué hacer | Resultado esperado |
|---|---|---|
| 1 | Registrar «Demo Alumna» con un email nuevo y contraseña válida. Entrar con esa cuenta y abrir el perfil. | Se crea una sola cuenta. El perfil muestra nombre, email y rol Usuario. |
| 2 | Entrar con usuario@vamo.test y una contraseña incorrecta. | 401 y mensaje «Email o contraseña incorrectos». La pantalla sigue en el login. |
| 3 | Registrar una cuenta con ` USUARIO@vamo.test ` mediante la API o con `usuario@vamo.test` desde la pantalla. | 409 y mensaje de email registrado. La base conserva un solo usuario para ese correo. |
| 4 | En registro, escribir `correo-sin-arroba`. Para verificar también Express, ejecutar el comando de email inválido de abajo. | El formulario marca el correo inválido y Express devuelve 400 ante el pedido directo. |
| 5 | Entrar como usuario, crear una vereda con condición desconocida y luego recargar. | Se conserva el punto con fecha, estado pendiente y «Accesibilidad sin confirmar». |
| 6 | Filtrar por tipo «rampa» y después sumar condición «regular». | En la base inicial aparecen dos rampas con el primer filtro y solo la del centro cultural con ambos. |
| 7 | Como usuario, intentar validar directamente la rampa pendiente (ID 2) con el comando de abajo. Hacer esta prueba antes de la 8. | 403, mensaje de permiso y punto todavía pendiente. En pantalla, el botón está oculto para el usuario. |
| 8 | Entrar como admin, validar la rampa del centro cultural y recargar. | La ficha sigue indicando «validado», conserva la fecha original de registro y el botón desaparece. |

Prueba 4, con la API activa:

```powershell
$registro = @{nombre='Demo'; email='correo-sin-arroba'; password='VamoDemo2026!'} | ConvertTo-Json
try {
  Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3001/api/registro -ContentType 'application/json' -Body $registro
} catch {
  [int]$_.Exception.Response.StatusCode
  $_.ErrorDetails.Message
}
```

Prueba 7, con la API activa:

```powershell
$credenciales = @{email='usuario@vamo.test'; password='VamoDemo2026!'} | ConvertTo-Json
$sesion = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3001/api/login -ContentType 'application/json' -Body $credenciales
try {
  Invoke-RestMethod -Method Patch -Uri http://127.0.0.1:3001/api/puntos/2/validar -Headers @{Authorization="Bearer $($sesion.token)"}
} catch {
  [int]$_.Exception.Response.StatusCode
  $_.ErrorDetails.Message
}
```

## 7. Guion de demo · 3 minutos

| Tiempo | Qué mostrar | Qué decir |
|---|---|---|
| 0:00–0:25 | Pantalla de inicio de sesión | «Antes de salir, una persona con movilidad reducida necesita saber qué va a encontrar en el recorrido. VAMO permite consultar y registrar puntos como rampas y ascensores». |
| 0:25–0:55 | Mostrar el formulario de registro y entrar con el usuario de prueba | «React muestra la interfaz. Express recibe los pedidos y MySQL guarda los datos. La contraseña se guarda con bcrypt y al ingresar recibimos un JWT que identifica la sesión». |
| 0:55–1:45 | Filtrar por rampa, después por condición. Registrar una vereda como desconocida. | «Puedo combinar los filtros. Cuando registro un punto, queda pendiente, con la fecha. Si desconozco la condición, se muestra accesibilidad sin confirmar». |
| 1:45–2:20 | Mostrar el 403 ejecutando la prueba 7 en PowerShell | «El servidor verifica el rol antes de ejecutar la consulta de validación. Por eso este pedido, hecho por un usuario común, devuelve 403». |
| 2:20–2:50 | Cerrar sesión, entrar como admin, validar el punto recién creado y recargar | «Con el rol de administrador puedo validar. MySQL conserva el cambio y la condición desconocida sigue figurando como accesibilidad sin confirmar». |
| 2:50–3:00 | Dejar visible el punto validado | «La demo cubre los dos módulos: cuentas y gestión de puntos de accesibilidad». |

