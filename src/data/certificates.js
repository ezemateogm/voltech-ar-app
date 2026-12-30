import { addMonthsISO, generateShortId, todayISO } from '../utils/formatters';

export const CERTIFICATE_ESTADOS = ['APTO', 'CONDICIONAL', 'OBSERVADO', 'NO APTO', 'BORRADOR'];

export const CERTIFICATE_TEMPLATES = {
  SRT_900_15: {
    key: 'SRT_900_15',
    shortLabel: 'Res. SRT 900/15',
    label: 'Protocolo Res. SRT 900/15 (Puesta a tierra y continuidad)',
    badgeColor: 'primary',
    tituloDocumento:
      'PROTOCOLO DE MEDICIÓN DE PUESTA A TIERRA Y CONTINUIDAD DE MASAS — RES. SRT 900/15',
    normativaAplicable: 'Resolución SRT N° 900/2015 · Ley N° 19.587 / Dec. 351/79',
    organismoDestino: 'SRT / ART / Seguridad e Higiene Laboral',
    vigenciaMeses: 12,
    esquemaConexion: 'TT',
    tensionNominal: '220 V / 380 V - 50 Hz',
    instrumentoDefault: 'Multifunción / Telurímetro calibrado',
    conclusionDefault:
      'Ejecutadas las mediciones de resistencia de puesta a tierra, continuidad de masas, impedancia de lazo y verificación de disparo de interruptores diferenciales conforme a la Resolución SRT N° 900/15, las instalaciones evaluadas presentan las condiciones asentadas en las tablas precedentes.',
    verificacionesDefault: [
      {
        punto: 'Resistencia de puesta a tierra (Rpat)',
        detalle: 'Medición en electrodo / jabalina y barra equipotencial principal',
        valorMedido: '<= 10 Ohm',
        resultado: 'CUMPLE',
      },
      {
        punto: 'Continuidad eléctrica de masas y PE',
        detalle: 'Verificación de continuidad hacia tableros, gabinetes y tomas con descarga',
        valorMedido: 'Continuidad OK',
        resultado: 'CUMPLE',
      },
      {
        punto: 'Prueba de interruptor diferencial (ID)',
        detalle: 'Ensayo de disparo por corriente de fuga (<= 30 mA) y tiempo reglamentario',
        valorMedido: 'Dispara en tiempo',
        resultado: 'CUMPLE',
      },
      {
        punto: 'Impedancia de lazo de falla',
        detalle: 'Verificación de corriente de falla y actuación de protecciones termomagnéticas',
        valorMedido: 'Dentro de rango',
        resultado: 'CUMPLE',
      },
      {
        punto: 'Protección contra contactos y señalización',
        detalle: 'Tableros con contratapa aislante, cierre seguro y rótulo de riesgo eléctrico',
        valorMedido: 'Verificado',
        resultado: 'CUMPLE',
      },
    ],
  },
  AEA_770_771: {
    key: 'AEA_770_771',
    shortLabel: 'Habilitación AEA 770/771',
    label: 'Certificado de Habilitación Eléctrica Comercial / Municipal (AEA 770 / 771)',
    badgeColor: 'amber',
    tituloDocumento:
      'CERTIFICADO DE HABILITACIÓN Y APTITUD ELÉCTRICA — REGLAMENTACIÓN AEA 770 / 771',
    normativaAplicable: 'Reglamentación AEA 90364 Parte 7 Sección 770 / 771',
    organismoDestino: 'Habilitación Municipal / Distribuidora Eléctrica / Bomberos',
    vigenciaMeses: 24,
    esquemaConexion: 'TT',
    tensionNominal: '220 V / 380 V - 50 Hz',
    instrumentoDefault: 'Multifunción / Telurímetro / Pinza amperométrica',
    conclusionDefault:
      'El técnico matriculado actuante certifica que la instalación eléctrica inspeccionada y ensayada cumple con los requisitos esenciales de seguridad establecidos en la Reglamentación AEA 770/771 vigente, resultando APTA para su habilitación comercial y/o conexión de suministro.',
    verificacionesDefault: [
      {
        punto: 'Pilar de medición y Tablero Principal (TP)',
        detalle: 'Acometida protegida, grado IP exterior, interruptor general y aislación doble',
        valorMedido: 'Conforme',
        resultado: 'CUMPLE',
      },
      {
        punto: 'Tablero(s) Seccional(es) y selectividad',
        detalle: 'Interruptor diferencial <= 30 mA y termomagnéticas coordinadas según sección',
        valorMedido: 'Conforme',
        resultado: 'CUMPLE',
      },
      {
        punto: 'Sistema de puesta a tierra (PAT)',
        detalle: 'Jabalina reglamentaria, toma de medición accesible y conductor PE verde-amarillo',
        valorMedido: 'Conforme',
        resultado: 'CUMPLE',
      },
      {
        punto: 'Conductores normalizados y canalizaciones',
        detalle: 'Cables IRAM NM 247-3, polaridad verificada y cañerías sin conductores expuestos',
        valorMedido: 'Conforme',
        resultado: 'CUMPLE',
      },
      {
        punto: 'Iluminación de emergencia y corte',
        detalle: 'Equipos autónomos en medios de salida y rotulado claro de circuitos',
        valorMedido: 'Verificado',
        resultado: 'CUMPLE',
      },
    ],
  },
  AEA_90364_OBRA: {
    key: 'AEA_90364_OBRA',
    shortLabel: 'Conformidad AEA 90364',
    label: 'Certificado de Conformidad / Medición de Obra (AEA 90364 / DCI)',
    badgeColor: 'cyan',
    tituloDocumento:
      'CERTIFICADO DE CONFORMIDAD TÉCNICA Y MEDICIÓN DE OBRA — AEA 90364 / DCI',
    normativaAplicable: 'Reglamentación AEA 90364 · Verificación Inicial / Periódica de Obra',
    organismoDestino: 'Comitente / Dirección de Obra / Declaración de Conformidad (DCI)',
    vigenciaMeses: 12,
    esquemaConexion: 'TT',
    tensionNominal: '220 V / 380 V - 50 Hz',
    instrumentoDefault: 'Multifunción / Megóhmetro',
    conclusionDefault:
      'Se deja constancia de las pruebas de verificación técnica ejecutadas en la instalación eléctrica de referencia, certificando la correcta operación de las protecciones, continuidad de puesta a tierra, polaridad y estado general de obra.',
    verificacionesDefault: [
      {
        punto: 'Medición de tensiones L-N y L-T',
        detalle: 'Control de estabilidad de tensión y ausencia de neutro flotante',
        valorMedido: '220 V / 220 V',
        resultado: 'CUMPLE',
      },
      {
        punto: 'Resistencia de aislación entre conductores',
        detalle: 'Ensayo entre fases, neutro y conductor de protección (PE)',
        valorMedido: '> 1 MOhm',
        resultado: 'CUMPLE',
      },
      {
        punto: 'Armado y rotulado de tableros TP / TS',
        detalle: 'Ajuste de borneras, peinado de conductores y diagrama unifilar / rótulos',
        valorMedido: 'Verificado',
        resultado: 'CUMPLE',
      },
      {
        punto: 'Ensayo de puesta a tierra e interruptor diferencial',
        detalle: 'Medición de Rpat y tiempo de disparo con instrumento multifunción',
        valorMedido: 'Disparo OK',
        resultado: 'CUMPLE',
      },
    ],
  },
  CUSTOM_RESOLUCION: {
    key: 'CUSTOM_RESOLUCION',
    shortLabel: 'Resolución / Libre',
    label: 'Certificado / Resolución Editable Libre (EDESA, COPAIPA, Municipal)',
    badgeColor: 'neutral',
    tituloDocumento: 'CERTIFICADO TÉCNICO / RESOLUCIÓN DE HABILITACIÓN ELÉCTRICA',
    normativaAplicable: 'Resolución / Normativa aplicable (editable)',
    organismoDestino: 'EDESA / COPAIPA / Municipalidad / Organismo receptor',
    vigenciaMeses: 12,
    esquemaConexion: 'TT',
    tensionNominal: '220 V / 380 V - 50 Hz',
    instrumentoDefault: 'Multifunción / Telurímetro',
    conclusionDefault:
      'Se emite el presente documento técnico dejando constancia de los valores relevados y puntos verificados en el inmueble/instalación indicada, con firma y matrícula del responsable técnico.',
    verificacionesDefault: [
      {
        punto: 'Verificación técnica principal',
        detalle: 'Detalle del requisito, normativa o circuito inspeccionado',
        valorMedido: 'Conforme',
        resultado: 'CUMPLE',
      },
    ],
  },
};

export const CERTIFICATE_TEMPLATE_LIST = Object.values(CERTIFICATE_TEMPLATES);

export function getNextCertificateNumber(existingCerts = []) {
  const maxNum = existingCerts.reduce((acc, c) => {
    const match = String(c.numeroVisible || '').match(/(\d+)/);
    const n = match ? Number.parseInt(match[1], 10) : 0;
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 0);
  return `CERT-${String(maxNum + 1).padStart(3, '0')}`;
}

export function createCertificateDraft({
  tipoCertificado = 'SRT_900_15',
  medicion = null,
  client = null,
  existingCerts = [],
} = {}) {
  const tpl = CERTIFICATE_TEMPLATES[tipoCertificado] || CERTIFICATE_TEMPLATES.SRT_900_15;
  const issueDate = medicion?.fechaEnsayo || todayISO();
  const ubicacion = [client?.direccion, client?.localidad].filter(Boolean).join(', ');
  const hasProblema = Boolean(medicion?.problemaSeguridad && String(medicion.problemaSeguridad).trim());
  const neutroAlert = medicion?.alertaNeutroFlotante === 'Sí';

  return {
    id: generateShortId(),
    numeroVisible: getNextCertificateNumber(existingCerts),
    tipoCertificado: tpl.key,
    clienteId: medicion?.clienteId || client?.id || '',
    medicionId: medicion?.id || '',
    fechaEmision: issueDate,
    fechaVencimiento: addMonthsISO(issueDate, tpl.vigenciaMeses),
    tituloDocumento: tpl.tituloDocumento,
    normativaAplicable: tpl.normativaAplicable,
    organismoDestino: tpl.organismoDestino,
    razonSocialObra: client?.nombre || '',
    ubicacionInmueble: ubicacion,
    cuitDni: '',
    suministroMedidor: '',
    destinoUso:
      tpl.key === 'AEA_770_771'
        ? 'Local comercial / Vivienda'
        : tpl.key === 'SRT_900_15'
          ? 'Establecimiento laboral / Tablero general'
          : 'Instalación eléctrica en inmueble',
    esquemaConexion: tpl.esquemaConexion,
    tensionNominal: tpl.tensionNominal,
    tipoTablero: medicion?.tipoTablero || '',
    equipoUtilizado: medicion?.equipoUtilizado || tpl.instrumentoDefault,
    certificadoCalibracion: '',
    resistenciaPat: medicion?.resistenciaPat || '',
    continuidadMasas: medicion?.continuidadMasas || 'Verifica continuidad (< 1 Ohm)',
    impedanciaLazo: medicion?.impedanciaLazo || '',
    tensionLN: medicion?.tensionLN || '',
    tensionLT: medicion?.tensionLT || '',
    alertaNeutroFlotante: medicion?.alertaNeutroFlotante || 'No',
    corrienteId: medicion?.corrienteId || '30 mA',
    tiempoDisparoId: medicion?.tiempoDisparoId || '',
    resistenciaAislacion: medicion?.aislamiento || '',
    verificaciones: tpl.verificacionesDefault.map((item) => ({
      id: generateShortId(),
      ...item,
    })),
    anomaliasDetectadas: medicion?.problemaSeguridad || '',
    conclusionTecnica: tpl.conclusionDefault,
    observaciones: medicion?.observacion || medicion?.descripcionTrabajo || '',
    estado: hasProblema || neutroAlert ? 'OBSERVADO' : 'APTO',
    fotoAdjunta: medicion?.fotoEnsayo || '',
  };
}
