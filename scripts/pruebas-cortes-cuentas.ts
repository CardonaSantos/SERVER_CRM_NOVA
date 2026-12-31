/**
 * Prueba del corte por mora, paso 1: crea y activa las cuentas PPPoE de los
 * clientes del seed de cortes (morosos, con deuda y al día) con las mismas
 * peticiones que hace la pantalla: login, prealta y activación contra el
 * servidor local.
 *
 * Toca de verdad el router: solo corre con la base local y cuando el único
 * router activo es el de testeo. Se puede repetir; quien ya tiene cuenta no se
 * toca y se detiene en el primer fallo.
 *
 *   npm run start:dev      (en otra terminal)
 *   npm run cortes:cuentas
 */
import { createInterface } from 'node:readline/promises';
import { PrismaClient } from '@prisma/client';
import { inicioDiaNegocio } from '../src/common/reloj/fecha-negocio';

/** El seed de cortes reconoce a sus clientes por este DPI ficticio. */
const PREFIJO_DPI = '99000000';
/** Un moroso de cada zona se queda sin cuenta, para ver cómo se reporta. */
const SIN_CUENTA_A_PROPOSITO = ['9900000000015', '9900000000050'];
const CANTIDAD_POR_DEFECTO = 3;
/** El servidor admite 10 operaciones con contraseña por minuto y usuario. */
const ESPERA_ENTRE_ACTIVACIONES_MS = 7_000;

type Grupo = 'moroso' | 'con deuda' | 'al día';

type Candidato = {
  clienteId: number;
  zona: string;
  grupo: Grupo;
  vencidas: number;
  excluido: boolean;
  servicioInternetId: number;
};

class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

const API = `http://localhost:${process.env.PORT || 3000}`;

async function pedir<T>(
  ruta: string,
  cuerpo: unknown,
  token?: string,
): Promise<T> {
  const respuesta = await fetch(`${API}${ruta}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'pruebas-corte',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(cuerpo),
  });
  const datos = (await respuesta.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!respuesta.ok) {
    throw new ErrorApi(
      respuesta.status,
      String(datos.codigo ?? 'SIN_CODIGO'),
      String(datos.message ?? respuesta.statusText),
    );
  }
  return datos as T;
}

/** Inicia sesión y la renueva sola si el token vence a mitad de la tanda. */
class Sesion {
  private token = '';

  constructor(
    private readonly correo: string,
    private readonly contrasena: string,
  ) {}

  async entrar(): Promise<void> {
    const r = await pedir<{ access_token: string }>('/auth/login-user', {
      correo: this.correo,
      contrasena: this.contrasena,
    });
    this.token = r.access_token;
  }

  async post<T>(ruta: string, cuerpo: unknown): Promise<T> {
    try {
      return await pedir<T>(ruta, cuerpo, this.token);
    } catch (error) {
      if (!(error instanceof ErrorApi) || error.estado !== 401) throw error;
      await this.entrar();
      return pedir<T>(ruta, cuerpo, this.token);
    }
  }

  async salir(): Promise<void> {
    await pedir('/auth/logout', {}, this.token).catch(() => undefined);
  }
}

async function preguntar(texto: string): Promise<string> {
  const consola = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const respuesta = await consola.question(texto);
  consola.close();
  return respuesta.trim();
}

/** Lee sin mostrar lo que se teclea. */
function preguntarOculto(texto: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const entrada = process.stdin;
    let valor = '';
    const terminar = () => {
      entrada.off('data', alTeclear);
      entrada.setRawMode(false);
      entrada.pause();
      process.stdout.write('\n');
    };
    const alTeclear = (trozo: string) => {
      for (const tecla of trozo) {
        if (tecla === '\r' || tecla === '\n') {
          terminar();
          resolve(valor);
          return;
        }
        if (tecla === '\u0003') {
          terminar();
          reject(new Error('Cancelado.'));
          return;
        }
        if (tecla === '\b' || tecla === '\u007f') valor = valor.slice(0, -1);
        else valor += tecla;
      }
    };
    process.stdout.write(texto);
    entrada.setRawMode(true);
    entrada.setEncoding('utf8');
    entrada.on('data', alTeclear);
    entrada.resume();
  });
}

/** Alterna los grupos para que cualquier tanda salga variada. */
function intercalar(candidatos: Candidato[]): Candidato[] {
  const colas = (['moroso', 'con deuda', 'al día'] as Grupo[]).map((g) =>
    candidatos.filter((c) => c.grupo === g),
  );
  const orden: Candidato[] = [];
  while (colas.some((cola) => cola.length > 0)) {
    for (const cola of colas) {
      const siguiente = cola.shift();
      if (siguiente) orden.push(siguiente);
    }
  }
  return orden;
}

async function prepararPlan(prisma: PrismaClient) {
  const destino = new URL(process.env.DATABASE_URL_CRM ?? '');
  if (!['localhost', '127.0.0.1'].includes(destino.hostname)) {
    throw new Error('La base de datos no es local: no se hace nada.');
  }

  const activos = await prisma.mikrotikRouter.findMany({
    where: { activo: true },
    select: { id: true, nombre: true },
  });
  if (activos.length !== 1 || !/testeo/i.test(activos[0].nombre)) {
    throw new Error(
      'Debe haber un solo router activo y ser el de testeo: no se hace nada.',
    );
  }
  const router = activos[0];

  const homologados = new Set(
    (
      await prisma.pppoePerfilHomologacion.findMany({
        where: { mikrotikRouterId: router.id, activo: true },
        select: { servicioInternetId: true },
      })
    ).map((p) => p.servicioInternetId),
  );

  const hoy = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Guatemala',
  }).format(new Date());
  const inicioDeHoy = inicioDiaNegocio(hoy);

  const clientes = await prisma.clienteInternet.findMany({
    where: {
      dpi: { startsWith: PREFIJO_DPI },
      isEliminado: false,
      desinstaladoEn: null,
      estadoCliente: 'ACTIVO',
    },
    select: {
      id: true,
      dpi: true,
      servicioInternetId: true,
      excluirCorteAutomatico: true,
      facturacionZona: {
        select: { nombre: true, suspenderTrasFacturas: true },
      },
      facturaInternet: {
        where: {
          estadoFacturaInternet: { in: ['PENDIENTE', 'PARCIAL', 'VENCIDA'] },
        },
        select: { fechaPagoEsperada: true },
      },
      accesosInternet: {
        where: { metodoAutenticacion: 'PPPOE', estado: { not: 'BAJA' } },
        select: { cuentaPppoe: { select: { estado: true } } },
      },
    },
    orderBy: { id: 'asc' },
  });

  const cuenta = {
    activas: 0,
    otras: 0,
    reservados: 0,
    sinPlan: 0,
  };
  const candidatos: Candidato[] = [];

  for (const cliente of clientes) {
    const estados = cliente.accesosInternet.flatMap((a) =>
      a.cuentaPppoe ? [a.cuentaPppoe.estado] : [],
    );
    if (estados.includes('ACTIVA')) {
      cuenta.activas++;
      continue;
    }
    if (estados.some((e) => e !== 'PENDIENTE_ACTIVACION')) {
      cuenta.otras++;
      continue;
    }
    if (SIN_CUENTA_A_PROPOSITO.includes(cliente.dpi ?? '')) {
      cuenta.reservados++;
      continue;
    }
    const plan = cliente.servicioInternetId;
    if (plan === null || !homologados.has(plan)) {
      cuenta.sinPlan++;
      continue;
    }
    const vencidas = cliente.facturaInternet.filter(
      (f) => f.fechaPagoEsperada !== null && f.fechaPagoEsperada < inicioDeHoy,
    ).length;
    const umbral = cliente.facturacionZona?.suspenderTrasFacturas ?? Infinity;
    candidatos.push({
      clienteId: cliente.id,
      zona: cliente.facturacionZona?.nombre ?? 'sin zona',
      grupo:
        vencidas >= umbral
          ? 'moroso'
          : cliente.facturaInternet.length > 0
            ? 'con deuda'
            : 'al día',
      vencidas,
      excluido: cliente.excluirCorteAutomatico,
      servicioInternetId: plan,
    });
  }

  const porGrupo = (g: Grupo) => candidatos.filter((c) => c.grupo === g).length;
  console.log(`Base de datos: ${destino.hostname}${destino.pathname}`);
  console.log(`Router:        ${router.nombre}`);
  console.log(`\nClientes del seed activos:        ${clientes.length}`);
  console.log(`  ya con cuenta activa:           ${cuenta.activas}`);
  console.log(
    `  con cuenta a medias o en error: ${cuenta.otras} (no se tocan)`,
  );
  console.log(`  sin cuenta a propósito:         ${cuenta.reservados}`);
  console.log(`  sin plan homologado:            ${cuenta.sinPlan}`);
  console.log(
    `  por crear:                      ${candidatos.length}` +
      ` (morosos ${porGrupo('moroso')} · con deuda ${porGrupo('con deuda')} · al día ${porGrupo('al día')})`,
  );

  return { router, candidatos: intercalar(candidatos) };
}

async function cuantasCrear(disponibles: number): Promise<number> {
  const respuesta = await preguntar(
    `\n¿Cuántas crear ahora? Enter = ${CANTIDAD_POR_DEFECTO}, un número, "todas" o 0 para salir: `,
  );
  if (respuesta === '') return Math.min(CANTIDAD_POR_DEFECTO, disponibles);
  if (respuesta.toLowerCase() === 'todas') return disponibles;
  const numero = Number(respuesta);
  return Number.isInteger(numero) && numero > 0
    ? Math.min(numero, disponibles)
    : 0;
}

async function crearCuenta(
  sesion: Sesion,
  contrasena: string,
  candidato: Candidato,
  routerId: number,
  etiqueta: string,
): Promise<void> {
  const prealta = await sesion.post<{
    cuentaPppoeId: number;
    usuario: string;
  }>('/pppoe-cuentas/prealta', {
    clienteId: candidato.clienteId,
    servicioInternetId: candidato.servicioInternetId,
    mikrotikRouterId: routerId,
  });
  console.log(`${etiqueta} · usuario PPPoE ${prealta.usuario}`);

  type Operacion = { errorCodigo: string | null; errorMensaje: string | null };
  const r = await sesion.post<{
    completada: boolean;
    creacionSecret: Operacion | null;
    activacion: Operacion | null;
  }>(`/pppoe-cuentas/${prealta.cuentaPppoeId}/provisionar`, {
    contrasenaActual: contrasena,
    motivo: 'Prueba local de corte por mora',
  });
  if (!r.completada) {
    const fallo = r.activacion ?? r.creacionSecret;
    throw new Error(
      `El router no completó la cuenta: ${fallo?.errorCodigo ?? 'sin código'} ${fallo?.errorMensaje ?? ''}`,
    );
  }
}

async function main() {
  // Crear el cliente carga el `.env`.
  const prisma = new PrismaClient();
  try {
    const { router, candidatos } = await prepararPlan(prisma);
    if (candidatos.length === 0) {
      console.log('\nNo queda ninguna cuenta por crear.');
      return;
    }
    if (!process.stdin.isTTY) {
      console.log('\nSin terminal interactiva: solo se muestra el plan.');
      return;
    }
    await fetch(API).catch(() => {
      throw new Error(`El servidor no responde en ${API}: levanta start:dev.`);
    });

    const cantidad = await cuantasCrear(candidatos.length);
    if (cantidad === 0) {
      console.log('No se creó nada.');
      return;
    }

    console.log('\nTu usuario del CRM (super admin, admin o coordinador):');
    const correo = await preguntar('  Correo: ');
    const contrasena = await preguntarOculto('  Contraseña: ');
    const sesion = new Sesion(correo, contrasena);
    await sesion.entrar();

    let creadas = 0;
    let ultima = 0;
    try {
      for (const candidato of candidatos.slice(0, cantidad)) {
        const espera = ultima + ESPERA_ENTRE_ACTIVACIONES_MS - Date.now();
        if (espera > 0) await new Promise((r) => setTimeout(r, espera));
        ultima = Date.now();

        const etiqueta =
          `[${creadas + 1}/${cantidad}] cliente ${candidato.clienteId}` +
          ` · ${candidato.zona} · ${candidato.grupo} (${candidato.vencidas} vencidas)` +
          (candidato.excluido ? ' · excluido del corte' : '');
        await crearCuenta(sesion, contrasena, candidato, router.id, etiqueta);
        creadas++;
        console.log('      activa en el router');
      }
    } finally {
      await sesion.salir();
      console.log(`\nCuentas creadas y activas: ${creadas} de ${cantidad}.`);
    }
    console.log('Revísalas en Winbox: PPP → Secrets.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(
    error instanceof ErrorApi
      ? `\n${error.estado} ${error.codigo}: ${error.message}`
      : `\n${error instanceof Error ? error.message : error}`,
  );
  process.exit(1);
});
