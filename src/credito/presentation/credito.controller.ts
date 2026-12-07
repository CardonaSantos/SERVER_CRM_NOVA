import { Controller, Delete, Get, Post } from '@nestjs/common';

import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_CREDITO } from 'src/auth/roles/grupos-roles';
import { EndpointRetirado } from 'src/common/endpoint-retirado/endpoint-retirado.decorator';

/**
 * Rutas retiradas de créditos. Crear, listar y ver créditos viven en
 * `src/modules/credito`; aquí solo queda el 410 de lo que ya no existe.
 */
@Controller('credito')
@Roles(...ROLES_CREDITO)
export class CreditoController {
  /** Borraba todos los créditos: retirado. */
  @Delete('delete-all')
  @EndpointRetirado()
  deleteAll() {
    return undefined;
  }
}

/** Estaba vacío y no hacía nada: retirado. */
@Controller('credito-cuotas')
@Roles(...ROLES_CREDITO)
export class CreditoCuotasController {
  @Post()
  @EndpointRetirado()
  create() {
    return undefined;
  }
}

/**
 * Expediente del cliente: ahora en `/credito/cliente/:clienteId/expediente`
 * (`src/modules/credito`). Estas rutas responden 410.
 */
@Controller('credito-cliente-expediente')
@Roles(...ROLES_CREDITO)
export class CreditoClienteExpedienteController {
  @Post(':clienteId/archivos')
  @EndpointRetirado()
  uploadArchivos() {
    return undefined;
  }

  @Get()
  @EndpointRetirado()
  getAllArchivos() {
    return undefined;
  }

  @Get(':creditoId/expediente')
  @EndpointRetirado()
  getExpedientePorCredito() {
    return undefined;
  }

  @Delete('delete-all-archivo')
  @EndpointRetirado()
  deleteAllArchivos() {
    return undefined;
  }

  @Delete(':id')
  @EndpointRetirado()
  deleteExpediente() {
    return undefined;
  }
}
