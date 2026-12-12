import { Contexto, DIA_MS, sumarMinutos, ultima, UsuarioDemo } from './base';
import { ClienteSembrado } from './clientes';
import { TicketSembrado } from './tickets';

const OFICINA = { lat: 15.3194, lng: -91.4709 };

/** Foto de la cartera al cierre de cada mes: alimenta la evolución del dashboard. */
export async function sembrarFotosCartera(
  ctx: Contexto,
  clientes: ClienteSembrado[],
): Promise<void> {
  const { prisma, t, azar } = ctx;
  const hoy = clientes.length;
  for (let delta = -12; delta <= -1; delta++) {
    const { anio, mes } = t.mes(delta);
    const siguiente = t.mes(delta + 1);
    const total = hoy + delta * 2 - azar.entero(0, 1);
    const morosos = azar.entero(3, 6);
    const atrasados = azar.entero(4, 7);
    const pendientes = azar.entero(6, 11);
    const suspendidos = azar.entero(1, 3);
    const deuda = (morosos * 3 + atrasados * 2 + pendientes) * 215;
    await prisma.fotoMensualCartera.create({
      data: {
        mes: `${anio}-${String(mes).padStart(2, '0')}`,
        tomadaEn: t.diaDeMes(siguiente.anio, siguiente.mes, 1, 0),
        totalClientes: total,
        activos: total - suspendidos - 1,
        suspendidos,
        pendientesActivacion: 0,
        enInstalacion: 1,
        desinstalados: azar.entero(0, 1),
        alDia: total - morosos - atrasados - pendientes,
        pagoPendiente: pendientes,
        atrasados,
        morosos,
        facturasConDeuda: morosos * 3 + atrasados * 2 + pendientes,
        clientesConDeuda: morosos + atrasados + pendientes,
        clientesConDeudaVencida: morosos + atrasados,
        deuda,
        deudaVencida: Math.round(deuda * 0.62),
        deudaDesinstalados: azar.elegir([0, 200, 250]),
      },
    });
  }
}

export async function sembrarNotificaciones(
  ctx: Contexto,
  tickets: TicketSembrado[],
): Promise<void> {
  const { prisma, empresaId, t, azar } = ctx;
  const crear = async (
    n: {
      titulo: string;
      mensaje: string;
      categoria: string;
      subtipo: string;
      severidad?: string;
      route?: string;
      referenciaTipo?: string;
      referenciaId?: number;
    },
    para: UsuarioDemo[],
    en: Date,
    leida: boolean,
  ) => {
    const noti = await prisma.notificacion.create({
      data: {
        empresaId,
        ...n,
        categoria: n.categoria as never,
        severidad: (n.severidad ?? 'INFO') as never,
        audiencia: 'USUARIOS',
        fechaCreacion: en,
        actionLabel: n.route ? 'Ver detalle' : null,
      },
    });
    await prisma.notificacionUsuario.createMany({
      data: para.map((u) => ({
        usuarioId: u.id,
        notificacionId: noti.id,
        recibidoEn: en,
        leido: leida,
        leidoEn: leida ? sumarMinutos(en, azar.entero(5, 240)) : null,
      })),
    });
  };
  const oficina = [ctx.admin, ...ctx.oficina];

  await crear(
    {
      titulo: 'Facturas generadas',
      mensaje: 'Se generaron las facturas del Ciclo día 25.',
      categoria: 'FACTURACION',
      subtipo: 'FACTURAS_GENERADAS',
      severidad: 'EXITO',
      route: '/facturas',
    },
    oficina,
    t.dia(-8, 7, 2),
    true,
  );
  await crear(
    {
      titulo: 'Lista de corte simulada',
      mensaje:
        'La tarea diaria armó una lista de corte en simulación. No se cortó a nadie.',
      categoria: 'COBRANZA',
      subtipo: 'LOTE_CORTE',
      route: '/cobranza?tab=lotes',
    },
    [ctx.admin, ctx.coordinador],
    t.pasado(t.dia(-1, 10, 3)),
    false,
  );
  await crear(
    {
      titulo: 'Operación PPPoE fallida',
      mensaje:
        'El router MK Central no respondió al suspender una cuenta; el reintento salió bien.',
      categoria: 'SISTEMA',
      subtipo: 'PPPOE_FALLIDA',
      severidad: 'ERROR',
      route: '/pppoe/operaciones',
    },
    [ctx.admin],
    t.dia(-18, 10, 47),
    true,
  );
  await crear(
    {
      titulo: 'Desinstalación por autorizar',
      mensaje:
        'Héctor Recinos solicitó retirar el equipo de un cliente con tres meses de mora.',
      categoria: 'CLIENTE',
      subtipo: 'DESINSTALACION_SOLICITADA',
      severidad: 'ALERTA',
      route: '/desinstalaciones',
    },
    [ctx.admin],
    t.pasado(t.dia(-1, 16, 1)),
    false,
  );
  await crear(
    {
      titulo: 'Ruta cerrada',
      mensaje: 'Mario Herrera cerró la Ruta Chiantla y El Calvario.',
      categoria: 'RUTA_COBRO',
      subtipo: 'RUTA_CERRADA',
      severidad: 'EXITO',
      route: '/rutas-cobro',
    },
    oficina,
    t.dia(-6, 16, 20),
    true,
  );
  await crear(
    {
      titulo: 'Pago registrado en ruta',
      mensaje: 'Se registraron 2 pagos en la Ruta Centro y Las Lagunas.',
      categoria: 'RUTA_COBRO',
      subtipo: 'PAGO_REGISTRADO',
      route: '/rutas-cobro',
    },
    ctx.oficina,
    t.pasado(t.dia(0, 10, 55)),
    false,
  );

  for (const tk of tickets
    .filter((x) => x.estado === 'ABIERTA' || x.estado === 'EN_PROCESO')
    .slice(-6)) {
    await crear(
      {
        titulo: 'Ticket asignado',
        mensaje: `Se te asignó el ticket #${tk.id}: ${tk.titulo}`,
        categoria: 'SOPORTE',
        subtipo: 'TICKET_ASIGNADO',
        route: `/tickets/${tk.id}`,
        referenciaTipo: 'TicketSoporte',
        referenciaId: tk.id,
      },
      [tk.tecnico],
      sumarMinutos(tk.creado, 10),
      tk.estado === 'EN_PROCESO',
    );
  }
}

/** Asistencia de los técnicos (lunes a sábado) y, en horario de trabajo, su ubicación de hoy. */
export async function sembrarTecnicos(
  ctx: Contexto,
  clientes: ClienteSembrado[],
): Promise<void> {
  const { prisma, t, azar } = ctx;
  const horaHoy = (t.ahora.getTime() - t.hoy.getTime()) / 3_600_000;

  for (const tec of ctx.tecnicos) {
    for (let d = -30; d <= 0; d++) {
      const fecha = t.dia(d);
      const semana = new Date(`${t.diaTexto(fecha)}T12:00:00Z`).getUTCDay();
      if (semana === 0) continue; // domingo; el sábado se trabaja hasta mediodía
      const sabado = semana === 6;
      const entrada = t.dia(d, 7, azar.entero(40, 79));
      if (entrada > t.ahora) continue;
      const tarde = Math.max(
        0,
        Math.round((entrada.getTime() - t.dia(d, 8).getTime()) / 60_000),
      );
      const salida =
        d < 0
          ? sabado
            ? t.dia(d, 12, azar.entero(20, 45))
            : t.dia(d, 17, azar.entero(0, 40))
          : null;
      const asistencia = await prisma.asistencia.create({
        data: {
          usuarioId: tec.id,
          fecha,
          horaEntrada: entrada,
          horaSalida: salida,
          minutosTarde: tarde || null,
          trabajoCompleto: !!salida,
        },
      });

      if (d === 0 && horaHoy >= 8 && horaHoy < (sabado ? 13 : 18)) {
        const sesion = await prisma.tecnicoTrackingSesion.create({
          data: {
            tecnicoId: tec.id,
            asistenciaId: asistencia.id,
            iniciadoEn: entrada,
            ultimoHeartbeatEn: sumarMinutos(t.ahora, -azar.entero(1, 4)),
            estado: 'ACTIVA',
          },
        });
        const destino = azar.elegir(clientes);
        const puntos = Math.max(
          2,
          Math.min(
            24,
            Math.floor((t.ahora.getTime() - entrada.getTime()) / (15 * 60_000)),
          ),
        );
        const filas = Array.from({ length: puntos }, (_, k) => {
          const f = k / (puntos - 1);
          return {
            usuarioId: tec.id,
            sesionTrackingId: sesion.id,
            latitud:
              OFICINA.lat +
              (destino.lat - OFICINA.lat) * f +
              (azar.siguiente() - 0.5) * 0.0008,
            longitud:
              OFICINA.lng +
              (destino.lng - OFICINA.lng) * f +
              (azar.siguiente() - 0.5) * 0.0008,
            precision: azar.entero(4, 18),
            velocidad: k === puntos - 1 ? 0 : azar.entero(0, 35),
            bateria: 95 - k * 2,
            capturadoEn: sumarMinutos(entrada, k * 15),
            creadoEn: sumarMinutos(entrada, k * 15),
          };
        });
        await prisma.ubicacionTecnico.createMany({ data: filas });
        const ultimo = ultima(filas, 1)!;
        await prisma.ubicacionActual.create({
          data: {
            usuarioId: tec.id,
            latitud: ultimo.latitud,
            longitud: ultimo.longitud,
            precision: ultimo.precision,
            velocidad: 0,
            bateria: ultimo.bateria,
          },
        });
      }
    }
  }
}

/** Tres créditos de tienda: uno al día, uno en mora y uno ya pagado. */
export async function sembrarCreditos(
  ctx: Contexto,
  clientes: ClienteSembrado[],
): Promise<void> {
  const { prisma, t } = ctx;
  const candidatos = clientes.filter((c) => c.perfil === 'AL_DIA');
  const planes = [
    {
      cliente: candidatos[0],
      producto: 'Teléfono Samsung Galaxy A15',
      capital: 2400,
      cuotas: 12,
      inicio: -95,
      pagadas: 3,
      estado: 'ACTIVO' as const,
    },
    {
      cliente: candidatos[1],
      producto: 'Televisor 43" Smart TV',
      capital: 3000,
      cuotas: 10,
      inicio: -125,
      pagadas: 2,
      estado: 'EN_MORA' as const,
    },
    {
      cliente: candidatos[2],
      producto: 'Router WiFi 6 de doble banda',
      capital: 600,
      cuotas: 3,
      inicio: -110,
      pagadas: 3,
      estado: 'COMPLETADO' as const,
    },
  ];
  for (const p of planes) {
    if (!p.cliente) continue;
    const interes = 0.05;
    const total = Math.round(p.capital * (1 + interes) * 100) / 100;
    const cuota = Math.round((total / p.cuotas) * 100) / 100;
    const inicio = t.dia(p.inicio, 11);
    const credito = await prisma.credito.create({
      data: {
        clienteId: p.cliente.id,
        montoCapital: p.capital,
        interesPorcentaje: interes * 100,
        interesMoraPorcentaje: 2,
        intervaloDias: 30,
        interesTipo: 'FIJO',
        plazoCuotas: p.cuotas,
        frecuencia: 'MENSUAL',
        montoTotal: total,
        montoCuota: cuota,
        estado: p.estado,
        fechaInicio: inicio,
        fechaFinEstimada: new Date(inicio.getTime() + p.cuotas * 30 * DIA_MS),
        origenCredito: 'TIENDA',
        observaciones: p.producto,
        creadoPorId: ctx.tienda.id,
        creadoEn: inicio,
      },
    });
    for (let n = 1; n <= p.cuotas; n++) {
      const vence = t.dia(p.inicio + n * 30);
      const pagada = n <= p.pagadas;
      const c = await prisma.cuotaCredito.create({
        data: {
          creditoId: credito.id,
          numeroCuota: n,
          fechaVenc: vence,
          montoCapital: Math.round((p.capital / p.cuotas) * 100) / 100,
          montoInteres:
            Math.round(((p.capital * interes) / p.cuotas) * 10000) / 10000,
          montoTotal: cuota,
          montoPagado: pagada ? cuota : 0,
          estado: pagada ? 'PAGADA' : vence < t.hoy ? 'VENCIDA' : 'PENDIENTE',
        },
      });
      if (pagada) {
        const en = t.pasado(t.dia(p.inicio + n * 30 - 2, 10, 30));
        const pago = await prisma.pagoCredito.create({
          data: {
            creditoId: credito.id,
            registradoPorId: ctx.tienda.id,
            montoTotal: cuota,
            fechaPago: en,
            metodoPago: 'EFECTIVO',
            creadoEn: en,
          },
        });
        await prisma.pagoCuota.create({
          data: { cuotaId: c.id, pagoCreditoId: pago.id, monto: cuota },
        });
      }
    }
    await prisma.creditoEstadoHistorial.create({
      data: {
        creditoId: credito.id,
        estado: 'ACTIVO',
        motivo: 'Crédito otorgado',
        creadoEn: inicio,
      },
    });
    if (p.estado !== 'ACTIVO') {
      await prisma.creditoEstadoHistorial.create({
        data: {
          creditoId: credito.id,
          estado: p.estado,
          motivo:
            p.estado === 'EN_MORA'
              ? 'Cuota vencida sin pagar'
              : 'Todas las cuotas pagadas',
          creadoEn: t.dia(
            p.estado === 'EN_MORA' ? p.inicio + 91 : p.inicio + 88,
            8,
          ),
        },
      });
    }
  }
}
