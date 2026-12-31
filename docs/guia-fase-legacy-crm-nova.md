# CRM NOVA (servidor) — Guía de la fase legacy y traspaso del refactor

> ## ★ DOCUMENTO DE TRASPASO — fuente de verdad del estado del refactor
>
> Actualizado el **30-nov-2026**. Léelo completo junto con `CLAUDE.md` y
> `docs/estandar-hexagonal-crm-nova.md`: con eso tienes todo lo necesario para continuar, sin
> memoria de conversaciones anteriores. **Al cerrar cada paso se actualiza aquí.**
>
> | Dato | Valor |
> |---|---|
> | Rama de trabajo | `refactorizaciones-hexagonales` (usa la punta; último cambio de código `0eeb83d`) |
> | Punto de control | `checkpoints-refactorizaciones` = la rama de trabajo en `refactorizacion docs #48` (30-nov-2026): las dos ramas iguales, último ajuste antes de empezar la interfaz. Solo se mueve si el dueño lo pide |
> | Producción (`main`) | `108c6ef`: **nada de este trabajo está desplegado**. `main` es ancestro de la rama |
> | Para desplegar | §10 |
> | App del técnico | `app-tecnico.md`: sesión, tickets e historial que la app Android debe adoptar |
> | Prioridad de documentos | 1) `estandar-hexagonal-crm-nova.md` (forma de todo módulo) · 2) esta guía (estado, orden y cómo) · 3) `cambios-contrato-ui.md` (todo cambio visible) y `eventos-tiempo-real.md` (sockets) · 4) las guías de auth (historia) |
>
> **El repositorio es público** (comprobado el 27-nov-2026). No escribas aquí, en el código ni en
> los commits secretos, datos personales o detalles de fallos explotables de producción. Las notas
> de seguridad las guarda el dueño fuera del repositorio (`NOTAS-SEGURIDAD-CRM.md`, junto a la
> carpeta del proyecto en su máquina principal).

## Resumen: dónde estamos

| Medida | Valor |
|---|---|
| Módulos en `src/modules` | 36: **34 hechos** (el último, `usuario-historial`) y 2 de `reporte` que se quedan como están (`excel-reports`, `reports`) |
| Pasos de la fase legacy (§3.2) hechos | 0, 1, 3 a 8, 11 a 20 y el bloque final |
| Pasos por hacer | Ningún módulo de negocio. Queda lo transversal (§3.2: `Utils`, `shared`, `CustomDecoratorAuthToken`, `migrate.*`, `app.controller/service`) y preparar el despliegue (§10) |
| En espera | 2 (roles): el dueño lo deja para después (30-nov-2026) |
| No se refactorizan (dueño, 27-nov-2026) | 9 (`credito`), 10 (`mikro-tik`) y `reporte` (`generate-reports`, `excel-reports`, `reports`) |
| Pendiente propio de tickets | Firma del cliente en el teléfono del técnico (§7) |
| Verificación | 30-dic: Jest 1905/1905 en 249 suites · `lint:check` 100 errores en todo el repo (la línea base de §2.3 era 59; los módulos tocados, sin errores) |
| Migraciones por aplicar en producción | **21** (§10.2) |
| Commits sobre `main` | Más de 200 |

**Siguiente paso:** el refactor de módulos está **terminado** (30-nov-2026): el bloque final cerró con `tareas-programadas #1–#4`, la cola de comunicaciones, el corte por zona, la exclusión y el historial, `cobranza #1–#3` y `ciclo-facturacion #1–#2` (`src/zona-facturacion-cron` borrado). **Ahora toca la interfaz** (dueño, 30-nov-2026): se construye con `docs/cambios-contrato-ui.md` y `docs/eventos-tiempo-real.md`; los roles (H2) se dejan para después. Estado de la interfaz y orden propuesto: **§13**. Siguen pendientes, a elección del dueño: lo transversal de §3.2 (`Utils` lo usan módulos hexagonales y los excluidos; `shared/` y `CustomDecoratorAuthToken/` no los usa nadie; `migrate.module.ts` no está registrado), H2 (roles, en espera), la firma del cliente en tickets (§7) y preparar el despliegue (§10, con §10.5 y §10.6). Pendiente suelto y autorizado: comprobar el reporte de cobranza de `generate-reports` con el pipe estricto y, si falla, el cambio mínimo en un commit aparte (§6.2).

**Modelo acordado por paso** (27-nov-2026): `tareas-programadas`, `cobranza` y
`ciclo-facturacion` → Opus 5.5 high o superior.

---

## 0. Cómo arrancar un chat nuevo (léelo primero)

1. `git fetch origin && git checkout refactorizaciones-hexagonales && git pull --ff-only`
   (el dueño trabaja desde dos máquinas).
2. Lee `CLAUDE.md`, `docs/estandar-hexagonal-crm-nova.md` y **esta guía**, incluidas §11 (cómo
   trabaja el dueño) y §12 (entorno local). No hace falta leer la guía post-auth completa salvo que
   necesites detalles de auth.
3. Mira §3.2 (orden de trabajo) para saber qué está hecho. El dueño elige el siguiente paso.
4. **No empieces a cambiar código hasta que el dueño diga que se empieza ese paso.** Primero
   presenta: inventario del módulo (rutas, crons, consumidores), propuesta de nombres y rutas,
   bugs detectados, y las preguntas abiertas del paso (§7). Espera su respuesta.
5. En una máquina que no tenga lo último: `npm ci` (solo si faltan dependencias; nunca
   `npm install`), `npx prisma generate` y, tras comprobar que la base es local (§12),
   `npx prisma migrate deploy`.
6. Línea base antes de tocar nada: `npm run build` (verde) y `npm run lint:check` (no más errores
   que la línea base de §2.3).

---

## 1. Qué se busca

El objetivo no es solo "mover a hexagonal". Cada módulo que se refactoriza termina **profesional
de punta a punta**:

- **Estructura** del estándar (§2 del estándar), en `src/modules/<nombre-nuevo>/`, y la carpeta
  legacy se **borra** al final (strangler).
- **Contrato mejorado** hacia la UI: presenters con lista blanca, listados `{ data, meta }`,
  errores con `codigo` estable (§7.5), fechas ISO, sin campos internos ni datos personales que la
  pantalla no use. Cada cambio visible se anota en `docs/cambios-contrato-ui.md` en el mismo commit.
- **Autorización real**: `@Roles(...ROLES_OFICINA)` / `ROLES_TECNICO` en cada ruta (los
  permisos los define el dueño: §3.1).
- **Bugs reales corregidos**: estados que se pisan, fechas en UTC en vez de Guatemala, escrituras
  no atómicas, `count` y `findMany` desalineados, N+1, errores 500 que deberían ser 400/404/409.
  La refactorización es la oportunidad de arreglarlos (§6), pero **un cambio de comportamiento que
  no esté decidido en el estándar o en esta guía se pregunta al dueño**.
- **Pruebas**: specs de entidades, policies y casos de uso con fakes (`test/fakes`), sin Nest
  `TestingModule`.

---

## 2. Estado actual del repo

### 2.1 Terminado (no rehacer)

| Tanda | Qué | Resultado |
|---|---|---|
| Auth + majors | NestJS 12, TS 6, Node 24, ESLint 10, Jest 30; guard JWT global estricto, sesiones en BD, refresh rotativo, `@Roles`, `@OperacionSensible`, pipe global estricto, filtro global | `src/auth` **no se toca** |
| H0 | Piezas comunes: `DomainError`, contrato de error §7.5, paginación común, `RELOJ`, `@Actor()`, unidad de trabajo | `src/common/*`, `src/auth/decoradores` |
| C0–C5 | Los módulos que ya existían en `src/modules`, llevados al estándar | Inventario completo en §2.5 |
| Fase legacy | Pasos de §3.2 marcados como hechos | Historial en §2.6 |

Módulos hexagonales conformes en `src/modules/` (usa estos como **plantilla**):

| Módulo | Sirve de ejemplo para |
|---|---|
| `cliente-instalacion`, `cliente-desinstalacion` | Módulo de negocio completo: repo + query separados, read models, presenters, `@Roles` (oficina decide, técnico ejecuta), unidad de trabajo, fakes y specs (127 / 85 pruebas) |
| `pppoe-automatizacion` | Efectos remotos (step runner §5.6), fachadas de otros módulos, recuperación |
| `pppoe-cliente-cuenta` | Entidad con transiciones de estado |
| `cliente` | Fachada de escritura para otros módulos, borrado lógico, listas con filtros, saldo calculado en una policy y puertos transitorios hacia módulos legacy |
| `facturacion` | Dinero: bloqueo del cliente por operación, entidad que deriva saldo y estado de los pagos, bitácoras de lo eliminado y fachada consumida por `cliente` sin ciclos (`cliente-cobranza`) |
| `mensajeria-cliente` | Proveedor externo como adaptador (errores: rechazado, no disponible, sin confirmar), trabajo en segundo plano con registro por destino y reanudación, candado para "uno a la vez" |
| `ruta-cobro` | Totales calculados desde los pagos, bloqueo compartido para cobrar y exclusivo para modificar, fachada que valida dentro de la transacción de otro módulo, exportación a Excel como adaptador |
| `servicio` | Catálogo que nunca se borra físicamente: eliminar solo lo nunca usado, bloqueo de fila entre asignar y eliminar, fachada consumida por cinco módulos y cambio de precio con contraseña |
| `ubicacion` | Catálogo de solo lectura con carga repetible por SQL, y comprobación de coherencia entre referencias que solo mira lo que cambia |
| `notificacion` | Fachada con efecto externo (push) que nunca lanza, bandeja por usuario sobre una tabla de destinatarios, listener de un evento de `auth` y adaptador que se inicializa al primer uso |
| `real-time-location` | Puerto de transacción de intención (`application/ports/<modulo>-transaction.port.ts`), cron delgado con `RELOJ`, policies de métricas |
| `ticket-soporte` | Módulo grande de punta a punta: máquina de estados con acciones según quién actúa, lista por bandejas con contadores, línea de tiempo, adjuntos con compensación y adaptadores transitorios sobre servicios legacy |
| `ticket-soporte-historial` | Bitácora publicada como fachada que otro módulo llama dentro de su unidad de trabajo |
| `ticket-soporte-conformidad` | Compensación de efectos (subida de archivo + rollback), traducción de `P2002` a `CONFLICTO` |
| `almacenamiento-media`, `mikrotik-ssh`, `pppoe-credentials`, `mikrotik-router-credentials` | Capacidades técnicas publicadas como puerto en `public/` |
| `ticket-soporte-metrica` | Datos calculados al leer (avance y estado sin contador), reglas de fechas de negocio en `domain/` sin dayjs y candado por técnico contra solapes |
| `empresa` | El módulo más pequeño posible: configuración que se lee y se edita, sin fachada porque nadie más la escribe |
| `contrato-cliente` | Documento armado desde una plantilla con una policy pura (sin dayjs), fechas de negocio convertidas en el mapper y fachada consumida dentro de la unidad de trabajo de `cliente` |
| `dashboard` | Módulo de solo lectura: sin entidades ni fachada, un puerto de consulta por panel y series calculadas en policies sobre fechas `YYYY-MM-DD` |
| `tareas-programadas` | Módulo transversal que no conoce a nadie: candado por arriendo con versión, registro y reintento, etapas y tareas manuales que los demás registran al iniciar (`onModuleInit`), y ventana horaria como policy |
| `usuario` | Fachada consumida por `auth` sin ciclo (usa los servicios globales de contraseñas y sesiones), borrado lógico que libera un valor único, regla "siempre queda uno" con candado, y archivos que se suben antes de borrar el anterior |
| `cobranza` | Proceso con efectos remotos aprobado por personas: casos y lotes con transiciones, simulación antes de actuar, revalidación justo antes de cortar, evento entre módulos sin ciclo (`PPPOE_REACTIVACIONES`) y envío en el momento por la cola |
| `ciclo-facturacion` | Etapas de la jornada que se pueden repetir: escritura por fachadas en otro módulo (una unidad de trabajo por cliente), claves únicas en lugar de un solo intento, calendario como policy pura (días 29–31, ponerse al día) y un resumen por etapa |

Fuera del refactor de módulos: `excel-reports` y `reports` (se resuelven en el módulo `reporte`, §3).

### 2.2 Piezas comunes que debes usar (no reinventar)

| Pieza | Ruta | Uso |
|---|---|---|
| `DomainError` | `src/common/hexagonal/domain-error.ts` | Base de todo error de negocio (`codigo`, `tipo`) |
| Paginación | `src/common/hexagonal/paginacion.ts`, `src/common/http/paginacion-query.dto.ts` | `normalizarPaginacion`, `aDesplazamiento`, `crearResultadoPaginado`, `presentarPaginado`, `PaginacionQueryDto` |
| Transformaciones de query | `src/common/http/transformaciones-query.ts` | `@ComoArreglo()`, `@ComoBooleano()`, `@Recortar()` |
| `Money` | `src/common/hexagonal/` | Montos (llegó en C4) |
| Reloj | `src/common/reloj/` | `RELOJ` (`ahora()`, `fechaOperativa()`), `RelojFijo` en pruebas |
| Unidad de trabajo | `src/common/transaccion/` | `UNIDAD_DE_TRABAJO.ejecutar(...)`; repos leen `PrismaTransaccional.cliente` (`private get db()`) |
| Tiempo real | `src/common/tiempo-real/` | `TIEMPO_REAL.emitir(evento, datos, { usuarioIds?, roles?, todos? })` desde el adaptador `infra/websocket/` del módulo (nunca lanza); `TiempoRealEnMemoria` en pruebas. Cada evento se anota en `docs/eventos-tiempo-real.md` |
| Orígenes permitidos | `src/common/http/origenes-permitidos.ts` | Lista de CORS compartida por HTTP y sockets |
| Notificaciones y push | `src/modules/notificacion/public/` | Fachada `NOTIFICACION`: `notificar({ …, destino })` deja el aviso en la bandeja de cada destinatario activo y lo emite en vivo; `enviarPush({ usuarioId, … })` respeta las preferencias y nunca lanza por el proveedor |
| Actor | `src/auth/decoradores/actor.decorator.ts` | `@Actor() actor: ActorHttp` (usuarioId, empresaId, rol, nombre, sesionId, ip, userAgent) |
| Grupos de roles | `src/auth/roles/grupos-roles.ts` | `ROLES_OFICINA` (SUPER_ADMIN, ADMIN, COORDINADOR_OPERACIONES, OFICINA), `ROLES_ADMINISTRACION` (SUPER_ADMIN, ADMIN), `ROLES_SUPERVISION` (administración y coordinador), `ROLES_SUPER_ADMIN`, `ROLES_TECNICO`; un grupo nuevo (p. ej. cobrador) se agrega **ahí** |
| Endpoint retirado | `src/common/endpoint-retirado/` | `@EndpointRetirado()` → 410 |
| Secreto interno | `src/common/secretos/` | `@RequiereSecretoInterno()` para integraciones públicas |
| Conformidad | `scripts/conformidad-hexagonal.sh <modulo>` | Checklist §12 del estándar (solo `src/modules/<modulo>`) |

### 2.3 Línea base medida

- `npm run build`: verde.
- `npm run lint:check`: **59** errores tras `ciclo-facturacion` (no subir; los archivos que toques quedan sin errores nuevos).
- Jest: 1670/1670 en 207 suites; todas en verde.
- Correr un spec: `npm test -- src/modules/<modulo>` (1–2 min). Con la caché fría la suite completa
  puede pasar de 5 minutos: córrela en segundo plano.

### 2.4 Deudas abiertas que dejaron las tandas anteriores

| Deuda | Se resuelve en |
|---|---|
| **El bot de WhatsApp debe cambiar de ruta:** `POST /internal/server/broadcast` ya no existe; ahora es `POST /mensajeria-cliente/bot/mensajes` con `x-internal-secret` y cuerpo `{ wamid }` (204). Sin eso el chat de la oficina no se refresca en vivo | **Antes del deploy**: el dueño ajusta el bot (`docs/eventos-tiempo-real.md` §6) |
| La app Android escucha los nombres viejos de eventos (`tracking:*`, `ticket:assignment-changed`) y, cuando el servidor cierra el socket (`TOKEN_EXPIRADO` cada 20 min), queda quieta sin reconectar | El dueño ajusta la app con `docs/eventos-tiempo-real.md` |
| La app Android usa las rutas viejas de push (`register`, `current`) y navega con los datos viejos del push (`type: "ticket.assignment"`) | El dueño ajusta la app con `docs/eventos-tiempo-real.md` §5 |
| Las notificaciones creadas antes del paso 12 no tienen destinatarios y no salen en ninguna bandeja (siguen en la base) | Decisión del dueño (27-nov-2026) |
| Los dispositivos push registrados antes del paso 12 no tienen sesión: no se apagan con el logout hasta que la app los vuelva a registrar (lo hace al iniciar sesión) | Solo |
| `GET real-time-location/tracking/realtime` y `GET real-time/last-locations` siguen devolviendo el teléfono del técnico a cualquier sesión (los eventos ya no lo llevan) | H2 (roles) |
| Los puertos `FacturacionEventosPort` y `RutaCobroEventosPort` aún reciben `empresaId`, que el adaptador ya no usa | Cuando se toquen esos casos de uso |
| El origen **publicado** de Angular no está en `ORIGENES_PERMITIDOS` (`localhost:4200` ya, desde `comun #13`) | Al publicar la UI nueva |
| `pppoe-automatizacion` lee el router con puertos internos de `src/mikro-tik` | `mikrotik-router` |
| `cliente` usa el servicio de `credito` (`CLASIFICACION_CREDITO`) | `credito`: pasa a su fachada |
| `cliente` convierte `fechaFirma` del contrato en papel con `new Date(texto)`: si llega sin hora se guarda un día antes | Cuando se toque `cliente` |
| Contratos creados antes del paso 15 quedaron con las fechas un día antes. No se modificaron | El dueño, si le importa |
| No hay ruta para corregir un contrato de servicio ya creado (decisión del dueño) | Cuando Angular la necesite |
| Columnas `Ruta.montoCobrado` y tablas `CobroRuta`, `RutaTurno`, `FacturaRuta` sin escritura desde el paso 8 | Se quedan en la base |
| Usuarios creados desde el React con `/auth/regist-user` guardaron la contraseña codificada dos veces y no pueden entrar (también en `main`). En la copia local no hay ninguno | El dueño: en producción, ponerles una contraseña nueva con `PATCH /usuarios/:id/contrasena` |
| Las preferencias de avisos por WhatsApp del perfil se guardan, pero nadie las lee (solo push y sonido) | Si el dueño lo pide |
| La columna `PerfilUsuario.telefono` ya no se escribe (el teléfono es el del usuario) | Se queda en la base |
| Tabla `SaldoCliente` sin uso desde el paso 6 (nadie la escribe ni la lee) | Se queda en la base |
| Los reportes deducen la ruta de un pago por `facturaRutaId`; los pagos nuevos la guardan en `rutaId` | `reporte` |
| Mensajería sin probar por HTTP ni contra Meta (solo proveedor falso y base local) | Antes del deploy: una campaña a un número propio |
| El webhook de Meta descarta los estados de entrega: `ENVIADO` es "aceptado por WhatsApp" | Si el dueño pide confirmar entregas |
| El aviso de ticket se envía sin registrarse en «Comunicaciones» (y no depende de `MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO`). La tabla `RecordatorioPago` no se escribe (los avisos de factura quedan en `ComunicacionCliente`) | **De último** (dueño, 30-dic-2026): necesita migración y decisiones; todo en `mensajeria-clientes.md` §5. La tabla se queda en la base |
| El React no envía token en plantillas y campañas, y crea plantillas contra la URL del POS | La UI nueva envía el token a la URL del CRM |
| No hay forma de corregir a mano el estado de un cliente con PPPoE que quedó distinto al router (`cliente #7`). Propuesto: ruta aparte solo de super administrador, con contraseña | El dueño decide |
| Revisar en producción clientes cuyo estado no coincide con el de su acceso PPPoE (ajustes manuales anteriores) | El dueño, antes del deploy |
| Un cliente con PPPoE en el router pero sin acceso registrado (sin adoptar) todavía se cambia a mano | Al adoptarlo queda protegido |
| Los `Input` públicos de prealta/provisionamiento PPPoE aún llevan `empresaId` | Cuando se toquen; `empresaId` no es filtro (una empresa por BD) |
| `ClienteDesinstalacionEntity` ~950 líneas; varios use cases de C3 > 300 líneas | Opcional, cuando se toquen |
| Cambio de plan PPPoE: la prealta y la instalación aún no toman el plan del cliente, y un acceso que no está en el router todavía admite cambiar el plan a mano (su cuenta conserva el perfil anterior). `crear-y-ejecutar-cambio-plan-pppoe` lee el router con el puerto de `src/mikro-tik` | Cuando se retome PPPoE |
| Enum viejo comentado en `pppoe-cliente-cuenta/domain/enums/estado-cuenta-pppoe.enum.ts` | Cualquier commit de limpieza |
| Tabla `TicketConformidadEnlace` sin uso (flujo de enlace público retirado); env `TICKET_CONFORMIDAD_LINK_TTL_MINUTES` ya no se lee | Flujo nuevo de firma en el teléfono del técnico (lo define el dueño). **No** se borra la tabla (migraciones solo aditivas) |
| La base conserva las reglas antiguas: borrar un plan por SQL (o con `main`) deja clientes, accesos e instalaciones **sin plan**, y borrar un servicio adicional arrastra asignaciones y líneas de factura. La protección es de la aplicación; cambiar las llaves exige `DROP CONSTRAINT` | Solo con autorización del dueño |
| Revisar en producción: clientes activos sin plan (en la copia local 170, que no se facturan) y accesos PPPoE con un plan distinto al de su cliente (33 de 68) | El dueño, antes del deploy |
| Reemplazar los servicios de un cliente borra sus filas de `ClienteServicio` y las vuelve a crear: no queda historial y se pierde `fechaInicio` original | Cuando se rediseñen los servicios adicionales |
| El React envía `empresaId` y `estado` al crear planes, servicios y tipos: ahora responden 400 | La UI nueva (ver `cambios-contrato-ui.md`) |
| La base conserva el borrado en cascada de departamentos, municipios y sectores: por SQL todavía se pierde la ubicación de los clientes | Solo con autorización del dueño |
| Datos de la copia local por revisar: 4 clientes con un sector de otro municipio, un sector sin nombre y sin clientes, y 11 de 160 coordenadas de clientes fuera de Guatemala | El dueño |
| La app Android (`checkpoint-android-studio`) no guarda el `refresh_token` ni renueva la sesión: con esta rama el access token dura 20 min | **Antes del deploy**: el dueño ajusta la app (§4.1 de la guía post-auth) |
| La app Android no puede cobrar contra esta rama: envía `cobradorId` y `observaciones` al pagar en ruta (400), exige `saldo.saldoFavor` y la forma vieja de las rutas, y el comprobante exige `empresa.id` y `servicios` (pasos 6 y 8) | El dueño la actualizará en su momento (decisión del 26-nov-2026): el servidor no conserva compatibilidad. Desplegar sin la app nueva deja a los cobradores sin cobrar |
| Metas creadas desde el React antes del paso 19 quedaron con la fecha final un día después: la meta cuenta ese día de más y puede chocar con la siguiente. Se corrigen editándolas | El dueño, si le importa |
| Columnas `ticketsResueltos`, `cumplida` y `fechaCumplida` de `MetaTecnicoTicket` y la tabla `MetaTickets` sin uso | Se quedan en la base |
| El listado de metas calcula y pagina en memoria (son pocas filas) y no hay ruta de totales de metas | Si la UI nueva la pide |
| **El cliente no tiene cómo firmar** la conformidad: el enlace público se retiró y la app aún lo llama | Paso aparte, el siguiente de tickets (decisión del dueño, 27-nov-2026) |
| Las imágenes quitadas, o de un comentario eliminado, se ocultan pero siguen en el almacenamiento, visibles por enlace | Si el dueño pide destruirlas |
| Producción (`main`) tiene problemas de protección que se cierran al desplegar. El detalle y las mitigaciones están en las notas de seguridad del dueño, fuera del repositorio | Despliegue (§10) |
| La app Android y el React usan las rutas viejas de tickets (incluidas las dos de `dashboard`) | La UI nueva (ver `cambios-contrato-ui.md`, filas de `ticket-soporte`) |
| La copia local tiene 61 tickets y producción más de 5,400: las listas no se han medido con volumen real | Probar con una copia reciente antes del deploy |
| `start:prod` es `node dist/main` y la compilación genera `dist/src/main.js` (ya era así antes) | Revisar el comando de arranque en Railway antes del deploy |
| Los scripts sueltos de `scripts/` (saldos, estado de cobranza, humo PPPoE y SSH) escriben datos o tocan routers: no correrlos | Limpieza futura |

### 2.5 Inventario de módulos

Conformidad medida el 27-nov-2026 con `scripts/conformidad-hexagonal.sh`.

| Módulo en `src/modules` | Conformidad |
|---|---|
| `almacenamiento-media`, `cliente`, `cliente-cobranza`, `contrato-cliente`, `dashboard`, `empresa`, `mensajeria-cliente`, `mikrotik-router-credentials`, `notificacion`, `pppoe-credentials`, `real-time-location`, `ruta-cobro`, `servicio`, `ticket-soporte`, `ticket-soporte-historial`, `ticket-soporte-metrica`, `ubicacion`, `zona-facturacion`, `cobranza`, `ciclo-facturacion` | Sin hallazgos |
| `facturacion`, `ticket-soporte-conformidad`, `usuario-historial` | Solo el falso positivo del check 13 (un enum con un valor igual a un rol) |
| `usuario` | Check 13: su enum de roles y la regla "siempre queda un super administrador activo" (es de datos, no de permisos) |
| `tareas-programadas` | Check 6: el `never` del `switch` de situaciones y un `Error` de prueba en un spec |
| `cliente-instalacion`, `cliente-desinstalacion`, `mikrotik-ssh`, `pppoe-acceso-internet`, `pppoe-auditoria`, `pppoe-automatizacion`, `pppoe-cliente-cuenta`, `pppoe-operacion`, `pppoe-perfil-homologacion` | Marcan líneas en el check 6 (`throw new Error`), que el estándar admite solo para errores de programación: revisar a mano cuando se toquen |
| `excel-reports`, `reports` | No conformes: se resuelven en `reporte` |

**Legacy que queda en `src/`** (líneas de TypeScript y rutas al 27-nov-2026):

| Carpeta | Líneas | Rutas | Paso |
|---|---|---|---|
| `credito` | 4856 | 26 | 9 (aplazado) |
| `generate-reports` | 2071 + helper de fechas | 4 | `reporte` (aplazado) |
| `mikro-tik` | 1816 | 7 | 10 (fuera; PPPoE lo importa) |
| `Utils`, `shared`, `CustomDecoratorAuthToken`, `migrate.*`, `app.controller/service` | pocas | — | Transversal (§3.2) |

### 2.6 Historial por paso

| Fecha (2026) | Commits (`refactorizacion …`) | Qué quedó |
|---|---|---|
| 23–24 nov | `tooling #1–#5`, `auth #1–#28`, `upgrade #1–#6`, `swagger #1–#2` | Auth completo y NestJS 12 |
| 24 nov | `comun #1–#5`, `conformidad #1–#5` | H0 y C0 |
| 24 nov | `mikrotik-router-credentials`, `pppoe-credentials`, `mikrotik-ssh`, `almacenamiento-media` | C1 |
| 24–25 nov | `pppoe-auditoria`, `-acceso-internet`, `-perfil-homologacion`, `-cliente-cuenta`, `-operacion` | C2 |
| 25 nov | `pppoe-automatizacion #1–#15` | C3 |
| 25 nov | `cliente-instalacion`, `cliente-desinstalacion` | C4 |
| 25 nov | `ticket-soporte-historial`, `ticket-soporte-conformidad`, `real-time-location #1–#2` | C5 |
| 26 nov | `limpieza #1–#7`, `dependencias #1` | Paso 0: se borró lo que no se usa |
| 26 nov | `facturacion`, `cliente-internet`, `dashboard` | H1: facturas y pagos ya no cambian el estado del cliente |
| 26 nov | `real-time-location #3–#5` | Paso 3 |
| 26 nov | `cliente #1–#5` | Paso 4 |
| 26 nov | `zona-facturacion #1–#3` | Paso 5 |
| 26 nov | `facturacion` | Paso 6 |
| 26 nov | `mensajeria-cliente #1–#2` | Paso 7 |
| 26 nov | `ruta-cobro #1–#2` | Paso 8 |
| 26 nov | `servicio #1–#3` | Paso 16 |
| 27 nov | `ubicacion #1–#3` | Paso 17 |
| 27 nov | `comun #10–#11`, `ticket-soporte #1–#5` | Paso 11 |
| 27 nov | `comun #12`, `tiempo-real #1` | Paso 13 |
| 27 nov | `notificacion #1–#2` | Paso 12 |
| 27 nov | `ticket-soporte-metrica #1–#2` | Paso 19 |
| 27 nov | `empresa #1–#3` | Paso 18 |
| 27 nov | `contrato-cliente #1–#3` | Paso 15 |
| 27 nov | `dashboard #1–#4` | Paso 20, gráficas nuevas y resumen por periodo |
| 27 nov | `usuario #1–#2` | Paso 14 |
| 28 nov | `docs #42`, `tareas-programadas #1–#4`, `dashboard #5` | Bloque final, parte 1: guía de cobranza; registro con candado por arriendo; jornada (10:00) y repaso con los 4 crons de facturación como etapas; crédito y recorridos con candado; limpieza nocturna; foto mensual y su gráfica; consulta del registro y ejecución manual |
| 30 nov | `mensajeria-cliente #3–#4`, `zona-facturacion #4`, `cliente #6` | Bloque final, parte 2 (puntos 6 y 7 del plan de cobranza): cola de comunicaciones con despacho en la jornada; configuración del corte por zona; exclusión del corte; historial de estados y comunicaciones del cliente. Migraciones 15 y 16 |
| 30 nov | `zona-facturacion #5`, `cobranza #1–#3` | Bloque final, parte 3 (puntos 8 a 10): un mes en solo lista antes de avisar y cortar; casos de mora y avisos; lotes simulados o de solo lista; ejecución del corte con aprobación, exclusión y reintento; revisión diaria de suspendidos y mensaje de reactivación (evento `PPPOE_REACTIVACIONES`). Migración 18 |
| 30 nov | `ciclo-facturacion #1–#2`, `docs #45–#46` | Bloque final, parte 4 (punto 11): generación por la fachada de facturación con ponerse al día y días 29–31; aviso de generación, recordatorios y día de pago por la cola sobre la factura pendiente más reciente; un resumen por etapa; `src/zona-facturacion-cron` borrado. Sin migraciones |
| 1 dic | `zona-facturacion #6` | Pedido por la interfaz Angular: `GET /facturacion-zona/:zonaId`, el detalle de una zona para sus pantallas de edición y de corte. Sin migración. El adaptador Prisma no se probó contra la base |
| 1 dic | `zona-facturacion #7` | El corte de una zona comprueba la contraseña (la ruta la pedía pero no la verificaba). Hallazgo de la interfaz Angular |
| 1 dic | `cobranza #4` | Aprobar un lote y reintentar un cliente comprueban la contraseña (llevaban `@OperacionSensible` sin verificarla) y reciben `{ contrasenaActual }` |
| 29 dic | `pppoe-automatizacion #18`, `seeds #2` | `POST /pppoe-cuentas/:id/cambiar-plan`: operación `CAMBIAR_PERFIL` (router primero; restaura si el cliente no reconecta) y CRM en una unidad de trabajo; editar el cliente ya no cambia el plan con PPPoE en el router. Migración aditiva aplicada solo en local. Probado por el dueño en el router de pruebas |
| 30 dic | `cliente #8` | Número principal: el teléfono y la referencia pasan a `ClienteContacto` (`esPrincipal`, interruptor de mensajes) y la ficha guarda la copia; mensajería y avisos de ticket escriben a los contactos encendidos; ruta para hacer principal un contacto; script `contactos:migrar` con confirmación. Migración aditiva aplicada solo en local; script probada por el dueño en local |
| 30 dic | `cliente #9` | El alta deja elegir el número principal entre sus contactos (`contactos[].esPrincipal`) y copia en la ficha un contacto de referencia. Sin migración |
| 30 dic | `cliente #10` | Todas las lecturas del teléfono salen del contacto principal (la ficha solo completa a quien no tiene), con la regla en `src/common/hexagonal/telefonos-cliente.ts`; los detalles donde se llama envían `telefonos` y la campaña los números que reciben. Sin migración |
| 30 dic | `ticket-soporte #8`, `cliente #11` | El aviso de ticket usa la misma regla que campañas y cola (interruptor del cliente, sin caer en la referencia); la ficha envía `enviarRecordatorio` del cliente; destinatarios e interruptores documentados en `mensajeria-clientes.md`. Sin migración |
| 30 dic | `usuario #3`, `usuario-historial #1` | Pedido por la interfaz: ficha del usuario con su historial (módulo de solo lectura `usuario-historial`, con exportación a Excel) y cierre de sesiones de otra cuenta (las de un super administrador, solo otro). La lista de usuarios la ve también el coordinador. Historial de tickets propio para la app del técnico (`/usuarios/yo/historial/tickets`). Sin migración |
| 30 dic | `ticket-soporte #9` | El técnico ve y comenta los tickets que él creó; los asigna la oficina. No edita ni resuelve. Sin migración |
| 30 dic | `zona-facturacion #8`, `tooling #6` | Se quita la espera de un mes en `SOLO_LISTA` (dueño): se sigue subiendo un modo a la vez. Scripts para probar el corte en local (`cortes:cuentas` y `cortes:jornada`, ver su encabezado): 12 cortes reales en el router de testeo, 2.2 s por cliente en promedio. Sin migración |

El detalle de cada cambio visible está en `docs/cambios-contrato-ui.md`; el de cada commit, en su
mensaje (`git log`).

---

## 3. Plan acordado y destino de cada carpeta legacy

Decisiones del dueño del **26-nov-2026**. Los nombres nuevos siguen §15 del estándar.

### 3.1 Decisiones

- **El servidor manda en el contrato.** La UI nueva es Angular y se construye alrededor del
  servidor: al refactorizar se mejora el contrato sin atarse al React actual (cada cambio se sigue
  anotando en `cambios-contrato-ui.md` para quien construya Angular).
- **Saldo del cliente:** no es un registro que se suba o baje; sale de calcular sus facturas
  pendientes y pagadas. La tabla `SaldoCliente` debe dejar de usarse (se queda en la base).
- **Permisos:** por ahora las rutas quedan abiertas a cualquier usuario con sesión; el dueño definirá
  quién puede crear o eliminar. Oficina también puede eliminar.
- **No se migran, se borran** (paso 0): `customer-payload`, `broadcast`, `olt`, `perfil-usuario`,
  `metricas-tickets`, `open-ia`, `fireworks-ia` (no hay asistente IA), `twilio`, `twilio-api`,
  `twilio-mensajes` (Twilio ya no se usa), `mensaje`, `notificaciones-usuario`,
  `banrural-integration` (nunca se implementó), `network-service` y `ssh-mikrotik-connection`.
- **MikroTik:** nada fuera de los módulos `pppoe-*` se usa. De `customer-network-config` queda solo el
  guardado de la IP (base de datos) hasta pasarlo a `cliente`. `mikro-tik` se queda porque PPPoE lo
  consume.
- **Las tablas y sus datos se quedan** (migraciones solo aditivas).
- **Fusiones:** pagos dentro de `facturacion` (no hay módulo `pago`), `factura-eliminacion` en
  `facturacion`, `id-contrato` en `contrato-cliente`, `sector` en `ubicacion`. Otras solo cuando el
  dominio lo pida.
- **Estados del cliente:** `estadoCliente` depende de su PPPoE y del ajuste manual; facturas y pagos
  no lo cambian. `estadoCobranza` sale solo de las facturas.
- **Estado a mano con PPPoE** (30-nov-2026, `cliente #7`): editar un cliente nunca toca el router. Con
  un acceso PPPoE en el router (configurando, activo o suspendido) la edición no cambia el estado
  (`CLIENTE_ESTADO_DEPENDE_PPPOE`): solo lo cambian las operaciones PPPoE, el corte y las
  desinstalaciones. Sin PPPoE se ajusta a mano. La interfaz debe bloquear ese campo.
- **Desinstalación:** completar una de cualquier tipo deja al cliente `DESINSTALADO` (salvo que
  conserve otro acceso vigente). Las completadas antes no se migran.
- **Eliminar un cliente es borrado lógico**; no habrá eliminación definitiva. Facturas, pagos,
  contrato e historial se conservan, y sus valores únicos (contrato, boleta, confirmación) siguen
  ocupados. El flujo para restaurar no existe todavía.
- **Zonas de facturación:** nunca se borran de la base; eliminar es borrado lógico y solo si no
  tienen clientes (también eliminados) ni facturas. Los canales (`whatsapp`, `email`, `sms`,
  `llamada`, `telegram`) y `horaRecordatorio` salieron de la API; sus columnas se quedan.
  `modoCorte` se diseña con la cobranza. `diaCorte` y `suspenderTrasFacturas` se conservan para ella.
- **Facturas y pagos:** el saldo, el estado y la fecha pagada salen de los pagos; a mano solo se
  anula o reactiva. Una factura con pagos no se elimina ni se anula; la eliminada queda en la
  bitácora. Eliminar un pago exige motivo, guarda su copia y libera su número. En depósito (así se
  registran las transferencias) el número es obligatorio e irrepetible. Cobra el usuario de la
  sesión. No hay saldo a favor. Los servicios adicionales se descartan hasta rediseñar sus tablas
  y crear su facturación. El cálculo de montos y fechas no cambió.
- **Rutas de cobro:** solo se cobra en una ruta abierta y a sus clientes (no se exige ser el
  cobrador asignado). Lo cobrado sale de los pagos de la ruta; los acumulados anteriores ya no se
  muestran. Eliminar es borrado lógico en cualquier estado. Editar solo cambia lo que llega y permite
  reabrir. El cobrador asignado debe estar activo. Un cliente puede estar en varias rutas.
- **Planes y servicios:** nunca se borran de la base. Eliminar es borrado lógico y solo si nunca
  se usaron (clientes, también eliminados, e historial); lo usado se desactiva. Un inactivo no admite
  asignaciones nuevas, pero quien ya lo tiene lo conserva y se le sigue facturando. El precio de un
  plan se cambia en su propia operación, con contraseña, e informa a cuántos clientes afecta. Los
  servicios adicionales conservan su catálogo con las mismas protecciones. Quien anote un plan o un
  servicio en sus tablas pasa por la fachada `SERVICIO` dentro de su unidad de trabajo.
- **Ubicación:** departamentos y municipios son de solo lectura (se cargan con
  `prisma/departamentos-municipios.sql`). Eliminar un sector es borrado lógico y solo sin clientes
  (también eliminados); con clientes no cambia de municipio. Lo que se asigne o cambie debe cuadrar
  (sector del municipio, municipio del departamento); lo antiguo no se toca. Quien asigne ubicación
  pasa por la fachada `UBICACION` dentro de su unidad de trabajo.
- **Mensajería:** las campañas se registran y se envían en segundo plano, una a la vez; reciben ids
  de clientes (el servidor busca los teléfonos), omiten con motivo a eliminados, con WhatsApp
  desactivado, sin teléfono válido o con número repetido, y no admiten plantillas con variables.
  Lo que quedó sin confirmar no se reenvía. `enviarRecordatorio` solo aplica a los recordatorios.
  Los avisos de crons y tickets conservan plantillas, variables y números.
- **Una empresa por base de datos, siempre:** ninguna ruta refactorizada pide `empresaId`; si una
  tabla lo necesita, sale de la sesión (`actor.empresaId`). No se agrega a DTO, rutas ni filtros
  nuevos.
- **Despliegue:** el servidor sale junto con una interfaz refactorizada; no se crea interfaz ni
  funciones nuevas en esta fase.
- **Los crons van al final** y tendrán un tratamiento especial que definirá el dueño. Hasta entonces
  no se toca su comportamiento (tampoco el de `credito`).
- **Reportes** no se migra hasta nuevo aviso.
- **Tickets** (27-nov-2026): estados Abierta → En proceso → En revisión → Resuelta, y Cancelada;
  sin pausar ni archivar (los antiguos se ven en la fase equivalente, sin modificarse). Un ticket
  nunca se borra: se cancela con motivo. La oficina cambia cualquier estado y edita; asignar y fijar
  lo puede cualquier rol menos el técnico; el técnico ve y comenta los asignados a él y los que él creó
  (30-dic-2026) y solo inicia y envía a revisión los asignados; no edita ni resuelve; cualquiera con sesión crea. El reloj corre solo en proceso y sin registro no es cero; reabrir no suma a metas. El autor
  borra sus comentarios y la oficina cualquiera (borrado lógico); hasta 5 imágenes de 8 MB visibles
  por enlace. Solo el autor edita su texto (queda "editado", sin guardar el anterior); una imagen la
  quita el autor o la oficina. Etiquetas y soluciones se ocultan. La lista usa bandejas, búsqueda en todos los
  estados y activos del más antiguo al más nuevo, con el formato `{ data, meta }`. La solución al
  resolver es opcional. La firma del cliente es un paso aparte.

- **Metas y métricas** (27-nov-2026): el avance de una meta son los tickets resueltos entre sus
  fechas, como principal o apoyo; un reabierto cuenta solo mientras esté resuelto, en la fecha de su
  último cierre. El estado se calcula y a mano solo se cancela. Un técnico no tiene metas encimadas
  ni se cambia el de una meta. Crear, editar y cancelar es de oficina. Las métricas muestran a los
  técnicos activos y a quien tenga tickets en el mes.

- **Empresa** (27-nov-2026): hay una sola por base de datos; solo se configuran los datos que salen en
  facturas y documentos. No se crea ni se borra desde la API (muchas tablas la referencian) y solo la
  edita `SUPER_ADMIN`. Los logos son direcciones web escritas a mano.

- **Contratos** (27-nov-2026): el texto de las plantillas lo crean, editan y borran solo `SUPER_ADMIN` y
  `ADMIN`; oficina las lee, crea contratos y arma documentos. El día de pago del documento es el de la
  zona de facturación del cliente (sin zona, el día de activación). Un contrato no se edita desde la API
  por ahora.

- **Usuarios** (27-nov-2026; lectura ampliada al coordinador el 30-dic-2026): la lista, el detalle y el
  historial los ven la administración y el coordinador; las sesiones ajenas las cierra la
  administración (las de un super administrador, solo otro super administrador); cada quien, también
  el técnico, ve su propio historial de tickets; crear, editar, cambiar
  contraseñas, activar, desactivar, eliminar y restaurar es solo del super administrador. Cada uno edita
  su nombre, teléfono, descripción, avisos, avatar y portada; correo y rol, no. Eliminar es borrado
  lógico: su correo queda libre para otra cuenta y restaurar lo devuelve desactivado. Nadie se
  desactiva, elimina ni cambia el rol a sí mismo, y siempre queda un super administrador activo.
  Cambiar una contraseña cierra sesiones (las de esa persona, o las demás si es la propia). El alta es
  solo `POST /usuarios`.

- **Dashboard** (27-nov-2026): el panel general lo ven todos menos el técnico; el del técnico muestra
  solo lo propio. Un ticket resuelto se fecha por su cierre (como en las metas) y su duración llega
  hasta que el técnico terminó. Las facturas anuladas no cuentan y el top de morosos excluye eliminados
  y desinstalados (cuenta toda factura sin pagar, también la que aún no vence).
- **Gráficas** (27-nov-2026): Angular usa ECharts 6, así que cada serie del panel es un arreglo de filas
  planas con números (`dataset`). Las cifras salen solo de lo registrado: el mes de una factura es su
  `periodo`, la deuda de desinstalados va aparte y el ingreso esperado usa las condiciones del cron.
  La evolución mensual de clientes y morosidad necesita una foto mensual: va de lo primero en el
  bloque de crons. La tarjeta del resumen cuenta las facturas del mes por `periodo`, igual que la
  gráfica; pagadas y cobrado van por fecha de pago.

### 3.2 Orden de trabajo

En nombres, fusiones y alcance esta tabla manda sobre la propuesta de §15.1 del estándar.

| # | Paso / destino | Legacy | Estado | Notas |
|---|---|---|---|---|
| 0 | Limpieza | Las carpetas de §3.1 | ✅ Hecho | `refactorizacion limpieza #1–#7` y `dependencias #1` |
| 1 | **H1** saneamiento (sin crons) | `facturacion`, `cliente-internet`, `dashboard` | ✅ Hecho | `facturacion #1–#2`, `cliente-internet #1–#3`, `dashboard #1` (§6.1) |
| 2 | **H2** roles | API legacy que quede | En espera | El dueño definirá los permisos (§3.1). No agregar restricciones sin su mapa |
| 3 | Ubicación de técnicos → `real-time-location` | `real-time-location` legacy | ✅ Hecho | `real-time-location #3–#5`: rutas abiertas a cualquier sesión, `last-locations` en el módulo (misma ruta), retiro de `update-location` y de la carpeta legacy |
| 4 | `cliente` (H3) | `cliente-internet`, `customer-network-config` | ✅ Hecho | `cliente #1–#4`: fachada `CLIENTE`, borrado lógico, saldo calculado, rutas sin uso retiradas |
| 5 | `zona-facturacion` (H5) | `facturacion-zona` | ✅ Hecho | `zona-facturacion #1–#2`: borrado lógico, fachada `ZONA_FACTURACION`, una sola ruta de opciones |
| 6 | `facturacion` | `facturacion`, `factura-eliminacion` | ✅ Hecho | `facturacion #1–#2`: incluye los pagos; módulo `cliente-cobranza` para la cobranza |
| 7 | `mensajeria-cliente` (H6) | `whatsapp-template`, `cloud-api-meta`, `whatsapp-api-meta`, `whatsapp-campaigns` | ✅ Hecho | `mensajeria-cliente #1–#2`: campañas con historial, fachada `MENSAJERIA_CLIENTE`. **Nunca** enviar mensajes en pruebas |
| 8 | `ruta-cobro` | `ruta-cobro` | ✅ Hecho | `ruta-cobro #1–#2`: fachada `RUTA_COBRO`, borrado lógico, totales calculados, rutas web renombradas |
| 9 | `credito` | `credito` | No se refactoriza | Decisión del dueño (27-nov-2026): se queda como está, con su cron |
| 10 | `mikrotik-router` | `mikro-tik` | No se refactoriza (dueño, 27-nov-2026) | Era para clientes por IP y ya usan PPPoE (dueño, 27-nov-2026). **No borrar** `src/mikro-tik`: PPPoE lo importa |
| 11 | `ticket-soporte` | `tickets-soporte`, `ticket-resumen`, `ticket-seguimiento`, `ticket-soluciones`, `tags-ticket`, `bot-functions` | ✅ Hecho | `ticket-soporte #1–#5`: bandejas, acciones de estado, comentarios editables con imágenes, reporte diario en hora de Guatemala; `unirseA` retirado. Falta la firma del cliente (§7) |
| 12 | `notificacion` | `notificaciones`, `push-notifications`, `push-dispositivos` | ✅ Hecho | `notificacion #1–#2`: fachada `NOTIFICACION`, bandeja por usuario (leída, descartada) en `NotificacionUsuario`, push con Firebase como adaptador (se inicializa al primer envío), dispositivo ligado a su sesión y apagado al revocarla, avisos de crons y bot a todos menos técnicos, rutas de push por `:instalacionId` |
| 13 | `common/tiempo-real` | `web-sockets` | ✅ Hecho | `comun #12`, `tiempo-real #1`: puerto `TIEMPO_REAL`, handshake validado como el guard HTTP, cierre al vencer el token o revocar la sesión, salas por usuario y rol, eventos en español (`docs/eventos-tiempo-real.md`), ruta del bot en `mensajeria-cliente` |
| 14 | `usuario` | `user`, `perfil` | ✅ Hecho | `usuario #1–#2`: rutas `/usuarios` y `/usuarios/yo`, borrado lógico que libera el correo (migración aditiva), una ruta de opciones para los combos, contraseñas que cierran sesiones, último super administrador protegido, `auth` por la fachada `USUARIO` y `/auth/regist-user` retirada |
| 15 | `contrato-cliente` | `contrato-cliente`, `id-contrato` | ✅ Hecho | `contrato-cliente #1–#3`: plantillas en `/contrato-plantilla`, documento y alta de contrato solo de oficina, plantillas editables solo por administración, día de pago de la zona, rutas sin uso retiradas, `cliente` por la fachada `CONTRATO_CLIENTE`, sin migraciones |
| 16 | `servicio` | `servicio`, `servicio-internet`, `tipo-servicio` | ✅ Hecho | `servicio #1–#3`: fachada `SERVICIO`, borrado lógico solo sin uso, precio con contraseña, rutas renombradas |
| 17 | `ubicacion` | `location`, `sector` | ✅ Hecho | `ubicacion #1–#3`: fachada `UBICACION`, borrado lógico de sectores, municipios completos y rutas destructivas retiradas |
| 18 | `empresa` | `empresa` | ✅ Hecho | `empresa #1–#3`: datos de la empresa de la instalación (leer cualquier sesión, editar solo super administrador), sin creación ni borrado, rutas sin id, `seed` con datos de ejemplo, sin migraciones |
| 19 | `ticket-soporte-metrica` | `metas-tickets` | ✅ Hecho | `ticket-soporte-metrica #1–#2`: avance calculado desde los tickets resueltos (principal o apoyo), sin metas encimadas, cancelar en vez de borrar, escrituras solo de oficina, métricas por mes, sin migraciones |
| 20 | `dashboard` | `dashboard` | ✅ Hecho | `dashboard #1–#3`: cinco gráficas nuevas, solo lectura, panel general para todos menos técnicos, tickets resueltos por fecha de cierre, cobranza sin desinstalados, facturas sin anuladas, rutas sin uso retiradas, sin migraciones |
| Final | `tareas-programadas` (H4), `cobranza` (H7–H10), `ciclo-facturacion` (H11) | `zona-facturacion-cron` y nuevos | ✅ Hecho: `tareas-programadas #1–#4`, `cobranza #1–#3`, `ciclo-facturacion #1–#2` | Los tres van, en ese orden: los crons de facturación de último (dueño, 27-nov-2026). `tareas-programadas` da candado, registro y reintento a todo cron (con migración aditiva); `cobranza` es el corte por mora con simulación, aprobación y conciliación. Primero, la foto mensual de clientes y morosidad. Incluye los días 29–31 y la limpieza de sesiones vencidas (G6). Diseño, horario y orden: `docs/guia-desarrollo-cobranza-corte-crm-nova.md` (jornada a las 10:00, repaso hasta las 18:00, candado por arriendo) |
| — | `reporte` | `generate-reports`, `modules/excel-reports`, `modules/reports` | No se refactoriza | Se queda como está (dueño, 27-nov-2026). Pendiente autorizado: comprobar el reporte de cobranza con el pipe estricto y, si falla, corregirlo con el cambio mínimo |

Transversal: `Utils`, `shared` y `CustomDecoratorAuthToken` se absorben en `common/` o en el módulo
que los use; `migrate.module.ts` y `migrate.service.ts` se revisan y se preguntan. Estado final de
`src/`: `main.ts`, `app.module.ts`, `auth/`, `common/`, `prisma/`, `swagger/`, `modules/`.

Deuda medida en los más grandes (para dimensionar):

| Legacy | `new Date()` | `throw …Exception` HTTP | `console.*` | `@Roles` | `$transaction` |
|---|---|---|---|---|---|
| `facturacion` | 6 | 27 | 22 | 0 | 9 |
| `credito` | 17 | 18 | 0 | 0 | 7 |
| `tickets-soporte` | 8 | 24 | 1 | 0 | 5 |
| `cliente-internet` | 2 | 6 | 12 | 0 | 7 |
| `mikro-tik` | 6 | 18 | 0 | 0 | 0 |
| `ruta-cobro` | 0 | 10 | 6 | 0 | 2 |

---

## 4. Cómo se refactoriza un módulo legacy (receta)

### 4.1 Antes de escribir código (se presenta al dueño)

1. **Inventario de rutas:** `grep -rn "@Get\|@Post\|@Put\|@Patch\|@Delete" src/<legacy>`. Para cada
   ruta: método, ruta, DTO, qué devuelve, quién la usa (front React, Angular, Android, bot, banco).
2. **Consumidores internos:** quién importa el módulo o su service
   (`grep -rn "from 'src/<legacy>" src`, `grep -rn "<Legacy>Service" src`). Cada consumidor tendrá
   que pasar a la fachada `public/` del módulo nuevo.
3. **Crons y efectos:** `@Cron`, envíos (Meta/Twilio/push), SSH. Cada efecto real va por un puerto
   y se prueba con fakes.
4. **Tablas que escribe:** las propias quedan en su repositorio; las de otro módulo se escriben solo
   por la fachada de ese módulo (si aún es legacy, se deja un puerto de aplicación con un adaptador
   transitorio en `infra/` y se documenta como deuda).
5. **Bugs y comportamientos raros** encontrados (§6) con archivo y línea.
6. **Propuesta**: nombre del módulo, cambios de ruta (solo si la legacy es mala: verbos, `delete-all`,
   nombres confusos), roles por ruta, cambios de contrato. Preguntas abiertas.

### 4.2 Mapeo de carpetas legacy → árbol canónico

| Lo que encuentras en el legacy | A dónde va |
|---|---|
| `<x>.service.ts` con CRUD y Prisma | Un `application/use-cases/<verbo>-<sustantivo>.use-case.ts` por acción + `infra/prisma/*.repository.ts` / `*.query.ts` |
| `<x>.controller.ts` | `presentation/http/<recurso>.controller.ts` (delgado: actor → `execute` → presenter) |
| `dto/`, `query/`, `pagination/*.dto.ts` | `presentation/dto/` (`<accion>-<recurso>.dto.ts`, `listar-<recurso>-query.dto.ts extends PaginacionQueryDto`) |
| `entities/` del CLI (clases vacías o calco de Prisma) | Se borran. La entidad real es `domain/entities/<x>.entity.ts` (`create`/`hydrate`/`toPrimitives`) |
| `select/` (objetos `select` de Prisma) | Dentro del `infra/prisma/*.query.ts` que los usa |
| `common/mappers.ts`, `mappers/` | `infra/prisma/<recurso>-prisma.mapper.ts` (Prisma ↔ dominio) y `presentation/presenters/` (dominio → UI) |
| `helper/`, `helpers/`, `functions/`, `utils/`, `utilities/` | Reglas puras → `domain/policies/<nombre>.policy.ts`; orquestación compartida por ≥ 2 use cases → `application/services/`; técnico → `infra/<tecnologia>/` |
| `interfaces/`, `types/` | `domain/read-models/`, `props/`, o el `.port.ts` que los usa |
| `infraestructure/` | `infra/` |
| `app/` | `application/use-cases/` |
| `*-cron.service.ts` | `presentation/cron/<nombre>.cron.ts` (solo decide cuándo) + use case |
| Constantes `TZ`, `dayjs()` sueltos | `RELOJ` en aplicación; `dayjs` solo en `infra/` o en el adaptador del reloj |
| Emisión de sockets | Puerto `application/ports/<x>-eventos.port.ts` + adaptador `infra/websocket/` que usa `TIEMPO_REAL` con datos en lista blanca; anotar el evento en `docs/eventos-tiempo-real.md` |

Lo prohibido por el estándar (`tokens/`, `application/dto`, `common/` en el módulo, `helpers/`,
`utils/`, carpetas vacías, `ppoe`) **no se copia** al módulo nuevo.

### 4.3 Escribir el módulo

- Árbol, nombres, entidades, puertos, use cases, presenters y módulo Nest: **exactamente** como el
  estándar §2–§9. Copia la forma de `cliente-instalacion` o del módulo de §2.1 más parecido.
- Enums de dominio propios (`domain/enums`); conversión Prisma ↔ dominio solo en el mapper.
- Errores: un archivo `domain/errors/<modulo>.errors.ts`; `codigo` estable `UPPER_SNAKE` con prefijo
  del módulo; `message` en español, sin ids internos. Cada subclase con `constructor() { super('…') }`
  público.
- Repositorios que escriben: `constructor(private readonly transaccional: PrismaTransaccional)` y
  `private get db() { return this.transaccional.cliente; }` para unirse a la unidad de trabajo.
- Escrituras atómicas de tablas propias → puerto de intención `<modulo>-transaction.port.ts`; de
  varios módulos → `UNIDAD_DE_TRABAJO` + fachadas. Dentro de una transacción no hay I/O remoto.
- Concurrencia: `updateMany` con condición de estado y `CONFLICTO` si afectó 0 filas. `P2002` →
  `CONFLICTO`, `P2025` → `NO_ENCONTRADO` en el adaptador.
- Listados: `findMany` + `count` en la misma `$transaction`; `sortBy` es enum con mapa a `orderBy`;
  `desde`/`hasta` `YYYY-MM-DD` como días completos de Guatemala.
- Controladores: sin `@UseGuards(JwtAuthGuard)`, sin `ValidationPipe`, sin `try/catch`, sin leer
  `x-forwarded-for`. `@Roles` en **cada** ruta (GET de lectura también si el dato es sensible).
- Logs: `new Logger(Clase.name)`, solo ids, códigos y duraciones. Fuera `console.log`.

### 4.4 Cortar el legacy (strangler)

1. Las rutas nuevas sustituyen a las legacy **con la misma ruta** salvo cambio aprobado. Cuidado con
   dos controladores registrando la misma ruta: al montar el nuevo, quita la ruta del viejo en el
   mismo commit.
2. Los consumidores internos pasan a la fachada (`@Inject(<MODULO>)` desde `public/`).
3. Cuando el legacy queda sin rutas ni consumidores: borrar la carpeta, quitarlo de `app.module.ts`
   y borrar sus specs boilerplate.

### 4.5 Verificación (todo esto antes de cada commit de código)

```bash
npm run build
npm run lint:check                                # sin superar §2.3 y 0 errores nuevos en archivos tocados
npm test -- src/modules/<modulo>                  # specs del módulo en verde
bash scripts/conformidad-hexagonal.sh <modulo>    # vacío (falsos positivos se justifican en el commit)
```

Para corregir formato **solo** en archivos tocados: `npx eslint --fix <archivos>` (nunca `npm run lint`).

**Humo con la app** (solo si hace falta y con estas reglas):
- Hora de Guatemala primero: `node -e "console.log(new Date().toLocaleString('es-GT',{timeZone:'America/Guatemala'}))"`
  (Git Bash da UTC). Desde `tareas-programadas #2` ningún cron hace nada sin
  `TAREAS_PROGRAMADAS_ACTIVAS=true`; aun así **no** lo pongas en local y no arranques cerca de las
  10:00–18:00 (jornada y repaso), 01:00 ni de los :45 de las horas impares GT: con el interruptor
  encendido generan facturas y mandan WhatsApp.
- La base de `.env` es una copia **local y desechable**: se puede leer y escribir en ella. Las
  **integraciones son reales** (routers, WhatsApp, Firebase, almacenamiento): nunca ejecutes rutas
  que las alcancen. Prefiere el `TestingModule` con dobles (§8) a arrancar la aplicación.
- Al terminar, matar node por PID (PowerShell `Get-CimInstance Win32_Process` filtrando
  `SERVER_CRM_NOVA|dist.src.main`) y verificar que queden 0 procesos. `TaskStop` deja node vivo.

### 4.6 Commit, docs e informe

- Rama `refactorizaciones-hexagonales`. Commit `refactorizacion <modulo-nuevo> #N — <qué>`, un
  propósito por commit (p. ej. `#1` módulo al estándar, `#2` specs, `#3` retiro del legacy). Los
  cambios a `src/common` van como `refactorizacion comun #N`; los de docs como
  `refactorizacion docs #N` (el siguiente número sale de `git log`).
- El mensaje de commit incluye lo verificado (build, lint antes → después, pruebas N/N, conformidad)
  y termina con la línea `Co-Authored-By:` que indique el sistema.
- En el **mismo commit**: `docs/cambios-contrato-ui.md` (cada cambio visible: ruta, campo, forma,
  código de error, 403 nuevo), siguiendo el formato de las filas que ya existen.
- Al cerrar un paso: actualizar la tabla de §3 de esta guía (Estado), `CLAUDE.md` (lista de etapas y
  línea base de lint) y §13.1 del estándar si aplica, en un `refactorizacion docs #N`.
- `git push origin refactorizaciones-hexagonales`. **Nunca** `main`. El punto de control
  `checkpoints-refactorizaciones` se mueve solo cuando el dueño lo pide (avance rápido:
  `git push origin <sha>:refs/heads/checkpoints-refactorizaciones`, sin `--force`).
- **Informe corto al final de cada ronda:** qué se hizo, verificación (build, lint, pruebas, humo),
  desviaciones o supuestos tomados sin preguntar, deudas que quedan, y la pregunta para el siguiente
  paso.

---

## 5. Reglas que no se negocian (resumen operativo)

- No instalar dependencias sin preguntar. `npm ci`, nunca `npm install`.
- Migraciones solo aditivas (`CREATE TABLE/INDEX`, `ADD COLUMN` nullable o con `DEFAULT`). Nunca
  `migrate dev`, `migrate reset` ni `db push`. Una columna o tabla que deja de usarse **se queda**.
- Nunca registrar ni devolver secretos, contraseñas, secretos PPPoE, tokens, DPI, teléfonos ni
  correos que la pantalla no necesite.
- No cambiar el formato de contraseña PPPoE (convención `NV-…` con fecha de Guatemala).
- Cambiar una **ruta** = proponerla antes al dueño. Cambiar una regla del estándar = commit propio
  con autorización.
- `auth`, la lógica de cálculo de facturas (fuera de H1) y promesas de pago: fuera de alcance salvo
  pedido explícito.
- Ante una decisión que cambia comportamiento y no está escrita: **preguntar**.

---

## 6. Bugs y comportamientos raros conocidos (a corregir en su paso)

### 6.1 H1 — Saneamiento de estados

Contexto que hay que entender primero (verificado en `prisma/schema.prisma`):

- `ClienteInternet.estadoCliente` (`EstadoCliente`) es el **estado operativo**: `ACTIVO`, `SUSPENDIDO`,
  `DESINSTALADO`, `PENDIENTE_ACTIVO`, `EN_INSTALACION`. Lo definen PPPoE y el ajuste manual. Los
  valores `PAGO_PENDIENTE`, `ATRASADO` y `MOROSO` del mismo enum están marcados `// NO USAR`.
- `ClienteInternet.estadoCobranza` (`EstadoCobranzaCliente`: `AL_DIA`, `PAGO_PENDIENTE`, `ATRASADO`,
  `MOROSO`) es la **cobranza**; se recalcula con
  `FacturacionService.recalcularClienteDespuesDeCambioFactura` y `getEstadoCobranza`.
- El filtro de facturables de los crons exige `estadoCliente: ACTIVO`: si una factura o un pago escribe
  otro valor, ese cliente **deja de facturarse**. Ocurre en producción y los usuarios lo reportaron.
  Los clientes ya afectados se revisan **después** de refactorizar.

**Estado: corregido** (26-nov-2026), con pruebas junto a cada archivo. La tabla queda como registro.

| # | Dónde | Bug | Corrección (aprobada) |
|---|---|---|---|
| 1 | `facturacion.service.ts` `updateFactura` | Escribe `estadoCliente`, no recalcula cobranza, no usa transacción y su `catch` devuelve éxito vacío | Una transacción; recalcular `estadoCobranza`; no tocar `estadoCliente`; los errores salen |
| 2 | `facturacion.service.ts` `deleteOnePayment` | Escribe `estadoCliente` y no recalcula cobranza | Igual que #1 |
| 3 | `cliente-internet.service.ts` alta | Crea la primera factura sin recalcular `estadoCobranza` | Recalcular |
| 4 | `cliente-internet.service.ts` `updateClienteInternet` | Si no llegan, pone `ACTIVO` y `AL_DIA`; reemplaza `desinstaladoEn` en cada edición | No escribir lo que no llega; `estadoCobranza` se ignora (sale de las facturas); conservar la fecha |
| 5 | `CreateClienteInternetDto`, `UpdateClienteInternetDto` | **Bloquea el deploy:** validadores imposibles, alta y edición responden 400 con el pipe estricto | Ajustar al payload real del React, con spec |
| 6 | `findCustomersToTable` | Contadores de cobranza leen `estadoCliente` | Leer `estadoCobranza` (anotar) |
| 7 | `dashboard.service.ts` `getDashboardData` | Morosos y atrasados leen `estadoCliente` | Leer `estadoCobranza`, sin desinstalados (anotar) |

La corrección de los días 29–31 (`shouldSkipZoneToday`) **no** va en H1: se hace con los crons.

H1 es saneamiento en sitio: commits `refactorizacion facturacion #N`, `refactorizacion cliente-internet #N`,
`refactorizacion dashboard #N`, uno por propósito, con pruebas de que facturas y pagos no cambian
`estadoCliente`.

### 6.2 Otros

| Dónde | Problema | Paso |
|---|---|---|
| `modules/cliente-desinstalacion` | **Corregido** (paso 4): completar una desinstalación no marcaba al cliente `DESINSTALADO` | Hecho |
| Gran parte de la API | Falta definir `@Roles` (G1) | H2 |
| Sesiones, refresh e intentos de auth | **Corregido** (`tareas-programadas #3`): a las 03:00 se borran las sesiones revocadas o vencidas hace más de 30 días (con sus refresh), los intentos de más de 90 días y las notificaciones de más de 90 días | Hecho |
| `src/real-time-location` legacy | **Corregido** (paso 3): su `POST update-location` permitía escribir la ubicación de otro usuario y registraba datos personales en los logs | Hecho |
| `SaldoCliente` | **Corregido** (pasos 4 y 6): el saldo se calcula al leer; el "saldo a favor" guardado era el total pagado y dejó de mostrarse | Hecho |
| `zona-facturacion-cron` día de pago | **Corregido** (`ciclo-facturacion #2`): el aviso de día de pago respeta `enviarAvisoPago` | Hecho |
| Zonas con días 29–31 | **Corregido** (`ciclo-facturacion #1–#2`): generan y avisan el último día de los meses cortos | Hecho |
| `facturacion` `delete-one-factura` | **Corregido** (paso 6): el usuario sale de la sesión | Hecho |
| `generate-reports` `QueryCobranzaReport` | Fechas con `@IsDate` sin conversión: probable 400 con el pipe estricto (sin probar) | Antes del deploy |
| Legacy en general | `throw new BadRequestException(...)` en services, `console.log` con datos, `new Date()` en UTC para fechas de negocio, métodos con `tx?: Prisma.TransactionClient` opcional (escrituras que a veces son atómicas y a veces no), `findMany` sin `count` en la misma transacción | Cada módulo al refactorizarse |
| Cálculo de fechas | `dayjs().tz(...)` disperso y constantes `TZ` locales | Usar `RELOJ` |

Al refactorizar, busca además: escrituras en dos tablas sin transacción, actualizaciones que pisan
campos no enviados (`dto.x || valorPorDefecto`), `include` que devuelven el registro Prisma completo
a la UI (fugas de campos), y `catch` que tragan errores y devuelven `200`.

---

## 7. Decisiones abiertas del dueño (preguntar al empezar el paso que las necesita)

| # | Pregunta | Paso | Recomendación |
|---|---|---|---|
| 1 | Mapa de roles por módulo (SUPER_ADMIN, ADMIN, COORDINADOR_OPERACIONES, OFICINA, TIENDA, TECNICO, COBRADOR) | H2, en espera | Lo define el dueño |
| 2 | **Resuelta**: se aprovechó, en `src/modules/cliente/domain/` | `cliente` | — |
| 3 | **Resuelta**: la app Android usa solo `real-time-location/*` (verificado en su repo) | Paso 3 | — |
| 4 | Nombres finales de cada módulo (§3.2) | Cada paso | Los de §3.2 |
| 5 | **Resuelta**: nada está desplegado; todo sale junto (§10) | — | — |
| 6 | **Resuelta**: cada módulo deja de usarla al refactorizarse, calculando al leer | `cliente`, `facturacion`, `ruta-cobro` | — |
| 7 | Firma del cliente en el teléfono del técnico: ¿obligatoria antes de enviar a revisión?, ¿qué datos se piden a quien firma?, ¿qué pasa si no está? | Siguiente paso de tickets | Preguntar antes de diseñar |
| 8 | ¿Quién administra etiquetas y soluciones de tickets? Hoy cualquier sesión | Con H2 | — |
| 9 | ¿Destruir del almacenamiento las imágenes quitadas de un comentario? | Si lo pide | Hoy solo se ocultan |
| 10 | ¿Tienda y cobrador editan los datos de un ticket? Hoy solo asignan y fijan | Si lo pide | — |
| 11 | **Resuelta** (27-nov-2026): se añadieron facturación y cobro por mes, método, antigüedad de la deuda, planes y ubicación. Quedan con pocos datos: motivos de desinstalación, cobro por cobrador, costos de instalación y soluciones de tickets | Si las pide | — |

---

## 8. Lecciones aprendidas (evitan horas)

- **Permisos:** no agregues `@Roles` a una ruta por convención (decisión de §3.1). Antes, mira qué
  roles usan esa pantalla en la app Android; en el paso 3 la restricción puesta en C5 la habría dejado
  con 403.
- **Zonas eliminadas:** toda consulta nueva que liste `FacturacionZona` filtra `eliminadoEn: null`.
- **Clientes eliminados:** toda consulta nueva sobre `ClienteInternet` (directa o por relación) debe
  filtrar `isEliminado: false`, salvo reportes o bitácoras que los pidan a propósito.
- **Si el dueño tiene `start:dev` corriendo**, no ejecutes `npm run build` (borra `dist` y su
  servidor): compila con `npx tsc -p tsconfig.build.json --outDir <carpeta temporal>`.
- **Probar adaptadores Prisma:** ejecútalos contra la base local dentro de
  `PrismaTransaccional.ejecutar` y lanza un error al final para revertir.
- **App Android:** https://github.com/CardonaSantos/ANDROID-BASE, rama `checkpoint-android-studio`
  (la que compiló el dueño). Sirve para verificar rutas, roles, cuerpos y eventos de socket antes de
  retirar o cambiar algo. Clónala fuera del proyecto y trátala solo como lectura. Compara también
  sus esquemas zod (`features/*/api/*.contracts.api.ts`) con la respuesta: un campo que falte la
  rompe aunque la ruta no cambie.
- **Probar por HTTP sin arrancar la aplicación:** `Test.createTestingModule` con solo los módulos
  del paso más `RelojModule`, `TransaccionModule`, `ValidacionModule` y `ExcepcionesModule`,
  `overrideModule(GatewayModule)` con sockets falsos y un middleware que ponga `req.user`. No corren
  crons ni integraciones. Verifica antes que la base sea local.
- **El build no detecta dependencias de Nest rotas.** Tras mover o borrar módulos, resuelve `AppModule`
  con `Test.createTestingModule({ imports: [AppModule] }).compile()` desde un script temporal en una
  carpeta **sin `.env`**, con `DATABASE_URL` apuntando a `127.0.0.1` y secretos ficticios (`JWT_SECRET`,
  `MIKROTIK_SECRET_KEY`). Sin `init()`: no arrancan crons ni conexiones.
- **Hay DTO legacy que el pipe estricto rechaza.** Al tocar un módulo, pasa por `ValidacionGlobalPipe`
  el cuerpo que envía su cliente y deja un spec (ver `cliente-internet/dto`).
- **Movimientos de dinero:** primero `CLIENTE_COBRANZA.bloquear` dentro de la unidad de trabajo y
  después se lee la factura; así dos cobros no se pisan.
- **Antes de permitir decimales o cambiar un formato,** mira el tipo de cada columna que lo recibe
  (`Ruta.montoCobrado` es entero y truncaba centavos). La prueba contra la base local lo detectó.
- **Axios con `HttpService`:** toma los tipos de `Parameters<HttpService['request']>`; importarlos
  de `axios` mezcla dos definiciones y no compila.
- **Candado sin fila que bloquear** ("solo uno a la vez"): `$executeRaw` con
  `pg_advisory_xact_lock` dentro de la unidad de trabajo (ver `campania-prisma.repository.ts`).
- **"Solo si no tiene uso" necesita bloqueo:** una llave foránea no ve el borrado lógico. Quien
  asigna toma la fila `FOR SHARE` dentro de su unidad de trabajo y quien elimina `FOR UPDATE`
  antes de comprobar (ver `zona-facturacion`).
- **Fakes que devuelven copias**: un repositorio falso debe devolver `Entidad.hydrate(e.toPrimitives())`
  en cada lectura; si devuelve la misma instancia, los tests de concurrencia pasan en falso o fallan raro.
- Use cases se instancian con `new` y `RelojFijo`; sin `TestingModule`.
- Los archivos con tildes o comillas se escriben con la herramienta Write, no con heredocs de bash
  (fallan con "unexpected EOF"). En Windows no hay `python`: usa `node` para scripts auxiliares.
- `git reset` antes de `git add` puede des-preparar borrados (`git rm`): revisa `git status` antes de
  cada commit.
- Al mover archivos quedan carpetas vacías que el script de conformidad marca:
  `find src/modules/<m> -type d -empty -delete`.
- El script de conformidad marca como falso positivo un enum con el valor `'TECNICO'` (check 13); se
  acepta y se menciona en el commit.
- Pruebas HTTP con `TestingModule`: activa `app.getHttpAdapter().getInstance().set('query parser',
  'extended')` como `main.ts` (sin eso `ids[]=1` no se lee) y agrega `RolesGuard` a mano si
  sustituyes `AuthModule`.
- **Resolver `AppModule` sin `.env`:** guarda este script en una carpeta temporal y ejecútalo con la
  ruta del repo (`node resolver.js C:/ruta/del/repo`, con compilación hecha):
  ```js
  const path = require('path'); const raiz = process.argv[2];
  process.env.DATABASE_URL_CRM = 'postgresql://nadie:nada@127.0.0.1:1/ficticia';
  process.env.JWT_SECRET = 'ficticio-ficticio-ficticio-ficticio-123456';
  process.env.MIKROTIK_SECRET_KEY = Buffer.alloc(32, 1).toString('base64');
  const req = require('module').createRequire(path.join(raiz, 'package.json'));
  req('reflect-metadata');
  const M = require('module'); const resolver = M._resolveFilename;
  M._resolveFilename = function (id, ...r) {
    return resolver.call(this, id.startsWith('src/') ? path.join(raiz, 'dist', id) : id, ...r);
  };
  const { Test } = req('@nestjs/testing');
  const { AppModule } = require(path.join(raiz, 'dist/src/app.module'));
  Test.createTestingModule({ imports: [AppModule] }).compile()
    .then(() => { console.log('OK'); process.exit(0); })
    .catch((e) => { console.log('FALLA', e.message); process.exit(1); });
  ```
- En una prueba con `TestingModule`, sustituye con dobles todo efecto real (`overrideProvider` de
  avisos, mensajería, almacenamiento; `overrideModule` de sockets, auth y push), anota qué creas y
  bórralo al terminar comparando conteos antes y después.
- `node` en Git Bash no entiende rutas `/c/…`: usa `C:/…`.
- Los specs se corren con `npm test -- <ruta>`: `npx jest` directo falla con "Must use import to
  load ES Module" (falta `--experimental-vm-modules`).
- **Probar sockets sin instalar nada:** el servidor no tiene `socket.io-client`, pero Node 24 trae
  `WebSocket`. Levanta un `TestingModule` con `TiempoRealModule`, `RelojModule`, `JwtModule` global
  y un `SesionesService` falso, `app.listen(0)`, y habla Engine.IO v4: abrir
  `ws://…/socket.io/?EIO=4&transport=websocket`, al recibir `0{…}` enviar `40/ws,{"token":"…"}`;
  llega `40/ws,…` (conectó), `44/ws,{message,data}` (rechazo) o `42/ws,["evento",datos]`; responder
  `3` a cada `2`. No toca la base ni los crons.
- Para generar una migración: edita el esquema y usa `prisma migrate diff
  --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --script`
  contra la base local, revisa que solo agregue, y aplícala con `migrate deploy`.
- Entidades: validaciones que antes eran `Error` genérico daban 500; como `DomainError` `INVALIDO`
  dan 400. Es un cambio de contrato y se anota.
- Si un script de `scripts/` deja de compilar porque arma el módulo a mano, se borra (queda en git)
  y se documenta en el commit.

---

## 9. Prompt para el siguiente chat

Copia esto como primer mensaje de una sesión nueva de Claude Code en este proyecto:

```
Continuamos el refactor hexagonal de CRM NOVA. Haz `git fetch origin && git pull --ff-only` en
refactorizaciones-hexagonales y lee completos CLAUDE.md, docs/estandar-hexagonal-crm-nova.md y
docs/guia-fase-legacy-crm-nova.md (es el documento de traspaso). Mide la línea base (build y
lint:check). Dime en pocas líneas dónde estamos y qué queda, y espera a que yo elija el paso.
Cuando lo elija, preséntame su inventario (§4.1), los bugs, la propuesta y las preguntas.
No cambies código hasta que yo confirme.
```

Con el refactor de módulos terminado (30-nov-2026), agrega al prompt:

```
El refactor de módulos está terminado. Toca preparar el despliegue (§10 de la guía, con §10.5 y
§10.6) o lo transversal de §3.2; yo elijo. Si existe ../NOTAS-SEGURIDAD-CRM.md, léelo y recuérdame lo
pendiente. Nunca ejecutes un cron ni nada que envíe mensajes o toque routers.
```

---

## 10. Despliegue: lo pendiente antes de cargar a producción

Decisión del dueño (26-nov-2026): **nada va a `main`**, ni arreglos urgentes; todo se revisa al
final y se carga junto, con la interfaz nueva. `main` solo se toca con su autorización en ese
momento.

### 10.1 Orden

1. Leer las notas de seguridad del dueño (fuera del repositorio).
2. Interfaz y app Android listas (§10.4).
3. Respaldo de la base y prueba de restauración.
4. Variables de entorno (§10.3), Node 24, `npm ci`, `npx prisma generate`, `npm run build`.
5. `npx prisma migrate deploy` **antes** de arrancar esta versión. Después de arrancar, activar los
   contactos con `npm run contactos:migrar` desde una terminal (§10.7).
6. Revisar el comando de arranque: la compilación genera `dist/src/main.js`.
7. Arrancar, comprobar el log del guard y del pipe en modo estricto y que los crons se registran.
8. Todos los usuarios vuelven a iniciar sesión.

El detalle de la etapa auth está en §6 de `guia-post-auth-refactor-hexagonal-crm-nova.md`.

### 10.2 Migraciones pendientes (21)

Aplicadas solo en la base local. Todas aditivas, salvo el cambio de índice indicado.

| Migración | Qué hace |
|---|---|
| `20261123201951_auth_sesiones_refresh_intentos` | Tablas de sesiones, refresh e intentos de autenticación |
| `20261126180000_zona_facturacion_borrado_logico` | Dos columnas opcionales en `FacturacionZona` |
| `20261126200000_facturacion_pagos_eliminados` | Tabla `PagoEliminado` y dos columnas opcionales |
| `20261126220000_campanias_mensaje` | Tablas `CampaniaMensaje` y `EnvioCampaniaMensaje` |
| `20261126230000_ruta_cobro_borrado_logico` | Dos columnas en `Ruta` e índice en `PagoFacturaInternet.rutaId` |
| `20261127000000_servicio_borrado_logico` | Borrado lógico en planes y servicios adicionales |
| `20261127010000_municipio_nombre_por_departamento` | Nombre de municipio único por departamento (**`DROP INDEX`** autorizado solo para esto) e inserta 6 municipios |
| `20261127020000_sector_borrado_logico` | Borrado lógico en sectores |
| `20261128000000_ticket_soporte_cancelacion_comentarios` | Motivo de cancelación, borrado lógico de comentarios y etiquetas, imágenes de comentario e índices |
| `20261128010000_ticket_comentario_edicion` | Fecha de edición del comentario y borrado lógico de sus imágenes |
| `20261128020000_push_dispositivo_sesion` | Columna opcional `sesionId` (e índice) en `UsuarioPushDispositivo` |
| `20261129000000_usuario_borrado_logico` | Tres columnas opcionales en `Usuario` (borrado lógico y correo de antes) |
| `20261130000000_tareas_programadas_ejecucion` | Tabla `TareaProgramadaEjecucion` (registro y candado de tareas programadas) y sus dos enums |
| `20261130010000_foto_mensual_y_limpieza` | Tabla `FotoMensualCartera` (foto de la cartera al cerrar cada mes) e índice por fecha en `IntentoAutenticacion` para la limpieza |
| `20261130020000_comunicacion_cliente` | Tabla `ComunicacionCliente` (cola de comunicaciones automáticas a clientes) y sus dos enums |
| `20261130030000_modo_corte_y_exclusion` | Enum `ModoCorteZona`; cinco columnas de corte en `FacturacionZona` (todas las zonas quedan en `DESACTIVADO`); cuatro de exclusión del corte en `ClienteInternet`; dos valores nuevos en `TipoCambioEstadoCliente` (`ADD VALUE`, requiere PostgreSQL 12 o más) |
| `20261130040000_modo_corte_desde` | Columna opcional `FacturacionZona.modoCorteDesde` (desde cuándo la zona está en su modo de corte) |
| `20261130050000_cobranza_casos_y_lotes` | Tablas `CasoMora`, `LoteCorte`, `RenglonCorte` y `LoteCorteEvento` con sus 8 enums; tres índices únicos parciales (un caso abierto por cliente, un lote de la jornada por zona y día, un renglón activo por caso) y las llaves de `ComunicacionCliente.casoMoraId` y `renglonCorteId` (columnas vacías hasta ahora) |
| `20261201010000_cliente_contactos` | Tabla `ClienteContacto` y su enum |
| `20261229000000_pppoe_cambio_perfil` | Valor nuevo en el enum de operaciones PPPoE para el cambio de plan |
| `20261230000000_cliente_contacto_principal` | Columna `ClienteContacto.esPrincipal`, índice único parcial (un principal por cliente) y valores `TITULAR` y `REFERENCIA` |

`prisma/departamentos-municipios.sql` es solo para instalaciones nuevas.

### 10.3 Variables de entorno (solo nombres)

| Variable | Nota |
|---|---|
| `META_APP_SECRET` | **Nueva y obligatoria**: sin ella el webhook de WhatsApp deja de recibir |
| `TAREAS_PROGRAMADAS_ACTIVAS` | **Nueva y obligatoria en producción: `true`**. Sin ella no corre ninguna tarea programada: **no se factura**, no salen recordatorios, no se calcula la mora de créditos ni se cierran recorridos. Al arrancar apagada, el log lo avisa. En local se deja sin poner |
| `MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO` | **Nueva.** Solo `true` la enciende. Apagada, las comunicaciones automáticas (cola de la jornada: hoy nadie encola; luego avisos de mora, suspensión y, con `ciclo-facturacion`, facturas y recordatorios) se registran pero **no salen**; el log lo avisa al arrancar. Se enciende en producción cuando el negocio lo decida (guía de cobranza §10.1). En local se deja sin poner |
| `MY_SECRET_TOKEN_KEY_CRM`, `INTERNAL_SECRET`, `WHATSAPP_VERIFY_TOKEN` | Ya existían; obligatorias. El bot y el broadcast deben enviar `x-internal-secret` |
| `AUTH_GUARD_MODO`, `VALIDACION_MODO` | Opcionales; sin ellas, estricto. `observacion` es la salida de emergencia |
| `SWAGGER_HABILITADO` | Opcional; sin ella `/docs` está apagado |
| `EXPONER_DETALLE_ERRORES` | Nunca `true` en producción |
| `COBRANZA_CORTE_ACTIVO` | **Nueva.** Solo `true` deja que los lotes aprobados corten en los routers; sin ella los lotes se arman pero ningún router se toca. Se enciende cuando el negocio lo decida. En local se deja sin poner |
| `AVISO_MORA_PLANTILLA`, `SUSPENSION_SERVICIO_PLANTILLA`, `REACTIVACION_SERVICIO_PLANTILLA` | **Nuevas.** Nombres de las plantillas de Meta del aviso de mora, la suspensión y la reactivación (la de reactivación lleva una sola variable: el nombre del cliente). En las de mora y suspensión el monto llega sin la `Q`: la escribe la plantilla. Sin una de ellas, esa comunicación no se registra y el log lo avisa |
| `TWILIO_*`, `OPENAI_API_KEY`, `FIREWORKS_*`, `LISTA_INTERNET_OK`, `SUSPENDED_LIST`, `WHATSAPP_API_BASE_URL`, `TICKET_CONFORMIDAD_LINK_TTL_MINUTES` | Ya no se leen |

El resto (WhatsApp, Meta, almacenamiento, Firebase, MikroTik, plantillas) no cambió.

### 10.4 Clientes que dejan de funcionar

| Cliente | Qué se rompe |
|---|---|
| React actual | Sesión con refresh, bodies estrictos, errores nuevos, y las pantallas de clientes, zonas, facturas y pagos, mensajería, rutas de cobro, planes y servicios, sectores y ubicación, tickets, contratos (alta, plantillas y documento), panel principal, usuarios y perfil (`/user/*` y `/auth/regist-user` ya no existen). Todos los eventos en vivo (cambiaron de nombre) |
| App Android | Refresh de sesión, cobros en ruta y comprobante, todas las pantallas de tickets (incluidas las dos rutas que estaban en `dashboard` y la firma del cliente) los eventos en vivo (nombres nuevos y reconexión tras `TOKEN_EXPIRADO`) y el push (rutas `PUT`/`DELETE /push-dispositivos/:instalacionId` y datos en español) |
| Angular | Es la interfaz nueva: se construye con `cambios-contrato-ui.md` y `eventos-tiempo-real.md` |
| Bot y Banrural | El bot envía solo `titulo` y `descripcion` con su secreto al crear tickets, y debe pasar a `POST /mensajeria-cliente/bot/mensajes` para avisar mensajes. Banrural nunca se implementó y se retiró |

### 10.5 Sin probar (probar antes o justo después)

- Envíos reales: una campaña y un ticket a un número propio; push.
- Eventos en vivo con un cliente real (React o Android) y detrás del proxy de Railway: solo se
  probó el protocolo de Socket.IO en local, sin base de datos.
- Subida real de imágenes al almacenamiento (comentarios de tickets).
- Rutas de los pasos 4 a 7 por HTTP; cambio de precio de un plan con contraseña; instalación por
  HTTP; reporte de cobranza (posible 400, §6.2).
- Listas con volumen real (más de 5,400 tickets).
- La jornada completa con `ciclo-facturacion` y `cobranza` sobre el registro real de tareas (solo se
  probaron las etapas con una jornada simulada y la generación de 26 facturas en una transacción
  revertida) y el despacho real de la cola.

### 10.6 Datos de producción por revisar

- Clientes activos sin plan (no se facturan) y accesos PPPoE con un plan distinto al del cliente.
- Clientes que dejaron de facturarse por el error de estados ya corregido (§6.1).
- Clientes con sector de otro municipio, sectores sin nombre y coordenadas fuera de Guatemala.
- Zonas con generación en los días 29 a 31: hasta ahora `main` las salta en los meses cortos; con esta
  versión generan el último día. Revisar si a alguna le falta la factura de un mes corto.
- **Primera jornada tras el despliegue:** las zonas que ya pasaron su día de generación y aún no llegan
  a su día de pago se ponen al día: generan la factura del periodo a quien no la tenga (por ejemplo,
  clientes dados de alta después de ese día), sin aviso. Revisar antes qué zonas están en esa ventana.
- Zonas con el recordatorio 1 o 2 **antes** del día de generación: hasta ahora no encontraban factura y
  no avisaban; ahora recuerdan la factura pendiente más reciente (la del mes anterior). Revisar sus días
  e interruptores.
- Los avisos de factura, recordatorios y día de pago pasan a la cola: con
  `MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO` apagado **no sale ninguno** (hoy `main` sí los envía).
- Que exista una sola empresa: la API anterior permitía crear más.
- Usuarios que no pueden iniciar sesión porque se crearon con `/auth/regist-user` (contraseña
  codificada dos veces): ponerles una nueva.
- Antes de confiar en las gráficas de historia: revisar si hay facturas o pagos cargados en bloque (en
  la copia local casi todos los pagos se registraron un mismo día y salen como cobrados ese mes).

---

### 10.7 Activación de los contactos (una vez, con respaldo hecho)

`npm run contactos:migrar` copia el teléfono de cada ficha como número principal (recibe mensajes) y
la referencia como contacto (no los recibe). Muestra el plan y los formatos que conviene revisar (sin
datos personales) y **no escribe nada** hasta que se teclea `MIGRAR`; sin terminal solo simula. No
cambia las columnas de la ficha y se puede repetir: quien ya tiene principal no se toca. Antes de
ejecutarla, la mensajería usa el teléfono de la ficha, como hoy. Ensayarla primero sobre una copia
reciente de producción. Si se vuelve a la versión anterior y se editan teléfonos allí, al regresar la
script lista los clientes cuya ficha ya no coincide con su principal.

---

## 11. Cómo trabaja el dueño (acuerdos de trabajo)

- Escribe en español y espera respuestas en español, cortas y claras.
- Un paso a la vez: inventario, fallos, propuesta y **preguntas numeradas con una recomendación**;
  contesta por número. Se codifica cuando dice que se empiece.
- Lo que se decida sin preguntar se le cuenta en el informe final, junto con lo que no se probó.
- Si una cifra sale de la copia local, dilo: es pequeña y no representa a producción.
- El servidor manda en el contrato: puede romper el React y la app Android (los ajusta después).
  No se modifican los repositorios del front ni de la app; solo se leen para saber qué usan.
- Todo listado responde `{ data, meta }`; si una pantalla necesita otra cosa (contadores,
  bandejas), va en una ruta aparte.
- Funciones nuevas: solo las que pida (como en tickets).
- Facturación y cobranza no cambian `estadoCliente`. La contraseña PPPoE es una convención suya:
  no se cambia su formato.
- `credito`, `mikro-tik` y los reportes no se refactorizan (27-nov-2026); los crons de facturación
  van de último.

---

## 12. Entorno local

- Windows, PowerShell y Git Bash. Node 24.
- Repositorios junto a este, en la misma carpeta `CRM`: `POS-UI` (React; `VITE_CRM_API_URL` es
  este servidor, `VITE_API_URL` es otro) y `CRM-UI-ANGULAR`. La app Android está en su repositorio
  (§8). Los clones locales pueden estar atrasados.
- **Nunca leas el contenido de `.env`** (ni `cat`, `grep` o `sed`). Los nombres de variables se
  sacan del código.
- La base de `DATABASE_URL_CRM` local es una copia pequeña y desechable de producción: el dueño
  autoriza usarla libremente. **Antes de escribir o migrar comprueba desde código que el host es
  `localhost`.** Nunca `migrate dev`, `migrate reset` ni `db push`.
- Los routers de esa base son **reales**: ninguna operación PPPoE o SSH. Mensajes, push y subidas
  de archivos también son reales: sustitúyelos por dobles.
- No dejes la aplicación corriendo: hay crons reales a las 01:00 y 10:00 de Guatemala y cada dos
  horas. Git Bash informa la hora en UTC. Al detenerla, comprueba que no queden procesos `node`.

---

## 13. La interfaz Angular (revisada el 30-nov-2026)

Repositorio `CRM-UI-ANGULAR`, junto a este (revisado en `c5db9d1`, solo lectura y sin correr su
build ni sus pruebas). Su fuente de decisiones es su propia guía de migración: ahí mandan la
estructura, el kit y las fases. Este servidor manda en el contrato.

### 13.1 Qué tiene

- Monorepo Nx con Angular 22, Tailwind y spartan; kit propio (`@nova/app`) con catálogo en `/_design`
  (no se comprobó que esté completo).
- Sesión, guards, permisos y menú por rol (copiados del React), interceptores y tema.
- Pantallas funcionales: **inicio de sesión** y catálogo de diseño. Todo lo demás es "pendiente".
- En desarrollo corre en `localhost:4200` y llega a la API por un proxy (`/api` → `localhost:3000`),
  así que las peticiones HTTP no dependían de CORS. El origen se agregó para llamadas directas y
  sockets (`comun #13`).

### 13.2 Qué encaja y qué le falta contra este servidor

| Tema | Estado |
|---|---|
| `POST /auth/login-user` | Compatible: cuerpo y datos del token coinciden (leído en el código, sin probar por HTTP) |
| Renovar la sesión (`POST /auth/refresh`) | **Falta**: solo guarda `access_token`, así que a los 20 minutos saca al usuario |
| Cerrar sesión | Solo borra el token local: falta `POST /auth/logout` |
| Errores | Muestra `message`; no usa `codigo` ni `campos` (contrato §7.5 del estándar) |
| Operaciones con contraseña (`POST /auth/reautenticar`) | Falta |
| Tiempo real | Falta (`docs/eventos-tiempo-real.md`) |
| Menú | Incluye entradas heredadas del React sin servidor detrás (OLT) |
| Permisos | Son del lado de la interfaz y no se compararon con los `@Roles` del servidor (H2, después) |
| Producción | Falta decidir la URL del backend (su guía, decisiones abiertas) |

### 13.3 Orden propuesto (el dueño confirma)

1. **Sesión completa:** refresh, logout, errores con `codigo` y `campos`, y pedir la contraseña en las
   operaciones sensibles. Todo lo demás depende de esto.
2. **Catálogos** (su fase 2): sectores, planes y servicios, zonas de facturación, etiquetas de
   tickets, empresa, usuarios y perfil.
3. **Clientes:** lista, perfil, alta y edición. Con PPPoE el campo de estado va bloqueado (§3.1).
4. En adelante, las fases de su guía: operación, cobranza, red y comunicación.

Cada pantalla se construye con las filas de `docs/cambios-contrato-ui.md`, no copiando las llamadas
del React. En local: base con números y routers reales; sin tareas programadas ni envío automático,
y nada que envíe mensajes o toque routers sin sustitutos.
