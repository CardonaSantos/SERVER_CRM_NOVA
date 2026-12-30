# App Android — lo que necesita el técnico

> Para quien ajuste la app del técnico contra este servidor. Escrito el 30-dic-2026.
> Resume sesión, tickets e historial; el detalle de cada cambio está en
> `cambios-contrato-ui.md` y los eventos y el push en `eventos-tiempo-real.md`.
> Repositorio y rama de la app: `guia-fase-legacy-crm-nova.md` §8.
>
> **Nada de esto está en producción** y la app no se ha ajustado ni probado contra esta rama. Lo
> descrito sale del código del servidor.

## 1. Sesión (antes que nada)

| Qué | Cómo |
|---|---|
| Entrar | `POST /auth/login-user` con `{ correo, contrasena, plataforma: 'ANDROID', instalacionId }` → `{ access_token, refresh_token, token_type, expires_in, user }` |
| Renovar | `POST /auth/refresh` con `{ refresh_token }`. El access token dura 20 min; el refresh se usa **una sola vez** y devuelve un par nuevo (hay que guardar el nuevo) |
| Salir | `POST /auth/logout` |
| Errores | Siempre `{ statusCode, codigo, message, requestId, campos? }`; `message` se puede mostrar tal cual |
| Expulsión | Si oficina cierra la sesión, el socket avisa `SESION_REVOCADA` y HTTP responde 401: volver al inicio de sesión |

## 2. Qué puede hacer un técnico con los tickets

| Puede | No puede (403) |
|---|---|
| Ver y comentar los **asignados a él** y los **que él creó** | Ver los demás (`TICKET_NO_ASIGNADO`) |
| Crear tickets | Asignar o fijar (`TICKET_ACCION_DE_OFICINA`) |
| Iniciar y enviar a revisión **los asignados** | Editar, devolver, resolver, cancelar, reabrir |
| Editar y borrar **sus** comentarios y fotos | Tocar los de otros |

Un ticket que crea el técnico nace **sin asignar**; lo asigna la oficina. Las metas cuentan solo a
quien está asignado o de apoyo.

**Regla para la pantalla:** los botones de estado salen de `acciones` del detalle. No se deducen
del rol ni del estado.

## 3. Rutas

Las rutas viejas de tickets ya no existen:

| Antes | Ahora |
|---|---|
| `GET /dashboard/get-tickets-asignados/:id` | `GET /ticket-soporte` |
| `GET /dashboard/get-ticket-asignado-details/:id` | `GET /ticket-soporte/:id` y `/:id/actividad` |
| `update-ticket-proceso/:id` | `POST /ticket-soporte/:id/iniciar` |
| `update-ticket-revision/:id` | `POST /ticket-soporte/:id/enviar-revision` |
| `POST /ticket-seguimiento` | `POST /ticket-soporte/:id/comentarios` |
| `get-ticket-boleta/:id` | `GET /ticket-soporte/:id/boleta` |

### 3.1 Lista

`GET /ticket-soporte` → `{ data, meta: { total, page, limit, totalPages } }`

- Filtros: `bandeja` (`ACTIVOS` por defecto, `ABIERTOS`, `EN_PROCESO`, `EN_REVISION`, `RESUELTOS`,
  `CANCELADOS`, `TODOS`), `search` (ignora la bandeja), `page`, `limit` (10 por defecto, máximo
  100), `desde`, `hasta` (`YYYY-MM-DD`), `fechaDe` (`APERTURA` \| `RESOLUCION`), `asignadosAMi`,
  `creadoPorMi`, `sortBy` (`apertura` \| `resolucion` \| `prioridad` \| `actividad`), `sortDir`.
- Totales por bandeja: `GET /ticket-soporte/contadores` (mismos filtros).
- Fila: `{ id, titulo, descripcion, estado, prioridad, fijado, cliente, tecnico, apoyos,
  etiquetas, creadoPor, abiertoEn, cerradoEn, ultimaActividadEn, totalComentarios,
  totalImagenes }`; `cliente` es `{ id, nombre, telefono, direccion, sector, ubicacion }` o `null`.
- La lista trae también los que creó y siguen sin asignar (`tecnico: null`).

### 3.2 Detalle y estados

`GET /ticket-soporte/:id` suma a la fila:

- En `cliente`: `telefonoReferencia`, `telefonos` (`[{ nombre, telefono, relacion, esPrincipal,
  whatsapp }]`, para llamar), `municipio`, `departamento`, `observaciones`, `archivos`.
- `fechas` (`asignadoEn`, `iniciadoEn`, `entregadoEn`), `cancelacion`, `resumen`,
  `tiempoTrabajado` (`minutos`, `corriendoDesde`), `acciones`, `puedeEditar`, `puedeAsignar`.

`estado`: `ABIERTA` → `EN_PROCESO` → `EN_REVISION` → `RESUELTA`, o `CANCELADA`. Para un técnico
asignado, `acciones` trae `INICIAR` o `ENVIAR_REVISION`; las dos rutas son `POST` sin cuerpo,
responden `{ ticketId, estado }` y repetirlas no es error.

### 3.3 Comentarios y fotos (cualquier estado del ticket)

`GET /ticket-soporte/:id/actividad?page&limit&sortDir` (por defecto lo más reciente primero).
Cada elemento trae `tipo`, `id`, `fecha`, `autor` (`id`, `nombre`, `avatarUrl`), `puedeEditar`,
`puedeEliminar` y:

- `tipo: 'EVENTO'`: `evento`, `texto`.
- `tipo: 'COMENTARIO'`: `texto`, `editadoEn`, `imagenes` (`[{ id, url }]`), `eliminado`.

| Acción | Ruta |
|---|---|
| Comentar | `POST /ticket-soporte/:id/comentarios`, `multipart/form-data` con `texto?` (hasta 2000) e `imagenes` (hasta 5, 8 MB cada una, JPG, PNG o WebP). Solo texto: también vale JSON. Responde `{ comentarioId }` |
| Editar el propio | `PATCH /ticket-soporte/:id/comentarios/:comentarioId` con `{ texto }` |
| Borrar el propio | `DELETE /ticket-soporte/:id/comentarios/:comentarioId` |
| Quitar una foto | `DELETE /ticket-soporte/:id/comentarios/:comentarioId/imagenes/:imagenId` |

Errores: 400 `COMENTARIO_INVALIDO` o `COMENTARIO_IMAGEN_INVALIDA`; 413 `CARGA_DEMASIADO_GRANDE`.
El tipo de imagen se lee del contenido: una foto HEIC hay que convertirla antes.

### 3.4 Crear

`POST /ticket-soporte` → `{ ticketId, estado }`

| Campo | Regla |
|---|---|
| `titulo` | Obligatorio, hasta 300 |
| `descripcion` | Opcional, hasta 5000 |
| `clienteId` | Opcional; sin él es un ticket general |
| `prioridad` | `BAJA`, `MEDIA` (por defecto), `ALTA`, `URGENTE` |
| `etiquetaIds` | Opcional |
| `telefonoTemporal` | Opcional; número extra para el aviso por WhatsApp |

No enviar `tecnicoId`, `apoyoIds` ni `fijado`. Cualquier otro campo responde 400.

- Clientes para el selector: `GET /internet-customer/get-customers-to-ticket` →
  `[{ id, nombre }]` (todos; se busca en el teléfono).
- Etiquetas: `GET /ticket-soporte/opciones-filtro` → `etiquetas`.
- **Crear envía un WhatsApp real al cliente** (según sus interruptores). Probar solo con un cliente
  de prueba.

### 3.5 Historial propio

`GET /usuarios/yo/historial/tickets` → `{ data, meta }`

- Filtros: `desde`, `hasta`, `resueltos=true` (fecha por cierre), `participacion` (`TECNICO`
  incluye apoyo, o `CREADOR`), `sortDir`, `page`, `limit`.
- Fila: `{ id, destinoId, fecha, fechaFin, referencia, detalle, cliente: { id, nombre }, estado,
  monto, participacion }`. Para abrir el detalle se usa `destinoId`.

## 4. Avisos en vivo y push

- Al técnico le llega `ticket-soporte:asignacion-cambiada` (y el push `ticket-soporte.asignacion`)
  cuando entra o sale de un ticket.
- `ticket-soporte:estado-cambiado` **no** le llega: hay que volver a pedir la lista o el detalle al
  abrirlos o al deslizar para actualizar.
- Registro del push y datos: `eventos-tiempo-real.md` §5. Token del socket y reconexión: §2 de ese
  documento.

## 5. Pendiente en la app

1. Sesión con refresh, `plataforma`/`instalacionId` y 401.
2. Rutas y formas nuevas de tickets (§3).
3. Pantallas: crear ticket e historial propio.
4. Eventos y push con los nombres nuevos.
5. Firma del cliente: el servidor todavía no tiene el flujo (guía §7, pregunta 7). La firma del
   técnico está en `ticket-soporte-conformidad`.

Fuera de los tickets (cobros en ruta, comprobante, instalaciones) ver
`guia-fase-legacy-crm-nova.md` §10.4.
