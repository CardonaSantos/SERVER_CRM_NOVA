import { MotivoCierreCasoMora } from '../enums/caso-mora.enum';
import { CodigoRenglonCorte } from '../enums/lote-corte.enum';
import { AccesoPppoeCorte, resolverCuentaDeCorte } from './cuenta-corte.policy';
import {
  calcularCortarDesde,
  graciaTerminada,
  sumarDias,
} from './gracia.policy';
import {
  claveAvisoMora,
  esMoroso,
  SIN_DEUDA_VENCIDA,
  variablesAvisoMora,
} from './morosidad.policy';
import {
  esElegible,
  motivoCierreEnEvaluacion,
  SituacionCobranzaCliente,
} from './seguimiento-caso.policy';

describe('policies de cobranza', () => {
  describe('gracia', () => {
    it.each([
      ['2027-03-06', 5, '2027-03-11'],
      ['2027-03-06', 0, '2027-03-06'],
      ['2027-02-26', 3, '2027-03-01'],
      ['2028-02-27', 2, '2028-02-29'],
      ['2027-12-30', 5, '2028-01-04'],
    ])('%s + %i días = %s', (fecha, dias, esperado) => {
      expect(sumarDias(fecha, dias)).toBe(esperado);
      expect(calcularCortarDesde(fecha, dias)).toBe(esperado);
    });

    it('rechaza fechas que no son YYYY-MM-DD', () => {
      expect(() => sumarDias('6/3/2027', 1)).toThrow(RangeError);
    });

    it('la gracia termina el mismo día de cortarDesde', () => {
      expect(graciaTerminada('2027-03-11', '2027-03-10')).toBe(false);
      expect(graciaTerminada('2027-03-11', '2027-03-11')).toBe(true);
      expect(graciaTerminada('2027-03-11', '2027-04-01')).toBe(true);
      expect(graciaTerminada(null, '2027-04-01')).toBe(false);
    });
  });

  describe('morosidad', () => {
    it('es moroso con el umbral exacto', () => {
      const deuda = (n: number) => ({
        ...SIN_DEUDA_VENCIDA,
        facturasVencidas: n,
      });
      expect(esMoroso(deuda(1), 2)).toBe(false);
      expect(esMoroso(deuda(2), 2)).toBe(true);
      expect(esMoroso(deuda(3), 2)).toBe(true);
    });

    it('variables del aviso en orden: nombre, facturas, monto y gracia', () => {
      expect(
        variablesAvisoMora({
          nombre: ' Ana Pérez ',
          facturasVencidas: 2,
          montoVencido: 300,
          diasGracia: 5,
        }),
      ).toEqual(['Ana Pérez', '2', 'Q300.00', '5']);
      expect(
        variablesAvisoMora({
          nombre: '',
          facturasVencidas: 3,
          montoVencido: 12.5,
          diasGracia: 0,
        }),
      ).toEqual(['cliente', '3', 'Q12.50', '0']);
    });

    it('clave del aviso', () => {
      expect(claveAvisoMora(120)).toBe('AVISO_MORA:caso-120');
    });
  });

  describe('seguimiento del caso', () => {
    const situacion = (
      cambios: Partial<SituacionCobranzaCliente> = {},
    ): SituacionCobranzaCliente => ({
      clienteId: 1,
      facturacionZonaId: 3,
      eliminado: false,
      desinstalado: false,
      activo: true,
      excluidoDelCorte: false,
      ...cambios,
    });
    const caso = { facturacionZonaId: 3, simulado: false, umbralAplicado: 2 };
    const deuda = (n: number) => ({
      ...SIN_DEUDA_VENCIDA,
      facturasVencidas: n,
    });
    const motivo = (
      s: SituacionCobranzaCliente | null,
      vencidas = 2,
      zonaSimula = false,
      c = caso,
    ) =>
      motivoCierreEnEvaluacion({
        caso: c,
        situacion: s,
        resumen: deuda(vencidas),
        zonaSimula,
      });

    it('elegible: misma zona, activo, sin eliminar, desinstalar ni excluir', () => {
      expect(esElegible(situacion(), 3)).toBe(true);
      expect(esElegible(situacion(), 4)).toBe(false);
      expect(esElegible(situacion({ activo: false }), 3)).toBe(false);
      expect(esElegible(situacion({ eliminado: true }), 3)).toBe(false);
      expect(esElegible(situacion({ desinstalado: true }), 3)).toBe(false);
      expect(esElegible(situacion({ excluidoDelCorte: true }), 3)).toBe(false);
    });

    it('sigue abierto si nada cambió', () => {
      expect(motivo(situacion())).toBeNull();
    });

    it('la exclusión va primero, luego la elegibilidad', () => {
      expect(
        motivo(situacion({ excluidoDelCorte: true, activo: false }), 0),
      ).toBe(MotivoCierreCasoMora.EXCLUIDO_MANUAL);
      expect(motivo(situacion({ activo: false }), 0)).toBe(
        MotivoCierreCasoMora.CLIENTE_NO_ELEGIBLE,
      );
      expect(motivo(situacion({ facturacionZonaId: 9 }))).toBe(
        MotivoCierreCasoMora.CLIENTE_NO_ELEGIBLE,
      );
      expect(motivo(null)).toBe(MotivoCierreCasoMora.CLIENTE_NO_ELEGIBLE);
    });

    it('un caso simulado no sigue en modo real ni al revés', () => {
      expect(motivo(situacion(), 2, true)).toBe(
        MotivoCierreCasoMora.CAMBIO_MODO_ZONA,
      );
      expect(motivo(situacion(), 2, false, { ...caso, simulado: true })).toBe(
        MotivoCierreCasoMora.CAMBIO_MODO_ZONA,
      );
    });

    it('se resuelve por pago con el umbral congelado del caso', () => {
      expect(motivo(situacion(), 1)).toBe(MotivoCierreCasoMora.PAGO);
      expect(
        motivo(situacion(), 2, false, { ...caso, umbralAplicado: 3 }),
      ).toBe(MotivoCierreCasoMora.PAGO);
    });
  });

  describe('cuenta de corte', () => {
    const acceso = (
      cambios: Partial<AccesoPppoeCorte> = {},
    ): AccesoPppoeCorte => ({
      accesoInternetId: 10,
      accesoActivo: true,
      cuentaPppoeId: 11,
      cuentaActiva: true,
      cuentaEnError: false,
      cuentaSuspendida: false,
      mikrotikRouterId: 7,
      ...cambios,
    });

    it('corta el único acceso activo con cuenta activa', () => {
      expect(resolverCuentaDeCorte([acceso()])).toEqual({
        resultado: 'CORTABLE',
        acceso: acceso(),
      });
    });

    it('sin acceso PPPoE solo se reporta', () => {
      expect(resolverCuentaDeCorte([])).toEqual({ resultado: 'SIN_CUENTA' });
    });

    it('más de un acceso activo no se corta', () => {
      const r = resolverCuentaDeCorte([
        acceso(),
        acceso({ accesoInternetId: 20 }),
      ]);
      expect(r).toMatchObject({
        resultado: 'NO_APLICA',
        codigo: CodigoRenglonCorte.CUENTA_AMBIGUA,
      });
    });

    it.each([
      [[acceso({ cuentaActiva: false })]],
      [[acceso({ cuentaPppoeId: null, cuentaActiva: false })]],
      [[acceso({ accesoActivo: false })]],
    ])('acceso o cuenta no activa no se corta', (accesos) => {
      expect(resolverCuentaDeCorte(accesos)).toMatchObject({
        resultado: 'NO_APLICA',
        codigo: CodigoRenglonCorte.CUENTA_NO_ACTIVA,
      });
    });
  });
});
