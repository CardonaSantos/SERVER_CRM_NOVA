import { TipoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import { CicloFacturacionZonaReadModel } from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import { AvisoCiclo } from '../enums/aviso-ciclo.enum';
import { tipoDeAviso, tocaAviso } from './aviso-ciclo.policy';

const ZONA: CicloFacturacionZonaReadModel = {
  zonaId: 3,
  nombre: 'Zona Norte',
  diaGeneracion: 25,
  diaPago: 31,
  diaRecordatorio1: 29,
  diaRecordatorio2: 3,
  enviarRecordatorio: true,
  enviarAvisoGeneracion: true,
  enviarRecordatorio1: true,
  enviarRecordatorio2: true,
  enviarAvisoPago: true,
};

describe('qué aviso toca', () => {
  it('cada aviso en su día, con los días 29–31 en el último de los meses cortos', () => {
    expect(tocaAviso(ZONA, AvisoCiclo.RECORDATORIO_1, '2027-02-28')).toBe(true);
    expect(tocaAviso(ZONA, AvisoCiclo.RECORDATORIO_1, '2027-03-29')).toBe(true);
    expect(tocaAviso(ZONA, AvisoCiclo.RECORDATORIO_2, '2027-03-03')).toBe(true);
    expect(tocaAviso(ZONA, AvisoCiclo.DIA_PAGO, '2027-04-30')).toBe(true);
    expect(tocaAviso(ZONA, AvisoCiclo.DIA_PAGO, '2027-04-29')).toBe(false);
  });

  it('respeta el interruptor general y el de cada aviso, también el de día de pago', () => {
    const fecha = '2027-04-30';
    expect(
      tocaAviso(
        { ...ZONA, enviarRecordatorio: false },
        AvisoCiclo.DIA_PAGO,
        fecha,
      ),
    ).toBe(false);
    expect(
      tocaAviso(
        { ...ZONA, enviarAvisoPago: false },
        AvisoCiclo.DIA_PAGO,
        fecha,
      ),
    ).toBe(false);
    expect(
      tocaAviso(
        { ...ZONA, enviarRecordatorio1: false },
        AvisoCiclo.RECORDATORIO_1,
        '2027-03-29',
      ),
    ).toBe(false);
    expect(
      tocaAviso(
        { ...ZONA, enviarRecordatorio2: false },
        AvisoCiclo.RECORDATORIO_2,
        '2027-03-03',
      ),
    ).toBe(false);
  });

  it('sin día configurado no toca', () => {
    expect(
      tocaAviso(
        { ...ZONA, diaRecordatorio2: null },
        AvisoCiclo.RECORDATORIO_2,
        '2027-03-03',
      ),
    ).toBe(false);
  });

  it('cada aviso tiene su tipo de comunicación', () => {
    expect(tipoDeAviso(AvisoCiclo.RECORDATORIO_1)).toBe(
      TipoComunicacion.RECORDATORIO_1,
    );
    expect(tipoDeAviso(AvisoCiclo.RECORDATORIO_2)).toBe(
      TipoComunicacion.RECORDATORIO_2,
    );
    expect(tipoDeAviso(AvisoCiclo.DIA_PAGO)).toBe(TipoComunicacion.DIA_PAGO);
  });
});
