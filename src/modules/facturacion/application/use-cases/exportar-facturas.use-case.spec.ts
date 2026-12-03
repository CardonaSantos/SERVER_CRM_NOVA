import { FacturaQueryPort } from '../../domain/ports/factura-query.port';
import { FacturasHojaPort } from '../ports/facturas-hoja.port';
import { ExportarFacturasUseCase } from './exportar-facturas.use-case';

describe('Exportar facturas', () => {
  const armar = (total: number) => {
    const consulta = {
      contar: jest.fn().mockResolvedValue(total),
      findReporte: jest.fn().mockResolvedValue([]),
    };
    const hoja = { generar: jest.fn().mockResolvedValue(Buffer.from('x')) };

    return {
      consulta,
      caso: new ExportarFacturasUseCase(
        consulta as unknown as FacturaQueryPort,
        hoja as unknown as FacturasHojaPort,
      ),
    };
  };

  it('genera el libro con los filtros recibidos', async () => {
    const { caso, consulta } = armar(2);

    await caso.execute({ cobradorId: 4 });

    expect(consulta.findReporte).toHaveBeenCalledWith({ cobradorId: 4 });
  });

  it('si son demasiadas, pide acotar sin leerlas', async () => {
    const { caso, consulta } = armar(10_001);

    await expect(caso.execute({})).rejects.toMatchObject({
      codigo: 'FACTURAS_REPORTE_MUY_GRANDE',
    });
    expect(consulta.findReporte).not.toHaveBeenCalled();
  });
});
