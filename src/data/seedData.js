export const DEFAULT_TITULO_PROPUESTA =
  'PROPUESTA TÉCNICA Y ECONÓMICA — INSTALACIÓN ELÉCTRICA INTEGRAL';

export const DEFAULT_ACLARACION_TECNICA =
  'Se desarrollarán las tareas detalladas en alcance técnico de obra, en el cual no se incluyen los materiales ni la colocación de apliques de iluminación. Si en momento de obra se encuentra algún detalle que no cumpla con la normativa AEA 90364, se informará al cliente para poder corregir; en caso de ser un problema de seguridad eléctrica su corrección es obligatoria. Todo lo que se agregue fuera del presupuesto se debe presupuestar por aparte antes de realizar el trabajo.';

export const DEFAULT_COMPANY_CONFIG = {
  nombreEmpresa: 'Mi Empresa',
  subtitulo: 'Servicios Técnicos e Instalaciones',
  titular: '',
  matricula: '',
  cuit: '',
  condicionIva: '',
  telefono: '',
  email: '',
  direccion: '',
  aliasCbu: '',
  validezDias: 30,
  plazoDefault: 'A convenir según avance de obra',
  formaPagoDefault: 'Pago contado/efectivo por hitos de avance',
  condicionesDefault: DEFAULT_ACLARACION_TECNICA,
  pieDocumento: '',
  logoDataUrl: '',
  firmaDataUrl: '',
  diasAnticipacionMantenimiento: 7,
  recordatorioAutoRefrigeracion: true,
  plantillaMensajeRefrigeracion:
    'Hola {cliente}, te escribimos de {empresa}. Te recordamos que tu equipo de refrigeración ({equipo}) tiene programado su próximo mantenimiento preventivo para el {fecha}. ¿Querés que coordinemos día y horario para revisarlo?',
};

export const INITIAL_SEED_DATA = {
  clientes: [],
  presupuestos: [],
  pagos: [],
  agenda: [],
  trabajos: [],
  mediciones: [],
  certificados: [],
  refrigeracion: [],
  electricidad: [],
  seguridad: [],
  configEmpresa: DEFAULT_COMPANY_CONFIG,
};
