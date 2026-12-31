/**
 * Prueba del corte por mora, paso 2: hace de cron del servidor con el código
 * real. Revisa la mora de las zonas que cortan, arma el lote y queda encendido:
 * cuando el lote se aprueba en la web, corta en el router mostrando cada
 * cliente y lo que tarda.
 *
 * WhatsApp y push son simulados: no sale ningún mensaje. Con `--numero=` los
 * WhatsApp de ese número salen de verdad (ver pruebas-cortes-mensajes.ts) y se
 * puede dar más de una vuelta el mismo día. Corta de verdad en el router: solo
 * corre con la base local y cuando el único router activo es el de testeo. No
 * toca las zonas en solo lista o desactivadas. Se puede repetir.
 *
 *   npm run start:dev                        (en otra terminal, para la web)
 *   npm run cortes:jornada
 *   npm run cortes:jornada -- --pausa=3      (segundos entre clientes, para mirar)
 *   npm run cortes:jornada -- --numero=XXXXXXXX
 *                                            (envío real a ese número)
 *
 * Teclas: r = repaso (reintenta los fallidos) · q = salir.
 */
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { Test, TestingModule } from '@nestjs/testing';
import { RELOJ, RelojPort } from '../src/common/reloj/reloj.port';
import {
  COBRANZA_CONFIG,
  CobranzaConfig,
} from '../src/modules/cobranza/application/ports/cobranza-config.port';
import { CortarRenglonService } from '../src/modules/cobranza/application/services/cortar-renglon.service';
import { ArmarLoteCorteUseCase } from '../src/modules/cobranza/application/use-cases/armar-lote-corte.use-case';
import { EjecutarLoteCorteUseCase } from '../src/modules/cobranza/application/use-cases/ejecutar-lote-corte.use-case';
import { EvaluarMoraZonaUseCase } from '../src/modules/cobranza/application/use-cases/evaluar-mora-zona.use-case';
import { LiberarLotesCorteUseCase } from '../src/modules/cobranza/application/use-cases/liberar-lotes-corte.use-case';
import { ListarLotesPorEjecutarUseCase } from '../src/modules/cobranza/application/use-cases/listar-lotes-por-ejecutar.use-case';
import { ListarZonasCobranzaUseCase } from '../src/modules/cobranza/application/use-cases/listar-zonas-cobranza.use-case';
import { ListarZonasConLotesAbiertosUseCase } from '../src/modules/cobranza/application/use-cases/listar-zonas-con-lotes-abiertos.use-case';
import { ReconciliarSuspendidosUseCase } from '../src/modules/cobranza/application/use-cases/reconciliar-suspendidos.use-case';
import { zonaCorta } from '../src/modules/cobranza/domain/policies/lote-ejecutable.policy';
import {
  PROVEEDOR_MENSAJES,
  ProveedorMensajesPort,
} from '../src/modules/mensajeria-cliente/application/ports/proveedor-mensajes.port';
import { DespacharComunicacionesUseCase } from '../src/modules/mensajeria-cliente/application/use-cases/despachar-comunicaciones.use-case';
import {
  ENVIADOR_PUSH,
  EnviadorPushPort,
  MensajePush,
} from '../src/modules/notificacion/application/ports/enviador-push.port';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  PROVEEDOR_PLANTILLAS,
  ProveedorPlantillasPort,
} from '../src/modules/mensajeria-cliente/application/ports/proveedor-plantillas.port';
import { MetaGraphAdapter } from '../src/modules/mensajeria-cliente/infra/meta/meta-graph.adapter';
import { ProveedorMensajesMetaAdapter } from '../src/modules/mensajeria-cliente/infra/meta/proveedor-mensajes-meta.adapter';
import {
  apagarOtrosNumeros,
  leerNumero,
  revisarPlantillas,
  SoloMiNumero,
} from './pruebas-cortes-mensajes';

const PLANTILLAS_DE_PRUEBA = {
  AVISO_MORA_PLANTILLA: 'prueba_aviso_mora',
  SUSPENSION_SERVICIO_PLANTILLA: 'prueba_suspension',
  REACTIVACION_SERVICIO_PLANTILLA: 'prueba_reactivacion',
};

const CREDENCIALES_WHATSAPP = [
  'WHATSAPP_API_TOKEN',
  'WHATSAPP_PHONE_ID',
  'WHATSAPP_WABA_ID',
];

class WhatsappSimulado implements ProveedorMensajesPort {
  enviados = 0;

  enviar(): Promise<{ mensajeId: string }> {
    this.enviados++;
    return Promise.resolve({
      mensajeId: `simulado-${Date.now()}-${this.enviados}`,
    });
  }
}

class PushSimulado implements EnviadorPushPort {
  disponible(): boolean {
    return true;
  }

  enviar(mensaje: MensajePush) {
    return Promise.resolve({
      exitosos: mensaje.tokens.length,
      fallidos: 0,
      tokensInvalidos: [],
    });
  }
}

/**
 * Comprueba el `.env` y deja el entorno de ESTE proceso: corte encendido y
 * ninguna tarea programada; sin `--numero=`, mensajes simulados. Lo que ya
 * está en el entorno manda sobre el `.env`, que no se modifica.
 */
function prepararEntorno(real: boolean): string[] {
  const archivo = parseEnv(readFileSync('.env', 'utf8')) as Record<
    string,
    string
  >;
  const valor = (nombre: string) =>
    process.env[nombre] ?? archivo[nombre] ?? '';

  const destino = new URL(valor('DATABASE_URL_CRM'));
  if (!['localhost', '127.0.0.1'].includes(destino.hostname)) {
    throw new Error('La base de datos no es local: no se hace nada.');
  }
  const encendido = (nombre: string) =>
    valor(nombre).trim().toLowerCase() === 'true';
  // Con envío real el servidor local necesita la mensajería: avisa al reactivar.
  const prohibidos = [
    'TAREAS_PROGRAMADAS_ACTIVAS',
    ...(real ? [] : ['MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO']),
  ];
  for (const nombre of prohibidos) {
    if (encendido(nombre)) {
      throw new Error(
        `${nombre} está en true: el servidor local haría envíos o correría la jornada real. Quítalo del .env, reinicia start:dev y vuelve a correr.`,
      );
    }
  }

  const sinPlantilla = Object.keys(PLANTILLAS_DE_PRUEBA).filter(
    (nombre) => !valor(nombre).trim(),
  );

  if (real) {
    const faltan = [
      ...CREDENCIALES_WHATSAPP,
      ...Object.keys(PLANTILLAS_DE_PRUEBA),
    ].filter((nombre) => !valor(nombre).trim());
    if (faltan.length > 0) {
      throw new Error(
        `Para enviar de verdad faltan en el .env: ${faltan.join(', ')}.`,
      );
    }
    if (!encendido('MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO')) {
      console.log(
        'Aviso: sin MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO=true, start:dev no envía el mensaje de reactivación.',
      );
    }
  }

  process.env.DATABASE_URL_CRM = valor('DATABASE_URL_CRM');
  process.env.TAREAS_PROGRAMADAS_ACTIVAS = 'false';
  process.env.COBRANZA_CORTE_ACTIVO = 'true';
  process.env.MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO = 'true';
  for (const [nombre, prueba] of Object.entries(PLANTILLAS_DE_PRUEBA)) {
    process.env[nombre] = valor(nombre).trim() || prueba;
  }
  // Aunque un doble fallara, sin credenciales no hay cómo enviar.
  for (const nombre of real ? [] : CREDENCIALES_WHATSAPP) {
    process.env[nombre] = '';
  }
  process.env.FIREBASE_PRIVATE_KEY = '';

  console.log(`Base de datos: ${destino.hostname}${destino.pathname}`);
  return sinPlantilla;
}

/**
 * El servidor completo sin `init()`: no arrancan crons, listeners, sockets ni
 * el puerto HTTP.
 */
async function armarServidor(destino: string | null) {
  const { AppModule } = await import('../src/app.module');
  const push = new PushSimulado();
  let whatsapp: WhatsappSimulado | SoloMiNumero = new WhatsappSimulado();
  const mensajes = Test.createTestingModule({
    imports: [AppModule],
  }).overrideProvider(PROVEEDOR_MENSAJES);
  const servidor = await (
    destino
      ? mensajes.useFactory({
          factory: (meta: MetaGraphAdapter) =>
            (whatsapp = new SoloMiNumero(
              new ProveedorMensajesMetaAdapter(meta),
              destino,
            )),
          inject: [MetaGraphAdapter],
        })
      : mensajes.useValue(whatsapp)
  )
    .overrideProvider(ENVIADOR_PUSH)
    .useValue(push)
    .compile();

  const de = <T>(token: unknown): T =>
    servidor.get<T>(token as never, { strict: false });
  if (de(PROVEEDOR_MENSAJES) !== whatsapp || de(ENVIADOR_PUSH) !== push) {
    throw new Error('Los envíos no quedaron controlados: no se hace nada.');
  }
  return { servidor, whatsapp };
}

function piezas(servidor: TestingModule) {
  const de = <T>(token: unknown): T =>
    servidor.get<T>(token as never, { strict: false });
  return {
    prisma: de<PrismaService>(PrismaService),
    plantillas: de<ProveedorPlantillasPort>(PROVEEDOR_PLANTILLAS),
    reloj: de<RelojPort>(RELOJ),
    config: de<CobranzaConfig>(COBRANZA_CONFIG),
    zonas: de<ListarZonasCobranzaUseCase>(ListarZonasCobranzaUseCase),
    reconciliar: de<ReconciliarSuspendidosUseCase>(
      ReconciliarSuspendidosUseCase,
    ),
    evaluar: de<EvaluarMoraZonaUseCase>(EvaluarMoraZonaUseCase),
    despachar: de<DespacharComunicacionesUseCase>(
      DespacharComunicacionesUseCase,
    ),
    conLotes: de<ListarZonasConLotesAbiertosUseCase>(
      ListarZonasConLotesAbiertosUseCase,
    ),
    liberar: de<LiberarLotesCorteUseCase>(LiberarLotesCorteUseCase),
    armar: de<ArmarLoteCorteUseCase>(ArmarLoteCorteUseCase),
    porEjecutar: de<ListarLotesPorEjecutarUseCase>(
      ListarLotesPorEjecutarUseCase,
    ),
    ejecutar: de<EjecutarLoteCorteUseCase>(EjecutarLoteCorteUseCase),
    cortarRenglon: de<CortarRenglonService>(CortarRenglonService),
  };
}

type Piezas = ReturnType<typeof piezas>;
type ZonaDeCorte = Awaited<
  ReturnType<ListarZonasCobranzaUseCase['execute']>
>[number];

/** `q` o Ctrl+C salen (tras el cliente en curso); `r` pide un repaso. */
function escucharTeclas() {
  let salir = false;
  let repaso = false;
  const alTeclear = (tecla: string) => {
    if (tecla === 'r') repaso = true;
    if (tecla !== 'q' && tecla !== '\u0003') return;
    salir = true;
    process.stdout.write('\n  (saliendo al terminar lo que está en curso)\n');
  };
  process.stdin.setRawMode(true);
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', alTeclear);
  process.stdin.resume();
  return {
    salir: () => salir,
    repasoPedido: () => repaso,
    tomarRepaso: () => {
      const pedido = repaso;
      repaso = false;
      return pedido;
    },
    soltar: () => {
      process.stdin.off('data', alTeclear);
      process.stdin.setRawMode(false);
      process.stdin.pause();
    },
  };
}

type Teclas = ReturnType<typeof escucharTeclas>;

const dormir = (ms: number) =>
  new Promise<void>((listo) => setTimeout(listo, ms));

async function nombresDeZona(p: Piezas): Promise<Map<number, string>> {
  const zonas = await p.prisma.facturacionZona.findMany({
    where: { eliminadoEn: null },
    select: { id: true, nombre: true },
  });
  return new Map(zonas.map((z) => [z.id, z.nombre]));
}

async function routerDeTesteo(p: Piezas) {
  const activos = await p.prisma.mikrotikRouter.findMany({
    where: { activo: true },
    select: { id: true, nombre: true },
  });
  if (activos.length !== 1 || !/testeo/i.test(activos[0].nombre)) {
    throw new Error(
      'Debe haber un solo router activo y ser el de testeo: no se hace nada.',
    );
  }
  return activos[0];
}

async function renglonesDe(p: Piezas, loteId: number) {
  const renglones = await p.prisma.renglonCorte.findMany({
    where: { loteCorteId: loteId },
    select: {
      id: true,
      clienteId: true,
      cuentaPppoeId: true,
      mikrotikRouterId: true,
      estado: true,
      facturasVencidas: true,
      errorCodigo: true,
    },
    orderBy: { id: 'asc' },
  });
  const cuentas = await p.prisma.clientePppoeCuenta.findMany({
    where: {
      id: { in: renglones.flatMap((r) => r.cuentaPppoeId ?? []) },
    },
    select: { id: true, usuario: true },
  });
  const usuarios = new Map(cuentas.map((c) => [c.id, c.usuario]));
  return renglones.map((r) => ({
    ...r,
    usuario: usuarios.get(r.cuentaPppoeId ?? 0) ?? '—',
  }));
}

function lotesAbiertos(p: Piezas, zonaIds: number[]) {
  return p.prisma.loteCorte.findMany({
    where: {
      facturacionZonaId: { in: zonaIds },
      modo: 'REAL',
      estado: {
        in: [
          'PENDIENTE_APROBACION',
          'APROBADO',
          'EN_EJECUCION',
          'COMPLETADO_CON_PENDIENTES',
        ],
      },
    },
    select: { id: true, facturacionZonaId: true, estado: true },
    orderBy: { id: 'asc' },
  });
}

async function mostrarLote(p: Piezas, loteId: number, titulo: string) {
  console.log(`\n${titulo}`);
  console.table(
    (await renglonesDe(p, loteId)).map((r) => ({
      cliente: r.clienteId,
      'usuario PPPoE': r.usuario,
      vencidas: r.facturasVencidas,
      estado: r.estado,
      código: r.errorCodigo ?? '',
    })),
  );
}

async function despacharCola(p: Piezas, cuando: string) {
  const r = await p.despachar.execute({ continuar: () => true });
  console.log(
    `\nCola de WhatsApp (${cuando}): ${r.enviadas} dados por enviados` +
      ` · ${r.omitidas} omitidos · ${r.noEntregables} sin número` +
      ` · ${r.fallidas} fallidos`,
  );
}

/** Lo mismo que las etapas de cobranza de la jornada, en su orden. */
async function correrJornada(
  p: Piezas,
  nombres: Map<number, string>,
  otraVuelta: boolean,
) {
  const fechaOperativa = p.reloj.fechaOperativa();
  const continuar = () => true;
  const zonas = await p.zonas.execute();
  const cortan = zonas.filter((z) => zonaCorta(z.modoCorte));

  console.log('\n1. Revisar suspendidos');
  const rec = await p.reconciliar.execute({ fechaOperativa, continuar });
  console.log(
    `   revisados ${rec.revisados} · cerrados ${JSON.stringify(rec.cerrados)}`,
  );

  console.log('\n2. Evaluar la mora y abrir casos');
  for (const zona of cortan) {
    const r = await p.evaluar.execute({ zona, fechaOperativa, continuar });
    console.log(
      `   ${nombres.get(zona.zonaId)}: ${r.evaluados} clientes evaluados` +
        ` · ${r.abiertos} casos nuevos · cerrados ${JSON.stringify(r.cerrados)}`,
    );
    for (const e of r.errores) console.log(`   ! ${e.referencia} ${e.codigo}`);
  }

  // En producción el aviso sale al final de la jornada y el lote se arma al día
  // siguiente; aquí se despacha antes para verlo el mismo día.
  await despacharCola(p, 'avisos de mora');

  console.log('\n3. Liberar lotes viejos');
  for (const zonaId of await p.conLotes.execute()) {
    const r = await p.liberar.execute({
      zonaId,
      zona: zonas.find((z) => z.zonaId === zonaId) ?? null,
      fechaOperativa,
    });
    console.log(
      `   ${nombres.get(zonaId)}: ${r.cancelados} cancelados · ${r.descartados} clientes descartados`,
    );
  }

  console.log('\n4. Armar el lote del día (no toca el router)');
  if (otraVuelta) {
    // Producción arma un lote por zona y día. Para repetir la prueba, el de hoy
    // que ya terminó deja de contar como el de la jornada.
    const { count } = await p.prisma.loteCorte.updateMany({
      where: {
        facturacionZonaId: { in: cortan.map((z) => z.zonaId) },
        fechaOperativa: new Date(`${fechaOperativa}T00:00:00.000Z`),
        origen: 'CRON',
        estado: { in: ['COMPLETADO', 'CANCELADO'] },
      },
      data: { origen: 'MANUAL' },
    });
    if (count > 0) console.log('   (otra vuelta: el lote de hoy ya terminó)');
  }
  for (const zona of cortan) {
    const r = await p.armar.execute({ zona, fechaOperativa });
    const detalle =
      r.resultado === 'ARMADO'
        ? `lote ${r.loteId}, ${r.estado}`
        : r.resultado === 'YA_ARMADO'
          ? 'la zona ya tuvo su lote hoy (es uno por día)'
          : 'no hay casos listos para cortar';
    console.log(`   ${nombres.get(zona.zonaId)}: ${detalle}`);
    for (const e of r.errores) console.log(`   ! ${e.referencia} ${e.codigo}`);
  }
}

/**
 * Envuelve el corte real de cada cliente para verlo y medirlo en vivo.
 * Devuelve la función que corta un lote aprobado.
 */
function prepararCorte(
  p: Piezas,
  routerId: number,
  teclas: Teclas,
  pausa: number,
) {
  const usuarios = new Map<number, string>();
  let tiempos: number[] = [];
  const original = p.cortarRenglon.cortar.bind(
    p.cortarRenglon,
  ) as CortarRenglonService['cortar'];

  p.cortarRenglon.cortar = async (renglon) => {
    process.stdout.write(
      `  cliente ${renglon.clienteId} · PPPoE ${usuarios.get(renglon.id!)} … `,
    );
    const inicio = Date.now();
    const r = await original(renglon);
    const ms = Date.now() - inicio;
    if (r?.resultado === 'SUSPENDIDO') tiempos.push(ms);
    console.log(
      `${r?.resultado ?? 'SIN CAMBIO'}${r?.codigo ? ` ${r.codigo}` : ''} (${ms} ms)`,
    );
    if (pausa > 0 && !teclas.salir()) await dormir(pausa * 1000);
    return r;
  };

  return async (loteId: number, zona: ZonaDeCorte) => {
    const renglones = await renglonesDe(p, loteId);
    if (
      renglones.some(
        (r) => r.mikrotikRouterId !== null && r.mikrotikRouterId !== routerId,
      )
    ) {
      throw new Error('El lote apunta a otro router: no se corta nada.');
    }
    for (const r of renglones) usuarios.set(r.id, r.usuario);
    tiempos = [];

    console.log(`\nCortando el lote ${loteId}…`);
    const inicio = Date.now();
    const r = await p.ejecutar.execute({
      loteId,
      zona,
      continuar: () => !teclas.salir(),
    });
    console.log(
      `\nLote ${loteId}: ${r.resultado} ${JSON.stringify(r.conteo)}` +
        (r.interrumpido ? ' · detenido a mano' : ''),
    );
    for (const e of r.errores) console.log(`  ! ${e.referencia} ${e.codigo}`);
    if (tiempos.length > 0) {
      const suma = tiempos.reduce((s, t) => s + t, 0);
      console.log(
        `Por cliente: promedio ${Math.round(suma / tiempos.length)} ms, mínimo ${Math.min(...tiempos)} ms, máximo ${Math.max(...tiempos)} ms`,
      );
    }
    console.log(
      `Tiempo total: ${((Date.now() - inicio) / 1000).toFixed(1)} s` +
        (pausa > 0 ? ` (incluye pausas de ${pausa} s)` : ''),
    );
    await despacharCola(p, 'avisos de suspensión');
  };
}

/**
 * Como los repasos del cron, pero cada 5 segundos y solo para cortar: toma lo
 * que se aprueba o se manda a reintentar en la web.
 */
async function vigilar(
  p: Piezas,
  nombres: Map<number, string>,
  routerId: number,
  teclas: Teclas,
  pausa: number,
) {
  const cortarLote = prepararCorte(p, routerId, teclas, pausa);
  const mostrados = new Map<number, string>();
  /** Quedaron pendientes tras cortar: no se insiste solo. */
  const atascados = new Set<number>();
  const mostrar = async (loteId: number, zonaId: number, estado: string) => {
    if (mostrados.get(loteId) === estado) return;
    mostrados.set(loteId, estado);
    await mostrarLote(
      p,
      loteId,
      `Lote ${loteId} · ${nombres.get(zonaId)} · ${estado}`,
    );
    if (estado === 'PENDIENTE_APROBACION') {
      console.log(
        'Esperando que lo apruebes en la web (Cobranza, lotes de corte).',
      );
    }
  };

  while (!teclas.salir()) {
    const repaso = teclas.tomarRepaso();
    const cortan = (await p.zonas.execute()).filter((z) =>
      zonaCorta(z.modoCorte),
    );
    const abiertos = await lotesAbiertos(
      p,
      cortan.map((z) => z.zonaId),
    );
    if (abiertos.length === 0) {
      console.log('\nNo queda ningún lote abierto.');
      return;
    }
    for (const l of abiertos) {
      await mostrar(l.id, l.facturacionZonaId, l.estado);
    }

    for (const zona of cortan) {
      for (const loteId of (await p.porEjecutar.execute(zona)).loteIds) {
        if (teclas.salir()) return;
        const estado = abiertos.find((l) => l.id === loteId)?.estado;
        const pendientes = (await renglonesDe(p, loteId)).filter(
          (r) => r.estado === 'PENDIENTE' && !atascados.has(r.id),
        );
        // Los fallidos esperan al repaso, como en producción.
        if (
          estado === 'COMPLETADO_CON_PENDIENTES' &&
          pendientes.length === 0 &&
          !repaso
        ) {
          continue;
        }
        await cortarLote(loteId, zona);
        const despues = await renglonesDe(p, loteId);
        for (const r of despues) {
          if (r.estado === 'PENDIENTE') atascados.add(r.id);
        }
        const lote = await p.prisma.loteCorte.findUniqueOrThrow({
          where: { id: loteId },
          select: { estado: true },
        });
        mostrados.delete(loteId);
        await mostrar(loteId, zona.zonaId, lote.estado);
        if (lote.estado === 'COMPLETADO_CON_PENDIENTES') {
          console.log(
            'Quedaron clientes sin cortar: reinténtalos en la web o pulsa r.',
          );
        }
      }
    }

    for (let i = 0; i < 25 && !teclas.salir() && !teclas.repasoPedido(); i++) {
      await dormir(200);
    }
  }
}

async function main() {
  const destino = leerNumero(process.argv);
  const sinPlantilla = prepararEntorno(destino !== null);
  const { servidor, whatsapp } = await armarServidor(destino);
  try {
    const p = piezas(servidor);
    const router = await routerDeTesteo(p);
    if (!p.config.corteActivo) {
      throw new Error('El corte no quedó encendido en este proceso.');
    }
    const nombres = await nombresDeZona(p);
    const zonas = await p.zonas.execute();

    console.log(`Router:        ${router.nombre}`);
    console.log(
      destino
        ? `Envíos:        WhatsApp REAL solo al número terminado en ${destino.slice(-4)}; lo demás y push, simulados\n`
        : 'Envíos:        WhatsApp y push SIMULADOS\n',
    );
    for (const zona of zonas) {
      console.log(
        `  ${nombres.get(zona.zonaId)}: ${zona.modoCorte}` +
          (zonaCorta(zona.modoCorte) ? '' : ' (no se toca)'),
      );
    }
    if (sinPlantilla.length > 0) {
      console.log(
        `\nAviso: a tu .env le faltan ${sinPlantilla.join(', ')} (vale cualquier nombre; reinicia start:dev).` +
          '\nSin las de mora y suspensión la web no deja pasar una zona a "con aprobación";' +
          '\nsin la de reactivación, al reconectar no se registra ese mensaje.',
      );
    }

    if (destino) {
      console.log();
      await apagarOtrosNumeros(
        p.prisma,
        destino,
        process.argv.includes('--apagar-otros'),
      );
      await revisarPlantillas(p.plantillas);
    }

    if (!process.stdin.isTTY) {
      console.log('\nSin terminal interactiva: solo se comprueba el arranque.');
      return;
    }
    if (!zonas.some((z) => zonaCorta(z.modoCorte))) {
      console.log(
        '\nNinguna zona corta todavía. En la web: Facturación por zona, "Configurar corte" en Cortes A,' +
          '\nmodo con aprobación. Luego vuelve a correr este script.',
      );
      return;
    }

    const pausa = Number(
      process.argv.find((a) => a.startsWith('--pausa='))?.split('=')[1] ?? 0,
    );
    await correrJornada(p, nombres, destino !== null);

    console.log(
      '\nEncendido como el cron. Aprueba en la web; r = repaso · q = salir.',
    );
    const teclas = escucharTeclas();
    try {
      await vigilar(
        p,
        nombres,
        router.id,
        teclas,
        Math.min(Math.max(pausa || 0, 0), 60),
      );
    } finally {
      teclas.soltar();
    }
    console.log(
      whatsapp instanceof SoloMiNumero
        ? `\nWhatsApp: ${whatsapp.reales} reales y ${whatsapp.simulados} simulados.`
        : `\nWhatsApp simulados en total: ${whatsapp.enviados}.`,
    );
  } finally {
    await servidor.close();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    const codigo = (error as { codigo?: string }).codigo;
    console.error(
      `\n${codigo ? `${codigo}: ` : ''}${error instanceof Error ? error.message : error}`,
    );
    process.exit(1);
  });
