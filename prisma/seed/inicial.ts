import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PasswordService } from '../../src/auth/password/password.service';

/**
 * Datos mínimos de una instalación nueva. Se puede ejecutar las veces que haga falta:
 * lo que ya existe no se toca (ni la empresa editada ni la contraseña del administrador).
 *
 * Valores por defecto, cambiables con variables de entorno para otras instalaciones:
 *   SEED_EMPRESA_NOMBRE    TuEmpresa
 *   SEED_ADMIN_NOMBRE      Administrador
 *   SEED_ADMIN_CORREO      admin@novasistemas.net
 *   SEED_ADMIN_CONTRASENA  Temporal.01   (cambiarla al primer ingreso)
 */
export const SEED_POR_DEFECTO = {
  empresaNombre: 'TuEmpresa',
  adminNombre: 'Administrador',
  adminCorreo: 'admin@novasistemas.net',
  adminContrasena: 'Temporal.01',
} as const;

const texto = (valor: string | undefined, porDefecto: string): string =>
  valor?.trim() || porDefecto;

/** Departamentos y municipios de Guatemala: `prisma/departamentos-municipios.sql` (repetible). */
async function sembrarUbicaciones(prisma: PrismaClient): Promise<void> {
  const sql = readFileSync(
    join(__dirname, '..', 'departamentos-municipios.sql'),
    'utf8',
  );
  const sentencias = sql
    .split('\n')
    .filter((linea) => !linea.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const sentencia of sentencias) await prisma.$executeRawUnsafe(sentencia);

  const [departamentos, municipios] = await Promise.all([
    prisma.departamento.count(),
    prisma.municipio.count(),
  ]);
  console.log(
    `  Ubicaciones: ${departamentos} departamentos, ${municipios} municipios.`,
  );
}

/** La instalación tiene una sola empresa: si ya hay una, se usa; si no, se crea. */
async function sembrarEmpresa(
  prisma: PrismaClient,
  nombre: string,
  correo: string,
): Promise<number> {
  const existente = await prisma.empresa.findFirst({ orderBy: { id: 'asc' } });
  if (existente) {
    console.log(
      `  Empresa: ya existe «${existente.nombre}» (id ${existente.id}), no se toca.`,
    );
    return existente.id;
  }
  const creada = await prisma.empresa.create({ data: { nombre, correo } });
  console.log(
    `  Empresa: creada «${creada.nombre}» (id ${creada.id}). Los demás datos se completan en Empresa.`,
  );
  return creada.id;
}

/** El super administrador tiene todos los permisos (los permisos salen del rol). */
async function sembrarSuperAdmin(
  prisma: PrismaClient,
  empresaId: number,
  datos: { nombre: string; correo: string; contrasena: string },
): Promise<number> {
  const existente = await prisma.usuario.findUnique({
    where: { correo: datos.correo },
  });
  if (existente) {
    console.log(
      `  Super administrador: ${datos.correo} ya existe (id ${existente.id}); su contraseña no se toca.`,
    );
    return existente.id;
  }
  const contrasena = await new PasswordService().hash(datos.contrasena);
  const creado = await prisma.usuario.create({
    data: {
      empresaId,
      nombre: datos.nombre,
      correo: datos.correo,
      rol: 'SUPER_ADMIN',
      activo: true,
      contrasena,
    },
  });
  console.log(
    `  Super administrador: creado ${datos.correo} (id ${creado.id}) con la contraseña temporal. Cámbiala al entrar.`,
  );
  return creado.id;
}

export async function sembrarInicial(
  prisma: PrismaClient,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ empresaId: number; adminId: number }> {
  console.log('Seed inicial:');
  const correo = texto(
    env['SEED_ADMIN_CORREO'],
    SEED_POR_DEFECTO.adminCorreo,
  ).toLowerCase();

  await sembrarUbicaciones(prisma);
  const empresaId = await sembrarEmpresa(
    prisma,
    texto(env['SEED_EMPRESA_NOMBRE'], SEED_POR_DEFECTO.empresaNombre),
    correo,
  );
  const adminId = await sembrarSuperAdmin(prisma, empresaId, {
    nombre: texto(env['SEED_ADMIN_NOMBRE'], SEED_POR_DEFECTO.adminNombre),
    correo,
    contrasena: texto(
      env['SEED_ADMIN_CONTRASENA'],
      SEED_POR_DEFECTO.adminContrasena,
    ),
  });
  return { empresaId, adminId };
}
