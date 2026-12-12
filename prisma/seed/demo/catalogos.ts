import { PrismaClient } from '@prisma/client';
import { PasswordService } from '../../../src/auth/password/password.service';
import { Contexto, Rol, Tiempo, UsuarioDemo } from './base';
import {
  DOMINIO_CORREO_DEMO,
  ETIQUETAS,
  PLANES,
  PlanClave,
  ROUTERS,
  RouterClave,
  SECTORES,
  SectorClave,
  SOLUCIONES,
  USUARIOS,
  ZONAS,
  ZonaClave,
} from './datos';

export interface Catalogos {
  zonas: Map<ZonaClave, { id: number; diaGeneracion: number; diaPago: number }>;
  planes: Map<PlanClave, { id: number; nombre: string; precio: number }>;
  sectores: Map<
    SectorClave,
    { id: number; municipioId: number; departamentoId: number }
  >;
  routers: Map<RouterClave, { id: number; host: string }>;
  /** Perfil homologado por router y plan. */
  perfiles: Map<string, { id: number; codigo: string }>;
  etiquetas: Map<string, number>;
  soluciones: Map<string, number>;
}

export const clavePerfil = (router: RouterClave, plan: PlanClave): string =>
  `${router}:${plan}`;

/** Un usuario por rol de trabajo, todos con la misma contraseña de demostración. */
export async function sembrarUsuarios(
  prisma: PrismaClient,
  empresaId: number,
  t: Tiempo,
  contrasenaPlana: string,
): Promise<Record<(typeof USUARIOS)[number]['clave'], UsuarioDemo>> {
  const contrasena = await new PasswordService().hash(contrasenaPlana);
  const salida = {} as Record<(typeof USUARIOS)[number]['clave'], UsuarioDemo>;
  for (const [i, u] of USUARIOS.entries()) {
    const creado = await prisma.usuario.create({
      data: {
        empresaId,
        nombre: u.nombre,
        correo: `${u.correo}@${DOMINIO_CORREO_DEMO}`,
        telefono: u.telefono,
        rol: u.rol,
        activo: true,
        contrasena,
        creadoEn: t.dia(-200 + i * 9, 9),
      },
    });
    salida[u.clave] = { id: creado.id, nombre: u.nombre, rol: u.rol as Rol };
  }
  return salida;
}

export async function sembrarCatalogos(
  ctx: Contexto,
  cifrarRouter: (plano: string) => Promise<string>,
): Promise<Catalogos> {
  const { prisma, empresaId, t, admin } = ctx;
  const desdeSoloLista = t.dia(-50, 9);

  const zonas: Catalogos['zonas'] = new Map();
  for (const z of ZONAS) {
    const zona = await prisma.facturacionZona.create({
      data: {
        empresaId,
        nombre: z.nombre,
        diaGeneracionFactura: z.diaGeneracion,
        diaPago: z.diaPago,
        suspenderTrasFacturas: 2,
        diasGraciaCorte: 3,
        // SOLO_LISTA: arma listas de corte en simulación, sin avisos ni cortes reales.
        modoCorte: 'SOLO_LISTA',
        modoCorteDesde: desdeSoloLista,
        corteConfiguradoEn: desdeSoloLista,
        corteConfiguradoPorId: admin.id,
        // Demostración: nunca mensajes a nadie.
        enviarRecordatorio: false,
        enviarAvisoPago: false,
        enviarRecordatorio1: false,
        enviarRecordatorio2: false,
        enviarRecordatorioGeneracion: false,
        whatsapp: false,
        telegram: false,
        creadoEn: t.dia(-400, 9),
      },
    });
    zonas.set(z.clave, {
      id: zona.id,
      diaGeneracion: z.diaGeneracion,
      diaPago: z.diaPago,
    });
  }

  const planes: Catalogos['planes'] = new Map();
  for (const p of PLANES) {
    const plan = await prisma.servicioInternet.create({
      data: {
        empresaId,
        nombre: p.nombre,
        velocidad: p.velocidad,
        precio: p.precio,
        estado: 'ACTIVO',
      },
    });
    planes.set(p.clave, { id: plan.id, nombre: p.nombre, precio: p.precio });
  }

  const departamento = await prisma.departamento.findUniqueOrThrow({
    where: { nombre: 'Huehuetenango' },
  });
  const sectores: Catalogos['sectores'] = new Map();
  for (const s of SECTORES) {
    const municipio = await prisma.municipio.findFirstOrThrow({
      where: { nombre: s.municipio, departamentoId: departamento.id },
    });
    const sector = await prisma.sector.create({
      data: {
        nombre: s.nombre,
        descripcion: s.descripcion,
        municipioId: municipio.id,
      },
    });
    sectores.set(s.clave, {
      id: sector.id,
      municipioId: municipio.id,
      departamentoId: departamento.id,
    });
  }

  const routers: Catalogos['routers'] = new Map();
  const perfiles: Catalogos['perfiles'] = new Map();
  for (const r of ROUTERS) {
    const router = await prisma.mikrotikRouter.create({
      data: {
        empresaId,
        nombre: r.nombre,
        host: r.host,
        sshPort: 22,
        usuario: 'crm-auto',
        descripcion: `${r.descripcion} (demostración: no existe)`,
        activo: true,
        passwordEnc: await cifrarRouter('demo-sin-router-real'),
      },
    });
    routers.set(r.clave, { id: router.id, host: r.host });
    for (const p of PLANES) {
      const perfil = await prisma.pppoePerfilHomologacion.create({
        data: {
          empresaId,
          mikrotikRouterId: router.id,
          servicioInternetId: planes.get(p.clave)!.id,
          codigoPerfil: p.perfil,
          activo: true,
          creadoPorId: admin.id,
        },
      });
      perfiles.set(clavePerfil(r.clave, p.clave), {
        id: perfil.id,
        codigo: p.perfil,
      });
    }
  }

  const etiquetas: Catalogos['etiquetas'] = new Map();
  for (const nombre of ETIQUETAS) {
    const e = await prisma.etiquetaTicket.upsert({
      where: { nombre },
      update: {},
      create: { nombre },
    });
    etiquetas.set(nombre, e.id);
  }
  const soluciones: Catalogos['soluciones'] = new Map();
  for (const s of SOLUCIONES) {
    const r = await prisma.solucionTicket.upsert({
      where: { solucion: s.solucion },
      update: {},
      create: s,
    });
    soluciones.set(s.solucion, r.id);
  }

  // Servicios adicionales que se pueden sumar al plan.
  const tipo = await prisma.tipoServicio.upsert({
    where: { nombre: 'Adicionales' },
    update: {},
    create: {
      nombre: 'Adicionales',
      descripcion: 'Servicios que se suman al plan',
    },
  });
  await prisma.servicio.createMany({
    data: [
      {
        nombre: 'IP pública fija',
        precio: 75,
        tipoServicioId: tipo.id,
        empresaId,
      },
      {
        nombre: 'Extensor WiFi',
        precio: 25,
        tipoServicioId: tipo.id,
        empresaId,
      },
      {
        nombre: 'Soporte prioritario',
        precio: 40,
        tipoServicioId: tipo.id,
        empresaId,
      },
    ],
  });

  console.log(
    `  Catálogos: ${zonas.size} zonas, ${planes.size} planes, ${sectores.size} sectores, ${routers.size} routers, ${perfiles.size} perfiles PPPoE.`,
  );
  return { zonas, planes, sectores, routers, perfiles, etiquetas, soluciones };
}
