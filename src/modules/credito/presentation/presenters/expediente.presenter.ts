import { ExpedienteVista } from '../../domain/read-models/expediente.read-model';
import {
  ExpedienteEnvolturaResponseDto,
  ExpedienteResponseDto,
} from '../dto/expediente.dto';

export class ExpedientePresenter {
  static item(e: ExpedienteVista): ExpedienteResponseDto {
    return {
      ...e,
      referencias: e.referencias.map((r) => ({ ...r })),
      archivos: e.archivos.map((a) => ({
        ...a,
        creadoEn: a.creadoEn.toISOString(),
      })),
      creadoEn: e.creadoEn.toISOString(),
      actualizadoEn: e.actualizadoEn.toISOString(),
    };
  }

  static envoltura(e: ExpedienteVista | null): ExpedienteEnvolturaResponseDto {
    return { expediente: e ? ExpedientePresenter.item(e) : null };
  }
}
