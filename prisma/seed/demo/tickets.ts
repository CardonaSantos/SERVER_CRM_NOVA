import { Contexto, DIA_MS, sumarMinutos, UsuarioDemo } from './base';
import { Catalogos } from './catalogos';
import { ClienteSembrado } from './clientes';
import {
  COMENTARIOS_OFICINA,
  MOTIVOS_CANCELACION,
  PLANTILLAS_TICKET,
} from './datos';

const TOTAL_TICKETS = 45;
const FIRMA_BOT = '     ~ Creado por Botsito';

type Estado =
  | 'ABIERTA'
  | 'EN_PROCESO'
  | 'PENDIENTE_REVISION'
  | 'RESUELTA'
  | 'CANCELADA';

export interface TicketSembrado {
  id: number;
  titulo: string;
  estado: Estado;
  tecnico: UsuarioDemo;
  creado: Date;
}

function estadoPorEdad(ctx: Contexto, dias: number): Estado {
  const r = ctx.azar.siguiente();
  if (dias > 7) return r < 0.92 ? 'RESUELTA' : 'CANCELADA';
  if (dias > 3)
    return r < 0.45
      ? 'RESUELTA'
      : r < 0.7
        ? 'PENDIENTE_REVISION'
        : 'EN_PROCESO';
  return r < 0.55 ? 'ABIERTA' : r < 0.9 ? 'EN_PROCESO' : 'RESUELTA';
}

export async function sembrarTickets(
  ctx: Contexto,
  cat: Catalogos,
  clientes: ClienteSembrado[],
): Promise<TicketSembrado[]> {
  const { prisma, empresaId, t, azar } = ctx;
  const conServicio = clientes.filter((c) =>
    [
      'AL_DIA',
      'NUEVO',
      'PAGA_HOY_RUTA',
      'REACTIVADO',
      'PENDIENTE',
      'ATRASADO',
      'MOROSO',
      'EXCLUIDO',
    ].includes(c.perfil),
  );
  const salida: TicketSembrado[] = [];
  let fijados = 0;
  let boletas = 0;

  // Más tickets recientes que viejos: la bandeja activa se ve con trabajo.
  const dias = Array.from(
    { length: TOTAL_TICKETS },
    () => -Math.floor(Math.pow(azar.siguiente(), 1.9) * 30),
  ).sort((a, b) => a - b);

  for (const dia of dias) {
    let creado = t.dia(dia, azar.entero(7, 17), azar.entero(0, 59));
    if (t.esFinDeSemana(creado) && azar.probabilidad(0.6))
      creado = sumarMinutos(creado, -DIA_MS / 60_000);
    creado = t.pasado(creado);
    const edad = (t.ahora.getTime() - creado.getTime()) / DIA_MS;
    const estado = estadoPorEdad(ctx, edad);
    const p = azar.elegir(PLANTILLAS_TICKET);
    const cliente = azar.elegir(conServicio);
    const r = azar.siguiente();
    const creador: UsuarioDemo | null =
      r < 0.7 ? azar.elegir(ctx.oficina) : r < 0.85 ? ctx.coordinador : null;
    const [tecnico, apoyo] = azar.barajar(ctx.tecnicos);
    const conApoyo = azar.probabilidad(0.2);
    const prioridad =
      p.prioridad === 'ALTA' && azar.probabilidad(0.25)
        ? 'URGENTE'
        : p.prioridad;

    // Línea de tiempo, siempre hacia adelante y nunca en el futuro.
    let cursor = creado;
    const despues = (min: number, max: number): Date => {
      cursor = t.pasado(
        new Date(
          Math.max(
            sumarMinutos(cursor, azar.entero(min, max)).getTime(),
            cursor.getTime() + 60_000,
          ),
        ),
      );
      return cursor;
    };
    const asignado = estado !== 'ABIERTA' || azar.probabilidad(0.6);
    const fAsignacion = asignado ? despues(5, 60) : null;
    const atendido = ['EN_PROCESO', 'PENDIENTE_REVISION', 'RESUELTA'].includes(
      estado,
    );
    const fInicio = atendido ? despues(30, 240) : null;
    const fRevision =
      estado === 'PENDIENTE_REVISION' ||
      (estado === 'RESUELTA' && azar.probabilidad(0.5))
        ? despues(40, 160)
        : null;
    const fCierre =
      estado === 'RESUELTA'
        ? despues(fRevision ? 15 : 40, fRevision ? 300 : 180)
        : null;
    const fCancelado = estado === 'CANCELADA' ? despues(60, 600) : null;

    const ticket = await prisma.ticketSoporte.create({
      data: {
        empresaId,
        clienteId: cliente.id,
        tecnicoId: asignado ? tecnico.id : null,
        creadoPorId: creador?.id ?? null,
        estado,
        prioridad,
        titulo: p.titulo,
        descripcion: creador ? p.descripcion : `${p.descripcion}${FIRMA_BOT}`,
        fechaApertura: creado,
        creadoEn: creado,
        fechaAsignacion: fAsignacion,
        fechaInicioAtencion: fInicio,
        fechaResolucionTecnico: fRevision ?? fCierre,
        fechaCierre: fCierre,
        canceladoEn: fCancelado,
        canceladoPorId: fCancelado ? (creador ?? ctx.oficina[0]).id : null,
        motivoCancelacion: fCancelado ? azar.elegir(MOTIVOS_CANCELACION) : null,
        fijado:
          (estado === 'ABIERTA' || estado === 'EN_PROCESO') &&
          prioridad !== 'BAJA' &&
          fijados < 2 &&
          azar.probabilidad(0.4),
        etiquetas: { create: [{ etiquetaId: cat.etiquetas.get(p.etiqueta)! }] },
        ...(conApoyo &&
          asignado && { asignaciones: { create: [{ tecnicoId: apoyo.id }] } }),
      },
    });
    if (ticket.fijado) fijados++;

    const historial: {
      tipo: string;
      descripcion: string | null;
      usuario: UsuarioDemo | null;
      en: Date;
    }[] = [
      {
        tipo: 'CREADO',
        descripcion: creador ? null : 'Ticket creado por el bot',
        usuario: creador,
        en: creado,
      },
    ];
    if (fAsignacion)
      historial.push({
        tipo: 'ASIGNACION_CAMBIADA',
        descripcion: `Asignado a ${tecnico.nombre}${conApoyo ? ` con apoyo de ${apoyo.nombre}` : ''}`,
        usuario: ctx.coordinador,
        en: fAsignacion,
      });
    if (fInicio)
      historial.push({
        tipo: 'ESTADO_CAMBIADO',
        descripcion: 'Atención iniciada',
        usuario: tecnico,
        en: fInicio,
      });
    if (fRevision)
      historial.push({
        tipo: 'ESTADO_CAMBIADO',
        descripcion: 'Enviado a revisión',
        usuario: tecnico,
        en: fRevision,
      });
    if (fCierre)
      historial.push({
        tipo: 'ESTADO_CAMBIADO',
        descripcion: 'Ticket resuelto',
        usuario: fRevision ? ctx.coordinador : tecnico,
        en: fCierre,
      });
    if (fCancelado)
      historial.push({
        tipo: 'CANCELADO',
        descripcion: 'Ticket cancelado',
        usuario: creador ?? ctx.oficina[0],
        en: fCancelado,
      });
    await prisma.ticketSoporteHistorial.createMany({
      data: historial.map((h) => ({
        ticketId: ticket.id,
        usuarioId: h.usuario?.id ?? null,
        usuarioNombre: h.usuario?.nombre ?? 'Bot',
        tipo: h.tipo as never,
        descripcion: h.descripcion,
        creadoEn: h.en,
      })),
    });

    // Comentarios: avances del técnico y alguna llamada del cliente a oficina.
    const comentarios: { usuario: UsuarioDemo; texto: string; en: Date }[] = [];
    if (fInicio) {
      const limite = (fRevision ?? fCierre ?? t.ahora).getTime();
      for (const texto of p.avances) {
        const en = new Date(
          fInicio.getTime() +
            azar.siguiente() * Math.max(limite - fInicio.getTime(), 60_000),
        );
        comentarios.push({ usuario: tecnico, texto, en: t.pasado(en) });
      }
    }
    if (azar.probabilidad(0.3)) {
      const fin = (fInicio ?? fCancelado ?? t.ahora).getTime();
      comentarios.push({
        usuario: azar.elegir(ctx.oficina),
        texto: azar.elegir(COMENTARIOS_OFICINA),
        en: t.pasado(
          new Date(
            creado.getTime() +
              azar.siguiente() * Math.max(fin - creado.getTime(), 60_000),
          ),
        ),
      });
    }
    for (const c of comentarios) {
      await prisma.seguimientoTicket.create({
        data: {
          ticketId: ticket.id,
          usuarioId: c.usuario.id,
          descripcion: c.texto,
          fechaRegistro: c.en,
          creadoEn: c.en,
        },
      });
    }

    if (fInicio) {
      const fin = fRevision ?? fCierre;
      await prisma.ticketTimeLog.create({
        data: {
          ticketId: ticket.id,
          tecnicoId: tecnico.id,
          inicio: fInicio,
          fin,
          duracionMinutos: fin
            ? Math.round((fin.getTime() - fInicio.getTime()) / 60_000)
            : null,
        },
      });
    }
    if (fCierre) {
      await prisma.ticketResumen.create({
        data: {
          ticketId: ticket.id,
          solucionId: cat.soluciones.get(p.solucion),
          resueltoComo: p.resueltoComo,
          tiempoTotalMinutos: Math.round(
            (fCierre.getTime() - creado.getTime()) / 60_000,
          ),
          tiempoTecnicoMinutos: fInicio
            ? Math.round(
                ((fRevision ?? fCierre).getTime() - fInicio.getTime()) / 60_000,
              )
            : null,
        },
      });
      if (boletas < 4 && azar.probabilidad(0.3)) {
        await prisma.boletaSoporte.create({
          data: {
            ticketId: ticket.id,
            conforme: true,
            firmadoPor: cliente.nombre,
            fechaFirma: fCierre,
            generadoPorId: tecnico.id,
            observaciones: 'Cliente conforme con el trabajo realizado.',
          },
        });
        boletas++;
      }
    }
    salida.push({ id: ticket.id, titulo: p.titulo, estado, tecnico, creado });
  }

  // Metas de los técnicos: el mes pasado cumplida, este mes en curso.
  const inicioMes = t.diaDeMes(t.mes(0).anio, t.mes(0).mes, 1);
  const anterior = t.mes(-1);
  for (const tec of ctx.tecnicos) {
    const resueltos = salida.filter(
      (x) =>
        x.tecnico.id === tec.id &&
        x.estado === 'RESUELTA' &&
        x.creado >= inicioMes,
    ).length;
    await prisma.metaTecnicoTicket.createMany({
      data: [
        {
          tecnicoId: tec.id,
          titulo: 'Meta del mes anterior',
          fechaInicio: t.diaDeMes(anterior.anio, anterior.mes, 1),
          fechaFin: t.diaDeMes(anterior.anio, anterior.mes, 31),
          metaTickets: 12,
          ticketsResueltos: 13,
          cumplida: true,
          fechaCumplida: t.diaDeMes(anterior.anio, anterior.mes, 27, 15),
          estado: 'FINALIZADO',
        },
        {
          tecnicoId: tec.id,
          titulo: 'Meta del mes',
          fechaInicio: inicioMes,
          fechaFin: t.diaDeMes(t.mes(0).anio, t.mes(0).mes, 31),
          metaTickets: 15,
          ticketsResueltos: resueltos,
          estado: 'ABIERTO',
        },
      ],
    });
  }

  const porEstado = salida.reduce<Record<string, number>>(
    (m, x) => ({ ...m, [x.estado]: (m[x.estado] ?? 0) + 1 }),
    {},
  );
  console.log(
    `  Tickets: ${salida.length} (${Object.entries(porEstado)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ')}).`,
  );
  return salida;
}
