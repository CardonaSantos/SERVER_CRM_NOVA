import { EstadoCredito } from '../enums/credito.enum';
import { DatosDocumento } from '../read-models/documento.read-model';
import {
  construirVariables,
  formatearMonto,
  renderizarPlantilla,
  validarVariables,
  variablesDe,
  VARIABLES_DOCUMENTO,
} from './documento-credito.policy';

const datos: DatosDocumento = {
  cliente: {
    id: 5,
    nombre: 'Ana',
    apellidos: null,
    dpi: '1234',
    telefono: null,
    direccion: null,
    municipio: 'Cobán',
    departamento: null,
  },
  credito: {
    id: 9,
    estado: EstadoCredito.ACTIVO,
    montoCapital: 1250.5,
    montoTotal: 1375.55,
    montoCuota: 687.78,
    engancheMonto: 0,
    plazoCuotas: 2,
    frecuencia: 'MENSUAL',
    interesPorcentaje: 10,
    interesMoraPorcentaje: 0.5,
    intervaloDias: 30,
    interesTipo: 'FIJO',
    origenCredito: 'USUARIO',
    observaciones: null,
    fechaInicio: '10/01/2027',
    creadoEn: '10/01/2027 09:00 am',
  },
  cuotas: [
    {
      numeroCuota: 1,
      vence: '09/02/2027',
      montoTotal: 687.78,
      estado: 'PAGADA',
      moras: [],
    },
    {
      numeroCuota: 2,
      vence: '11/03/2027',
      montoTotal: 687.77,
      estado: 'VENCIDA',
      moras: [{ diasMora: 3, interes: 4.5 }],
    },
  ],
  pagos: [
    { monto: 100, fecha: '01/02/2027 10:00 am' },
    { monto: 587.78, fecha: '09/02/2027 11:00 am' },
  ],
  empresa: { nombre: 'Nova', nit: null, direccion: null, telefono: null },
};

describe('documentos de crédito', () => {
  it('da formato a los montos con miles y dos decimales', () => {
    expect(formatearMonto(1250.5)).toBe('1,250.50');
    expect(formatearMonto(0)).toBe('0.00');
  });

  it('arma las variables sin escribir "null" cuando falta un dato', () => {
    const v = construirVariables(datos);
    expect(v['cliente.nombreCompleto']).toBe('Ana');
    expect(v['cliente.telefono']).toBe('');
    expect(v['credito.montoTotal']).toBe('1,375.55');
    expect(v['cuotas.pagadas']).toBe('1');
    expect(v['cuotas.vencidas']).toBe('1');
    expect(v['cuotas.detalle']).toBe(
      '1. 09/02/2027 — Q 687.78\n2. 11/03/2027 — Q 687.77',
    );
    expect(v['mora.tieneMora']).toBe('Sí');
    expect(v['mora.totalDias']).toBe('3');
    expect(v['pagos.totalPagado']).toBe('687.78');
    expect(v['pagos.fechaUltimoPago']).toBe('09/02/2027 11:00 am');
    expect(v['flags.tieneEnganche']).toBe('No');
  });

  it('todas las variables del catálogo tienen valor', () => {
    const v = construirVariables(datos);
    for (const { clave } of VARIABLES_DOCUMENTO) {
      expect(Object.keys(v)).toContain(clave);
    }
  });

  it('renderiza, tolera etiquetas dentro de las llaves y avisa de las que no existen', () => {
    const { texto, sinResolver } = renderizarPlantilla(
      'Yo {{ cliente.nombreCompleto }} de {{<b>cliente.municipio</b>}}: {{ no.existe }}',
      construirVariables(datos),
    );
    expect(texto).toBe('Yo Ana de Cobán: {{ no.existe }}');
    expect(sinResolver).toEqual(['no.existe']);
  });

  it('un valor con {{ }} no se vuelve a interpretar ni toca las propiedades del objeto', () => {
    const { texto, sinResolver } = renderizarPlantilla(
      '{{constructor}} {{x}}',
      {
        x: '{{credito.id}}',
      },
    );
    expect(texto).toBe('{{constructor}} {{credito.id}}');
    expect(sinResolver).toEqual(['constructor']);
  });

  it('al guardar rechaza variables que no existen', () => {
    expect(variablesDe('{{a}} {{ a }} {{b}}')).toEqual(['a', 'b']);
    expect(() => validarVariables('Hola {{cliente.nombre}}')).not.toThrow();
    expect(() => validarVariables('{{cliente.nit}} {{credito.id}}')).toThrow(
      expect.objectContaining({
        codigo: 'PLANTILLA_LEGAL_VARIABLES_DESCONOCIDAS',
        message: expect.stringContaining('cliente.nit'),
      }),
    );
  });
});
