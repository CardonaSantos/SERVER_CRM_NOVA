import {
  BuscarSecretMikrotikParams,
  ConfirmarSecretMikrotikParams,
  CrearSecretMikrotikParams,
  GestionarSecretMikrotikParams,
  RemoverSesionActivaMikrotikParams,
  VerificarCredencialesSecretMikrotikParams,
} from '../domain/props/mikrotik-ssh-secret.props';

import { SesionMikrotikSshInfo } from '../domain/props/mikrotik-ssh-session.props';

import {
  BuscarSecretMikrotikResult,
  ConfirmarSecretMikrotikResult,
  CrearSecretMikrotikResult,
  GestionarSecretMikrotikResult,
  RemoverSesionActivaMikrotikResult,
  VerificarCredencialesSecretMikrotikResult,
} from '../domain/read-models/mikrotik-ssh-secret.read-model';

/**
 * Sesión SSH abierta contra un router MikroTik.
 *
 * Permite ejecutar varias acciones secuenciales utilizando
 * una misma conexión.
 */
export interface MikrotikSshSessionPort {
  /**
   * Información segura de la sesión.
   *
   * No contiene credenciales ni objetos de ssh2.
   */
  obtenerInfo(): SesionMikrotikSshInfo;

  /**
   * Indica si la sesión todavía puede ejecutar comandos.
   */
  estaAbierta(): boolean;

  /**
   * Busca un secret PPPoE por nombre de usuario.
   */
  buscarSecret(
    params: BuscarSecretMikrotikParams,
  ): Promise<BuscarSecretMikrotikResult>;

  /**
   * Comprueba que un usuario y contraseña suministrados
   * correspondan a un secret PPPoE existente.
   *
   * Esta operación:
   *
   * - no crea el secret;
   * - no modifica el secret;
   * - no habilita ni deshabilita;
   * - nunca devuelve la contraseña almacenada en RouterOS.
   *
   * La comparación del password ocurre dentro de RouterOS.
   */
  verificarCredencialesSecret(
    params: VerificarCredencialesSecretMikrotikParams,
  ): Promise<VerificarCredencialesSecretMikrotikResult>;

  /**
   * Crea un secret PPPoE.
   *
   * El resultado solo confirma que RouterOS procesó
   * el comando. El cambio debe confirmarse posteriormente.
   */
  crearSecret(
    params: CrearSecretMikrotikParams,
  ): Promise<CrearSecretMikrotikResult>;

  /**
   * Habilita un secret PPPoE existente.
   */
  habilitarSecret(
    params: GestionarSecretMikrotikParams,
  ): Promise<GestionarSecretMikrotikResult>;

  /**
   * Deshabilita un secret PPPoE existente.
   */
  deshabilitarSecret(
    params: GestionarSecretMikrotikParams,
  ): Promise<GestionarSecretMikrotikResult>;

  /**
   * Remueve las sesiones PPPoE activas del usuario.
   */
  removerSesionActiva(
    params: RemoverSesionActivaMikrotikParams,
  ): Promise<RemoverSesionActivaMikrotikResult>;

  /**
   * Elimina un secret PPPoE.
   */
  eliminarSecret(
    params: GestionarSecretMikrotikParams,
  ): Promise<GestionarSecretMikrotikResult>;

  /**
   * Comprueba el estado final esperado del secret.
   */
  confirmarSecret(
    params: ConfirmarSecretMikrotikParams,
  ): Promise<ConfirmarSecretMikrotikResult>;

  /**
   * Finaliza la conexión SSH.
   *
   * Debe ser seguro llamarlo más de una vez.
   */
  /** Dice si el router tiene un perfil PPP con ese nombre. */
  existePerfil(codigoPerfil: string): Promise<boolean>;

  /**
   * Cambia el perfil del secret. No toca la sesión activa: la velocidad nueva
   * se aplica cuando el cliente vuelve a conectar.
   */
  cambiarPerfilSecret(
    usuarioPppoe: string,
    codigoPerfil: string,
  ): Promise<void>;

  /** Identificadores de las sesiones activas; uno distinto es una conexión nueva. */
  listarSesionesActivas(usuarioPppoe: string): Promise<string[]>;

  /** Pide cerrar las sesiones activas, sin esperar a que no quede ninguna. */
  cerrarSesionesActivas(usuarioPppoe: string): Promise<void>;

  cerrar(): Promise<void>;
}
