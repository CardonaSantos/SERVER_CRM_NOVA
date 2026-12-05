import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { UpdateMikroTikDto } from '../../dto/update-mikro-tik.dto';

import { MikrotikRouterRepositoryPort } from '../../domain/ports/mikrotik-router-repository.port';

import {
  MIKROTIK_ROUTER_REAUTENTICACION,
  MIKROTIK_ROUTER_REPOSITORY,
} from '../../infra/tokens/mikrotik-router.tokens';

import { ReautenticacionOperadorPort } from '../ports/reautenticacion-operador.port';

import { MikrotikRouterEntity } from '../../domain/entities/mikrotik-router-entity';

import {
  MikrotikRouterPublicoReadModel,
  toMikrotikRouterPublico,
} from '../read-models/mikrotik-router-publico.read-model';

import {
  MIKROTIK_ROUTER_SECRET_CIPHER,
  MikrotikRouterSecretCipherPort,
} from 'src/modules/mikrotik-router-credentials/public/mikrotik-router-secret-cipher.port';

export type ActualizarMikrotikRouterCommand = UpdateMikroTikDto & {
  id: number;
  /** Quien hace el cambio. */
  usuarioId: number;
};

@Injectable()
export class ActualizarMikrotikRouterUseCase {
  constructor(
    @Inject(MIKROTIK_ROUTER_REPOSITORY)
    private readonly repository: MikrotikRouterRepositoryPort,

    @Inject(MIKROTIK_ROUTER_SECRET_CIPHER)
    private readonly secretCipher: MikrotikRouterSecretCipherPort,

    @Inject(MIKROTIK_ROUTER_REAUTENTICACION)
    private readonly reautenticacion: ReautenticacionOperadorPort,
  ) {}

  async execute(
    command: ActualizarMikrotikRouterCommand,
  ): Promise<MikrotikRouterPublicoReadModel> {
    const router = await this.repository.findById(command.id);

    if (!router) {
      throw new NotFoundException(
        `No existe el router MikroTik ${command.id}.`,
      );
    }

    /**
     * Si posteriormente dejamos los routers retirados
     * bloqueados para edición, esta validación se queda.
     */
    if (!router.activo) {
      throw new ConflictException(
        `El router MikroTik ${command.id} se encuentra retirado y no puede modificarse.`,
      );
    }

    /*
     * Cambiar a dónde o con qué se conecta el CRM exige la contraseña de
     * quien lo hace: con otro host, la credencial del router viajaría allá.
     */
    if (this.cambiaConexion(router, command)) {
      await this.reautenticacion.confirmar(
        command.usuarioId,
        command.contrasenaActual ?? '',
      );
    }

    /**
     * ==========================================================
     * VALIDAR NOMBRE
     * ==========================================================
     */
    if (command.nombre !== undefined) {
      const nombre = command.nombre.trim();

      const duplicated = await this.repository.findByName({
        empresaId: router.empresaId,
        nombre,
      });

      if (duplicated && duplicated.id !== router.id) {
        throw new ConflictException(
          `Ya existe otro router MikroTik con el nombre ${nombre}.`,
        );
      }
    }

    /**
     * ==========================================================
     * CREDENCIAL SSH
     * ==========================================================
     *
     * IMPORTANTE:
     *
     * - Si NO llega password:
     *   no modificamos passwordEnc.
     *
     * - Si llega password:
     *   ciframos utilizando exclusivamente el formato nuevo.
     *
     * No necesitamos descifrar la contraseña anterior para
     * sustituirla. Esto permite actualizar incluso routers
     * que todavía contienen un passwordEnc legacy.
     */
    const passwordEnc =
      command.password !== undefined
        ? await this.secretCipher.encrypt(command.password)
        : undefined;

    /**
     * ==========================================================
     * ACTUALIZAR ENTIDAD
     * ==========================================================
     */
    router.actualizar({
      nombre: command.nombre,

      host: command.host,

      sshPort: command.sshPort,

      usuario: command.usuario,

      descripcion: command.descripcion,

      activo: command.activo,

      oltId: command.oltId,

      /**
       * undefined significa:
       * NO cambiar la credencial existente.
       */
      passwordEnc,
    });

    /**
     * ==========================================================
     * PERSISTIR
     * ==========================================================
     */
    const updated = await this.repository.update(router);

    return toMikrotikRouterPublico(updated);
  }

  private cambiaConexion(
    router: MikrotikRouterEntity,
    command: ActualizarMikrotikRouterCommand,
  ): boolean {
    return (
      command.password !== undefined ||
      (command.host !== undefined && command.host.trim() !== router.host) ||
      (command.usuario !== undefined &&
        command.usuario.trim() !== router.usuario) ||
      (command.sshPort !== undefined && command.sshPort !== router.sshPort)
    );
  }
}
