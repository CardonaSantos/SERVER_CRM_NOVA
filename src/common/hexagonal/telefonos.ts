/** Algo de un teléfono escrito a mano que conviene mirar. */
export type MotivoRevisionNumero =
  /** No hay número: no se crea contacto. */
  | 'SIN_NUMERO'
  /** No se entiende: se copia tal cual, sin separar. */
  | 'FORMATO'
  | 'VARIOS_NUMEROS'
  /** Se quitó texto que acompañaba al número; queda en la nota. */
  | 'CON_TEXTO';

export type NumeroSeparado = { telefono: string; nota: string | null };

export type TelefonosSeparados = {
  numeros: NumeroSeparado[];
  revisar: MotivoRevisionNumero[];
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

  const revisar: MotivoRevisionNumero[] = [];
  if (numeros.length > 1) revisar.push('VARIOS_NUMEROS');
  if (numeros.some((n) => n.nota !== null)) revisar.push('CON_TEXTO');

  return { numeros, revisar };
}
