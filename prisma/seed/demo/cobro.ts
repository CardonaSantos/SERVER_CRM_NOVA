import { Contexto, DIA_MS, sumarMinutos, ultima } from './base';
import { Catalogos } from './catalogos';
import {
  ClienteSembrado,
  DIA_LOTE_REAL,
  DIA_REACTIVACION,
  vencidasDe,
} from './clientes';
import { registrarOperacionPppoe } from './pppoe';

/** El ciclo del 5 cortaba con aprobación y se bajó a solo lista hace 15 días. */
const DIA_Z5_A_SOLO_LISTA = -15;
const UMBRAL = 2;
const GRACIA = 3;

export async function sembrarCobro(
  ctx: Contexto,
  cat: Catalogos,
  clientes: ClienteSembrado[],
): Promise<void> {
  const { prisma, t } = ctx;
  const z5 = cat.zonas.get('z5')!;
  await prisma.facturacionZona.update({
    where: { id: z5.id },
    data: { modoCorteDesde: t.dia(DIA_Z5_A_SOLO_LISTA, 9) },
  });

  const lotes = await loteReal(ctx, clientes, z5.id);
  const simulados = await casosSimulados(ctx, clientes);
  await rutas(ctx, clientes);
  console.log(
    `  Cobranza: ${lotes + simulados.lotes} listas de corte (1 real), ${simulados.casos + 4} casos de mora, 2 rutas de cobro.`,
  );
}

/** Corte real del ciclo del 5: cuatro clientes cortados; uno pagó después y se reactivó. */
async function loteReal(
  ctx: Contexto,
  clientes: ClienteSembrado[],
  zonaId: number,
): Promise<number> {
  const { prisma, empresaId, t, admin } = ctx;
  const cortados = clientes.filter(
    (c) => c.perfil === 'SUSPENDIDO' || c.perfil === 'REACTIVADO',
  );
  if (cortados.length === 0) return 0;
  const dia = DIA_LOTE_REAL;

  const lote = await prisma.loteCorte.create({
    data: {
      facturacionZonaId: zonaId,
      fechaOperativa: t.fechaDb(t.dia(dia)),
      origen: 'CRON',
      modo: 'REAL',
      estado: 'COMPLETADO',
      aprobadoPorId: admin.id,
      aprobadoEn: t.dia(dia, 10, 40),
      ejecutadoPorId: admin.id,
      ejecucionIniciadaEn: t.dia(dia, 10, 45),
      ejecucionTerminadaEn: t.dia(dia, 11, 10),
      creadoEn: t.dia(dia, 10),
    },
  });
  await prisma.loteCorteEvento.createMany({
    data: [
      {
        loteCorteId: lote.id,
        tipo: 'CREADO',
        creadoEn: t.dia(dia, 10),
        detalle: { renglones: cortados.length },
      },
      {
        loteCorteId: lote.id,
        tipo: 'APROBADO',
        usuarioId: admin.id,
        creadoEn: t.dia(dia, 10, 40),
      },
      {
        loteCorteId: lote.id,
        tipo: 'EJECUCION_INICIADA',
        usuarioId: admin.id,
        creadoEn: t.dia(dia, 10, 45),
      },
      {
        loteCorteId: lote.id,
        tipo: 'EJECUCION_TERMINADA',
        creadoEn: t.dia(dia, 11, 10),
        detalle: { suspendidos: cortados.length, fallidos: 0 },
      },
    ],
  });

  for (const [i, c] of cortados.entries()) {
    const precio = c.facturas[0]?.monto ?? 0;
    const reactivado = c.perfil === 'REACTIVADO';
    const caso = await prisma.casoMora.create({
      data: {
        clienteId: c.id,
        facturacionZonaId: zonaId,
        estado: reactivado ? 'RESUELTO' : 'SUSPENDIDO',
        facturasVencidas: UMBRAL,
        montoVencido: precio * UMBRAL,
        facturaMasAntiguaId: ultima(c.facturas, 3)?.id ?? null,
        umbralAplicado: UMBRAL,
        diasGraciaAplicados: GRACIA,
        estadoAviso: 'ENVIADO',
        avisoPrimerIntentoEn: t.dia(dia - GRACIA - 1, 10, 5),
        avisoEnviadoEn: t.dia(dia - GRACIA - 1, 10, 6),
        cortarDesde: t.fechaDb(t.dia(dia - 1)),
        suspendidoEn: t.dia(dia, 10, 47 + i * 4),
        cerradoEn: reactivado ? t.dia(DIA_REACTIVACION, 10) : null,
        motivoCierre: reactivado ? 'PAGO' : null,
        creadoEn: t.dia(dia - GRACIA - 1, 10),
      },
    });
    // El primero falló al primer intento (router sin respuesta) y salió en el reintento.
    const fallo =
      i === 0
        ? await registrarOperacionPppoe(ctx, {
            cliente: c,
            tipo: 'SUSPENDER_SERVICIO',
            origen: 'COBRANZA_AUTOMATICA',
            en: t.dia(dia, 10, 46),
            operador: admin,
            motivo: `Corte por mora (lista #${lote.id})`,
            fallida: true,
          })
        : undefined;
    const opId = await registrarOperacionPppoe(ctx, {
      cliente: c,
      tipo: 'SUSPENDER_SERVICIO',
      origen: 'COBRANZA_AUTOMATICA',
      en: t.dia(dia, 10, 47 + i * 4),
      operador: admin,
      motivo: `Corte por mora (lista #${lote.id})`,
      reintentoDeId: fallo,
    });
    await prisma.renglonCorte.create({
      data: {
        loteCorteId: lote.id,
        casoMoraId: caso.id,
        clienteId: c.id,
        accesoInternetId: c.accesoId,
        cuentaPppoeId: c.cuentaId,
        mikrotikRouterId: c.routerId,
        estado: 'SUSPENDIDO',
        facturasVencidas: UMBRAL,
        montoVencido: precio * UMBRAL,
        intentos: fallo ? 2 : 1,
        pppoeOperacionId: opId,
      },
    });
    await prisma.clienteEstadoHistorial.create({
      data: {
        empresaId,
        clienteId: c.id,
        tipoCambio: 'CAMBIO_ESTADO',
        estadoAnterior: 'ACTIVO',
        estadoNuevo: 'SUSPENDIDO',
        motivo: 'Corte por mora',
        descripcion: `Lista de corte #${lote.id}`,
        cambiadoPorId: admin.id,
        creadoEn: t.dia(dia, 10, 48 + i * 4),
      },
    });
    if (reactivado) {
      await registrarOperacionPppoe(ctx, {
        cliente: c,
        tipo: 'ACTIVAR_SECRET',
        origen: 'OPERADOR',
        en: t.dia(DIA_REACTIVACION, 9, 55),
        operador: ctx.oficina[0],
        motivo: 'Pagó lo vencido en oficina',
      });
      await prisma.clienteEstadoHistorial.create({
        data: {
          empresaId,
          clienteId: c.id,
          tipoCambio: 'CAMBIO_ESTADO',
          estadoAnterior: 'SUSPENDIDO',
          estadoNuevo: 'ACTIVO',
          motivo: 'Pagó lo vencido',
          descripcion: 'Reactivado desde la ficha del cliente',
          cambiadoPorId: ctx.oficina[0].id,
          creadoEn: t.dia(DIA_REACTIVACION, 9, 56),
        },
      });
    }
  }
  return 1;
}

/**
 * Las zonas están en «solo lista»: detectan la mora, no avisan y cada día arman
 * una lista simulada con quien ya pasó la gracia. Así queda lo de las últimas semanas.
 */
async function casosSimulados(
  ctx: Contexto,
  clientes: ClienteSembrado[],
): Promise<{ casos: number; lotes: number }> {
  const { prisma, empresaId, t, admin } = ctx;
  const porLista = new Map<
    string,
    {
      zonaId: number;
      dia: Date;
      casos: {
        caso: number;
        c: ClienteSembrado;
        v: ReturnType<typeof vencidasDe>;
      }[];
    }
  >();
  let casos = 0;

  for (const c of clientes) {
    if (['SUSPENDIDO', 'REACTIVADO', 'DESINSTALADO'].includes(c.perfil))
      continue;
    const v = vencidasDe(c, t.hoy);
    if (v.cantidad < UMBRAL) continue;
    const vencidas = c.facturas.filter((f) => f.saldo > 0 && f.vence < t.hoy);
    const inicioSoloLista =
      c.zona === 'z5' ? t.dia(DIA_Z5_A_SOLO_LISTA) : t.dia(-50);
    const deteccion = new Date(
      Math.max(
        vencidas[UMBRAL - 1].vence.getTime() + DIA_MS,
        inicioSoloLista.getTime(),
      ),
    );
    const detectado = t.pasado(
      sumarMinutos(
        t.dia(Math.floor((deteccion.getTime() - t.hoy.getTime()) / DIA_MS)),
        10 * 60,
      ),
    );
    const cortar = new Date(detectado.getTime() + GRACIA * DIA_MS);
    const listado = cortar < t.hoy;
    const excluido = c.perfil === 'EXCLUIDO';

    const caso = await prisma.casoMora.create({
      data: {
        clienteId: c.id,
        facturacionZonaId: c.zonaId,
        estado: excluido ? 'CANCELADO' : listado ? 'EN_COLA' : 'ABIERTO',
        facturasVencidas: v.cantidad,
        montoVencido: v.monto,
        facturaMasAntiguaId: v.masAntiguaId,
        umbralAplicado: UMBRAL,
        diasGraciaAplicados: GRACIA,
        estadoAviso: 'OMITIDO_SIMULACION',
        cortarDesde: t.fechaDb(cortar),
        ...(excluido && {
          cerradoEn: t.dia(-9, 11, 20),
          motivoCierre: 'EXCLUIDO_MANUAL' as const,
          cerradoPorId: admin.id,
          comentarioCierre: 'Convenio de pago semanal',
        }),
        creadoEn: detectado,
      },
    });
    casos++;
    if (excluido) {
      await prisma.clienteEstadoHistorial.create({
        data: {
          empresaId,
          clienteId: c.id,
          tipoCambio: 'EXCLUSION_CORTE',
          motivo:
            'Convenio de pago: abona Q100 cada semana hasta ponerse al día.',
          cambiadoPorId: admin.id,
          creadoEn: t.dia(-9, 11, 20),
        },
      });
      continue;
    }
    if (!listado) continue;
    const clave = `${c.zonaId}:${t.diaTexto(cortar)}`;
    const grupo = porLista.get(clave) ?? {
      zonaId: c.zonaId,
      dia: cortar,
      casos: [],
    };
    grupo.casos.push({ caso: caso.id, c, v });
    porLista.set(clave, grupo);
  }

  for (const g of porLista.values()) {
    const creado = t.pasado(
      sumarMinutos(
        t.dia(Math.floor((g.dia.getTime() - t.hoy.getTime()) / DIA_MS)),
        10 * 60 + 2,
      ),
    );
    const lote = await prisma.loteCorte.create({
      data: {
        facturacionZonaId: g.zonaId,
        fechaOperativa: t.fechaDb(g.dia),
        origen: 'CRON',
        modo: 'SIMULACION',
        estado: 'COMPLETADO',
        creadoEn: creado,
      },
    });
    await prisma.loteCorteEvento.create({
      data: {
        loteCorteId: lote.id,
        tipo: 'CREADO',
        creadoEn: creado,
        detalle: { renglones: g.casos.length, simulacion: true },
      },
    });
    await prisma.renglonCorte.createMany({
      data: g.casos.map(({ caso, c, v }) => ({
        loteCorteId: lote.id,
        casoMoraId: caso,
        clienteId: c.id,
        accesoInternetId: c.accesoId,
        cuentaPppoeId: c.cuentaId,
        mikrotikRouterId: c.routerId,
        estado: 'SIMULADO' as const,
        facturasVencidas: v.cantidad,
        montoVencido: v.monto,
        sinAviso: true,
        creadoEn: creado,
      })),
    });
  }
  return { casos, lotes: porLista.size };
}

/** Una ruta cerrada la semana pasada (Chiantla) y la de hoy en curso (Centro). */
async function rutas(
  ctx: Contexto,
  clientes: ClienteSembrado[],
): Promise<void> {
  const { prisma, empresaId, t, azar, cobrador } = ctx;
  const DIA_RUTA = -6;

  // Ruta cerrada: se cobró la última factura a los clientes al día; dos no estaban.
  const enChiantla = clientes.filter(
    (c) => c.sector === 'chiantla' || c.sector === 'calvario',
  );
  const cobrables = enChiantla
    .filter(
      (c) =>
        c.perfil === 'AL_DIA' &&
        (ultima(c.facturas, 1)?.emision ?? t.ahora) < t.dia(DIA_RUTA),
    )
    .slice(0, 6);
  const sinCobrar = enChiantla
    .filter((c) => ['PENDIENTE', 'ATRASADO'].includes(c.perfil))
    .slice(0, 2);
  const cerrada = await prisma.ruta.create({
    data: {
      nombreRuta: 'Ruta Chiantla y El Calvario',
      cobradorId: cobrador.id,
      empresaId,
      estadoRuta: 'CERRADO',
      observaciones: `Cerrada: ${cobrables.length} de ${cobrables.length + sinCobrar.length} cobrados. Dos clientes no estaban en casa.`,
      creadoEn: t.dia(DIA_RUTA, 7, 30),
      clientes: {
        connect: [...cobrables, ...sinCobrar].map((c) => ({ id: c.id })),
      },
    },
  });
  let total = 0;
  for (const [i, c] of cobrables.entries()) {
    const f = ultima(c.facturas, 1)!;
    const en = t.dia(DIA_RUTA, 9 + Math.floor(i / 2), azar.entero(0, 59));
    await prisma.pagoFacturaInternet.updateMany({
      where: { facturaInternetId: f.id },
      data: {
        fechaPago: en,
        creadoEn: en,
        origen: 'RUTA',
        metodoPago: 'EFECTIVO',
        numeroBoleta: null,
        cobradorId: cobrador.id,
        rutaId: cerrada.id,
      },
    });
    await prisma.facturaInternet.update({
      where: { id: f.id },
      data: { fechaPagada: en },
    });
    total += f.monto;
  }
  await prisma.ruta.update({
    where: { id: cerrada.id },
    data: { montoCobrado: total },
  });

  // Ruta de hoy: dos ya pagaron esta mañana; el resto tiene saldo pendiente.
  const pagaronHoy = clientes.filter((c) => c.perfil === 'PAGA_HOY_RUTA');
  const conSaldo = clientes
    .filter(
      (c) =>
        ['centro', 'lagunas', 'flores'].includes(c.sector) &&
        ['PENDIENTE', 'ATRASADO', 'MOROSO'].includes(c.perfil),
    )
    .slice(0, 7);
  const activa = await prisma.ruta.create({
    data: {
      nombreRuta: 'Ruta Centro y Las Lagunas',
      cobradorId: cobrador.id,
      empresaId,
      estadoRuta: 'ACTIVO',
      observaciones: 'Salida 8:30 desde oficina.',
      creadoEn: t.pasado(t.dia(0, 7, 45)),
      clientes: {
        connect: [...pagaronHoy, ...conSaldo].map((c) => ({ id: c.id })),
      },
    },
  });
  for (const c of pagaronHoy) {
    await prisma.pagoFacturaInternet.updateMany({
      where: { facturaInternetId: ultima(c.facturas, 1)!.id },
      data: { rutaId: activa.id },
    });
  }
  await prisma.ruta.update({
    where: { id: activa.id },
    data: {
      montoCobrado: pagaronHoy.reduce(
        (s, c) => s + (ultima(c.facturas, 1)?.monto ?? 0),
        0,
      ),
    },
  });
}
