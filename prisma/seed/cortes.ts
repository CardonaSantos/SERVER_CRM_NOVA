import { Prisma, PrismaClient } from '@prisma/client';
import { estadoCobranzaPorPendientes } from '../../src/modules/cliente-cobranza/domain/policies/estado-cobranza.policy';
import {
  detalleDelMes,
  fechasDelMes,
} from '../../src/modules/facturacion/domain/policies/calendario-factura.policy';
import { Azar, DIA_MS, normalizarBusqueda, Tiempo } from './demo/base';
import {
  APELLIDOS,
  CALLES,
  NOMBRES_F,
  NOMBRES_M,
  SECTORES,
  SEGUNDOS_F,
  SEGUNDOS_M,
} from './demo/datos';
import { sembrarInicial } from './inicial';

/**
 * 70 clientes para probar el corte por mora, sin cuentas PPPoE, routers ni imágenes.
 *
 * Los planes usan los perfiles PPPoE del router de pruebas (PF15M…PF200M) y se enlazan
 * con los routers ya registrados en el CRM; el seed no crea routers ni se conecta a ellos.
 *
 * Repetible: cada cliente se reconoce por su DPI ficticio (9900000000001…0070) y el
 * catálogo por nombre; lo que ya existe no se toca. Las fechas salen del día en que se
 * crea cada cliente.
 */

/** Zonas en SOLO_LISTA y con 0 días de gracia: la primera jornada ya arma las listas. */
const ZONAS = [
  { nombre: 'Cortes A - paga el 5', diaGeneracion: 25, diaPago: 5 },
  { nombre: 'Cortes B - paga el 20', diaGeneracion: 10, diaPago: 20 },
];
const UMBRAL_CORTE = 2;
const PLANES = [
  { precio: 150, velocidad: '15 Mbps', perfil: 'PF15M' },
  { precio: 180, velocidad: '20 Mbps', perfil: 'PF20M' },
  { precio: 200, velocidad: '30 Mbps', perfil: 'PF30M' },
  { precio: 230, velocidad: '40 Mbps', perfil: 'PF40M' },
  { precio: 300, velocidad: '75 Mbps', perfil: 'PF75M' },
  { precio: 400, velocidad: '100 Mbps', perfil: 'PF100M' },
  { precio: 650, velocidad: '200 Mbps', perfil: 'PF200M' },
].map((p) => ({ ...p, nombre: `Plan ${p.velocidad} - Q${p.precio}` }));
const PREFIJO_DPI = '99000000';

type Grupo = 'MOROSO' | 'PENDIENTE' | 'AL_DIA';
type Caso = 'NORMAL' | 'ABONO_PARCIAL' | 'EXCLUIDO';

/** Por zona: 15 morosos (uno excluido y uno con abono), 10 con una pendiente, 10 al día. */
function repartoDeZona(): { grupo: Grupo; caso: Caso }[] {
  return Array.from({ length: 35 }, (_, i) => ({
    grupo: i < 15 ? 'MOROSO' : i < 25 ? 'PENDIENTE' : 'AL_DIA',
    caso: i === 0 ? 'EXCLUIDO' : i === 1 ? 'ABONO_PARCIAL' : 'NORMAL',
  }));
}

/** Un perfil por plan en cada router activo. No pisa una homologación que ya exista. */
async function homologarPerfiles(
  prisma: PrismaClient,
  empresaId: number,
  adminId: number,
  planes: { id: number; perfil: string }[],
): Promise<void> {
  const routers = await prisma.mikrotikRouter.findMany({
    where: { empresaId, activo: true },
  });
  if (routers.length === 0) {
    console.log(
      '  Perfiles PPPoE: no hay routers. Registra el tuyo y vuelve a correr el seed.',
    );
    return;
  }
  for (const router of routers) {
    const { count } = await prisma.pppoePerfilHomologacion.createMany({
      data: planes.map((p) => ({
        empresaId,
        mikrotikRouterId: router.id,
        servicioInternetId: p.id,
        codigoPerfil: p.perfil,
        creadoPorId: adminId,
      })),
      skipDuplicates: true,
    });
    console.log(`  Perfiles PPPoE de «${router.nombre}»: ${count} enlazados.`);
  }
}

async function catalogos(prisma: PrismaClient, empresaId: number, t: Tiempo) {
  const zonas: { id: number; diaGeneracion: number; diaPago: number }[] = [];
  for (const z of ZONAS) {
    const existente = await prisma.facturacionZona.findFirst({
      where: { empresaId, nombre: z.nombre, eliminadoEn: null },
    });
    const zona =
      existente ??
      (await prisma.facturacionZona.create({
        data: {
          empresaId,
          nombre: z.nombre,
          diaGeneracionFactura: z.diaGeneracion,
          diaPago: z.diaPago,
          suspenderTrasFacturas: UMBRAL_CORTE,
          diasGraciaCorte: 0,
          modoCorte: 'SOLO_LISTA',
          // Más de un mes atrás: se puede subir a «con aprobación» desde la UI.
          modoCorteDesde: t.dia(-60, 9),
          enviarRecordatorio: false,
          enviarAvisoPago: false,
          enviarRecordatorio1: false,
          enviarRecordatorio2: false,
          enviarRecordatorioGeneracion: false,
          whatsapp: false,
          telegram: false,
        },
      }));
    zonas.push({
      id: zona.id,
      diaGeneracion: zona.diaGeneracionFactura,
      diaPago: zona.diaPago,
    });
  }

  const planes: {
    id: number;
    nombre: string;
    precio: number;
    perfil: string;
  }[] = [];
  for (const p of PLANES) {
    const existente = await prisma.servicioInternet.findFirst({
      where: { empresaId, nombre: p.nombre, eliminadoEn: null },
    });
    const plan =
      existente ??
      (await prisma.servicioInternet.create({
        data: {
          empresaId,
          nombre: p.nombre,
          velocidad: p.velocidad,
          precio: p.precio,
        },
      }));
    planes.push({ ...plan, perfil: p.perfil });
  }

  const departamento = await prisma.departamento.findUniqueOrThrow({
    where: { nombre: 'Huehuetenango' },
  });
  const sectores: ((typeof SECTORES)[number] & {
    id: number;
    municipioId: number;
    departamentoId: number;
  })[] = [];
  for (const s of SECTORES) {
    const municipio = await prisma.municipio.findFirstOrThrow({
      where: { nombre: s.municipio, departamentoId: departamento.id },
    });
    const sector =
      (await prisma.sector.findFirst({
        where: { nombre: s.nombre, municipioId: municipio.id },
      })) ??
      (await prisma.sector.create({
        data: {
          nombre: s.nombre,
          descripcion: s.descripcion,
          municipioId: municipio.id,
        },
      }));
    sectores.push({
      ...s,
      id: sector.id,
      municipioId: municipio.id,
      departamentoId: departamento.id,
    });
  }
  return { zonas, planes, sectores };
}

/** Periodos ya generados de la zona (los últimos 6), del más antiguo al más nuevo. */
function periodosGenerados(
  zona: { diaGeneracion: number; diaPago: number },
  t: Tiempo,
) {
  const salida: { anio: number; mes: number; emision: Date }[] = [];
  for (let delta = -8; delta <= 0; delta++) {
    const gen = t.mes(delta);
    const emision = t.diaDeMes(gen.anio, gen.mes, zona.diaGeneracion, 7);
    if (emision > t.ahora) continue;
    // Si el día de pago es anterior al de generación, factura el mes siguiente.
    const periodo =
      zona.diaPago < zona.diaGeneracion ? t.mes(delta + 1) : t.mes(delta);
    salida.push({ ...periodo, emision });
  }
  return salida.slice(-6);
}

export async function sembrarCortes(
  prisma: PrismaClient,
  env: NodeJS.ProcessEnv = process.env,
  ahora: Date = new Date(),
): Promise<void> {
  const { empresaId, adminId } = await sembrarInicial(prisma, env);
  console.log('Seed de cortes:');
  const t = new Tiempo(ahora);
  const { zonas, planes, sectores } = await catalogos(prisma, empresaId, t);
  await homologarPerfiles(prisma, empresaId, adminId, planes);

  const fichas = zonas.flatMap((zona) =>
    repartoDeZona().map((r) => ({ ...r, zona })),
  );
  let creados = 0;

  for (const [i, ficha] of fichas.entries()) {
    const dpi = `${PREFIJO_DPI}${String(i + 1).padStart(5, '0')}`;
    if (await prisma.clienteInternet.findFirst({ where: { dpi } })) continue;

    // Semilla por cliente: saltarse los existentes no cambia a los demás.
    const azar = new Azar(7000 + i);
    const digitos = (n: number) =>
      Array.from({ length: n }, () => azar.entero(0, 9)).join('');
    const telefono = () => `${azar.elegir(['3', '4', '5'])}${digitos(7)}`;

    const mujer = azar.probabilidad(0.5);
    const nombre = mujer
      ? `${azar.elegir(NOMBRES_F)} ${azar.elegir(SEGUNDOS_F)}`
      : `${azar.elegir(NOMBRES_M)} ${azar.elegir(SEGUNDOS_M)}`;
    const apellidos = `${azar.elegir(APELLIDOS)} ${azar.elegir(APELLIDOS)}`;
    const sector = sectores[i % sectores.length];
    const plan = planes[azar.entero(0, planes.length - 1)];
    const instalacion = t.dia(-azar.entero(300, 900), azar.entero(9, 16));
    const pariente = `${azar.elegir([...NOMBRES_F, ...NOMBRES_M])} ${apellidos.split(' ')[0]}`;

    // Datos de contacto como llegan en una base real: con guiones, dos números
    // en un campo y la relación escrita dentro del nombre.
    const principal = telefono();
    const telefonoCliente =
      i % 9 === 4
        ? `${principal},${telefono()}`
        : i % 11 === 6
          ? `${principal.slice(0, 4)}-${principal.slice(4)}`
          : principal;
    const referencia = telefono();

    const periodos = periodosGenerados(ficha.zona, t);
    const vencidos = periodos.filter(
      (p) => fechasDelMes(p, ficha.zona.diaPago).fechaPagoEsperada < t.hoy,
    ).length;
    const porVencer = periodos.length - vencidos;
    // Morosos: 2 o 3 vencidas, más la del mes si todavía no vence (siempre 3 o más sin pagar).
    const sinPagar =
      ficha.grupo === 'MOROSO'
        ? porVencer + (porVencer > 0 ? 2 : 3) + (i % 3 === 0 ? 1 : 0)
        : ficha.grupo === 'PENDIENTE'
          ? 1
          : 0;

    await prisma.$transaction(async (tx) => {
      const cliente = await tx.clienteInternet.create({
        data: {
          empresaId,
          asesorId: adminId,
          nombre,
          apellidos,
          searchNombre: normalizarBusqueda(`${nombre} ${apellidos}`),
          dpi,
          telefono: telefonoCliente,
          direccion: `${azar.elegir(CALLES)} ${azar.entero(1, 12)}-${String(azar.entero(1, 60)).padStart(2, '0')}, ${sector.nombre}, ${sector.municipio}`,
          contactoReferenciaNombre:
            i % 7 === 3 ? `${pariente} (hermano)` : pariente,
          contactoReferenciaTelefono: i % 13 === 8 ? null : referencia,
          observaciones: 'Cliente de prueba para cortes por mora.',
          nota:
            i % 10 === 2
              ? `Llamar antes de visitar. Otro número: ${telefono()}`
              : null,
          ssidRouter: `RED-${String(1000 + i)}`,
          contrasenaWifi: `wifi${digitos(6)}`,
          fechaInstalacion: instalacion,
          creadoEn: new Date(instalacion.getTime() - 3 * DIA_MS),
          servicioInternetId: plan.id,
          sectorId: sector.id,
          municipioId: sector.municipioId,
          departamentoId: sector.departamentoId,
          facturacionZonaId: ficha.zona.id,
          estadoCliente: 'ACTIVO',
          estadoCobranza: estadoCobranzaPorPendientes(sinPagar),
          ...(ficha.caso === 'EXCLUIDO' && {
            excluirCorteAutomatico: true,
            motivoExclusionCorte: 'Convenio de pago (caso de prueba).',
            excluidoCortePorId: adminId,
            excluidoCorteEn: t.pasado(t.dia(-3, 11)),
          }),
          ubicacion: {
            create: {
              empresaId,
              latitud: sector.lat + (azar.siguiente() - 0.5) * 0.008,
              longitud: sector.lng + (azar.siguiente() - 0.5) * 0.008,
            },
          },
          IP: {
            create: {
              direccionIp: `10.90.${sector.red}.${10 + i}`,
              gateway: `10.90.${sector.red}.1`,
              mascara: '255.255.255.0',
            },
          },
          ContratoServicioInternet: {
            create: {
              fechaInstalacionProgramada: instalacion,
              costoInstalacion: azar.elegir([0, 150, 250, 350]),
              fechaPago: instalacion,
              observaciones: 'Instalación residencial.',
            },
          },
          contactos: {
            create:
              i % 3 === 0
                ? [
                    {
                      nombre: pariente,
                      // Uno de cada dos repite el teléfono de la referencia.
                      telefono: i % 6 === 0 ? referencia : telefono(),
                      relacion: azar.elegir([
                        'FAMILIAR',
                        'CONYUGE',
                        'PAGADOR',
                      ] as const),
                    },
                  ]
                : [],
          },
        },
      });

      for (const [k, periodo] of periodos.entries()) {
        const fechas = fechasDelMes(periodo, ficha.zona.diaPago);
        const debe = k >= periodos.length - sinPagar;
        const abono =
          ficha.caso === 'ABONO_PARCIAL' && k === periodos.length - sinPagar
            ? 50
            : 0;
        const pagado = debe ? abono : plan.precio;
        const vencida = fechas.fechaPagoEsperada < t.hoy;
        const fechaPago =
          pagado > 0
            ? t.pasado(
                new Date(
                  periodo.emision.getTime() + azar.entero(1, 8) * DIA_MS,
                ),
              )
            : null;
        const estado: Prisma.FacturaInternetCreateInput['estadoFacturaInternet'] =
          !debe
            ? 'PAGADA'
            : abono
              ? 'PARCIAL'
              : vencida
                ? 'VENCIDA'
                : 'PENDIENTE';

        const factura = await tx.facturaInternet.create({
          data: {
            empresaId,
            clienteId: cliente.id,
            facturacionZonaId: ficha.zona.id,
            periodo: fechas.periodo,
            montoPago: plan.precio,
            saldoPendiente: plan.precio - pagado,
            estadoFacturaInternet: estado,
            fechaPagoEsperada: fechas.fechaPagoEsperada,
            fechaPagada: estado === 'PAGADA' ? fechaPago : null,
            creadoEn: periodo.emision,
            detalleFactura: detalleDelMes(periodo, plan),
            nombreClienteFactura: `${nombre} ${apellidos}`,
          },
        });
        if (fechaPago) {
          await tx.pagoFacturaInternet.create({
            data: {
              facturaInternetId: factura.id,
              clienteId: cliente.id,
              montoPagado: pagado,
              metodoPago: 'EFECTIVO',
              origen: 'OFICINA',
              cobradorId: adminId,
              fechaPago,
              creadoEn: fechaPago,
            },
          });
        }
      }
    });
    creados++;
  }
  console.log(
    `  Clientes: ${creados} creados, ${fichas.length - creados} ya existían.`,
  );
  await resumen(prisma, zonas, t);
}

/** Lo que debería salir al correr la cobranza, contado sobre la base. */
async function resumen(
  prisma: PrismaClient,
  zonas: { id: number }[],
  t: Tiempo,
): Promise<void> {
  console.log('  Esperado en la lista de corte de hoy:');
  for (const { id } of zonas) {
    const zona = await prisma.facturacionZona.findUniqueOrThrow({
      where: { id },
    });
    const clientes = await prisma.clienteInternet.findMany({
      where: { facturacionZonaId: id, dpi: { startsWith: PREFIJO_DPI } },
      select: {
        estadoCliente: true,
        estadoCobranza: true,
        excluirCorteAutomatico: true,
        facturaInternet: {
          where: {
            estadoFacturaInternet: {
              in: ['PENDIENTE', 'PARCIAL', 'VENCIDA'],
            },
            fechaPagoEsperada: { lt: t.hoy },
          },
          select: { saldoPendiente: true },
        },
      },
    });
    const conteo = (estado: string) =>
      clientes.filter((c) => c.estadoCobranza === estado).length;
    const cortables = clientes.filter(
      (c) =>
        c.estadoCliente === 'ACTIVO' &&
        !c.excluirCorteAutomatico &&
        c.facturaInternet.length >= (zona.suspenderTrasFacturas ?? Infinity),
    );
    const monto = cortables
      .flatMap((c) => c.facturaInternet)
      .reduce((s, f) => s + (f.saldoPendiente ?? 0), 0);
    console.log(
      `    ${zona.nombre} (${zona.modoCorte}, umbral ${zona.suspenderTrasFacturas}, gracia ${zona.diasGraciaCorte}): ` +
        `${cortables.length} clientes, Q${monto.toFixed(2)} vencidos. ` +
        `Cartera: ${conteo('MOROSO')} morosos, ${conteo('ATRASADO')} atrasados, ${conteo('PAGO_PENDIENTE')} con 1 pendiente, ${conteo('AL_DIA')} al día.`,
    );
  }
}
