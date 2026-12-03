import { PrismaService } from 'src/prisma/prisma.service';
import { FacturaPrismaQuery } from './factura-prisma.query';

describe('Totales de facturas', () => {
  const argumentos: Record<string, unknown>[] = [];
  const anotar = (resultado: unknown) => (a: Record<string, unknown>) => {
    argumentos.push(a);
    return Promise.resolve(resultado);
  };
  const prisma = {
    facturaInternet: {
      count: anotar(2),
      aggregate: anotar({ _sum: { montoPago: 300.1, saldoPendiente: null } }),
    },
    pagoFacturaInternet: {
      aggregate: anotar({ _sum: { montoPagado: 0.1 + 0.2 } }),
    },
    $transaction: (operaciones: Promise<unknown>[]) => Promise.all(operaciones),
  };

  it('filtra por el mes facturado y suma sin arrastrar decimales', async () => {
    const consulta = new FacturaPrismaQuery(prisma as unknown as PrismaService);

    await expect(
      consulta.resumir({ mes: '2026-03', estado: undefined }),
    ).resolves.toEqual({
      facturadas: 4,
      cobradas: 2,
      porCobrar: 2,
      montoFacturado: 300.1,
      montoCobrado: 0.3,
      montoPorCobrar: 0,
    });
    expect(JSON.stringify(argumentos)).toContain('"periodo":"202603"');
    expect(JSON.stringify(argumentos)).not.toContain('2026-03');
  });
});
