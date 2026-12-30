import { RelacionContactoCliente } from '../enums/relacion-contacto-cliente.enum';
import { DatosContactoCliente } from './contacto.policy';

/** Cómo se llama el contacto que guarda el número propio del cliente. */
export const NOMBRE_TITULAR = 'Titular';
/** Referencia anotada sin nombre. */
export const NOMBRE_REFERENCIA = 'Referencia';

/** Algo del texto original que conviene mirar a mano. */
export type MotivoRevision =
  /** No hay número: no se crea contacto. */
  | 'SIN_NUMERO'
  /** No se entiende: se copia tal cual, sin separar. */
  | 'FORMATO'
  | 'VARIOS_NUMEROS'
  /** Se quitó texto que acompañaba al número; queda en la nota. */
  | 'CON_TEXTO'
  /** La referencia tiene nombre pero no teléfono: se queda en la ficha. */
  | 'REFERENCIA_SIN_TELEFONO';

export type NumeroSeparado = { telefono: string; nota: string | null };

export type TelefonosSeparados = {
  numeros: NumeroSeparado[];
  revisar: MotivoRevision[];
};

const DIGITOS_MINIMOS = 7;
const NOTA_MAXIMA = 200;
/** Coma, punto y coma, barra, salto de línea o las palabras «y» / «o». */
const SEPARADORES = /\s*[,;/|\r\n]\s*|\s+[yYoO]\s+/;
const DOS_DE_OCHO =
  /^\D*(\d{4}[\s-]?\d{4})(?:\s*-\s*|\s+)(\d{4}[\s-]?\d{4})\D*$/;
/** Lo que admite un contacto escrito a mano. */
const LIMPIO = /^\+?[\d\s\-()]+$/;
const LARGO_MAXIMO = 20;

const soloDigitos = (texto: string) => texto.replace(/\D/g, '');

/** Clave para saber si dos textos son el mismo número (ocho dígitos = 502). */
export function claveTelefono(texto: string): string {
  const digitos = soloDigitos(texto);
  return digitos.length === 8 ? `502${digitos}` : digitos;
}

function esReconocible(parte: string): boolean {
  const digitos = soloDigitos(parte);
  if (digitos.length === 8) return true;
  if (digitos.length === 11 && digitos.startsWith('502')) return true;
  return (
    parte.trim().startsWith('+') && digitos.length >= 10 && digitos.length <= 15
  );
}

function limpiar(parte: string, original: string): NumeroSeparado {
  const texto = parte.trim();
  if (LIMPIO.test(texto) && texto.length <= LARGO_MAXIMO) {
    return { telefono: texto, nota: null };
  }

  const mas = texto.startsWith('+') ? '+' : '';
  return {
    telefono: `${mas}${soloDigitos(texto)}`,
    nota: `En la ficha estaba: ${original}`.slice(0, NOTA_MAXIMA),
  };
}

/**
 * Separa un campo de teléfono escrito a mano. Solo separa cuando reconoce
 * todos los trozos; si no, devuelve el texto tal cual, para que se envíe a lo
 * mismo que hoy y nada se pierda.
 */
export function separarTelefonos(
  crudo: string | null | undefined,
): TelefonosSeparados {
  const original = crudo?.trim() ?? '';
  if (!original) return { numeros: [], revisar: [] };
  if (soloDigitos(original).length < DIGITOS_MINIMOS) {
    return { numeros: [], revisar: ['SIN_NUMERO'] };
  }

  const partes = original
    .split(SEPARADORES)
    .filter((parte) => soloDigitos(parte).length > 0)
    .flatMap((parte) => {
      const pegados =
        soloDigitos(parte).length === 16 ? DOS_DE_OCHO.exec(parte) : null;
      return pegados ? [pegados[1], pegados[2]] : [parte];
    });

  if (!partes.every(esReconocible)) {
    return {
      numeros: [{ telefono: original, nota: null }],
      revisar: ['FORMATO'],
    };
  }

  const vistos = new Set<string>();
  const numeros = partes
    .map((parte) => limpiar(parte, original))
    .filter(({ telefono }) => {
      const clave = claveTelefono(telefono);
      if (vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    });

  const revisar: MotivoRevision[] = [];
  if (numeros.length > 1) revisar.push('VARIOS_NUMEROS');
  if (numeros.some((n) => n.nota !== null)) revisar.push('CON_TEXTO');

  return { numeros, revisar };
}

/** Lo que la ficha guarda en sus columnas de teléfono y referencia. */
export type TelefonosFicha = {
  telefono: string | null;
  referenciaNombre: string | null;
  referenciaTelefono: string | null;
};

export type ContactoExistente = {
  id: number;
  telefono: string;
  relacion: RelacionContactoCliente;
  esPrincipal: boolean;
};

export type ContactoNuevo = DatosContactoCliente & { esPrincipal: boolean };

export type PlanPrincipal = {
  /** Contacto que ya tiene el número principal y pasa a serlo. */
  promover: number | null;
  crear: ContactoNuevo[];
  revisar: MotivoRevision[];
};

/**
 * Contactos que faltan para que el teléfono de la ficha quede como principal.
 * Los demás números del mismo campo también reciben mensajes, como hoy. Con
 * un principal ya marcado no hace nada.
 */
export function planificarPrincipal(
  telefono: string | null,
  existentes: ContactoExistente[],
): PlanPrincipal {
  if (existentes.some((c) => c.esPrincipal)) {
    return { promover: null, crear: [], revisar: [] };
  }

  const { numeros, revisar } = separarTelefonos(telefono);
  const porClave = new Map(
    existentes.map((c) => [claveTelefono(c.telefono), c.id]),
  );
  let promover: number | null = null;
  const crear: ContactoNuevo[] = [];

  numeros.forEach(({ telefono: numero, nota }, indice) => {
    const esPrincipal = indice === 0;
    const existente = porClave.get(claveTelefono(numero));
    if (existente !== undefined) {
      if (esPrincipal) promover = existente;
      return;
    }
    crear.push({
      nombre: NOMBRE_TITULAR,
      telefono: numero,
      relacion: RelacionContactoCliente.TITULAR,
      whatsapp: true,
      nota,
      esPrincipal,
    });
  });

  return { promover, crear, revisar };
}

/**
 * Contacto de referencia que falta. Nace sin recibir mensajes. Si ya hay uno,
 * o su número ya está anotado, no crea nada.
 */
export function planificarReferencia(
  ficha: TelefonosFicha,
  existentes: ContactoExistente[],
): { crear: ContactoNuevo | null; revisar: MotivoRevision[] } {
  const telefono = ficha.referenciaTelefono?.trim() ?? '';
  const nombre = ficha.referenciaNombre?.trim() ?? '';
  const nada = { crear: null, revisar: [] };

  if (soloDigitos(telefono).length < DIGITOS_MINIMOS) {
    return nombre || telefono
      ? { crear: null, revisar: ['REFERENCIA_SIN_TELEFONO'] }
      : nada;
  }

  const yaEsta = existentes.some(
    (c) =>
      c.relacion === RelacionContactoCliente.REFERENCIA ||
      claveTelefono(c.telefono) === claveTelefono(telefono),
  );
  if (yaEsta) return nada;

  return {
    crear: {
      nombre: nombre || NOMBRE_REFERENCIA,
      telefono,
      relacion: RelacionContactoCliente.REFERENCIA,
      whatsapp: false,
      nota: null,
      esPrincipal: false,
    },
    revisar: [],
  };
}
