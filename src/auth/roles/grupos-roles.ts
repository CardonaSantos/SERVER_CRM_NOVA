import { RolUsuario } from '@prisma/client';

/**
 * Grupos de roles con nombre para `@Roles(...GRUPO)` (estándar §7.1).
 * Un grupo nuevo se agrega aquí; los controladores no escriben listas.
 */

/** Personal de oficina y administración: operaciones administrativas PPPoE. */
export const ROLES_OFICINA: RolUsuario[] = [
  RolUsuario.SUPER_ADMIN,
  RolUsuario.ADMIN,
  RolUsuario.COORDINADOR_OPERACIONES,
  RolUsuario.OFICINA,
];

/** Quienes administran PPPoE: cuentas, operaciones, homologaciones y auditoría. */
export const ROLES_PPPOE: RolUsuario[] = [
  RolUsuario.SUPER_ADMIN,
  RolUsuario.ADMIN,
  RolUsuario.COORDINADOR_OPERACIONES,
];

/** Administración: textos legales como las plantillas de contrato. */
export const ROLES_ADMINISTRACION: RolUsuario[] = [
  RolUsuario.SUPER_ADMIN,
  RolUsuario.ADMIN,
];

/** Supervisión del personal: la lista de usuarios, su ficha y su historial. */
export const ROLES_SUPERVISION: RolUsuario[] = [
  ...ROLES_ADMINISTRACION,
  RolUsuario.COORDINADOR_OPERACIONES,
];

/** Cobranza y corte por mora: verla y operarla. */
export const ROLES_COBRANZA: RolUsuario[] = [
  ...ROLES_ADMINISTRACION,
  RolUsuario.COORDINADOR_OPERACIONES,
];

/** Créditos: verlos, registrarlos y cobrar sus cuotas. El técnico y la tienda no los ven. */
export const ROLES_CREDITO: RolUsuario[] = [
  ...ROLES_OFICINA,
  RolUsuario.COBRADOR,
];

/** Configuración de la instalación (datos de la empresa). */
export const ROLES_SUPER_ADMIN: RolUsuario[] = [RolUsuario.SUPER_ADMIN];

/** Técnicos de campo. */
export const ROLES_TECNICO: RolUsuario[] = [RolUsuario.TECNICO];

/** Todos menos el técnico: asignan y fijan tickets de soporte y ven el panel general. */
export const ROLES_SIN_TECNICO: RolUsuario[] = Object.values(RolUsuario).filter(
  (rol) => rol !== RolUsuario.TECNICO,
);

/** Todos menos el cobrador: editan, anulan y eliminan facturas y pagos. */
export const ROLES_SIN_COBRADOR: RolUsuario[] = Object.values(
  RolUsuario,
).filter((rol) => rol !== RolUsuario.COBRADOR);

/** Si un rol (tal como llega en el actor) pertenece a un grupo. */
export function perteneceA(grupo: RolUsuario[], rol: string): boolean {
  return grupo.some((permitido) => permitido === rol);
}
