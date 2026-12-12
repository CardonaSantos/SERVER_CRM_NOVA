# Instalación nueva y seeds

Tres seeds, todos con el `.env` de la instancia (el mismo que usa su servidor):

| Comando | Qué hace |
|---|---|
| `npm run seed:inicial` | ubicaciones, empresa y super administrador. Repetible: lo que existe no se toca |
| `npm run seed:reset` | **borra todos los datos** y deja solo lo del inicial. Pide confirmación |
| `npm run seed:demo` | un mes de trabajo de demostración, sobre una base sin clientes |

## Base nueva

```bash
npx prisma migrate deploy   # crea las tablas
npm run seed:inicial
npm run seed:demo           # opcional: instancia de demostración
```

## Seed inicial (`prisma/seed/inicial.ts`)

| Qué | Valor por defecto | Variable |
|---|---|---|
| Empresa | `TuEmpresa` (si ya hay una, se usa esa) | `SEED_EMPRESA_NOMBRE` |
| Super administrador | `Administrador` | `SEED_ADMIN_NOMBRE` |
| Correo | `admin@novasistemas.net` | `SEED_ADMIN_CORREO` |
| Contraseña temporal | `Temporal.01` | `SEED_ADMIN_CONTRASENA` |
| Ubicaciones | 22 departamentos y 338 municipios (`prisma/departamentos-municipios.sql`) | — |

El super administrador tiene todos los permisos. **Cambiar la contraseña al primer ingreso.**
Dirección, teléfono, NIT y logos se completan en la pantalla Empresa.

## Reset (`prisma/seed/reset.ts`)

Vacía todas las tablas (menos el registro de migraciones) y corre el inicial. Candados:

```bash
SEED_CONFIRMAR_RESET=<nombre de la base> npm run seed:reset
# si la base tiene más de 200 clientes, además:
SEED_CONFIRMAR_CLIENTES=<cantidad exacta> ...
```

Sin el nombre exacto de la base no borra nada. Revisar `DATABASE_URL_CRM` antes de correrlo.

## Demo (`prisma/seed/demo/`)

Las fechas salen del día en que se corre: siempre muestra «el último mes». El aleatorio tiene semilla fija,
así que cada instancia queda igual.

| Bloque | Contenido |
|---|---|
| Usuarios | uno por rol: admin, coordinador, 2 de oficina, 3 técnicos, cobrador y tienda. Correo `nombre.apellido@tuempresa.demo`, contraseña `Demo.2026` (`SEED_DEMO_CONTRASENA`) |
| Catálogos | 3 zonas (ciclos del 5, 15 y 25), 5 planes, 7 sectores en Huehuetenango, Chiantla y Malacatancito, etiquetas, soluciones y servicios adicionales |
| Red | 2 MikroTik **ficticios** (10.255.0.x) con contraseña cifrada y perfiles PPPoE homologados por plan |
| Clientes | 61 con IP, ubicación, contactos y cuenta PPPoE (secreto cifrado: «revelar» funciona). Al día, pendientes, atrasados, morosos, uno excluido del corte por convenio, cortados, uno reactivado, en instalación y uno desinstalado |
| Facturación | hasta 6 meses de facturas por cliente, con pagos en efectivo, depósito y ruta |
| Operación | instalaciones completadas, en curso, programada y reprogramada; una desinstalación completada y otra esperando autorización |
| PPPoE | operaciones con pasos y auditoría: altas, cortes (uno falló y salió en el reintento), reactivación y baja; cuentas viejas adoptadas |
| Tickets | 45 en el mes, en todas las bandejas, con historial, comentarios, tiempo trabajado, solución, boletas y metas por técnico |
| Cobranza | un corte real ejecutado hace 18 días (4 suspendidos, uno pagó y se reactivó), casos de mora y listas simuladas recientes |
| Rutas de cobro | una cerrada la semana pasada y la de hoy en curso |
| Otros | 12 meses de foto de cartera (dashboard), notificaciones, asistencia de técnicos (lunes a sábado) y su ubicación de hoy en horario de trabajo, 3 créditos de tienda |

**Seguridad del demo**

- Solo se carga en una base sin clientes: antes `npm run seed:reset`.
- Las zonas quedan en `SOLO_LISTA` y sin recordatorios: la tarea diaria arma listas simuladas, no avisa ni corta.
- Los teléfonos son inventados: dejar `MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO` apagado en la instancia demo.
- Los routers no existen: suspender, reactivar o provisionar desde la UI falla con 502.
- Sin imágenes: el demo no sube archivos al almacenamiento.
- No usarlo en una base de producción con clientes reales.
