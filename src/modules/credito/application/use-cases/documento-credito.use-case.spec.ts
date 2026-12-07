import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';

import {
  EstadoCredito,
  TipoPlantillaLegal,
} from '../../domain/enums/credito.enum';
import { ContratoRepositoryPort } from '../../domain/ports/contrato-repository.port';
import { DocumentoCreditoQueryPort } from '../../domain/ports/documento-credito-query.port';
import { PlantillaLegalRepositoryPort } from '../../domain/ports/plantilla-legal-repository.port';
import {
  DatosDocumento,
  PlantillaLegalVista,
} from '../../domain/read-models/documento.read-model';
import {
  CrearContratoCreditoUseCase,
  GenerarDocumentoCreditoUseCase,
} from './documento-credito.use-cases';
import {
  ActualizarPlantillaLegalUseCase,
  CrearPlantillaLegalUseCase,
} from './plantillas-legales.use-cases';

const plantilla = (
  p: Partial<PlantillaLegalVista> = {},
): PlantillaLegalVista => ({
  id: 3,
  tipo: TipoPlantillaLegal.CONTRATO,
  nombre: 'Contrato',
  contenido: 'Cliente {{cliente.nombre}}',
  version: 'v2',
  activa: true,
  creadoEn: new Date(),
  actualizadoEn: new Date(),
  ...p,
});

const datos = {
  cliente: {
    id: 1,
    nombre: 'Ana',
    apellidos: null,
    dpi: null,
    telefono: null,
    direccion: null,
    municipio: null,
    departamento: null,
  },
  credito: {
    id: 9,
    estado: EstadoCredito.ACTIVO,
    montoCapital: 1,
    montoTotal: 1,
    montoCuota: 1,
    engancheMonto: 0,
    plazoCuotas: 1,
    frecuencia: 'MENSUAL',
    interesPorcentaje: 0,
    interesMoraPorcentaje: 0,
    intervaloDias: 30,
    interesTipo: 'FIJO',
    origenCredito: 'USUARIO',
    observaciones: null,
    fechaInicio: '',
    creadoEn: '',
  },
  cuotas: [],
  pagos: [],
  empresa: { nombre: 'Nova', nit: null, direccion: null, telefono: null },
} as DatosDocumento;

function armar(
  opts: {
    plantilla?: PlantillaLegalVista | null;
    existe?: boolean;
    credito?: boolean;
  } = {},
) {
  const plantillas = {
    findById: jest
      .fn()
      .mockResolvedValue(
        opts.plantilla === undefined ? plantilla() : opts.plantilla,
      ),
    create: jest.fn().mockImplementation((n) => Promise.resolve(plantilla(n))),
    update: jest.fn().mockResolvedValue(plantilla()),
  } as unknown as jest.Mocked<PlantillaLegalRepositoryPort>;
  const query = {
    datosParaDocumento: jest
      .fn()
      .mockResolvedValue(opts.credito === false ? null : datos),
  } as jest.Mocked<DocumentoCreditoQueryPort>;
  const contratos = {
    creditoExiste: jest.fn().mockResolvedValue(true),
    bloquearCredito: jest.fn().mockResolvedValue(undefined),
    findByCredito: jest.fn().mockResolvedValue(opts.existe ? { id: 1 } : null),
    create: jest
      .fn()
      .mockImplementation((creditoId, contenido, version) =>
        Promise.resolve({ id: 1, creditoId, contenido, version }),
      ),
    deleteByCredito: jest.fn(),
  } as unknown as jest.Mocked<ContratoRepositoryPort>;
  const generar = new GenerarDocumentoCreditoUseCase(plantillas, query);
  return {
    plantillas,
    query,
    contratos,
    generar,
    crearContrato: new CrearContratoCreditoUseCase(
      generar,
      contratos,
      new UnidadDeTrabajoEnMemoria(),
    ),
  };
}

describe('plantillas y contrato', () => {
  it('la vista previa rellena la plantilla sin guardar nada', async () => {
    const { generar, contratos } = armar();
    const doc = await generar.execute(9, 3);
    expect(doc.texto).toBe('Cliente Ana');
    expect(doc.plantilla).toMatchObject({ id: 3, version: 'v2' });
    expect(contratos.create).not.toHaveBeenCalled();
  });

  it('plantilla o crédito inexistentes dan 404', async () => {
    await expect(
      armar({ plantilla: null }).generar.execute(9, 3),
    ).rejects.toMatchObject({ codigo: 'PLANTILLA_LEGAL_NO_ENCONTRADA' });
    await expect(
      armar({ credito: false }).generar.execute(9, 3),
    ).rejects.toMatchObject({ codigo: 'CREDITO_NO_ENCONTRADO' });
  });

  it('el contrato guarda una copia del texto y la versión de la plantilla', async () => {
    const { crearContrato, contratos } = armar();
    await crearContrato.execute(9, 3);
    expect(contratos.bloquearCredito).toHaveBeenCalledWith(9);
    expect(contratos.create).toHaveBeenCalledWith(9, 'Cliente Ana', 'v2');
  });

  it('no genera contrato con un pagaré, una plantilla apagada, variables rotas o si ya existe', async () => {
    await expect(
      armar({
        plantilla: plantilla({ tipo: TipoPlantillaLegal.PAGARE }),
      }).crearContrato.execute(9, 3),
    ).rejects.toMatchObject({ codigo: 'PLANTILLA_LEGAL_NO_ES_CONTRATO' });
    await expect(
      armar({ plantilla: plantilla({ activa: false }) }).crearContrato.execute(
        9,
        3,
      ),
    ).rejects.toMatchObject({ codigo: 'PLANTILLA_LEGAL_INACTIVA' });
    await expect(
      armar({
        plantilla: plantilla({ contenido: '{{raro}}' }),
      }).crearContrato.execute(9, 3),
    ).rejects.toMatchObject({
      codigo: 'PLANTILLA_LEGAL_VARIABLES_DESCONOCIDAS',
    });
    const yaHay = armar({ existe: true });
    await expect(yaHay.crearContrato.execute(9, 3)).rejects.toMatchObject({
      codigo: 'CREDITO_CONTRATO_YA_EXISTE',
    });
    expect(yaHay.contratos.create).not.toHaveBeenCalled();
  });

  it('guardar una plantilla con variables inexistentes se rechaza antes de tocar la base', async () => {
    const { plantillas } = armar();
    await expect(
      new CrearPlantillaLegalUseCase(plantillas).execute({
        tipo: TipoPlantillaLegal.CONTRATO,
        nombre: 'x',
        contenido: '{{nope}}',
        version: '1',
      }),
    ).rejects.toMatchObject({
      codigo: 'PLANTILLA_LEGAL_VARIABLES_DESCONOCIDAS',
    });
    expect(plantillas.create).not.toHaveBeenCalled();

    plantillas.update.mockResolvedValueOnce(null);
    await expect(
      new ActualizarPlantillaLegalUseCase(plantillas).execute(1, {
        nombre: 'y',
      }),
    ).rejects.toMatchObject({ codigo: 'PLANTILLA_LEGAL_NO_ENCONTRADA' });
  });
});
