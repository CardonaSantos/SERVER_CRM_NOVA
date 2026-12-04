import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import { PppoeAccesoInternetFacadePort } from 'src/modules/pppoe-acceso-internet/public/pppoe-acceso-internet.facade.port';
import {
  MetodoAutenticacionInternet,
  TecnologiaAccesoInternet,
} from 'src/modules/pppoe-acceso-internet/public/pppoe-acceso-internet.types';
import { PppoeClienteCuentaFacadePort } from 'src/modules/pppoe-cliente-cuenta/public/pppoe-cliente-cuenta.facade.port';
import { EstadoCuentaPppoe } from 'src/modules/pppoe-cliente-cuenta/public/pppoe-cliente-cuenta.types';
import { ClienteDesinstalacionTecnicoRepositoryFake } from '../../test/fakes/cliente-desinstalacion-tecnico-repository.fake';
import { PppoeAccesoInternetFacadeFake } from '../../test/fakes/pppoe-acceso-internet-facade.fake';
import { PppoeClienteCuentaFacadeFake } from '../../test/fakes/pppoe-cliente-cuenta-facade.fake';
import { ConsultarBajaDesinstalacionService } from '../services/consultar-baja-desinstalacion.service';
import { CerrarDesinstalacionService } from '../services/cerrar-desinstalacion.service';
import { EstadoDesinstalacionCliente } from '../../domain/enums/estado-desinstalacion-cliente.enum';
import {
  ClienteDesinstalacionEstadoInvalidoError,
  ClienteDesinstalacionNoEncontradaError,
  ClienteDesinstalacionPppoeConflictoError,
  ClienteDesinstalacionProhibidaError,
} from '../../domain/errors/cliente-desinstalacion.errors';
import { ClienteDesinstalacionRepositoryFake } from '../../test/fakes/cliente-desinstalacion-repository.fake';
import { CancelarClienteDesinstalacionUseCase } from './cancelar-cliente-desinstalacion.use-case';
import { CompletarClienteDesinstalacionUseCase } from './completar-cliente-desinstalacion.use-case';
import { MarcarFallidaClienteDesinstalacionUseCase } from './marcar-fallida-cliente-desinstalacion.use-case';
import { ReprogramarClienteDesinstalacionUseCase } from './reprogramar-cliente-desinstalacion.use-case';

const AHORA = new Date('2026-11-26T15:00:00.000Z');

describe('transiciones de la desinstalación', () => {
  let repo: ClienteDesinstalacionRepositoryFake;
  const reloj = new RelojFijo(AHORA);
  /** El cierre (cliente DESINSTALADO) tiene su propia prueba. */
  const cierre = {
    guardarCompletada: (d) => repo.save(d),
  } as CerrarDesinstalacionService;

  let accesos: PppoeAccesoInternetFacadeFake;
  let cuentas: PppoeClienteCuentaFacadeFake;
  let tecnicos: ClienteDesinstalacionTecnicoRepositoryFake;
  let bajas: ConsultarBajaDesinstalacionService;

  const completar = () =>
    new CompletarClienteDesinstalacionUseCase(
      repo,
      reloj,
      cierre,
      bajas,
      tecnicos,
    );

  beforeEach(() => {
    repo = new ClienteDesinstalacionRepositoryFake();
    accesos = new PppoeAccesoInternetFacadeFake();
    cuentas = new PppoeClienteCuentaFacadeFake();
    tecnicos = new ClienteDesinstalacionTecnicoRepositoryFake();
    bajas = new ConsultarBajaDesinstalacionService(
      accesos as unknown as PppoeAccesoInternetFacadePort,
      cuentas as unknown as PppoeClienteCuentaFacadePort,
    );
  });

  describe('CompletarClienteDesinstalacionUseCase', () => {
    it('completa con la fecha del reloj y lo que informó el técnico', async () => {
      repo.sembrar(EstadoDesinstalacionCliente.EN_PROCESO);

      const r = await completar().execute({
        id: 100,
        ejecutadoPorId: 3,
        resultado: 'Equipo retirado',
        equipoRecuperado: true,
        conforme: true,
      });

      expect(r).toMatchObject({
        estado: EstadoDesinstalacionCliente.COMPLETADA,
        fechaFinalizacion: AHORA,
        equipoRecuperado: true,
        conforme: true,
      });
    });

    it('solo desde EN_PROCESO; inexistente da 404 de dominio', async () => {
      repo.sembrar(EstadoDesinstalacionCliente.PROGRAMADA);
      const useCase = completar();

      await expect(
        useCase.execute({ id: 100, ejecutadoPorId: 3 }),
      ).rejects.toThrow(ClienteDesinstalacionEstadoInvalidoError);
      await expect(
        useCase.execute({ id: 1, ejecutadoPorId: 3 }),
      ).rejects.toThrow(ClienteDesinstalacionNoEncontradaError);
    });
  });

  describe('servicio y asignación', () => {
    /** EN_PROCESO con acceso PPPoE y su cuenta en el estado indicado. */
    function enProceso(estadoCuenta: EstadoCuentaPppoe) {
      const acceso = accesos.sembrar({
        tecnologia: TecnologiaAccesoInternet.FIBRA_GPON,
        metodoAutenticacion: MetodoAutenticacionInternet.PPPOE,
      });
      cuentas.sembrar(acceso.id, estadoCuenta);
      repo.sembrar(EstadoDesinstalacionCliente.EN_PROCESO, {
        accesoInternetId: acceso.id,
      });
    }

    it('no se completa si la cuenta PPPoE sigue viva', async () => {
      enProceso(EstadoCuentaPppoe.ERROR);

      await expect(
        completar().execute({ id: 100, ejecutadoPorId: 3 }),
      ).rejects.toThrow(ClienteDesinstalacionPppoeConflictoError);
    });

    it('un técnico sin asignación no la completa', async () => {
      enProceso(EstadoCuentaPppoe.ELIMINADA);

      await expect(
        completar().execute({
          id: 100,
          ejecutadoPorId: 3,
          soloSiEstaAsignado: true,
        }),
      ).rejects.toThrow(ClienteDesinstalacionProhibidaError);
    });

    it('con el servicio ya cortado no se cancela ni se marca fallida', async () => {
      enProceso(EstadoCuentaPppoe.ELIMINADA);

      await expect(
        new CancelarClienteDesinstalacionUseCase(repo, reloj, bajas).execute({
          id: 100,
        }),
      ).rejects.toThrow('ya se dio de baja');
      await expect(
        new MarcarFallidaClienteDesinstalacionUseCase(
          repo,
          reloj,
          bajas,
        ).execute({ id: 100 }),
      ).rejects.toThrow('ya se dio de baja');
    });
  });

  describe('CancelarClienteDesinstalacionUseCase', () => {
    it('cancela con la fecha del reloj, o con la enviada', async () => {
      repo.sembrar();
      repo.sembrar();
      const useCase = new CancelarClienteDesinstalacionUseCase(
        repo,
        reloj,
        bajas,
      );

      const a = await useCase.execute({ id: 100, observaciones: 'x' });
      const b = await useCase.execute({
        id: 101,
        fechaCancelacion: '2026-11-25T20:00:00Z',
      });

      expect(a).toMatchObject({
        estado: EstadoDesinstalacionCliente.CANCELADA,
        fechaCancelacion: AHORA,
      });
      expect(b.fechaCancelacion).toEqual(new Date('2026-11-25T20:00:00Z'));
    });

    it('una desinstalación completada no se cancela', async () => {
      repo.sembrar(EstadoDesinstalacionCliente.COMPLETADA);

      await expect(
        new CancelarClienteDesinstalacionUseCase(repo, reloj, bajas).execute({
          id: 100,
        }),
      ).rejects.toThrow(ClienteDesinstalacionEstadoInvalidoError);
    });
  });

  describe('MarcarFallidaClienteDesinstalacionUseCase', () => {
    it('solo desde EN_PROCESO, con la fecha del reloj', async () => {
      repo.sembrar(EstadoDesinstalacionCliente.EN_PROCESO);
      repo.sembrar(EstadoDesinstalacionCliente.PROGRAMADA);
      const useCase = new MarcarFallidaClienteDesinstalacionUseCase(
        repo,
        reloj,
        bajas,
      );

      await expect(
        useCase.execute({ id: 100, resultado: 'Cliente ausente' }),
      ).resolves.toMatchObject({
        estado: EstadoDesinstalacionCliente.FALLIDA,
        fechaFinalizacion: AHORA,
      });
      await expect(useCase.execute({ id: 101 })).rejects.toThrow(
        ClienteDesinstalacionEstadoInvalidoError,
      );
    });
  });

  describe('ReprogramarClienteDesinstalacionUseCase', () => {
    it('solo PROGRAMADA, con nueva fecha y motivo', async () => {
      repo.sembrar();
      repo.sembrar(EstadoDesinstalacionCliente.EN_PROCESO);
      const useCase = new ReprogramarClienteDesinstalacionUseCase(repo);

      await expect(
        useCase.execute({ id: 100, fechaProgramada: '2026-12-05T10:00:00Z' }),
      ).resolves.toMatchObject({
        fechaProgramada: new Date('2026-12-05T10:00:00Z'),
      });
      await expect(
        useCase.execute({ id: 101, fechaProgramada: '2026-12-05T10:00:00Z' }),
      ).rejects.toThrow(ClienteDesinstalacionEstadoInvalidoError);
    });
  });
});
