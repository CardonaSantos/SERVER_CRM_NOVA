import { PrismaClient } from '@prisma/client';

export const HORA_MS = 3_600_000;
export const DIA_MS = 24 * HORA_MS;
/** Guatemala es UTC-6 todo el año. */
const DESFASE_GT = 6;

/**
 * Fechas relativas al momento en que se corre el seed: el demo siempre
 * muestra «el último mes», no una fecha fija.
 */
export class Tiempo {
  private readonly gt: Date;

  constructor(readonly ahora: Date) {
    this.gt = new Date(ahora.getTime() - DESFASE_GT * HORA_MS);
  }

  /** Día de Guatemala desplazado `dias` (negativo = pasado), a la hora local `h:m`. */
  dia(dias: number, h = 0, m = 0): Date {
    return new Date(
      Date.UTC(
        this.gt.getUTCFullYear(),
        this.gt.getUTCMonth(),
        this.gt.getUTCDate() + dias,
        h + DESFASE_GT,
        m,
      ),
    );
  }

  /** Inicio del día de hoy en Guatemala. */
  get hoy(): Date {
    return this.dia(0);
  }

  /** Mes actual desplazado `delta` meses. */
  mes(delta: number): { anio: number; mes: number } {
    const f = new Date(
      Date.UTC(this.gt.getUTCFullYear(), this.gt.getUTCMonth() + delta, 1),
    );
    return { anio: f.getUTCFullYear(), mes: f.getUTCMonth() + 1 };
  }

  /** Un día del mes a la hora local `h`; si el mes no tiene ese día, su último día. */
  diaDeMes(anio: number, mes: number, dia: number, h = 0): Date {
    const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
    return new Date(
      Date.UTC(anio, mes - 1, Math.min(dia, ultimo), h + DESFASE_GT),
    );
  }

  /** Nunca en el futuro: como mucho, un minuto antes de ahora. */
  pasado(fecha: Date): Date {
    return new Date(Math.min(fecha.getTime(), this.ahora.getTime() - 60_000));
  }

  /** `YYYY-MM-DD` del día de Guatemala de una fecha. */
  diaTexto(fecha: Date): string {
    return new Date(fecha.getTime() - DESFASE_GT * HORA_MS)
      .toISOString()
      .slice(0, 10);
  }

  /** Fecha `@db.Date` (medianoche UTC) del día de Guatemala de una fecha. */
  fechaDb(fecha: Date): Date {
    return new Date(`${this.diaTexto(fecha)}T00:00:00.000Z`);
  }

  esFinDeSemana(fecha: Date): boolean {
    const d = new Date(fecha.getTime() - DESFASE_GT * HORA_MS).getUTCDay();
    return d === 0 || d === 6;
  }
}

export const sumarMinutos = (fecha: Date, minutos: number): Date =>
  new Date(fecha.getTime() + minutos * 60_000);

/** Aleatorio con semilla: el mismo demo en cada instalación. */
export class Azar {
  private estado: number;

  constructor(semilla = 20261212) {
    this.estado = semilla >>> 0;
  }

  siguiente(): number {
    this.estado = (this.estado + 0x6d2b79f5) >>> 0;
    let t = this.estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  entero(min: number, max: number): number {
    return min + Math.floor(this.siguiente() * (max - min + 1));
  }

  elegir<T>(lista: readonly T[]): T {
    return lista[Math.floor(this.siguiente() * lista.length)];
  }

  probabilidad(p: number): boolean {
    return this.siguiente() < p;
  }

  barajar<T>(lista: readonly T[]): T[] {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(this.siguiente() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }
}

export type Rol =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'COORDINADOR_OPERACIONES'
  | 'OFICINA'
  | 'TIENDA'
  | 'TECNICO'
  | 'COBRADOR';

export interface UsuarioDemo {
  id: number;
  nombre: string;
  rol: Rol;
}

export interface Contexto {
  prisma: PrismaClient;
  empresaId: number;
  t: Tiempo;
  azar: Azar;
  admin: UsuarioDemo;
  superAdmin: UsuarioDemo;
  coordinador: UsuarioDemo;
  oficina: UsuarioDemo[];
  tecnicos: UsuarioDemo[];
  cobrador: UsuarioDemo;
  tienda: UsuarioDemo;
}

export const normalizarBusqueda = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export const MESES = [
  'ENERO',
  'FEBRERO',
  'MARZO',
  'ABRIL',
  'MAYO',
  'JUNIO',
  'JULIO',
  'AGOSTO',
  'SEPTIEMBRE',
  'OCTUBRE',
  'NOVIEMBRE',
  'DICIEMBRE',
] as const;

export const periodoDe = (anio: number, mes: number): string =>
  `${anio}${String(mes).padStart(2, '0')}`;

/** Elemento `n` contando desde el final (1 = el último). */
export const ultima = <T>(lista: readonly T[], n = 1): T | undefined =>
  lista[lista.length - n];
