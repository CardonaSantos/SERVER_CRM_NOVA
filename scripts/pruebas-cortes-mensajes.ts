/**
 * Envío real de la prueba de cortes (`--numero=`): sale de verdad solo lo que
 * va a ese número; el resto se simula. Antes revisa las plantillas en Meta y
 * apaga, en la base local, la mensajería de los demás números.
 */
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { PrismaClient } from '@prisma/client';
import {
  MensajePlantilla,
  ProveedorMensajesPort,
} from '../src/modules/mensajeria-cliente/application/ports/proveedor-mensajes.port';
import { ProveedorPlantillasPort } from '../src/modules/mensajeria-cliente/application/ports/proveedor-plantillas.port';
import { IDIOMA_AVISOS } from '../src/modules/mensajeria-cliente/domain/policies/comunicacion.policy';
import { normalizarTelefonos } from '../src/modules/mensajeria-cliente/domain/policies/telefono.policy';

/** Cuántas variables manda el servidor a cada plantilla. */
const VARIABLES_QUE_SE_ENVIAN = {
  AVISO_MORA_PLANTILLA: 4,
  SUSPENSION_SERVICIO_PLANTILLA: 3,
  REACTIVACION_SERVICIO_PLANTILLA: 1,
};

/** El número de `--numero=`, con código de país; null si la prueba es simulada. */
export function leerNumero(argumentos: string[]): string | null {
  const crudo = argumentos
    .find((a) => a.startsWith('--numero='))
    ?.split('=')[1];
  if (crudo === undefined) return null;
  const numeros = normalizarTelefonos([crudo]);
  if (numeros.length !== 1) {
    throw new Error('--numero necesita un solo teléfono, p. ej. 8 dígitos.');
  }
  return numeros[0];
}

export class SoloMiNumero implements ProveedorMensajesPort {
  reales = 0;
  simulados = 0;

  constructor(
    private readonly meta: ProveedorMensajesPort,
    private readonly destino: string,
  ) {}

  async enviar(
    mensaje: MensajePlantilla,
  ): Promise<{ mensajeId: string | null }> {
    if (mensaje.telefono !== this.destino) {
      return { mensajeId: `simulado-${Date.now()}-${++this.simulados}` };
    }
    try {
      const enviado = await this.meta.enviar(mensaje);
      this.reales++;
      console.log(`\n  → WhatsApp REAL enviado: ${mensaje.plantilla}`);
      return enviado;
    } catch (error) {
      console.log(
        `\n  → WhatsApp REAL falló (${mensaje.plantilla}): ${(error as Error).message}`,
      );
      throw error;
    }
  }
}

/** Las tres plantillas existen en español, aprobadas y con sus variables. */
export async function revisarPlantillas(
  plantillas: ProveedorPlantillasPort,
): Promise<void> {
  const problemas: string[] = [];
  console.log('Plantillas en Meta:');
  for (const [variable, esperadas] of Object.entries(VARIABLES_QUE_SE_ENVIAN)) {
    const nombre = process.env[variable]!.trim();
    const { items } = await plantillas.listar({ name: nombre });
    const plantilla = items.find(
      (p) => p.name === nombre && p.language === IDIOMA_AVISOS,
    );
    if (!plantilla) {
      const idiomas = items.filter((p) => p.name === nombre);
      problemas.push(
        idiomas.length > 0
          ? `${nombre}: está en ${idiomas.map((p) => p.language).join(', ')} y el servidor la pide en ${IDIOMA_AVISOS}`
          : `${nombre} (${variable}): no existe en tu cuenta de WhatsApp`,
      );
      continue;
    }
    const cuerpo =
      plantilla.components.find((c) => c.type === 'BODY')?.text ?? '';
    const marcas = [
      ...new Set(
        [...cuerpo.matchAll(/\{\{(.*?)\}\}/g)].map((m) => m[1].trim()),
      ),
    ];
    console.log(
      `  ${nombre}: ${plantilla.status} · ${plantilla.category} · ${marcas.length} variables`,
    );
    if (plantilla.status !== 'APPROVED') {
      problemas.push(`${nombre}: todavía no está aprobada`);
    }
    if (marcas.length !== esperadas || marcas.some((m) => !/^\d+$/.test(m))) {
      problemas.push(
        `${nombre}: el servidor manda ${esperadas} variables numeradas ({{1}}…{{${esperadas}}}) y tiene ${marcas.join(', ') || 'ninguna'}`,
      );
    }
    // Mora y suspensión reciben el monto sin la Q: la pone la plantilla.
    if (esperadas >= 3 && !/Q\.?[\s*_]*\{\{\s*3\s*\}\}/.test(cuerpo)) {
      console.log(
        `  ! ${nombre} no tiene la Q antes de {{3}}: saldrá sin moneda.`,
      );
    }
    if (plantilla.category !== 'UTILITY') {
      console.log(
        `  ! ${nombre} quedó como ${plantilla.category}: se cobra distinto que utilidad.`,
      );
    }
  }
  if (problemas.length > 0) {
    throw new Error(`No se envía nada:\n  - ${problemas.join('\n  - ')}`);
  }
}

async function preguntar(pregunta: string): Promise<boolean> {
  const lector = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const respuesta = await lector.question(`${pregunta} (s/N) `);
  lector.close();
  return respuesta.trim().toLowerCase() === 's';
}

/**
 * Deja la mensajería encendida solo en el número de la prueba. Así tampoco
 * escribe a otros el servidor cuando algo sale desde la web.
 */
export async function apagarOtrosNumeros(
  prisma: PrismaClient,
  destino: string,
  confirmado: boolean,
): Promise<void> {
  // Sin principal, el número de la ficha también recibe: no se puede apagar aquí.
  const sinPrincipal = await prisma.clienteInternet.count({
    where: { contactos: { none: { esPrincipal: true } } },
  });
  if (sinPrincipal > 0) {
    throw new Error(
      `${sinPrincipal} clientes no tienen contacto principal: corre antes contactos:migrar.`,
    );
  }

  const encendidos = await prisma.clienteContacto.findMany({
    where: { whatsapp: true },
    select: { id: true, clienteId: true, telefono: true },
  });
  const ajenos = encendidos.filter((c) =>
    normalizarTelefonos([c.telefono]).some((numero) => numero !== destino),
  );

  if (ajenos.length > 0) {
    const si =
      confirmado ||
      (process.stdin.isTTY &&
        (await preguntar(
          `\nHay ${ajenos.length} contactos de otros números con mensajería encendida. ¿La apago en la base local?`,
        )));
    if (!si) {
      throw new Error('Sin apagar los otros números no se envía nada.');
    }
    const ids = ajenos.map((c) => c.id);
    const copia = join(tmpdir(), `crm-mensajeria-apagada-${Date.now()}.json`);
    writeFileSync(copia, JSON.stringify(ids));
    await prisma.clienteContacto.updateMany({
      where: { id: { in: ids } },
      data: { whatsapp: false },
    });
    console.log(
      `Mensajería apagada en ${ids.length} contactos (ids guardados en ${copia}).`,
    );
  }

  const reciben = encendidos.filter((c) => !ajenos.includes(c));
  console.log(
    reciben.length > 0
      ? `Reciben en tu número los clientes: ${reciben.map((c) => c.clienteId).join(', ')}.`
      : '! Ningún cliente tiene tu número con mensajería encendida.',
  );
}
