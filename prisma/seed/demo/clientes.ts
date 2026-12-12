import {
  Contexto,
  DIA_MS,
  HORA_MS,
  MESES,
  normalizarBusqueda,
  periodoDe,
  sumarMinutos,
} from './base';
import { Catalogos, clavePerfil } from './catalogos';
import {
  APELLIDOS,
  CALLES,
  NOMBRES_F,
  NOMBRES_M,
  PLANES,
  PlanClave,
  RouterClave,
  SECTORES,
  SectorClave,
  SEGUNDOS_F,
  SEGUNDOS_M,
  ZONAS,
  ZonaClave,
} from './datos';

/**
 * Historia de cada cliente. Los demás módulos (instalaciones, cobranza, rutas)
 * se apoyan en estos perfiles para que todo cuente la misma historia.
 */
export type Perfil =
  | 'AL_DIA'
  | 'NUEVO' // instalado en el último mes (con su instalación completada)
  | 'PAGA_HOY_RUTA' // al día: pagó hoy al cobrador de la ruta activa
  | 'REACTIVADO' // cortado por el lote de mora, pagó y se reactivó
  | 'PENDIENTE'
  | 'ATRASADO'
  | 'MOROSO'
  | 'EXCLUIDO' // moroso con convenio: excluido del corte
  | 'SUSPENDIDO' // cortado por el lote de mora
  | 'EN_INSTALACION'
  | 'INSTALANDO_HOY'
  | 'DESINSTALADO';

const REPARTO: [Perfil, number][] = [
  ['AL_DIA', 29],
  ['NUEVO', 6],
  ['PAGA_HOY_RUTA', 2],
  ['REACTIVADO', 1],
  ['PENDIENTE', 7],
  ['ATRASADO', 5],
  ['MOROSO', 3],
  ['EXCLUIDO', 1],
  ['SUSPENDIDO', 3],
  ['EN_INSTALACION', 2],
  ['INSTALANDO_HOY', 1],
  ['DESINSTALADO', 1],
];

const DEUDA: Record<Perfil, number> = {
  AL_DIA: 0,
  NUEVO: 0,
  PAGA_HOY_RUTA: 0,
  REACTIVADO: 0,
  PENDIENTE: 1,
  ATRASADO: 2,
  MOROSO: 3,
  EXCLUIDO: 3,
  SUSPENDIDO: 3,
  EN_INSTALACION: 0,
  INSTALANDO_HOY: 0,
  DESINSTALADO: 1,
};

/** Días desde que se cortó a los clientes del lote de mora (lo usa cobranza). */
export const DIA_LOTE_REAL = -18;
/** Día en que el cliente reactivado pagó lo que debía. */
export const DIA_REACTIVACION = -12;
/** Día en que se desinstaló al cliente desinstalado. */
export const DIA_DESINSTALACION = -10;

export interface FacturaSembrada {
  id: number;
  periodo: string;
  monto: number;
  saldo: number;
  emision: Date;
  vence: Date;
  pagadaEn: Date | null;
}

export interface ClienteSembrado {
  id: number;
  nombre: string;
  telefono: string;
  direccion: string;
  lat: number;
  lng: number;
  perfil: Perfil;
  zona: ZonaClave;
  zonaId: number;
  sector: SectorClave;
  router: RouterClave;
  routerId: number;
  plan: PlanClave;
  planId: number;
  perfilPppoeId: number;
  perfilPppoeCodigo: string;
  instalacion: Date;
  accesoId: number | null;
  cuentaId: number | null;
  facturas: FacturaSembrada[];
}

export interface Vencidas {
  cantidad: number;
  monto: number;
  masAntiguaId: number | null;
}

export function vencidasDe(c: ClienteSembrado, hoy: Date): Vencidas {
  const v = c.facturas.filter((f) => f.saldo > 0 && f.vence < hoy);
  return {
    cantidad: v.length,
    monto: v.reduce((s, f) => s + f.saldo, 0),
    masAntiguaId: v[0]?.id ?? null,
  };
}

function ordenPerfiles(ctx: Contexto): Perfil[] {
  const lista = REPARTO.flatMap(([p, n]) => Array<Perfil>(n).fill(p));
  return ctx.azar.barajar(lista);
}

function diasDeInstalacion(ctx: Contexto, perfil: Perfil): number {
  const { azar } = ctx;
  switch (perfil) {
    case 'NUEVO':
      return -azar.entero(5, 28);
    case 'EN_INSTALACION':
      return -azar.entero(1, 3);
    case 'INSTALANDO_HOY':
      return -2;
    case 'MOROSO':
    case 'EXCLUIDO':
    case 'SUSPENDIDO':
    case 'REACTIVADO':
      return -azar.entero(160, 520);
    default:
      return -azar.entero(75, 600);
  }
}

function sectorPara(ctx: Contexto, perfil: Perfil): SectorClave {
  if (perfil === 'PAGA_HOY_RUTA') return 'centro';
  return ctx.azar.elegir(SECTORES).clave;
}

function zonaPara(ctx: Contexto, perfil: Perfil): ZonaClave {
  // El lote de mora real fue en el ciclo del 5.
  if (perfil === 'SUSPENDIDO' || perfil === 'REACTIVADO') return 'z5';
  return ctx.azar.elegir(ZONAS).clave;
}

function planPara(ctx: Contexto): PlanClave {
  const r = ctx.azar.siguiente();
  if (r < 0.2) return 'basico';
  if (r < 0.55) return 'hogar';
  if (r < 0.8) return 'familiar';
  if (r < 0.95) return 'plus';
  return 'empresarial';
}

const digitos = (ctx: Contexto, n: number): string =>
  Array.from({ length: n }, () => ctx.azar.entero(0, 9)).join('');

export async function sembrarClientes(
  ctx: Contexto,
  cat: Catalogos,
  cifrarPppoe: (
    plano: string,
  ) => Promise<{
    secretoCifrado: string;
    secretoIv: string;
    secretoAuthTag: string;
    versionClave: number;
  }>,
): Promise<ClienteSembrado[]> {
  const { prisma, empresaId, t, azar } = ctx;
  const ipPorSector = new Map<SectorClave, number>();
  const salida: ClienteSembrado[] = [];
  const boletas = new Set<string>();

  for (const [i, perfil] of ordenPerfiles(ctx).entries()) {
    const mujer = azar.probabilidad(0.5);
    const nombre = mujer
      ? `${azar.elegir(NOMBRES_F)} ${azar.elegir(SEGUNDOS_F)}`
      : `${azar.elegir(NOMBRES_M)} ${azar.elegir(SEGUNDOS_M)}`;
    const apellidos = `${azar.elegir(APELLIDOS)} ${azar.elegir(APELLIDOS)}`;
    const sectorClave = sectorPara(ctx, perfil);
    const sectorDef = SECTORES.find((s) => s.clave === sectorClave)!;
    const sector = cat.sectores.get(sectorClave)!;
    const zonaClave = zonaPara(ctx, perfil);
    const zona = cat.zonas.get(zonaClave)!;
    const planClave = planPara(ctx);
    const plan = cat.planes.get(planClave)!;
    const routerClave = sectorDef.router as RouterClave;
    const router = cat.routers.get(routerClave)!;
    const perfilPppoe = cat.perfiles.get(clavePerfil(routerClave, planClave))!;
    const instalacion = t.dia(
      diasDeInstalacion(ctx, perfil),
      azar.entero(9, 16),
      azar.elegir([0, 15, 30, 45]),
    );
    const telefono = `${azar.elegir(['3', '4', '5'])}${digitos(ctx, 7)}`;
    const muni =
      sectorDef.municipio === 'Chiantla'
        ? '02'
        : sectorDef.municipio === 'Malacatancito'
          ? '03'
          : '01';
    const direccion = `${azar.elegir(CALLES)} ${azar.entero(1, 12)}-${String(azar.entero(1, 60)).padStart(2, '0')}, ${sectorDef.nombre}, ${sectorDef.municipio}`;
    const lat = sectorDef.lat + (azar.siguiente() - 0.5) * 0.008;
    const lng = sectorDef.lng + (azar.siguiente() - 0.5) * 0.008;
    const n = (ipPorSector.get(sectorClave) ?? 9) + 1;
    ipPorSector.set(sectorClave, n);

    const sinServicioAun =
      perfil === 'EN_INSTALACION' || perfil === 'INSTALANDO_HOY';
    const estadoCliente =
      perfil === 'SUSPENDIDO'
        ? 'SUSPENDIDO'
        : perfil === 'DESINSTALADO'
          ? 'DESINSTALADO'
          : perfil === 'EN_INSTALACION'
            ? 'EN_INSTALACION'
            : perfil === 'INSTALANDO_HOY'
              ? 'PENDIENTE_ACTIVO'
              : 'ACTIVO';

    const cliente = await prisma.clienteInternet.create({
      data: {
        empresaId,
        asesorId: azar.elegir([ctx.admin, ...ctx.oficina]).id,
        nombre,
        apellidos,
        searchNombre: normalizarBusqueda(`${nombre} ${apellidos}`),
        dpi: `${digitos(ctx, 9)}13${muni}`,
        telefono,
        direccion,
        contactoReferenciaNombre: azar.probabilidad(0.4)
          ? `${azar.elegir([...NOMBRES_F, ...NOMBRES_M])} ${apellidos.split(' ')[0]}`
          : null,
        contactoReferenciaTelefono: null,
        ssidRouter: `TUEMPRESA-${String(1000 + i * 37).slice(-4)}`,
        contrasenaWifi: `${apellidos.split(' ')[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()}${digitos(ctx, 4)}`,
        fechaInstalacion: sinServicioAun ? null : instalacion,
        creadoEn: sinServicioAun
          ? instalacion
          : new Date(instalacion.getTime() - azar.entero(2, 6) * DIA_MS),
        servicioInternetId: plan.id,
        sectorId: sector.id,
        municipioId: sector.municipioId,
        departamentoId: sector.departamentoId,
        facturacionZonaId: zona.id,
        mikrotikRouterId: router.id,
        estadoServicioMikrotik: sinServicioAun
          ? 'SIN_MIKROTIK'
          : perfil === 'SUSPENDIDO'
            ? 'SUSPENDIDO'
            : perfil === 'DESINSTALADO'
              ? 'SIN_MIKROTIK'
              : 'ACTIVO',
        // Demostración: nunca recordatorios.
        enviarRecordatorio: false,
        estadoCliente,
        desinstaladoEn:
          perfil === 'DESINSTALADO' ? t.dia(DIA_DESINSTALACION, 15) : null,
        ...(perfil === 'EXCLUIDO' && {
          excluirCorteAutomatico: true,
          motivoExclusionCorte:
            'Convenio de pago: abona Q100 cada semana hasta ponerse al día.',
          excluidoCortePorId: ctx.admin.id,
          excluidoCorteEn: t.dia(-9, 11, 20),
        }),
      },
    });
    if (cliente.contactoReferenciaNombre) {
      await prisma.clienteInternet.update({
        where: { id: cliente.id },
        data: {
          contactoReferenciaTelefono: `${azar.elegir(['3', '4', '5'])}${digitos(ctx, 7)}`,
        },
      });
    }

    await prisma.iP.create({
      data: {
        clienteId: cliente.id,
        direccionIp: `10.20.${sectorDef.red}.${n}`,
        gateway: `10.20.${sectorDef.red}.1`,
        mascara: '255.255.255.0',
      },
    });
    await prisma.ubicacion.create({
      data: { clienteId: cliente.id, empresaId, latitud: lat, longitud: lng },
    });
    if (azar.probabilidad(0.3)) {
      await prisma.clienteContacto.create({
        data: {
          clienteId: cliente.id,
          nombre: `${azar.elegir([...NOMBRES_F, ...NOMBRES_M])} ${apellidos.split(' ')[azar.entero(0, 1)]}`,
          telefono: `${azar.elegir(['3', '4', '5'])}${digitos(ctx, 7)}`,
          relacion: azar.elegir([
            'FAMILIAR',
            'CONYUGE',
            'TRABAJO',
            'PAGADOR',
          ] as const),
          whatsapp: azar.probabilidad(0.7),
        },
      });
    }

    const facturas = await sembrarFacturas(ctx, {
      clienteId: cliente.id,
      nombre: `${nombre} ${apellidos}`,
      perfil,
      zona,
      plan,
      instalacion,
      boletas,
    });

    // Acceso a internet y cuenta PPPoE (usuario = id del cliente, como lo genera el servidor).
    let accesoId: number | null = null;
    let cuentaId: number | null = null;
    {
      const adoptada =
        !sinServicioAun && perfil !== 'NUEVO' && instalacion < t.dia(-60);
      const generadoEn = sinServicioAun
        ? instalacion
        : adoptada
          ? t.dia(-55, 10, azar.entero(0, 59))
          : instalacion;
      const g = new Date(generadoEn.getTime() - 6 * HORA_MS);
      const secreto = `NV-${g.toISOString().slice(0, 10).replace(/-/g, '/')}MH${g.toISOString().slice(11, 16)}#`;
      const acceso = await prisma.clienteAccesoInternet.create({
        data: {
          empresaId,
          clienteId: cliente.id,
          servicioInternetId: plan.id,
          tecnologia: azar.probabilidad(0.85) ? 'FIBRA_GPON' : 'INALAMBRICO',
          metodoAutenticacion: 'PPPOE',
          estado:
            perfil === 'EN_INSTALACION'
              ? 'PENDIENTE'
              : perfil === 'INSTALANDO_HOY'
                ? 'CONFIGURANDO'
                : perfil === 'SUSPENDIDO'
                  ? 'SUSPENDIDO'
                  : perfil === 'DESINSTALADO'
                    ? 'BAJA'
                    : 'ACTIVO',
          activadoEn: sinServicioAun ? null : instalacion,
          suspendidoEn:
            perfil === 'SUSPENDIDO' ? t.dia(DIA_LOTE_REAL, 10, 50) : null,
          dadoDeBajaEn:
            perfil === 'DESINSTALADO' ? t.dia(DIA_DESINSTALACION, 15) : null,
          creadoEn: sinServicioAun ? instalacion : generadoEn,
        },
      });
      const cuenta = await prisma.clientePppoeCuenta.create({
        data: {
          empresaId,
          accesoInternetId: acceso.id,
          perfilHomologacionId: perfilPppoe.id,
          usuario: `${cliente.id}`,
          ...(await cifrarPppoe(secreto)),
          estado:
            perfil === 'EN_INSTALACION'
              ? 'PENDIENTE_CREACION'
              : perfil === 'INSTALANDO_HOY'
                ? 'EN_INSTALACION'
                : perfil === 'SUSPENDIDO'
                  ? 'SUSPENDIDA'
                  : perfil === 'DESINSTALADO'
                    ? 'ELIMINADA'
                    : 'ACTIVA',
          generadoPorId: adoptada ? null : ctx.oficina[0].id,
          adoptadoPorId: adoptada ? ctx.admin.id : null,
          adoptadoEn: adoptada ? generadoEn : null,
          generadoEn,
          secretCreadoEn: sinServicioAun
            ? null
            : adoptada
              ? instalacion
              : sumarMinutos(instalacion, 40),
          activadoEn: sinServicioAun
            ? null
            : adoptada
              ? generadoEn
              : sumarMinutos(instalacion, 45),
          suspendidoEn:
            perfil === 'SUSPENDIDO' ? t.dia(DIA_LOTE_REAL, 10, 50) : null,
          eliminadoEn:
            perfil === 'DESINSTALADO'
              ? t.dia(DIA_DESINSTALACION, 14, 40)
              : null,
          ultimaSincronizacionEn: sinServicioAun
            ? null
            : t.pasado(t.dia(-azar.entero(0, 6), azar.entero(6, 20))),
        },
      });
      accesoId = acceso.id;
      cuentaId = cuenta.id;
      if (adoptada) {
        await prisma.pppoeAuditoria.create({
          data: {
            empresaId,
            clienteId: cliente.id,
            accesoInternetId: acceso.id,
            cuentaPppoeId: cuenta.id,
            perfilHomologacionId: perfilPppoe.id,
            operadorId: ctx.admin.id,
            origen: 'OPERADOR',
            accion: 'CUENTA_EXTERNA_ADOPTADA',
            descripcion:
              'Cuenta existente en el router adoptada por el sistema',
            estadoCuentaNuevo: 'ACTIVA',
            usuarioPppoeSnapshot: `${cliente.id}`,
            perfilCodigoSnapshot: perfilPppoe.codigo,
            operadorNombreSnapshot: ctx.admin.nombre,
            creadoEn: generadoEn,
          },
        });
      }
    }

    salida.push({
      id: cliente.id,
      nombre: `${nombre} ${apellidos}`,
      telefono,
      direccion,
      lat,
      lng,
      perfil,
      zona: zonaClave,
      zonaId: zona.id,
      sector: sectorClave,
      router: routerClave,
      routerId: router.id,
      plan: planClave,
      planId: plan.id,
      perfilPppoeId: perfilPppoe.id,
      perfilPppoeCodigo: perfilPppoe.codigo,
      instalacion,
      accesoId,
      cuentaId,
      facturas,
    });
  }

  console.log(
    `  Clientes: ${salida.length}, con ${salida.reduce((s, c) => s + c.facturas.length, 0)} facturas.`,
  );
  return salida;
}

/** Facturas de hasta 6 meses (desde la instalación); las últimas `deuda` quedan sin pagar. */
async function sembrarFacturas(
  ctx: Contexto,
  c: {
    clienteId: number;
    nombre: string;
    perfil: Perfil;
    zona: { id: number; diaGeneracion: number; diaPago: number };
    plan: { nombre: string; precio: number };
    instalacion: Date;
    boletas: Set<string>;
  },
): Promise<FacturaSembrada[]> {
  const { prisma, empresaId, t, azar } = ctx;
  if (c.perfil === 'EN_INSTALACION' || c.perfil === 'INSTALANDO_HOY') return [];

  const meses: { anio: number; mes: number; emision: Date; vence: Date }[] = [];
  for (let delta = -6; delta <= 0; delta++) {
    const { anio, mes } = t.mes(delta);
    const emision = t.diaDeMes(anio, mes, c.zona.diaGeneracion, 7);
    if (emision > t.ahora || emision < sumarMinutos(c.instalacion, 3 * 24 * 60))
      continue;
    if (c.perfil === 'DESINSTALADO' && emision > t.dia(DIA_DESINSTALACION))
      continue;
    meses.push({
      anio,
      mes,
      emision,
      vence: t.diaDeMes(anio, mes, c.zona.diaPago),
    });
  }

  // Forma de pago habitual del cliente.
  const r = azar.siguiente();
  const forma: 'OFICINA' | 'DEPOSITO' | 'RUTA' =
    r < 0.5 ? 'OFICINA' : r < 0.75 ? 'DEPOSITO' : 'RUTA';
  const deuda = Math.min(DEUDA[c.perfil], meses.length);
  const primeraSinPagar = meses.length - deuda;
  const salida: FacturaSembrada[] = [];

  for (const [k, m] of meses.entries()) {
    const periodo = periodoDe(m.anio, m.mes);
    const sinPagar = k >= primeraSinPagar;
    const abono =
      sinPagar &&
      k === primeraSinPagar &&
      (c.perfil === 'EXCLUIDO' ||
        (c.perfil === 'PENDIENTE' && azar.probabilidad(0.3)));
    const pagado = sinPagar ? (abono ? 100 : 0) : c.plan.precio;
    const saldo = c.plan.precio - pagado;

    let fechaPago: Date | null = null;
    if (pagado > 0) {
      const ultima = k === meses.length - 1;
      if (c.perfil === 'PAGA_HOY_RUTA' && ultima)
        fechaPago = t.pasado(t.dia(0, 9, azar.entero(10, 50)));
      else if (c.perfil === 'REACTIVADO' && k >= meses.length - 3 && !ultima)
        fechaPago = t.dia(DIA_REACTIVACION, 9, 40);
      else if (abono && c.perfil === 'EXCLUIDO') fechaPago = t.dia(-9, 11, 15);
      else {
        const desde = m.emision.getTime() + DIA_MS;
        const hasta = m.vence.getTime() + 4 * DIA_MS;
        const dia = new Date(
          desde + azar.siguiente() * Math.max(hasta - desde, DIA_MS),
        );
        const enHorario = t.dia(
          Math.floor((dia.getTime() - t.hoy.getTime()) / DIA_MS),
          azar.entero(8, 16),
          azar.entero(0, 59),
        );
        fechaPago = t.pasado(
          new Date(
            Math.max(enHorario.getTime(), m.emision.getTime() + HORA_MS),
          ),
        );
      }
    }
    const estado = !sinPagar
      ? 'PAGADA'
      : abono
        ? 'PARCIAL'
        : m.vence < t.hoy
          ? 'VENCIDA'
          : 'PENDIENTE';

    const factura = await prisma.facturaInternet.create({
      data: {
        empresaId,
        clienteId: c.clienteId,
        facturacionZonaId: c.zona.id,
        periodo,
        montoPago: c.plan.precio,
        saldoPendiente: saldo,
        estadoFacturaInternet: estado,
        fechaPagoEsperada: m.vence,
        fechaPagada: estado === 'PAGADA' ? fechaPago : null,
        creadoEn: m.emision,
        detalleFactura: `Factura correspondiente a ${MESES[m.mes - 1]} ${m.anio} por Q${c.plan.precio.toFixed(2)} | ${c.plan.nombre}`,
        nombreClienteFactura: c.nombre,
      },
    });

    if (fechaPago) {
      const porRuta = c.perfil === 'PAGA_HOY_RUTA' || forma === 'RUTA';
      const deposito = !porRuta && forma === 'DEPOSITO';
      let boleta: string | null = null;
      if (deposito) {
        do
          boleta = `${azar.elegir(['BI', 'BAM', 'BANRURAL'])}-${azar.entero(10_000_000, 99_999_999)}`;
        while (c.boletas.has(boleta));
        c.boletas.add(boleta);
      }
      await prisma.pagoFacturaInternet.create({
        data: {
          facturaInternetId: factura.id,
          clienteId: c.clienteId,
          montoPagado: pagado,
          metodoPago: deposito ? 'DEPOSITO' : 'EFECTIVO',
          numeroBoleta: boleta,
          fechaPago,
          creadoEn: fechaPago,
          cobradorId: porRuta ? ctx.cobrador.id : azar.elegir(ctx.oficina).id,
          origen: porRuta ? 'RUTA' : 'OFICINA',
        },
      });
    }
    salida.push({
      id: factura.id,
      periodo,
      monto: c.plan.precio,
      saldo,
      emision: m.emision,
      vence: m.vence,
      pagadaEn: estado === 'PAGADA' ? fechaPago : null,
    });
  }

  const pendientes = salida.filter((f) => f.saldo > 0).length;
  await prisma.clienteInternet.update({
    where: { id: c.clienteId },
    data: {
      estadoCobranza: (
        ['AL_DIA', 'PAGO_PENDIENTE', 'ATRASADO', 'MOROSO'] as const
      )[Math.min(pendientes, 3)],
    },
  });
  return salida;
}

export const planDe = (clave: PlanClave) =>
  PLANES.find((p) => p.clave === clave)!;
