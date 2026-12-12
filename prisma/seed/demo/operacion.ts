import { Contexto, sumarMinutos, UsuarioDemo } from './base';
import { ClienteSembrado, DIA_DESINSTALACION } from './clientes';
import { registrarOperacionPppoe } from './pppoe';

/** Instalaciones del mes (completadas, en curso y programadas) y desinstalaciones. */
export async function sembrarOperacion(
  ctx: Contexto,
  clientes: ClienteSembrado[],
): Promise<void> {
  const { prisma, empresaId, t, azar } = ctx;
  let instalaciones = 0;

  const crearInstalacion = async (
    c: ClienteSembrado,
    datos: {
      estado: 'COMPLETADA' | 'EN_PROCESO' | 'PROGRAMADA' | 'REPROGRAMADA';
      programada: Date;
      inicio?: Date;
      fin?: Date;
      observaciones?: string;
    },
  ): Promise<{ id: number; responsable: UsuarioDemo }> => {
    const [responsable, apoyo] = azar.barajar(ctx.tecnicos);
    const conApoyo = azar.probabilidad(0.6);
    const completada = datos.estado === 'COMPLETADA';
    const inst = await prisma.clienteInstalacion.create({
      data: {
        empresaId,
        clienteId: c.id,
        servicioInternetId: c.planId,
        asesorId: ctx.admin.id,
        creadoPorId: azar.elegir(ctx.oficina).id,
        completadoPorId: completada ? responsable.id : null,
        tipo: 'NUEVA',
        estado: datos.estado,
        fechaProgramada: datos.programada,
        fechaInicio: datos.inicio ?? null,
        fechaFinalizacion: datos.fin ?? null,
        fechaActivacionServicio: completada
          ? sumarMinutos(datos.fin!, -15)
          : null,
        descripcion: 'Instalación de fibra óptica con ONU y router WiFi',
        observaciones: datos.observaciones ?? null,
        resultado: completada
          ? 'Servicio instalado y probado con el cliente. Potencia óptica -18 dBm.'
          : null,
        direccionInstalacion: c.direccion,
        referenciaUbicacion: azar.elegir([
          'Portón negro',
          'Frente a la tienda',
          'Casa de dos niveles color crema',
          'A la par de la iglesia',
        ]),
        latitud: c.lat,
        longitud: c.lng,
        costoInstalacion: 300,
        costoMateriales: completada ? azar.entero(160, 240) : 0,
        costoManoObra: completada ? 120 : 0,
        costoOtros: completada ? azar.elegir([0, 15, 25]) : 0,
        montoCobradoCliente: completada ? 300 : 0,
        notasCostos: completada
          ? 'Incluye 120 m de cable drop, conectores y caja de terminación.'
          : null,
        creadoEn: sumarMinutos(datos.programada, -azar.entero(1, 3) * 24 * 60),
      },
    });
    await prisma.clienteInstalacionTecnico.createMany({
      data: [
        {
          instalacionId: inst.id,
          tecnicoId: responsable.id,
          rol: 'RESPONSABLE',
          esResponsable: true,
          tecnicoNombreSnapshot: responsable.nombre,
          tiempoMinutos: completada ? azar.entero(70, 150) : null,
        },
        ...(conApoyo
          ? [
              {
                instalacionId: inst.id,
                tecnicoId: apoyo.id,
                rol: 'APOYO' as const,
                tecnicoNombreSnapshot: apoyo.nombre,
              },
            ]
          : []),
      ],
    });
    if (c.accesoId) {
      await prisma.clienteInstalacionAcceso.create({
        data: {
          instalacionId: inst.id,
          accesoInternetId: c.accesoId,
          accion: 'CREADO',
        },
      });
    }
    instalaciones++;
    return { id: inst.id, responsable };
  };

  for (const c of clientes.filter((x) => x.perfil === 'NUEVO')) {
    const fin = c.instalacion;
    const inicio = sumarMinutos(fin, -azar.entero(80, 140));
    const { id } = await crearInstalacion(c, {
      estado: 'COMPLETADA',
      programada: t.dia(
        Math.floor((fin.getTime() - t.hoy.getTime()) / 86_400_000),
        7,
      ),
      inicio,
      fin,
    });
    await registrarOperacionPppoe(ctx, {
      cliente: c,
      tipo: 'CREAR_SECRET',
      origen: 'OPERADOR',
      en: sumarMinutos(fin, -40),
      operador: ctx.oficina[0],
      instalacionId: id,
    });
  }

  const [programada, reprogramada] = clientes.filter(
    (x) => x.perfil === 'EN_INSTALACION',
  );
  if (programada)
    await crearInstalacion(programada, {
      estado: 'PROGRAMADA',
      programada: t.dia(1, 9),
    });
  if (reprogramada) {
    await crearInstalacion(reprogramada, {
      estado: 'REPROGRAMADA',
      programada: t.dia(3, 14),
      observaciones:
        'El cliente pidió cambiar la fecha porque no estará en casa el día acordado.',
    });
  }
  const hoy = clientes.find((x) => x.perfil === 'INSTALANDO_HOY');
  if (hoy) {
    await crearInstalacion(hoy, {
      estado: 'EN_PROCESO',
      programada: t.dia(0, 8),
      inicio: t.pasado(t.dia(0, 8, 40)),
    });
  }

  // Desinstalación completada: el cliente se mudó fuera de la cobertura.
  const desinstalado = clientes.find((x) => x.perfil === 'DESINSTALADO');
  if (desinstalado) {
    const tecnico = ctx.tecnicos[1];
    const saldo = desinstalado.facturas.reduce((s, f) => s + f.saldo, 0);
    const d = await prisma.clienteDesinstalacion.create({
      data: {
        empresaId,
        clienteId: desinstalado.id,
        servicioInternetId: desinstalado.planId,
        accesoInternetId: desinstalado.accesoId,
        solicitadoPorId: ctx.oficina[1].id,
        ejecutadoPorId: tecnico.id,
        creadoPorId: ctx.oficina[1].id,
        tipo: 'COMPLETA',
        motivo: 'CAMBIO_DOMICILIO',
        estado: 'COMPLETADA',
        fechaSolicitud: t.dia(DIA_DESINSTALACION - 4, 10),
        fechaProgramada: t.dia(DIA_DESINSTALACION, 14),
        fechaInicio: t.dia(DIA_DESINSTALACION, 14, 10),
        fechaFinalizacion: t.dia(DIA_DESINSTALACION, 15),
        requiereRetiroEquipo: true,
        equipoRecuperado: true,
        saldoClienteAlMomento: saldo,
        costoTransporte: 25,
        costoManoObra: 60,
        direccionServicio: desinstalado.direccion,
        latitud: desinstalado.lat,
        longitud: desinstalado.lng,
        firmadoPor: desinstalado.nombre,
        conforme: true,
        observaciones: 'Se muda a Totonicapán, fuera de la cobertura.',
        resultado:
          'Se retiraron ONU y router en buen estado. Saldo pendiente queda por cobrar.',
        creadoEn: t.dia(DIA_DESINSTALACION - 4, 10),
      },
    });
    await prisma.clienteDesinstalacionAutorizacion.create({
      data: {
        desinstalacionId: d.id,
        solicitadoPorId: ctx.oficina[1].id,
        autorizadoPorId: ctx.admin.id,
        estado: 'APROBADA',
        motivoSolicitud: 'Cliente se muda fuera de la cobertura.',
        comentarioAutorizador: 'Autorizado. Recuperar equipo.',
        fechaSolicitud: t.dia(DIA_DESINSTALACION - 4, 10),
        fechaRespuesta: t.dia(DIA_DESINSTALACION - 3, 9, 30),
      },
    });
    await prisma.clienteDesinstalacionTecnico.create({
      data: {
        desinstalacionId: d.id,
        tecnicoId: tecnico.id,
        rol: 'RESPONSABLE',
        esResponsable: true,
        tiempoMinutos: 50,
        tecnicoNombreSnapshot: tecnico.nombre,
      },
    });
    await registrarOperacionPppoe(ctx, {
      cliente: desinstalado,
      tipo: 'ELIMINAR_SECRET',
      origen: 'OPERADOR',
      en: t.dia(DIA_DESINSTALACION, 14, 40),
      operador: ctx.oficina[1],
      desinstalacionId: d.id,
    });
    await prisma.clienteEstadoHistorial.create({
      data: {
        empresaId,
        clienteId: desinstalado.id,
        tipoCambio: 'DESINSTALACION',
        estadoAnterior: 'ACTIVO',
        estadoNuevo: 'DESINSTALADO',
        motivo: 'Cambio de domicilio',
        descripcion: `Desinstalación #${d.id} completada`,
        cambiadoPorId: tecnico.id,
        creadoEn: t.dia(DIA_DESINSTALACION, 15),
      },
    });
  }

  // Desinstalación por mora esperando autorización.
  const moroso = clientes.find((x) => x.perfil === 'MOROSO');
  if (moroso) {
    const d = await prisma.clienteDesinstalacion.create({
      data: {
        empresaId,
        clienteId: moroso.id,
        servicioInternetId: moroso.planId,
        accesoInternetId: moroso.accesoId,
        solicitadoPorId: ctx.coordinador.id,
        creadoPorId: ctx.coordinador.id,
        tipo: 'RETIRO_EQUIPO',
        motivo: 'MORA',
        estado: 'PROGRAMADA',
        fechaSolicitud: t.pasado(t.dia(-1, 16)),
        fechaProgramada: t.dia(2, 10),
        requiereRetiroEquipo: true,
        saldoClienteAlMomento: moroso.facturas.reduce((s, f) => s + f.saldo, 0),
        direccionServicio: moroso.direccion,
        latitud: moroso.lat,
        longitud: moroso.lng,
        creadoEn: t.pasado(t.dia(-1, 16)),
      },
    });
    await prisma.clienteDesinstalacionAutorizacion.create({
      data: {
        desinstalacionId: d.id,
        solicitadoPorId: ctx.coordinador.id,
        estado: 'PENDIENTE',
        motivoSolicitud:
          'Tres meses sin pago y no contesta llamadas. Retirar equipo.',
        fechaSolicitud: t.pasado(t.dia(-1, 16)),
      },
    });
  }

  console.log(
    `  Operación: ${instalaciones} instalaciones y 2 desinstalaciones.`,
  );
}
