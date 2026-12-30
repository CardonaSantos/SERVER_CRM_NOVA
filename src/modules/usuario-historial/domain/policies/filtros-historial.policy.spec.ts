import { Participacion } from '../enums/participacion.enum';
import { TipoHistorial } from '../enums/tipo-historial.enum';
import { HistorialFiltroInvalidoError } from '../errors/usuario-historial.errors';
import { FiltrosHistorial } from '../read-models/historial.read-model';
import { asegurarFiltros } from './filtros-historial.policy';

const filtros = (
  cambios: Partial<FiltrosHistorial> = {},
): FiltrosHistorial => ({
  usuarioId: 1,
  desde: null,
  hasta: null,
  participacion: null,
  resueltos: false,
  sortDir: 'desc',
  ...cambios,
});

describe('filtros del historial', () => {
  it('acepta los que aplican a cada tipo', () => {
    expect(() =>
      asegurarFiltros(
        TipoHistorial.TICKETS,
        filtros({ resueltos: true, participacion: Participacion.TECNICO }),
      ),
    ).not.toThrow();
    expect(() =>
      asegurarFiltros(
        TipoHistorial.INSTALACIONES,
        filtros({ participacion: Participacion.ASESOR }),
      ),
    ).not.toThrow();
  });

  it('rechaza los que no aplican y un rango al revés', () => {
    const casos: [TipoHistorial, Partial<FiltrosHistorial>][] = [
      [TipoHistorial.PAGOS, { participacion: Participacion.CREADOR }],
      [TipoHistorial.TICKETS, { participacion: Participacion.ASESOR }],
      [TipoHistorial.RUTAS, { resueltos: true }],
      [TipoHistorial.PAGOS, { desde: '2026-12-02', hasta: '2026-12-01' }],
    ];

    for (const [tipo, cambios] of casos) {
      expect(() => asegurarFiltros(tipo, filtros(cambios))).toThrow(
        HistorialFiltroInvalidoError,
      );
    }
  });
});
