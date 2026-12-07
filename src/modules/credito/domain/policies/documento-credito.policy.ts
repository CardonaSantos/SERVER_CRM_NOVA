import { EstadoCuota } from '../enums/credito.enum';
import { PlantillaLegalVariablesDesconocidasError } from '../errors/credito.errors';
import { DatosDocumento } from '../read-models/documento.read-model';

export type VariableDocumento = { clave: string; descripcion: string };

/** Las variables que acepta una plantilla, para mostrarlas en el editor. */
export const VARIABLES_DOCUMENTO: readonly VariableDocumento[] = [
  { clave: 'cliente.id', descripcion: 'Número del cliente' },
  { clave: 'cliente.nombre', descripcion: 'Nombres del cliente' },
  { clave: 'cliente.apellidos', descripcion: 'Apellidos del cliente' },
  { clave: 'cliente.nombreCompleto', descripcion: 'Nombres y apellidos' },
  { clave: 'cliente.dpi', descripcion: 'DPI del cliente' },
  { clave: 'cliente.telefono', descripcion: 'Teléfono del cliente' },
  { clave: 'cliente.direccion', descripcion: 'Dirección del cliente' },
  { clave: 'cliente.municipio', descripcion: 'Municipio del cliente' },
  { clave: 'cliente.departamento', descripcion: 'Departamento del cliente' },
  { clave: 'credito.id', descripcion: 'Número del crédito' },
  { clave: 'credito.montoCapital', descripcion: 'Monto del crédito (sin Q)' },
  { clave: 'credito.engancheMonto', descripcion: 'Enganche (sin Q)' },
  { clave: 'credito.montoTotal', descripcion: 'Total a pagar (sin Q)' },
  {
    clave: 'credito.montoCuota',
    descripcion: 'Valor aproximado de la cuota (sin Q)',
  },
  { clave: 'credito.plazoCuotas', descripcion: 'Número de cuotas' },
  { clave: 'credito.frecuencia', descripcion: 'Frecuencia de pago' },
  { clave: 'credito.estado', descripcion: 'Estado del crédito' },
  { clave: 'credito.interesPorcentaje', descripcion: 'Interés total (%)' },
  { clave: 'credito.interesMoraPorcentaje', descripcion: 'Mora diaria (%)' },
  { clave: 'credito.intervaloDias', descripcion: 'Días entre cuotas' },
  { clave: 'credito.interesTipo', descripcion: 'Tipo de interés' },
  { clave: 'credito.origen', descripcion: 'Origen del crédito' },
  { clave: 'credito.observaciones', descripcion: 'Observaciones' },
  { clave: 'credito.fechaInicio', descripcion: 'Fecha de inicio (DD/MM/AAAA)' },
  { clave: 'credito.creadoEn', descripcion: 'Fecha y hora de registro' },
  { clave: 'cuotas.total', descripcion: 'Cuotas en total' },
  { clave: 'cuotas.pagadas', descripcion: 'Cuotas pagadas' },
  {
    clave: 'cuotas.pendientes',
    descripcion: 'Cuotas por pagar que no vencieron',
  },
  { clave: 'cuotas.vencidas', descripcion: 'Cuotas vencidas' },
  {
    clave: 'cuotas.detalle',
    descripcion: 'Lista de cuotas con su fecha y monto',
  },
  { clave: 'mora.tieneMora', descripcion: 'Sí o No' },
  { clave: 'mora.totalDias', descripcion: 'Días de mora acumulados' },
  { clave: 'mora.montoTotal', descripcion: 'Mora acumulada (sin Q)' },
  { clave: 'mora.interesTotal', descripcion: 'Mora acumulada (sin Q)' },
  { clave: 'pagos.totalPagado', descripcion: 'Total pagado (sin Q)' },
  { clave: 'pagos.numeroPagos', descripcion: 'Número de pagos' },
  { clave: 'pagos.fechaUltimoPago', descripcion: 'Fecha del último pago' },
  { clave: 'empresa.nombre', descripcion: 'Nombre de la empresa' },
  { clave: 'empresa.nit', descripcion: 'NIT de la empresa' },
  { clave: 'empresa.direccion', descripcion: 'Dirección de la empresa' },
  { clave: 'empresa.telefono', descripcion: 'Teléfono de la empresa' },
  { clave: 'flags.tieneEnganche', descripcion: 'Sí o No' },
  { clave: 'flags.tieneMora', descripcion: 'Sí o No' },
  { clave: 'flags.creditoActivo', descripcion: 'Sí o No' },
];

const CLAVES = new Set(VARIABLES_DOCUMENTO.map((v) => v.clave));
const PATRON = /{{\s*([\s\S]*?)\s*}}/g;

const siNo = (valor: boolean): string => (valor ? 'Sí' : 'No');

/** `1,250.50`: dos decimales y miles, sin el símbolo de la moneda. */
export function formatearMonto(valor: number): string {
  return valor.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Quita las etiquetas que un editor pudo meter dentro de las llaves. */
function limpiarClave(dentro: string): string {
  return dentro.replace(/<[^>]*>?/gm, '').trim();
}

export function variablesDe(texto: string): string[] {
  const claves = new Set<string>();
  for (const m of texto.matchAll(PATRON)) claves.add(limpiarClave(m[1]));
  return [...claves];
}

/** Al guardar una plantilla: una variable mal escrita no debe llegar a un contrato. */
export function validarVariables(texto: string): void {
  const desconocidas = variablesDe(texto).filter((c) => !CLAVES.has(c));
  if (desconocidas.length > 0) {
    throw new PlantillaLegalVariablesDesconocidasError(desconocidas);
  }
}

export function construirVariables(d: DatosDocumento): Record<string, string> {
  const { cliente, credito, cuotas, pagos, empresa } = d;
  const moras = cuotas.flatMap((c) => c.moras);
  const interesMora = moras.reduce((s, m) => s + m.interes, 0);
  const contar = (f: (estado: string) => boolean) =>
    cuotas.filter((c) => f(c.estado)).length;
  const ultimoPago = pagos.length > 0 ? pagos[pagos.length - 1] : null;

  return {
    'cliente.id': String(cliente.id),
    'cliente.nombre': cliente.nombre,
    'cliente.apellidos': cliente.apellidos ?? '',
    'cliente.nombreCompleto': [cliente.nombre, cliente.apellidos]
      .filter(Boolean)
      .join(' '),
    'cliente.dpi': cliente.dpi ?? '',
    'cliente.telefono': cliente.telefono ?? '',
    'cliente.direccion': cliente.direccion ?? '',
    'cliente.municipio': cliente.municipio ?? '',
    'cliente.departamento': cliente.departamento ?? '',

    'credito.id': String(credito.id),
    'credito.montoCapital': formatearMonto(credito.montoCapital),
    'credito.engancheMonto': formatearMonto(credito.engancheMonto),
    'credito.montoTotal': formatearMonto(credito.montoTotal),
    'credito.montoCuota': formatearMonto(credito.montoCuota),
    'credito.plazoCuotas': String(credito.plazoCuotas),
    'credito.frecuencia': credito.frecuencia,
    'credito.estado': credito.estado,
    'credito.interesPorcentaje': String(credito.interesPorcentaje),
    'credito.interesMoraPorcentaje': String(credito.interesMoraPorcentaje),
    'credito.intervaloDias': String(credito.intervaloDias),
    'credito.interesTipo': credito.interesTipo,
    'credito.origen': credito.origenCredito,
    'credito.observaciones': credito.observaciones ?? '',
    'credito.fechaInicio': credito.fechaInicio,
    'credito.creadoEn': credito.creadoEn,

    'cuotas.total': String(cuotas.length),
    'cuotas.pagadas': String(contar((e) => e === EstadoCuota.PAGADA)),
    'cuotas.pendientes': String(
      contar((e) => e === EstadoCuota.PENDIENTE || e === EstadoCuota.PARCIAL),
    ),
    'cuotas.vencidas': String(contar((e) => e === EstadoCuota.VENCIDA)),
    'cuotas.detalle': cuotas
      .map(
        (c) =>
          `${c.numeroCuota}. ${c.vence} — Q ${formatearMonto(c.montoTotal)}`,
      )
      .join('\n'),

    'mora.tieneMora': siNo(moras.length > 0),
    'mora.totalDias': String(moras.reduce((s, m) => s + m.diasMora, 0)),
    'mora.montoTotal': formatearMonto(interesMora),
    'mora.interesTotal': formatearMonto(interesMora),

    'pagos.totalPagado': formatearMonto(pagos.reduce((s, p) => s + p.monto, 0)),
    'pagos.numeroPagos': String(pagos.length),
    'pagos.fechaUltimoPago': ultimoPago?.fecha ?? '',

    'empresa.nombre': empresa.nombre,
    'empresa.nit': empresa.nit ?? '',
    'empresa.direccion': empresa.direccion ?? '',
    'empresa.telefono': empresa.telefono ?? '',

    'flags.tieneEnganche': siNo(credito.engancheMonto > 0),
    'flags.tieneMora': siNo(moras.length > 0),
    'flags.creditoActivo': siNo(credito.estado === 'ACTIVO'),
  };
}

/** Cambia cada `{{variable}}` por su valor; las que no existen quedan como estaban. */
export function renderizarPlantilla(
  plantilla: string,
  variables: Record<string, string>,
): { texto: string; sinResolver: string[] } {
  const sinResolver = new Set<string>();
  const texto = plantilla.replace(PATRON, (coincidencia, dentro: string) => {
    const clave = limpiarClave(dentro);
    if (Object.prototype.hasOwnProperty.call(variables, clave)) {
      return variables[clave];
    }
    sinResolver.add(clave);
    return coincidencia;
  });
  return { texto, sinResolver: [...sinResolver] };
}
