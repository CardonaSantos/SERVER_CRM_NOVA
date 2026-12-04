import { Inject, Injectable } from '@nestjs/common';

import { OrigenOperacionPppoe } from 'src/modules/pppoe-auditoria/public/pppoe-auditoria.types';

import {
  CanalOperacionPppoe,
  EstadoOperacionPppoe,
  TipoOperacionPppoe,
} from '../../domain/enums/pppoe-operacion.enum';

import {
  PPPOE_OPERACION_QUERY,
  PppoeOperacionQueryPort,
} from '../../domain/ports/pppoe-operacion-query.port';

import {
  PppoeOperacionFindManyFilters,
  PppoeOperacionPaginatedResult,
} from '../../domain/read-models/pppoe-operacion.read-model';
import { OperacionPppoeDatosInvalidosError } from '../../domain/errors/pppoe-operacion.errors';

/**
 * Datos admitidos por el listado paginado.
 */
export type ListarPppoeOperacionesUseCaseInput = {
  page?: number;

  limit?: number;

  search?: string | null;

  cuentaPppoeId?: number | null;

  mikrotikRouterId?: number | null;

  perfilHomologacionId?: number | null;

  instalacionId?: number | null;

  desinstalacionId?: number | null;

  iniciadoPorId?: number | null;

  reautenticadoPorId?: number | null;

  reintentoDeId?: number | null;

  tipos?: TipoOperacionPppoe[] | null;

  origenes?: OrigenOperacionPppoe[] | null;

  canales?: CanalOperacionPppoe[] | null;

  estados?: EstadoOperacionPppoe[] | null;

  requiereReautenticacion?: boolean | null;

  numeroIntento?: number | null;

  fechaDesde?: Date | null;

  fechaHasta?: Date | null;

  ordenPor?: 'creadoEn' | 'iniciadoEn' | 'finalizadoEn' | 'numeroIntento';

  ordenDireccion?: 'asc' | 'desc';
};

export type ContadoresPppoeOperaciones = {
  porEstado: Record<EstadoOperacionPppoe, number>;
  total: number;
};

/**
 * Devuelve el listado paginado de operaciones PPPoE.
 */
@Injectable()
export class ListarPppoeOperacionesUseCase {
  private static readonly DEFAULT_PAGE = 1;

  private static readonly DEFAULT_LIMIT = 20;

  private static readonly MAX_LIMIT = 100;

  constructor(
    @Inject(PPPOE_OPERACION_QUERY)
    private readonly query: PppoeOperacionQueryPort,
  ) {}

  async execute(
    input: ListarPppoeOperacionesUseCaseInput,
  ): Promise<PppoeOperacionPaginatedResult> {
    const filters = this.normalizeFilters(input);

    return this.query.findPaginated(filters);
  }

  /** Cuántas hay en cada estado con los demás filtros de la lista. */
  async contar(
    input: ListarPppoeOperacionesUseCaseInput,
  ): Promise<ContadoresPppoeOperaciones> {
    const conteo = await this.query.contarPorEstado(
      this.normalizeFilters(input),
    );
    const porEstado = {} as Record<EstadoOperacionPppoe, number>;
    let total = 0;

    for (const estado of Object.values(EstadoOperacionPppoe)) {
      porEstado[estado] = conteo[estado] ?? 0;
      total += porEstado[estado];
    }

    return { porEstado, total };
  }

  private normalizeFilters(
    input: ListarPppoeOperacionesUseCaseInput,
  ): PppoeOperacionFindManyFilters {
    const page = input.page ?? ListarPppoeOperacionesUseCase.DEFAULT_PAGE;

    const limit = input.limit ?? ListarPppoeOperacionesUseCase.DEFAULT_LIMIT;

    this.assertPositiveInteger(page, 'page');
    this.assertPositiveInteger(limit, 'limit');

    if (limit > ListarPppoeOperacionesUseCase.MAX_LIMIT) {
      throw new OperacionPppoeDatosInvalidosError(
        `limit no puede superar ${ListarPppoeOperacionesUseCase.MAX_LIMIT}.`,
      );
    }

    this.assertOptionalPositiveInteger(input.cuentaPppoeId, 'cuentaPppoeId');
    this.assertOptionalPositiveInteger(
      input.mikrotikRouterId,
      'mikrotikRouterId',
    );

    this.assertOptionalPositiveInteger(
      input.perfilHomologacionId,
      'perfilHomologacionId',
    );

    this.assertOptionalPositiveInteger(input.instalacionId, 'instalacionId');
    this.assertOptionalPositiveInteger(
      input.desinstalacionId,
      'desinstalacionId',
    );

    this.assertOptionalPositiveInteger(input.iniciadoPorId, 'iniciadoPorId');
    this.assertOptionalPositiveInteger(
      input.reautenticadoPorId,
      'reautenticadoPorId',
    );

    this.assertOptionalPositiveInteger(input.reintentoDeId, 'reintentoDeId');
    this.assertOptionalPositiveInteger(input.numeroIntento, 'numeroIntento');

    const fechaDesde = this.normalizeOptionalDate(
      input.fechaDesde,
      'fechaDesde',
    );

    const fechaHasta = this.normalizeOptionalDate(
      input.fechaHasta,
      'fechaHasta',
    );

    if (
      fechaDesde &&
      fechaHasta &&
      fechaDesde.getTime() > fechaHasta.getTime()
    ) {
      throw new OperacionPppoeDatosInvalidosError(
        'fechaDesde no puede ser posterior a fechaHasta.',
      );
    }

    return {
      page,
      limit,
      search: this.normalizeSearch(input.search),
      cuentaPppoeId: input.cuentaPppoeId ?? null,
      mikrotikRouterId: input.mikrotikRouterId ?? null,
      perfilHomologacionId: input.perfilHomologacionId ?? null,
      instalacionId: input.instalacionId ?? null,
      desinstalacionId: input.desinstalacionId ?? null,
      iniciadoPorId: input.iniciadoPorId ?? null,
      reautenticadoPorId: input.reautenticadoPorId ?? null,
      reintentoDeId: input.reintentoDeId ?? null,
      tipos: this.normalizeArray(input.tipos),
      origenes: this.normalizeArray(input.origenes),
      canales: this.normalizeArray(input.canales),
      estados: this.normalizeArray(input.estados),
      requiereReautenticacion: input.requiereReautenticacion ?? null,
      numeroIntento: input.numeroIntento ?? null,
      fechaDesde,
      fechaHasta,
      ordenPor: input.ordenPor ?? 'creadoEn',
      ordenDireccion: input.ordenDireccion ?? 'desc',
    };
  }

  private normalizeSearch(value?: string | null): string | null {
    if (!value) {
      return null;
    }

    const normalized = value.trim();

    return normalized || null;
  }

  private normalizeArray<T>(values?: T[] | null): T[] | null {
    if (!values || values.length === 0) {
      return null;
    }

    return [...new Set(values)];
  }

  private normalizeOptionalDate(
    value: Date | null | undefined,
    field: string,
  ): Date | null {
    if (value === undefined || value === null) {
      return null;
    }

    if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
      throw new OperacionPppoeDatosInvalidosError(
        `${field} debe contener una fecha válida.`,
      );
    }

    return new Date(value.getTime());
  }

  private assertPositiveInteger(value: number, field: string): void {
    if (!Number.isInteger(value) || value <= 0) {
      throw new OperacionPppoeDatosInvalidosError(
        `${field} debe ser un entero positivo.`,
      );
    }
  }

  private assertOptionalPositiveInteger(
    value: number | null | undefined,
    field: string,
  ): void {
    if (value === undefined || value === null) {
      return;
    }

    this.assertPositiveInteger(value, field);
  }
}
