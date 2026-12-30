/**
 * Activación de los contactos del cliente: copia el teléfono de la ficha como
 * número principal (recibe mensajes) y la referencia como contacto (no los
 * recibe). No cambia ni borra las columnas de la ficha.
 *
 * Muestra lo que haría y pide confirmación antes de escribir. Se puede repetir:
 * quien ya tiene principal no se toca.
 *
 *   npm run contactos:migrar
 */
import { createInterface } from 'node:readline/promises';
import { Prisma, PrismaClient } from '@prisma/client';
import { RelacionContactoCliente } from '../src/modules/cliente/domain/enums/relacion-contacto-cliente.enum';
import {
  claveTelefono,
  ContactoExistente,
  ContactoNuevo,
  MotivoRevision,
  planificarPrincipal,
  planificarReferencia,
  separarTelefonos,
} from '../src/modules/cliente/domain/policies/telefonos-cliente.policy';

const PALABRA_CONFIRMACION = 'MIGRAR';
const EJEMPLOS_POR_MOTIVO = 25;

const SELECCION = {
  id: true,
  telefono: true,
  contactoReferenciaNombre: true,
  contactoReferenciaTelefono: true,
  contactos: {
    select: {
      id: true,
      telefono: true,
      relacion: true,
      esPrincipal: true,
      whatsapp: true,
    },
    orderBy: [{ esPrincipal: 'desc' }, { id: 'asc' }],
  },
} satisfies Prisma.ClienteInternetSelect;

type Cliente = Prisma.ClienteInternetGetPayload<{ select: typeof SELECCION }>;

type Plan = {
  promover: number | null;
  crear: ContactoNuevo[];
  revisar: Array<{ motivo: MotivoRevision; texto: string }>;
};

export function planDe(cliente: Cliente): Plan {
  const existentes: ContactoExistente[] = cliente.contactos.map((c) => ({
    ...c,
    relacion: c.relacion as RelacionContactoCliente,
  }));
  const principal = planificarPrincipal(cliente.telefono, existentes);
  const referencia = planificarReferencia(
    {
      telefono: cliente.telefono,
      referenciaNombre: cliente.contactoReferenciaNombre,
      referenciaTelefono: cliente.contactoReferenciaTelefono,
    },
    [...existentes, ...principal.crear.map((c) => ({ ...c, id: 0 }))],
  );
  const yaTieneReferencia = existentes.some(
    (c) => c.relacion === RelacionContactoCliente.REFERENCIA,
  );

  return {
    promover: principal.promover,
    crear: [
      ...principal.crear,
      ...(referencia.crear ? [referencia.crear] : []),
    ],
    revisar: [
      ...principal.revisar.map((motivo) => ({
        motivo,
        texto: cliente.telefono ?? '',
      })),
      ...(yaTieneReferencia ? [] : referencia.revisar).map((motivo) => ({
        motivo,
        texto: cliente.contactoReferenciaTelefono ?? '',
      })),
    ],
  };
}

/** Escribe el plan de un cliente; se vuelve a leer dentro de la transacción. */
export async function migrarCliente(
  tx: Prisma.TransactionClient,
  clienteId: number,
): Promise<void> {
  const cliente = await tx.clienteInternet.findUniqueOrThrow({
    where: { id: clienteId },
    select: SELECCION,
  });
  const { promover, crear } = planDe(cliente);

  if (promover !== null) {
    await tx.clienteContacto.update({
      where: { id: promover },
      data: { esPrincipal: true, whatsapp: true },
    });
  }
  if (crear.length > 0) {
    await tx.clienteContacto.createMany({
      data: crear.map((c) => ({ ...c, clienteId })),
    });
  }
}

/** El formato sin datos personales: dígitos como 9 y letras como a. */
const formato = (texto: string) =>
  texto.replace(/\d/g, '9').replace(/\p{L}/gu, 'a');

/** Clientes ya migrados cuyo teléfono de ficha no contiene el principal. */
function desalineados(clientes: Cliente[]): number[] {
  return clientes
    .filter((cliente) => {
      const principal = cliente.contactos.find((c) => c.esPrincipal);
      if (!principal || !cliente.telefono) return false;
      const enFicha = [
        cliente.telefono,
        ...separarTelefonos(cliente.telefono).numeros.map((n) => n.telefono),
      ].map(claveTelefono);
      return !enFicha.includes(claveTelefono(principal.telefono));
    })
    .map((c) => c.id);
}

function informar(clientes: Cliente[]): number[] {
  const planes = clientes.map((c) => ({ id: c.id, plan: planDe(c) }));
  const pendientes = planes.filter(
    (p) => p.plan.crear.length > 0 || p.plan.promover !== null,
  );
  const nuevos = pendientes.flatMap((p) => p.plan.crear);

  console.log(`\nClientes en la base:            ${clientes.length}`);
  console.log(`Clientes por migrar:            ${pendientes.length}`);
  console.log(
    `  números principales:          ${nuevos.filter((c) => c.esPrincipal).length + pendientes.filter((p) => p.plan.promover !== null).length}`,
  );
  console.log(
    `  segundos números (encendidos):${String(nuevos.filter((c) => !c.esPrincipal && c.whatsapp).length).padStart(2)}`,
  );
  console.log(
    `  referencias (apagadas):       ${nuevos.filter((c) => !c.whatsapp).length}`,
  );

  const porMotivo = new Map<MotivoRevision, string[]>();
  for (const { id, plan } of planes) {
    for (const { motivo, texto } of plan.revisar) {
      porMotivo.set(motivo, [
        ...(porMotivo.get(motivo) ?? []),
        texto ? `cliente ${id}: «${formato(texto)}»` : `cliente ${id}`,
      ]);
    }
  }
  for (const [motivo, casos] of porMotivo) {
    console.log(`\nRevisar ${motivo} (${casos.length}):`);
    casos.slice(0, EJEMPLOS_POR_MOTIVO).forEach((c) => console.log(`  ${c}`));
    if (casos.length > EJEMPLOS_POR_MOTIVO) console.log('  …');
  }

  const yaEncendidos = clientes.flatMap((c) =>
    c.contactos.filter((x) => x.whatsapp && !x.esPrincipal),
  );
  if (pendientes.length > 0 && yaEncendidos.length > 0) {
    console.log(
      `\nContactos que ya existían y están encendidos (no se tocan, recibirán mensajes): ${yaEncendidos.length}`,
    );
  }

  const distintos = desalineados(clientes);
  if (distintos.length > 0) {
    console.log(
      `\nYa migrados con teléfono de ficha distinto al principal (no se tocan): ${distintos.join(', ')}`,
    );
  }

  return pendientes.map((p) => p.id);
}

async function confirmar(): Promise<boolean> {
  if (!process.stdin.isTTY) {
    console.log(
      '\nSin terminal interactiva: solo simulación, nada se escribió.',
    );
    return false;
  }
  const consola = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const respuesta = await consola.question(
    `\n¿Aplicar? Escribe ${PALABRA_CONFIRMACION} para continuar (otra cosa cancela): `,
  );
  consola.close();

  return respuesta.trim() === PALABRA_CONFIRMACION;
}

async function main() {
  // Crear el cliente carga el `.env`.
  const prisma = new PrismaClient();
  try {
    const destino = new URL(process.env.DATABASE_URL_CRM ?? '');
    console.log(`Base de datos: ${destino.hostname}${destino.pathname}`);

    const leer = () =>
      prisma.clienteInternet.findMany({
        select: SELECCION,
        orderBy: { id: 'asc' },
      });
    const pendientes = informar(await leer());
    if (pendientes.length === 0) {
      console.log('\nNo hay nada que migrar.');
      return;
    }
    if (!(await confirmar())) {
      console.log('Cancelado: nada se escribió.');
      return;
    }

    const fallidos: number[] = [];
    for (const id of pendientes) {
      try {
        await prisma.$transaction((tx) => migrarCliente(tx, id));
      } catch (error) {
        fallidos.push(id);
        console.error(
          `cliente ${id}: ${error instanceof Error ? error.name : 'error'}`,
        );
      }
    }

    console.log(`\nMigrados: ${pendientes.length - fallidos.length}`);
    if (fallidos.length > 0) console.log(`Fallaron: ${fallidos.join(', ')}`);

    const sinPrincipal = (await leer()).filter(
      (c) =>
        separarTelefonos(c.telefono).numeros.length > 0 &&
        !c.contactos.some((x) => x.esPrincipal),
    );
    console.log(
      `Comprobación: clientes con teléfono y sin principal: ${sinPrincipal.length}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
