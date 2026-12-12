/** Datos fijos del demo. Todo es ficticio. */

export const USUARIOS = [
  {
    clave: 'admin',
    nombre: 'Laura Méndez',
    rol: 'ADMIN',
    correo: 'laura.mendez',
    telefono: '30214455',
  },
  {
    clave: 'coordinador',
    nombre: 'Héctor Recinos',
    rol: 'COORDINADOR_OPERACIONES',
    correo: 'hector.recinos',
    telefono: '30214456',
  },
  {
    clave: 'oficina1',
    nombre: 'Andrea Castillo',
    rol: 'OFICINA',
    correo: 'andrea.castillo',
    telefono: '30214457',
  },
  {
    clave: 'oficina2',
    nombre: 'Gabriela Sosa',
    rol: 'OFICINA',
    correo: 'gabriela.sosa',
    telefono: '30214458',
  },
  {
    clave: 'tecnico1',
    nombre: 'Byron Gómez',
    rol: 'TECNICO',
    correo: 'byron.gomez',
    telefono: '30214459',
  },
  {
    clave: 'tecnico2',
    nombre: 'Kevin Ramírez',
    rol: 'TECNICO',
    correo: 'kevin.ramirez',
    telefono: '30214460',
  },
  {
    clave: 'tecnico3',
    nombre: 'Wilmer Pérez',
    rol: 'TECNICO',
    correo: 'wilmer.perez',
    telefono: '30214461',
  },
  {
    clave: 'cobrador',
    nombre: 'Mario Herrera',
    rol: 'COBRADOR',
    correo: 'mario.herrera',
    telefono: '30214462',
  },
  {
    clave: 'tienda',
    nombre: 'Sofía López',
    rol: 'TIENDA',
    correo: 'sofia.lopez',
    telefono: '30214463',
  },
] as const;

export const DOMINIO_CORREO_DEMO = 'tuempresa.demo';

/** `diaGeneracion`: el día que se emite la factura; `diaPago`: el día que vence. */
export const ZONAS = [
  { clave: 'z5', nombre: 'Ciclo día 5', diaGeneracion: 1, diaPago: 5 },
  { clave: 'z15', nombre: 'Ciclo día 15', diaGeneracion: 10, diaPago: 15 },
  { clave: 'z25', nombre: 'Ciclo día 25', diaGeneracion: 20, diaPago: 25 },
] as const;
export type ZonaClave = (typeof ZONAS)[number]['clave'];

export const PLANES = [
  {
    clave: 'basico',
    nombre: 'Básico 10 Mbps',
    velocidad: '10 Mbps',
    precio: 150,
    perfil: 'PLAN-10M',
  },
  {
    clave: 'hogar',
    nombre: 'Hogar 20 Mbps',
    velocidad: '20 Mbps',
    precio: 200,
    perfil: 'PLAN-20M',
  },
  {
    clave: 'familiar',
    nombre: 'Familiar 30 Mbps',
    velocidad: '30 Mbps',
    precio: 250,
    perfil: 'PLAN-30M',
  },
  {
    clave: 'plus',
    nombre: 'Plus 50 Mbps',
    velocidad: '50 Mbps',
    precio: 325,
    perfil: 'PLAN-50M',
  },
  {
    clave: 'empresarial',
    nombre: 'Empresarial 100 Mbps',
    velocidad: '100 Mbps',
    precio: 500,
    perfil: 'PLAN-100M',
  },
] as const;
export type PlanClave = (typeof PLANES)[number]['clave'];

export const ROUTERS = [
  {
    clave: 'central',
    nombre: 'MK Central Huehuetenango',
    host: '10.255.0.1',
    descripcion: 'Concentrador PPPoE del casco urbano',
  },
  {
    clave: 'chiantla',
    nombre: 'MK Chiantla',
    host: '10.255.0.2',
    descripcion: 'Concentrador PPPoE de Chiantla y Malacatancito',
  },
] as const;
export type RouterClave = (typeof ROUTERS)[number]['clave'];

/** Coordenadas del centro de cada sector; los clientes se reparten alrededor. */
export const SECTORES = [
  {
    clave: 'centro',
    nombre: 'Centro',
    municipio: 'Huehuetenango',
    descripcion: 'Casco urbano',
    lat: 15.3194,
    lng: -91.4709,
    router: 'central',
    red: 30,
  },
  {
    clave: 'lagunas',
    nombre: 'Las Lagunas',
    municipio: 'Huehuetenango',
    descripcion: 'Zona 5, salida a Chiantla',
    lat: 15.3105,
    lng: -91.483,
    router: 'central',
    red: 31,
  },
  {
    clave: 'zaculeu',
    nombre: 'Zaculeu',
    municipio: 'Huehuetenango',
    descripcion: 'Alrededores del sitio arqueológico',
    lat: 15.335,
    lng: -91.493,
    router: 'central',
    red: 32,
  },
  {
    clave: 'flores',
    nombre: 'Colonia Las Flores',
    municipio: 'Huehuetenango',
    descripcion: 'Colonia residencial',
    lat: 15.326,
    lng: -91.465,
    router: 'central',
    red: 33,
  },
  {
    clave: 'chiantla',
    nombre: 'Chiantla Centro',
    municipio: 'Chiantla',
    descripcion: 'Casco urbano de Chiantla',
    lat: 15.355,
    lng: -91.458,
    router: 'chiantla',
    red: 40,
  },
  {
    clave: 'calvario',
    nombre: 'El Calvario',
    municipio: 'Chiantla',
    descripcion: 'Barrio El Calvario',
    lat: 15.36,
    lng: -91.452,
    router: 'chiantla',
    red: 41,
  },
  {
    clave: 'malacatancito',
    nombre: 'Malacatancito Centro',
    municipio: 'Malacatancito',
    descripcion: 'Cabecera municipal',
    lat: 15.2295,
    lng: -91.5055,
    router: 'chiantla',
    red: 42,
  },
] as const;
export type SectorClave = (typeof SECTORES)[number]['clave'];

export const NOMBRES_M = [
  'Carlos',
  'José',
  'Luis',
  'Juan',
  'Marvin',
  'Edgar',
  'Óscar',
  'Mynor',
  'Walter',
  'Erick',
  'Selvin',
  'Rony',
  'Brayan',
  'Fredy',
  'Elmer',
  'Henry',
  'Otto',
  'Danilo',
];
export const SEGUNDOS_M = [
  'Alberto',
  'Antonio',
  'Fernando',
  'Eduardo',
  'Rolando',
  'Estuardo',
  'Rafael',
  'Humberto',
  'Leonel',
  'Geovany',
  'Adolfo',
  'René',
];
export const NOMBRES_F = [
  'María',
  'Ana',
  'Rosa',
  'Sandra',
  'Karla',
  'Claudia',
  'Lesly',
  'Brenda',
  'Ingrid',
  'Mirna',
  'Vilma',
  'Yesenia',
  'Glendy',
  'Heidy',
  'Marta',
  'Elena',
];
export const SEGUNDOS_F = [
  'Fernanda',
  'Lucía',
  'Elvira',
  'Patricia',
  'Vanessa',
  'Isabel',
  'Beatriz',
  'Carolina',
  'Maribel',
  'Alejandra',
  'Judith',
  'Esperanza',
];
export const APELLIDOS = [
  'Méndez',
  'López',
  'Alvarado',
  'Pérez',
  'Ramírez',
  'Castillo',
  'Morales',
  'Ortiz',
  'Gómez',
  'Hernández',
  'Díaz',
  'Aguilar',
  'Domingo',
  'Mérida',
  'García',
  'Tomás',
  'Jacinto',
  'Cifuentes',
  'Maldonado',
  'Recinos',
  'Villatoro',
  'Herrera',
  'Sales',
  'Mazariegos',
  'Velásquez',
  'Rivas',
  'Samayoa',
  'Escobedo',
  'Galicia',
  'Monzón',
];

export const CALLES = [
  '1a calle',
  '2a calle',
  '3a calle',
  '4a calle',
  '5a calle',
  '6a calle',
  '7a calle',
  '1a avenida',
  '2a avenida',
  '3a avenida',
  '4a avenida',
  '5a avenida',
  '6a avenida',
];

export const ETIQUETAS = [
  'SIN SERVICIO',
  'LENTITUD',
  'INTERMITENCIA',
  'CAMBIO DE CONTRASEÑA',
  'TRASLADO',
  'ROUTER DAÑADO',
  'FIBRA CORTADA',
  'CAMBIO DE PLAN',
  'COBRO',
] as const;
export type Etiqueta = (typeof ETIQUETAS)[number];

export const SOLUCIONES = [
  {
    solucion: 'Reinicio de equipo',
    descripcion: 'Reinicio remoto o en sitio de la ONU/router',
  },
  {
    solucion: 'Reempalme de fibra',
    descripcion: 'Empalme nuevo por corte o daño en la acometida',
  },
  {
    solucion: 'Cambio de conector',
    descripcion: 'Conector SC/APC dañado o sucio',
  },
  {
    solucion: 'Cambio de router',
    descripcion: 'Equipo del cliente reemplazado',
  },
  {
    solucion: 'Reconfiguración WiFi',
    descripcion: 'Cambio de nombre, contraseña o canal de la red',
  },
  {
    solucion: 'Reubicación de equipo',
    descripcion: 'Router movido para mejorar cobertura',
  },
  {
    solucion: 'Ajuste en el concentrador',
    descripcion: 'Perfil o sesión PPPoE corregida en el MikroTik',
  },
] as const;
export type Solucion = (typeof SOLUCIONES)[number]['solucion'];

export interface PlantillaTicket {
  titulo: string;
  descripcion: string;
  etiqueta: Etiqueta;
  prioridad: 'BAJA' | 'MEDIA' | 'ALTA' | 'URGENTE';
  solucion: Solucion;
  resueltoComo: string;
  /** Comentarios del técnico mientras atiende. */
  avances: string[];
}

export const PLANTILLAS_TICKET: PlantillaTicket[] = [
  {
    titulo: 'Sin servicio de internet',
    descripcion:
      'El cliente reporta que no tiene internet desde la mañana. La luz LOS de la ONU está en rojo.',
    etiqueta: 'FIBRA CORTADA',
    prioridad: 'ALTA',
    solucion: 'Reempalme de fibra',
    resueltoComo:
      'Fibra dañada en el poste frente a la vivienda. Se hizo empalme nuevo y se verificó potencia de -19 dBm.',
    avances: [
      'Voy en camino, llego en unos 20 minutos.',
      'Encontré la acometida cortada por una poda de árboles.',
    ],
  },
  {
    titulo: 'Internet lento por las noches',
    descripcion:
      'Dice que de 7 a 10 de la noche el internet se pone muy lento y los videos se traban.',
    etiqueta: 'LENTITUD',
    prioridad: 'MEDIA',
    solucion: 'Reconfiguración WiFi',
    resueltoComo:
      'Canal WiFi saturado por redes vecinas. Se cambió a 5 GHz y canal 36; la prueba de velocidad dio el plan completo.',
    avances: [
      'Hice prueba por cable y llega completo, el problema es el WiFi.',
    ],
  },
  {
    titulo: 'Se corta el internet a cada rato',
    descripcion:
      'El servicio se cae varias veces al día por unos minutos y luego regresa.',
    etiqueta: 'INTERMITENCIA',
    prioridad: 'MEDIA',
    solucion: 'Cambio de conector',
    resueltoComo:
      'Conector del patch cord flojo y sucio. Se cambió el conector y se limpió el puerto de la ONU.',
    avances: [
      'Revisé el registro del concentrador: la sesión se reinicia cada hora.',
    ],
  },
  {
    titulo: 'Cambio de contraseña del WiFi',
    descripcion:
      'El cliente quiere cambiar la contraseña porque los vecinos la tienen.',
    etiqueta: 'CAMBIO DE CONTRASEÑA',
    prioridad: 'BAJA',
    solucion: 'Reconfiguración WiFi',
    resueltoComo:
      'Se cambió la contraseña de la red y se conectaron de nuevo los equipos del cliente.',
    avances: [],
  },
  {
    titulo: 'Router no enciende',
    descripcion:
      'Después de la tormenta el router ya no enciende, ninguna luz.',
    etiqueta: 'ROUTER DAÑADO',
    prioridad: 'ALTA',
    solucion: 'Cambio de router',
    resueltoComo:
      'Fuente del router quemada por descarga eléctrica. Se instaló router nuevo y se configuró la misma red.',
    avances: ['Llevo un router de reemplazo de bodega.'],
  },
  {
    titulo: 'Traslado de servicio a nueva casa',
    descripcion:
      'El cliente se muda dentro del mismo sector y pide trasladar el servicio.',
    etiqueta: 'TRASLADO',
    prioridad: 'MEDIA',
    solucion: 'Reubicación de equipo',
    resueltoComo:
      'Se tendió acometida nueva hasta la vivienda y se trasladaron ONU y router. Servicio verificado.',
    avances: [
      'Visité la casa nueva, hay que pasar 80 m de fibra.',
      'Programado para mañana a primera hora.',
    ],
  },
  {
    titulo: 'No navega aunque el router tiene luces',
    descripcion: 'Las luces se ven normales pero no abre ninguna página.',
    etiqueta: 'SIN SERVICIO',
    prioridad: 'ALTA',
    solucion: 'Ajuste en el concentrador',
    resueltoComo:
      'La sesión PPPoE quedó colgada en el concentrador. Se removió la sesión activa y el equipo volvió a autenticar.',
    avances: ['Desde oficina se ve la cuenta activa pero sin tráfico.'],
  },
  {
    titulo: 'Señal débil en el segundo nivel',
    descripcion: 'En los cuartos de arriba casi no llega la señal del WiFi.',
    etiqueta: 'LENTITUD',
    prioridad: 'BAJA',
    solucion: 'Reubicación de equipo',
    resueltoComo:
      'Se movió el router al pasillo central y se recomendó un extensor. La cobertura mejoró en ambos niveles.',
    avances: [],
  },
  {
    titulo: 'Solicita subir de plan',
    descripcion:
      'El cliente trabaja desde casa y quiere un plan más rápido. Pide que lo llamen.',
    etiqueta: 'CAMBIO DE PLAN',
    prioridad: 'BAJA',
    solucion: 'Ajuste en el concentrador',
    resueltoComo:
      'Se cambió el perfil en el concentrador al plan nuevo y se actualizó el cobro desde el próximo mes.',
    avances: ['Llamé al cliente y confirmó el cambio.'],
  },
  {
    titulo: 'Reporta pago no aplicado',
    descripcion:
      'Dice que pagó por depósito y le sigue saliendo la factura pendiente.',
    etiqueta: 'COBRO',
    prioridad: 'MEDIA',
    solucion: 'Reinicio de equipo',
    resueltoComo:
      'El depósito estaba registrado con otro número de boleta. Se corrigió y la factura quedó pagada.',
    avances: ['Pedí foto de la boleta por WhatsApp.'],
  },
];

export const MOTIVOS_CANCELACION = [
  'El cliente llamó para avisar que ya se le restableció el servicio.',
  'Ticket duplicado; se atiende en otro.',
  'El cliente no contestó en tres intentos y pidió cancelar.',
];

export const COMENTARIOS_OFICINA = [
  'El cliente volvió a llamar preguntando por la visita.',
  'Confirmado: el cliente estará en casa después de las 2 pm.',
  'Se le explicó al cliente el tiempo estimado de llegada.',
];
