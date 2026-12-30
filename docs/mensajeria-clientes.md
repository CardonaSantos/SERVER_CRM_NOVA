# CRM NOVA (servidor) — Mensajes a clientes: destinatarios e interruptores

> Revisado en el código el **30-dic-2026** (`refactorizaciones-hexagonales`). Si cambia una regla de
> envío o un interruptor, se actualiza aquí en el mismo commit.
>
> Pendiente, **para el final**: registrar el aviso de ticket en «Comunicaciones» (§5). No se ha
> creado ninguna migración para ello.

## 1. A qué números se escribe

El teléfono vive en `ClienteContacto`. Recibe mensajes **cada contacto con el interruptor
«Recibe mensajes»** (`whatsapp`), sea o no el principal. La regla está en
`src/common/hexagonal/telefonos-cliente.ts` (`telefonosQueReciben`).

- Un cliente **sin principal marcado** (datos sin pasar a contactos, guía §10.7) recibe además en el
  teléfono de la ficha. La referencia de la ficha no recibe.
- Antes de enviar, los números se normalizan (8 dígitos = prefijo 502), se quitan los repetidos y
  los que no pueden ser un número de WhatsApp.
- El interruptor del cliente (`whatsappActivo`) apaga **todos** sus números. Hoy ninguna ruta ni
  pantalla lo cambia: todos lo tienen encendido salvo cambios hechos directo en la base.
- Cada número es un mensaje, y Meta cobra cada uno.

## 2. Caminos de envío

Solo hay una salida hacia Meta (`ProveedorMensajesMetaAdapter`).

| Camino | Qué envía | Cuándo | Deja registro |
|---|---|---|---|
| Campañas (`CrearCampaniaUseCase`) | La plantilla que elige la oficina | Al pulsar enviar | Una fila por número (`EnvioCampaniaMensaje`). Un número repetido entre clientes recibe una sola vez |
| Cola (`ComunicacionCliente`) | Factura, recordatorios, día de pago, mora, suspensión, reactivación | Jornada de 10:00 a 18:00 de Guatemala; la reactivación, al momento | Una fila por aviso, con los números usados |
| Aviso de ticket (`TicketAvisosNotificacionAdapter`) | Plantilla `TICKET_PLANTILLA_SID` | **Solo al crear** el ticket, al momento | **No** (§5) |

En la cola basta con que un número acepte para dar el aviso por enviado. Si WhatsApp deja de estar
disponible entre dos números del mismo cliente, el segundo no se reintenta.

### Aviso de ticket

- A los números del cliente que reciben mensajes (§1). Nada si está eliminado o tiene el interruptor
  del cliente apagado (desde `ticket-soporte #8`).
- Además, al «número extra» escrito al crear el ticket, aunque no sea un contacto. Un ticket sin
  cliente solo avisa a ese número.
- **No** obedece `MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO`: crear un ticket con cliente en un entorno con
  credenciales de WhatsApp **envía un mensaje real**.
- Si falla, solo queda una advertencia en el log. No se reintenta.

## 3. Interruptores de los avisos automáticos

Para que un aviso salga deben estar encendidos todos los que le apliquen.

| Dónde | Interruptor | Apagado |
|---|---|---|
| Entorno | `TAREAS_PROGRAMADAS_ACTIVAS` | No corre la jornada: no se factura ni se avisa |
| Entorno | `MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO` | La cola registra pero no envía |
| Entorno | `GENERACION_FACTURA_PLANTILLA`, `RECORDATORIO_FACTURA_PLANTILLA`, `RECORDATORIO_DIA_PAGO_1_PLANTILLA`, `AVISO_MORA_PLANTILLA`, `SUSPENSION_SERVICIO_PLANTILLA`, `REACTIVACION_SERVICIO_PLANTILLA` | Ese aviso no sale |
| Entorno | `COBRANZA_CORTE_ACTIVO` | No se toca ningún router, así que no hay aviso de suspensión |
| Zona | `enviarRecordatorio` («Enviar avisos») | Ni factura, ni recordatorios, ni día de pago. No afecta a mora ni suspensión |
| Zona | `enviarRecordatorioGeneracion`, `enviarRecordatorio1`, `enviarRecordatorio2`, `enviarAvisoPago` | Solo ese aviso |
| Zona | `modoCorte` | `DESACTIVADO` y `SOLO_LISTA` no avisan mora ni cortan |
| Cliente | `enviarRecordatorio` («Enviar avisos automáticos») | Ningún aviso de la cola **salvo el de mora**. No afecta a campañas ni tickets |
| Cliente | Excluido del corte | Sin caso de mora: ni aviso de mora ni suspensión |
| Cliente | `whatsappActivo` | Nada: ni cola, ni campañas, ni ticket |
| Contacto | `whatsapp` («Recibe mensajes») | Ese número no recibe |

Las columnas `FacturacionZona.whatsapp` y `enviarSiTieneFacturasVencidas` no se leen.

**Apagar los mensajes no evita el corte.** Si ningún número recibe, el aviso de mora queda como no
entregable, los días de gracia corren igual y el renglón se marca «sin aviso»; en modo `AUTOMATICO`
se corta. Para que no se corte hay que excluir al cliente.

## 4. Probar en local sin escribir a nadie

Los números de la base local pueden ser de personas reales.

- No crear tickets con cliente ni con número extra.
- No pulsar enviar en campañas.
- Dejar sin poner `TAREAS_PROGRAMADAS_ACTIVAS` y `MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO`.
- En pruebas, usar `ProveedorMensajesFake`.

## 5. Pendiente: registrar el aviso de ticket (para el final)

Decisión del dueño (30-dic-2026): se hace **de último**, después de revisarlo bien. **No crear la
migración antes de contestar las preguntas.**

**Qué se busca:** que el aviso de ticket salga por la cola y se vea en «Comunicaciones» de la ficha,
con sus números, estado y error.

**Migración (aditiva):**

- `ALTER TYPE "TipoComunicacionCliente" ADD VALUE 'TICKET_CREADO'` (PostgreSQL 12 o más).
- Opcional: columna `ComunicacionCliente.ticketId` (`Int?`) con su índice, para llegar al ticket
  desde el historial. La clave `TICKET_CREADO:ticket-<id>` ya evita repetirlo.

**Código que cambia:** el enum `TipoComunicacion`, la regla `respetaPreferenciaRecordatorios`, el
adaptador de avisos de ticket (encolar y `enviarAhora`), y en Angular `TIPOS_COMUNICACION` y su
etiqueta (`libs/features/clientes`). Se anota en `cambios-contrato-ui.md`.

**Preguntas abiertas:**

| # | Pregunta | Por qué importa | Recomendación |
|---|---|---|---|
| 1 | ¿Obedece `MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO`? | La cola no envía con él apagado, y en producción arranca apagado: se dejarían de avisar los tickets, que hoy sí avisan | Que no dependa de él, como hoy |
| 2 | ¿Lo apaga «Enviar avisos automáticos» del cliente? | La cola omite todo menos la mora | No: es respuesta a algo que el cliente pidió |
| 3 | ¿Y el número extra, o un ticket sin cliente? | La cola necesita un cliente y toma sus contactos | Dejarlos como envío directo, sin registro |
| 4 | ¿Se reintenta si falla? | La cola reintenta solo entre 10:00 y 18:00: un aviso de la noche llegaría al día siguiente | Sí, con la cola tal como está |
