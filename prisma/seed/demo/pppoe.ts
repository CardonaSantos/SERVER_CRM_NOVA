import { Contexto, UsuarioDemo } from './base';
import { ClienteSembrado } from './clientes';

type Tipo =
  | 'CREAR_SECRET'
  | 'ACTIVAR_SECRET'
  | 'SUSPENDER_SERVICIO'
  | 'ELIMINAR_SECRET';
type EstadoCuenta =
  | 'PENDIENTE_ACTIVACION'
  | 'ACTIVA'
  | 'SUSPENDIDA'
  | 'ELIMINADA'
  | 'EN_INSTALACION';

const PASOS: Record<Tipo, string[]> = {
  CREAR_SECRET: [
    'CONECTAR_ROUTER',
    'BUSCAR_SECRET',
    'AGREGAR_SECRET',
    'CONFIRMAR_SECRET',
  ],
  ACTIVAR_SECRET: ['CONECTAR_ROUTER', 'BUSCAR_SECRET', 'HABILITAR_SECRET'],
  SUSPENDER_SERVICIO: [
    'CONECTAR_ROUTER',
    'BUSCAR_SECRET',
    'DESHABILITAR_SECRET',
    'REMOVER_SESION_ACTIVA',
  ],
  ELIMINAR_SECRET: [
    'CONECTAR_ROUTER',
    'BUSCAR_SECRET',
    'REMOVER_SESION_ACTIVA',
    'ELIMINAR_SECRET',
  ],
};

const ACCION: Record<Tipo, string> = {
  CREAR_SECRET: 'SECRET_CREADO',
  ACTIVAR_SECRET: 'SERVICIO_ACTIVADO',
  SUSPENDER_SERVICIO: 'SERVICIO_SUSPENDIDO',
  ELIMINAR_SECRET: 'SECRET_ELIMINADO',
};

const CUENTA: Record<Tipo, [EstadoCuenta, EstadoCuenta]> = {
  CREAR_SECRET: ['EN_INSTALACION', 'ACTIVA'],
  ACTIVAR_SECRET: ['SUSPENDIDA', 'ACTIVA'],
  SUSPENDER_SERVICIO: ['ACTIVA', 'SUSPENDIDA'],
  ELIMINAR_SECRET: ['ACTIVA', 'ELIMINADA'],
};

function comando(paso: string, usuario: string, perfil: string): string {
  switch (paso) {
    case 'CONECTAR_ROUTER':
      return 'ssh crm-auto@router';
    case 'BUSCAR_SECRET':
      return `/ppp secret print where name="${usuario}"`;
    case 'AGREGAR_SECRET':
      return `/ppp secret add name="${usuario}" profile="${perfil}" service=pppoe password=******`;
    case 'CONFIRMAR_SECRET':
      return `/ppp secret print where name="${usuario}"`;
    case 'HABILITAR_SECRET':
      return `/ppp secret enable [find name="${usuario}"]`;
    case 'DESHABILITAR_SECRET':
      return `/ppp secret disable [find name="${usuario}"]`;
    case 'REMOVER_SESION_ACTIVA':
      return `/ppp active remove [find name="${usuario}"]`;
    default:
      return `/ppp secret remove [find name="${usuario}"]`;
  }
}

let secuencia = 0;

/** Una operación PPPoE ya terminada, con sus pasos y su auditoría, como la deja el servidor. */
export async function registrarOperacionPppoe(
  ctx: Contexto,
  input: {
    cliente: ClienteSembrado;
    tipo: Tipo;
    origen: 'OPERADOR' | 'SISTEMA' | 'COBRANZA_AUTOMATICA';
    en: Date;
    operador: UsuarioDemo | null;
    instalacionId?: number;
    desinstalacionId?: number;
    motivo?: string;
    fallida?: boolean;
    reintentoDeId?: number;
  },
): Promise<number> {
  const { prisma, empresaId, azar } = ctx;
  const c = input.cliente;
  const usuario = `${c.id}`;
  const pasos = PASOS[input.tipo];
  const duraciones = pasos.map(() => azar.entero(180, 1400));
  const total = duraciones.reduce((s, d) => s + d, 0);
  const fin = new Date(input.en.getTime() + total);
  secuencia++;

  const op = await prisma.pppoeOperacion.create({
    data: {
      empresaId,
      cuentaPppoeId: c.cuentaId!,
      mikrotikRouterId: c.routerId,
      perfilHomologacionId: c.perfilPppoeId,
      instalacionId: input.instalacionId,
      desinstalacionId: input.desinstalacionId,
      reintentoDeId: input.reintentoDeId,
      numeroIntento: input.reintentoDeId ? 2 : 1,
      claveIdempotencia: `demo-${input.tipo.toLowerCase()}-${c.id}-${secuencia}`,
      tipo: input.tipo,
      origen: input.origen,
      canal: 'SSH',
      estado: input.fallida ? 'FALLIDA' : 'EXITOSA',
      iniciadoPorId: input.operador?.id,
      usuarioPppoeSnapshot: usuario,
      codigoPerfilSnapshot: c.perfilPppoeCodigo,
      routerHostSnapshot: c.router === 'central' ? '10.255.0.1' : '10.255.0.2',
      routerPuertoSnapshot: 22,
      motivo: input.motivo,
      resultado: input.fallida ? undefined : { ok: true, pasos: pasos.length },
      errorCodigo: input.fallida ? 'ROUTER_NO_RESPONDE' : null,
      errorMensaje: input.fallida ? 'El router no respondió en 10 s.' : null,
      iniciadoEn: input.en,
      finalizadoEn: input.fallida ? new Date(input.en.getTime() + 10_000) : fin,
      duracionMs: input.fallida ? 10_000 : total,
      creadoEn: input.en,
    },
  });

  let inicio = input.en.getTime();
  await prisma.pppoeOperacionPaso.createMany({
    data: pasos.map((tipo, orden) => {
      const fallo = input.fallida && orden === 0;
      const omitido = input.fallida && orden > 0;
      const dur = fallo ? 10_000 : duraciones[orden];
      const paso = {
        operacionId: op.id,
        tipo: tipo as never,
        orden: orden + 1,
        estado: (fallo ? 'FALLIDO' : omitido ? 'OMITIDO' : 'EXITOSO') as never,
        comandoSanitizado: omitido
          ? null
          : comando(tipo, usuario, c.perfilPppoeCodigo),
        respuestaSanitizada: fallo || omitido ? null : 'ok',
        errorCodigo: fallo ? 'ROUTER_NO_RESPONDE' : null,
        errorMensaje: fallo
          ? 'Tiempo de espera agotado al conectar por SSH.'
          : null,
        iniciadoEn: omitido ? null : new Date(inicio),
        finalizadoEn: omitido ? null : new Date(inicio + dur),
        duracionMs: omitido ? null : dur,
        creadoEn: new Date(inicio),
      };
      inicio += omitido ? 0 : dur;
      return paso;
    }),
  });

  const [antes, despues] = CUENTA[input.tipo];
  const comun = {
    empresaId,
    clienteId: c.id,
    accesoInternetId: c.accesoId,
    cuentaPppoeId: c.cuentaId,
    perfilHomologacionId: c.perfilPppoeId,
    instalacionId: input.instalacionId,
    desinstalacionId: input.desinstalacionId,
    operacionId: op.id,
    operadorId: input.operador?.id,
    origen: input.origen,
    usuarioPppoeSnapshot: usuario,
    perfilCodigoSnapshot: c.perfilPppoeCodigo,
    operadorNombreSnapshot: input.operador?.nombre ?? 'Sistema',
  } as const;
  await prisma.pppoeAuditoria.createMany({
    data: [
      {
        ...comun,
        accion: 'OPERACION_CREADA',
        descripcion: `Operación ${input.tipo} creada`,
        creadoEn: input.en,
      },
      input.fallida
        ? {
            ...comun,
            accion: 'OPERACION_FALLIDA',
            descripcion: 'El router no respondió',
            creadoEn: new Date(input.en.getTime() + 10_000),
          }
        : {
            ...comun,
            accion: ACCION[input.tipo] as never,
            descripcion: `Operación ${input.tipo} completada en el router`,
            estadoCuentaAnterior: antes,
            estadoCuentaNuevo: despues,
            creadoEn: fin,
          },
    ],
  });
  return op.id;
}
