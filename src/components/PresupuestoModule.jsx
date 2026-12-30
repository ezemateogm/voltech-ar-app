import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  DollarSign,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Share2,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  DEFAULT_ACLARACION_TECNICA,
  DEFAULT_TITULO_PROPUESTA,
} from '../data/seedData';
import {
  computePresupuestoFinancials,
  formatARS,
  formatDateAR,
  generateShortId,
  todayISO,
} from '../utils/formatters';
import { buildQuoteWhatsAppMessage } from '../utils/contact';
import {
  buildDefaultObjetivo,
  downloadQuotePdf,
  resolveQuoteTitle,
  shareQuotePdf,
} from '../utils/pdfQuote';
import { downloadQuoteExcel } from '../utils/excelQuote';
import { ContactButtons, Modal, StatusBadge } from './SharedUI';

const RUBROS = ['ELECTRICIDAD', 'REFRIGERACION', 'SEGURIDAD', 'MEDICIONES', 'GENERAL'];
const ESTADOS = ['PENDIENTE', 'APROBADO', 'FINALIZADO', 'BORRADOR', 'RECHAZADO'];

const PLANTILLAS_RUBRO = {
  ELECTRICIDAD: [
    { rubroSistema: 'Boca de iluminación', descripcion: 'Cableado de circuitos', tipo: 'Mano de Obra', unidad: 'u', colorEstilo: 'green' },
    { rubroSistema: 'Boca de tomacorriente', descripcion: 'Cableado de circuitos', tipo: 'Mano de Obra', unidad: 'u', colorEstilo: 'green' },
    { rubroSistema: 'Boca de uso especial', descripcion: 'Cableado de circuitos', tipo: 'Mano de Obra', unidad: 'u', colorEstilo: 'green' },
    { rubroSistema: 'Tablero secundario', descripcion: 'Armado de tablero con sus respectivas protecciones.', tipo: 'Mano de Obra', unidad: 'u', colorEstilo: 'green' },
    { rubroSistema: 'Puesta a tierra', descripcion: 'Colocación de jabalina de tierra', tipo: 'Mano de Obra', unidad: 'u', colorEstilo: 'green' },
    { rubroSistema: 'Certificado de obra', descripcion: 'Prueba de puesta a tierra, prueba disparo ID, imágenes de instalación', tipo: 'Mano de Obra', unidad: 'u', colorEstilo: 'green' },
    { rubroSistema: 'Colocación de acometida', descripcion: 'Cable subterráneo de TP a TS1', tipo: 'Mano de Obra', unidad: 'mts', colorEstilo: 'red' },
  ],
  REFRIGERACION: [
    { rubroSistema: 'Instalación Split', descripcion: 'Montaje de unidad interior/exterior, vacío y puesta en marcha', tipo: 'Mano de Obra', unidad: 'u', colorEstilo: 'green' },
    { rubroSistema: 'Kit de cañería', descripcion: 'Caño de cobre, aislación, cable comando y ménsulas', tipo: 'Materiales', unidad: 'kit', colorEstilo: 'green' },
    { rubroSistema: 'Mantenimiento preventivo', descripcion: 'Limpieza integral de evaporadora/condensadora y control de presiones', tipo: 'Mano de Obra', unidad: 'u', colorEstilo: 'green' },
    { rubroSistema: 'Carga de refrigerante', descripcion: 'Control de fugas con nitrógeno y recarga de gas', tipo: 'Materiales', unidad: 'global', colorEstilo: 'red' },
  ],
  SEGURIDAD: [
    { rubroSistema: 'Cámara CCTV / IP', descripcion: 'Montaje, conexionado y ajuste de ángulo de visión', tipo: 'Mano de Obra', unidad: 'u', colorEstilo: 'green' },
    { rubroSistema: 'DVR / NVR y App móvil', descripcion: 'Configuración de grabación y acceso remoto (EZVIZ / Yoosee)', tipo: 'Mano de Obra', unidad: 'u', colorEstilo: 'green' },
    { rubroSistema: 'Equipamiento CCTV', descripcion: 'Cámaras, grabador, disco, cableado UTP y fuentes', tipo: 'Materiales', unidad: 'kit', colorEstilo: 'green' },
  ],
  MEDICIONES: [
    { rubroSistema: 'Ensayo Res. SRT 900/15', descripcion: 'Medición de puesta a tierra, impedancia de lazo y disparo diferencial', tipo: 'Mano de Obra', unidad: 'u', colorEstilo: 'green' },
  ],
  GENERAL: [
    { rubroSistema: 'Mano de obra técnica', descripcion: 'Ejecución integral de trabajos solicitados', tipo: 'Mano de Obra', unidad: 'global', colorEstilo: 'green' },
    { rubroSistema: 'Materiales e insumos', descripcion: 'Provisión de materiales varios', tipo: 'Materiales', unidad: 'global', colorEstilo: 'green' },
  ],
};

const EJEMPLO_OBRA_ELECTRICA = [
  { rubroSistema: 'Boca de iluminación', descripcion: 'Cableado de circuitos', tipo: 'Mano de Obra', cantidad: 33, unidad: 'u', precioUnitario: 0, colorEstilo: 'green' },
  { rubroSistema: 'Boca de tomacorriente', descripcion: 'Cableado de circuitos', tipo: 'Mano de Obra', cantidad: 31, unidad: 'u', precioUnitario: 0, colorEstilo: 'green' },
  { rubroSistema: 'Boca de uso especial', descripcion: 'Cableado de circuitos', tipo: 'Mano de Obra', cantidad: 3, unidad: 'u', precioUnitario: 0, colorEstilo: 'green' },
  { rubroSistema: 'Tablero secundario', descripcion: 'Armado de tablero con sus respectivas protecciones.', tipo: 'Mano de Obra', cantidad: 1, unidad: 'u', precioUnitario: 0, colorEstilo: 'green' },
  { rubroSistema: 'Tablero de bomba', descripcion: 'Armado de tablero automático para tanque cisterna y tanque elevado', tipo: 'Mano de Obra', cantidad: 1, unidad: 'u', precioUnitario: 0, colorEstilo: 'green' },
  { rubroSistema: 'Puesta a tierra', descripcion: 'Colocación de jabalina de tierra', tipo: 'Mano de Obra', cantidad: 1, unidad: 'u', precioUnitario: 0, colorEstilo: 'green' },
  { rubroSistema: 'Boca completa tomacorriente', descripcion: 'Colocación de cañería, cableado y módulo.', tipo: 'Mano de Obra', cantidad: 3, unidad: 'u', precioUnitario: 0, colorEstilo: 'green' },
  { rubroSistema: 'Certificado de obra', descripcion: 'Prueba de puesta a tierra, prueba disparo ID, imágenes de instalación (toma corriente con sus PAT, tablero)', tipo: 'Mano de Obra', cantidad: 1, unidad: 'u', precioUnitario: 0, colorEstilo: 'green' },
  { rubroSistema: 'Colocación de acometida', descripcion: 'Cable subterráneo de TP a TS1', tipo: 'Mano de Obra', cantidad: 10, unidad: 'mts', precioUnitario: 0, colorEstilo: 'red' },
  { rubroSistema: 'Reparación de cañería', descripcion: 'Desvío de cañería cortada por persona sistema radiante.', tipo: 'Mano de Obra', cantidad: 1, unidad: 'u', precioUnitario: 0, colorEstilo: 'red' },
  { rubroSistema: 'Comando de caldera', descripcion: 'Colocación de cañería, cableado', tipo: 'Mano de Obra', cantidad: 1, unidad: 'u', precioUnitario: 0, colorEstilo: 'red' },
];

export function QuoteDocumentPaper({ presupuesto, client, fin, config }) {
  const logoSrc = config?.logoDataUrl || '';
  const firmaSrc = config?.firmaDataUrl || '';
  const contactLine = [
    config?.direccion || '',
    config?.telefono ? `Tel: ${config.telefono}` : '',
    config?.email || '',
    config?.cuit ? `CUIT: ${config.cuit}` : '',
  ]
    .filter(Boolean)
    .join(' – ');

  const ubicacion =
    presupuesto.ubicacionObra ||
    [client?.direccion, client?.localidad].filter(Boolean).join(', ') ||
    '—';
  const numDisp = presupuesto.numeroVisible
    ? String(presupuesto.numeroVisible)
    : String(presupuesto.id || 'BORRADOR').toUpperCase();
  const validez = `${presupuesto.validezDias || config?.validezDias || 30} días`;
  const titulo = resolveQuoteTitle(presupuesto);
  const objetivo =
    presupuesto.objetivoTexto?.trim() || buildDefaultObjetivo(presupuesto.rubro, ubicacion);
  const aclaracion =
    presupuesto.aclaracionTexto?.trim() ||
    presupuesto.condiciones?.trim() ||
    DEFAULT_ACLARACION_TECNICA;

  const showPrices = Boolean(presupuesto.mostrarPreciosPorItem);

  const rows =
    Array.isArray(presupuesto.items) && presupuesto.items.length > 0
      ? presupuesto.items
      : [
          ...(Number(presupuesto.costoMateriales) > 0
            ? [
                {
                  id: 'mat',
                  rubroSistema: 'Materiales e insumos',
                  descripcion: 'Provisión de materiales técnicos',
                  cantidad: 1,
                  unidad: 'global',
                  precioUnitario: Number(presupuesto.costoMateriales),
                  colorEstilo: 'green',
                },
              ]
            : []),
          ...(Number(presupuesto.manoDeObra) > 0
            ? [
                {
                  id: 'mo',
                  rubroSistema: 'Mano de obra técnica',
                  descripcion: presupuesto.detalle || 'Ejecución integral de tareas técnicas',
                  cantidad: 1,
                  unidad: 'global',
                  precioUnitario: Number(presupuesto.manoDeObra),
                  colorEstilo: 'green',
                },
              ]
            : []),
        ];

  const valorLista = Number(presupuesto.valorLista || 0);
  const pctDesc = Number(presupuesto.descuentoContadoPct || 0);
  const valorFinal = Number(
    presupuesto.valorContado > 0 ? presupuesto.valorContado : fin.totalPresupuesto || 0
  );
  const hitos = Array.isArray(presupuesto.hitosPago)
    ? presupuesto.hitosPago.filter((h) => h.hito || h.etapa || Number(h.monto) > 0)
    : [];

  return (
    <div className="quote-paper">
      {/* Header */}
      <div>
        {logoSrc ? (
          <img
            src={logoSrc}
            alt={config?.nombreEmpresa || 'Logo'}
            className="quote-brand-logo"
          />
        ) : (
          <div style={{ fontSize: 18, fontWeight: 800, color: '#1f3864' }}>
            {config?.nombreEmpresa || 'Presupuesto Técnico'}
          </div>
        )}
        {contactLine && <div className="excel-contact-line">{contactLine}</div>}
      </div>

      {/* Centered Proposal Title */}
      <div className="excel-doc-title">{titulo}</div>

      {/* Datos generales table */}
      <div className="excel-table-wrap">
        <table className="excel-table">
          <thead>
            <tr>
              <th colSpan={4} className="navy-center">
                Datos generales del proyecto y presupuesto
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="lbl">Presupuesto N°:</td>
              <td>{numDisp}</td>
              <td className="lbl">Fecha de emisión:</td>
              <td>{formatDateAR(presupuesto.fecha)}</td>
            </tr>
            <tr>
              <td className="lbl">Cliente:</td>
              <td>{client?.nombre || 'Sin asignar'}</td>
              <td className="lbl">Validez:</td>
              <td>{validez}</td>
            </tr>
            <tr>
              <td className="lbl">Ubicación de obra:</td>
              <td>{ubicacion}</td>
              <td className="lbl">Dirección de obra:</td>
              <td>{presupuesto.direccionObra || ''}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 1. Objetivo */}
      <div className="excel-section-title">1. Objetivo y Respaldo Profesional</div>
      <p className="excel-paragraph">{objetivo}</p>

      {/* 2. Alcance técnico */}
      <div className="excel-section-title">2. Alcance técnico de obra incluido</div>
      <div className="excel-table-wrap">
        <table className="excel-table">
          <thead>
            <tr>
              <th className="navy">Rubro/Sistema</th>
              <th className="navy">Detalle Técnico de Ejecución</th>
              <th className="navy-center">Cantidades</th>
              {showPrices && (
                <>
                  <th className="navy" style={{ textAlign: 'right' }}>P. Unit.</th>
                  <th className="navy" style={{ textAlign: 'right' }}>Subtotal</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={showPrices ? 5 : 3} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  {presupuesto.detalle || 'Sin ítems detallados cargados.'}
                </td>
              </tr>
            ) : (
              rows.map((it) => {
                const rowCls =
                  it.colorEstilo === 'red'
                    ? 'excel-row-red'
                    : it.colorEstilo === 'normal'
                      ? ''
                      : 'excel-row-green';
                const unitStr = it.unidad && it.unidad !== 'u' && it.unidad !== 'global' ? it.unidad : '';
                const cantStr = `${it.cantidad ?? 1}${unitStr}`;
                const sub = Number(it.cantidad || 1) * Number(it.precioUnitario || 0);
                return (
                  <tr key={it.id} className={rowCls}>
                    <td>{it.rubroSistema || it.tipo || 'Servicio'}</td>
                    <td>{it.descripcion || '—'}</td>
                    <td style={{ textAlign: 'center' }}>{cantStr}</td>
                    {showPrices && (
                      <>
                        <td className="mono" style={{ textAlign: 'right' }}>{formatARS(it.precioUnitario || 0)}</td>
                        <td className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>{formatARS(sub)}</td>
                      </>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* 3. Aclaración técnica */}
      <div className="excel-section-title">3. Aclaración técnica y trabajos no incluidos en esta etapa</div>
      <p className="excel-paragraph">{aclaracion}</p>

      {/* 4. Inversión y forma de pago */}
      <div className="excel-section-title">4. Inversión y forma de pago</div>
      <div className="excel-table-wrap">
        <table className="excel-table">
          <thead>
            <tr>
              <th className="navy">{presupuesto.modalidadTitulo || 'Modalidad de contratación (mano de obra integral)'}</th>
              <th className="navy">Inversión Total</th>
            </tr>
          </thead>
          <tbody>
            {valorLista > 0 && (
              <tr>
                <td>Valor de lista de la obra</td>
                <td className="mono">{formatARS(valorLista)}</td>
              </tr>
            )}
            <tr className="excel-row-ice">
              <td className="lbl">
                {valorLista > 0 && pctDesc > 0
                  ? `Valor promocional con ${pctDesc}% de beneficio con pago contado/efectivo`
                  : 'Valor total de inversión (contado / transferencia)'}
              </td>
              <td className="lbl mono">{formatARS(valorFinal)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {hitos.length > 0 && (
        <div className="excel-table-wrap" style={{ marginTop: 10 }}>
          <table className="excel-table">
            <thead>
              <tr>
                <th className="navy">Hito de avance de obra</th>
                <th className="navy">Etapa de ejecución</th>
                <th className="navy">Monto contado</th>
              </tr>
            </thead>
            <tbody>
              {hitos.map((ht) => (
                <tr key={ht.id} className="excel-row-ice">
                  <td className="lbl">{ht.hito}</td>
                  <td>{ht.etapa}</td>
                  <td className="mono">{formatARS(ht.monto || 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {fin.totalPagado > 0 && (
        <div style={{ marginTop: 8, fontSize: 12.5, fontWeight: 700, color: '#00704a' }}>
          Abonado a la fecha: <span className="mono">{formatARS(fin.totalPagado)}</span> · Saldo pendiente:{' '}
          <span className="mono" style={{ color: fin.saldoPendiente > 0 ? '#c00000' : '#00704a' }}>
            {formatARS(fin.saldoPendiente)}
          </span>
        </div>
      )}

      {/* Signature */}
      <div className="excel-signature-block">
        {firmaSrc && (
          <img src={firmaSrc} alt={config?.titular || 'Firma'} className="excel-signature-img" />
        )}
        {config?.titular && <div style={{ fontWeight: 600 }}>{config.titular}</div>}
        {config?.matricula && <div>{config.matricula}</div>}
      </div>
    </div>
  );
}

export function QuotePreviewModal({
  presupuesto,
  client,
  pagos,
  config,
  onClose,
  onEdit,
  onDelete,
  onApprove,
  onRegisterPago,
  onOpenWhatsApp,
  onNotify,
}) {
  const [busy, setBusy] = useState(false);
  const fin = useMemo(
    () => computePresupuestoFinancials(presupuesto, pagos),
    [presupuesto, pagos]
  );

  const handleDownloadPdf = async () => {
    setBusy(true);
    try {
      const file = await downloadQuotePdf(presupuesto, client, fin, config);
      onNotify?.(`PDF descargado: ${file}`);
    } catch {
      onNotify?.('No se pudo generar el PDF');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadExcel = () => {
    try {
      const file = downloadQuoteExcel(presupuesto, client, fin, config);
      onNotify?.(`Excel descargado: ${file}`);
    } catch {
      onNotify?.('No se pudo exportar a Excel');
    }
  };

  const handleShare = async () => {
    setBusy(true);
    try {
      const res = await shareQuotePdf(presupuesto, client, fin, config);
      onNotify?.(res.shared ? 'PDF listo para compartir' : `PDF guardado: ${res.filename}`);
    } catch {
      onNotify?.('Se canceló o no se pudo compartir');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Presupuesto ${presupuesto.numeroVisible ? `N° ${presupuesto.numeroVisible}` : `#${presupuesto.id.toUpperCase()}`}`}
      wide
      onClose={onClose}
      footer={
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            width: '100%',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onEdit(presupuesto)}
            >
              <Edit3 size={14} />
              <span>Editar</span>
            </button>
            {onDelete && (
              <button
                type="button"
                className="btn btn-danger-soft btn-sm"
                onClick={() => onDelete(presupuesto)}
              >
                <Trash2 size={14} />
                <span>Eliminar</span>
              </button>
            )}
            {String(presupuesto.estado).toUpperCase() === 'PENDIENTE' && (
              <button
                type="button"
                className="btn btn-wa-soft btn-sm"
                onClick={() => onApprove(presupuesto.id)}
              >
                <CheckCircle2 size={14} />
                <span>Aprobar</span>
              </button>
            )}
            {fin.saldoPendiente > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onRegisterPago(presupuesto.clienteId, presupuesto.id)}
              >
                <DollarSign size={14} />
                <span>Registrar Pago</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {client?.telefono && (
              <button
                type="button"
                className="btn btn-wa-soft btn-sm"
                onClick={() =>
                  onOpenWhatsApp(
                    client,
                    buildQuoteWhatsAppMessage(
                      presupuesto,
                      client,
                      fin,
                      config?.nombreEmpresa || 'Mi Empresa'
                    )
                  )
                }
              >
                <MessageCircle size={14} />
                <span>WhatsApp</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={14} />
              <span>Imprimir</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleDownloadExcel}
            >
              <FileSpreadsheet size={14} />
              <span>Excel</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={busy}
              onClick={handleShare}
            >
              <Share2 size={14} />
              <span>Compartir PDF</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy}
              onClick={handleDownloadPdf}
            >
              <Download size={14} />
              <span>{busy ? 'Generando...' : 'Descargar PDF'}</span>
            </button>
          </div>
        </div>
      }
    >
      <QuoteDocumentPaper
        presupuesto={presupuesto}
        client={client}
        fin={fin}
        config={config}
      />
    </Modal>
  );
}

export function PresupuestoEditorModal({
  initial,
  defaultClientId,
  clientes,
  config,
  onQuickCreateClient,
  onSave,
  onDelete,
  onClose,
}) {
  const isEditing = Boolean(initial?.id);
  const [editorTab, setEditorTab] = useState('armar');
  const [draftId] = useState(() => initial?.id || generateShortId());
  const [numeroVisible, setNumeroVisible] = useState(initial?.numeroVisible || '');
  const [clienteId, setClienteId] = useState(
    initial?.clienteId || defaultClientId || (clientes[0]?.id ?? '')
  );
  const initialClient = clientes.find((c) => c.id === (initial?.clienteId || defaultClientId || clientes[0]?.id));
  const [fecha, setFecha] = useState(initial?.fecha || todayISO());
  const [validezDias, setValidezDias] = useState(
    initial?.validezDias ?? config?.validezDias ?? 30
  );
  const [rubro, setRubro] = useState(initial?.rubro || 'ELECTRICIDAD');
  const [estado, setEstado] = useState(initial?.estado || 'PENDIENTE');
  const [tituloPropuesta, setTituloPropuesta] = useState(
    initial?.tituloPropuesta || DEFAULT_TITULO_PROPUESTA
  );
  const [ubicacionObra, setUbicacionObra] = useState(
    initial?.ubicacionObra || initialClient?.direccion || ''
  );
  const [direccionObra, setDireccionObra] = useState(initial?.direccionObra || '');
  const [objetivoTexto, setObjetivoTexto] = useState(initial?.objetivoTexto || '');
  const [detalle, setDetalle] = useState(initial?.detalle || '');
  const [aclaracionTexto, setAclaracionTexto] = useState(
    initial?.aclaracionTexto ?? initial?.condiciones ?? config?.condicionesDefault ?? DEFAULT_ACLARACION_TECNICA
  );

  // Financial & Excel Section 4 fields
  const [mostrarPreciosPorItem, setMostrarPreciosPorItem] = useState(
    Boolean(initial?.mostrarPreciosPorItem)
  );
  const [modalidadTitulo, setModalidadTitulo] = useState(
    initial?.modalidadTitulo || 'Modalidad de contratación (mano de obra integral)'
  );
  const [valorLista, setValorLista] = useState(Number(initial?.valorLista || 0));
  const [descuentoContadoPct, setDescuentoContadoPct] = useState(
    initial?.descuentoContadoPct ?? 20
  );
  const [valorContado, setValorContado] = useState(
    Number(initial?.valorContado ?? initial?.totalPresupuesto ?? 0)
  );
  const [hitosPago, setHitosPago] = useState(() => {
    if (Array.isArray(initial?.hitosPago) && initial.hitosPago.length > 0) {
      return initial.hitosPago;
    }
    return [
      { id: generateShortId(), hito: 'Al inicio', etapa: 'Cableado de bocas / inicio de obra', monto: 0 },
      { id: generateShortId(), hito: 'Al avance', etapa: 'Armado de tableros / montaje', monto: 0 },
      { id: generateShortId(), hito: 'Al finalizar', etapa: 'Colocación de módulos y entrega', monto: 0 },
    ];
  });

  const [items, setItems] = useState(() => {
    if (Array.isArray(initial?.items) && initial.items.length > 0) {
      return initial.items.map((it) => ({
        ...it,
        rubroSistema: it.rubroSistema || it.tipo || 'Servicio',
        colorEstilo: it.colorEstilo || 'green',
      }));
    }
    return [
      {
        id: generateShortId(),
        rubroSistema: 'Mano de obra técnica',
        descripcion: 'Ejecución integral de trabajos',
        tipo: 'Mano de Obra',
        cantidad: 1,
        unidad: 'global',
        precioUnitario: Number(initial?.manoDeObra || 0),
        colorEstilo: 'green',
      },
    ];
  });

  // Quick inline client creation
  const [addingClient, setAddingClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientAddr, setNewClientAddr] = useState('');

  const itemsSummary = useMemo(() => {
    let mat = 0;
    let mo = 0;
    items.forEach((it) => {
      const sub = Number(it.cantidad || 0) * Number(it.precioUnitario || 0);
      if (it.tipo === 'Materiales') mat += sub;
      else mo += sub;
    });
    return { mat, mo, sum: mat + mo };
  }, [items]);

  const effectiveTotal = useMemo(() => {
    if (Number(valorContado) > 0) return Number(valorContado);
    if (Number(valorLista) > 0) {
      const d = Number(descuentoContadoPct || 0);
      return Math.round(Number(valorLista) * (1 - d / 100));
    }
    return itemsSummary.sum;
  }, [valorContado, valorLista, descuentoContadoPct, itemsSummary.sum]);

  const handleValorListaChange = (val) => {
    const num = Number(val || 0);
    setValorLista(num);
    if (num > 0) {
      const pct = Number(descuentoContadoPct || 0);
      setValorContado(Math.round(num * (1 - pct / 100)));
    }
  };

  const handlePctChange = (pctVal) => {
    const pct = Number(pctVal || 0);
    setDescuentoContadoPct(pct);
    if (Number(valorLista) > 0) {
      setValorContado(Math.round(Number(valorLista) * (1 - pct / 100)));
    }
  };

  const handleSplitHitos = () => {
    const total = effectiveTotal;
    if (total <= 0) return;
    const m1 = Math.round((total * 0.25) / 1000) * 1000;
    const m2 = Math.round((total * 0.45) / 1000) * 1000;
    const m3 = Math.max(0, total - m1 - m2);
    setHitosPago([
      { id: generateShortId(), hito: 'Al inicio', etapa: hitosPago[0]?.etapa || 'Inicio de obra', monto: m1 },
      { id: generateShortId(), hito: 'Al avance', etapa: hitosPago[1]?.etapa || 'Avance intermedio / tableros', monto: m2 },
      { id: generateShortId(), hito: 'Al finalizar', etapa: hitosPago[2]?.etapa || 'Finalización y entrega', monto: m3 },
    ]);
  };

  const handleLoadObraPreset = () => {
    setRubro('ELECTRICIDAD');
    setTituloPropuesta(DEFAULT_TITULO_PROPUESTA);
    setItems(EJEMPLO_OBRA_ELECTRICA.map((x) => ({ ...x, id: generateShortId() })));
    setValorLista(2800000);
    setDescuentoContadoPct(20);
    setValorContado(2200000);
    setHitosPago([
      { id: generateShortId(), hito: 'Al inicio', etapa: 'Cableado de bocas', monto: 500000 },
      { id: generateShortId(), hito: 'Al avance', etapa: 'Armado de tableros', monto: 1000000 },
      { id: generateShortId(), hito: 'Al finalizar', etapa: 'Colocación de módulos (llaves y toma corrientes)', monto: 700000 },
    ]);
  };

  const handleAddItem = (preset = null) => {
    setItems((prev) => [
      ...prev,
      {
        id: generateShortId(),
        rubroSistema: preset?.rubroSistema || '',
        descripcion: preset?.descripcion || '',
        tipo: preset?.tipo || 'Mano de Obra',
        cantidad: 1,
        unidad: preset?.unidad || 'u',
        precioUnitario: 0,
        colorEstilo: preset?.colorEstilo || 'green',
      },
    ]);
  };

  const updateItem = (id, field, value) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, [field]: value } : it)));
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleCreateQuickClient = () => {
    if (!newClientName.trim()) return;
    const created = onQuickCreateClient({
      nombre: newClientName.trim(),
      telefono: newClientPhone.trim(),
      direccion: newClientAddr.trim(),
      localidad: '',
      fecha: todayISO(),
    });
    setClienteId(created.id);
    if (!ubicacionObra) setUbicacionObra(created.direccion);
    setAddingClient(false);
    setNewClientName('');
    setNewClientPhone('');
    setNewClientAddr('');
  };

  const buildPayload = () => {
    const cleanItems = items.filter(
      (it) =>
        (it.rubroSistema || '').trim() !== '' ||
        (it.descripcion || '').trim() !== '' ||
        Number(it.precioUnitario) > 0
    );
    return {
      id: draftId,
      numeroVisible: String(numeroVisible || '').trim(),
      clienteId,
      fecha,
      validezDias: Number(validezDias || 30),
      rubro,
      estado,
      tituloPropuesta: tituloPropuesta.trim(),
      ubicacionObra: ubicacionObra.trim(),
      direccionObra: direccionObra.trim(),
      objetivoTexto: objetivoTexto.trim(),
      detalle: detalle.trim() || tituloPropuesta.trim(),
      aclaracionTexto: aclaracionTexto.trim(),
      mostrarPreciosPorItem,
      modalidadTitulo: modalidadTitulo.trim(),
      valorLista: Number(valorLista || 0),
      descuentoContadoPct: Number(descuentoContadoPct || 0),
      valorContado: Number(valorContado || 0),
      hitosPago,
      items: cleanItems,
      costoMateriales: itemsSummary.mat,
      manoDeObra: itemsSummary.mo > 0 ? itemsSummary.mo : effectiveTotal,
      descuento: 0,
      totalPresupuesto: effectiveTotal,
      condiciones: aclaracionTexto.trim(),
      archivoNombre: initial?.archivoNombre || '',
      archivoDataUrl: initial?.archivoDataUrl || '',
    };
  };

  const selectedClient = clientes.find((c) => c.id === clienteId) || null;
  const draftPayload = buildPayload();
  const quickTemplates = PLANTILLAS_RUBRO[rubro] || PLANTILLAS_RUBRO.GENERAL;

  return (
    <Modal
      title={isEditing ? `Editar Presupuesto ${numeroVisible ? `N° ${numeroVisible}` : `#${initial.id.toUpperCase()}`}` : 'Hacer Nuevo Presupuesto'}
      wide
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 8 }}>
          <div>
            {isEditing && onDelete && (
              <button
                type="button"
                className="btn btn-danger-soft btn-sm"
                onClick={() => onDelete(initial)}
              >
                <Trash2 size={14} />
                <span>Eliminar</span>
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!clienteId}
              onClick={() => onSave(draftPayload, false)}
            >
              Guardar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!clienteId}
              onClick={() => onSave(draftPayload, true)}
            >
              <FileText size={15} />
              <span>Guardar y Ver PDF</span>
            </button>
          </div>
        </div>
      }
    >
      {/* Mode Tabs */}
      <div className="chip-row" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`chip ${editorTab === 'armar' ? 'active' : ''}`}
          onClick={() => setEditorTab('armar')}
        >
          1. Armar Presupuesto
        </button>
        <button
          type="button"
          className={`chip ${editorTab === 'preview' ? 'active' : ''}`}
          onClick={() => setEditorTab('preview')}
        >
          2. Vista Previa Formato Excel / PDF
        </button>
      </div>

      {editorTab === 'preview' ? (
        <QuoteDocumentPaper
          presupuesto={draftPayload}
          client={selectedClient}
          fin={{
            totalPresupuesto: effectiveTotal,
            totalPagado: 0,
            saldoPendiente: effectiveTotal,
          }}
          config={config}
        />
      ) : (
        <div className="form-grid">
          {/* Quick full template loader */}
          {!isEditing && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={handleLoadObraPreset}
              >
                <Sparkles size={13} />
                <span>Cargar plantilla Obra Eléctrica Integral (estilo #233)</span>
              </button>
            </div>
          )}

          {/* Client card */}
          <div className="card card-pad" style={{ background: 'var(--surface-2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-2)' }}>Cliente</span>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => setAddingClient((v) => !v)}
              >
                <UserPlus size={13} />
                <span>{addingClient ? 'Elegir existente' : '+ Cliente rápido'}</span>
              </button>
            </div>

            {!addingClient ? (
              <select
                className="select"
                value={clienteId}
                onChange={(e) => {
                  const id = e.target.value;
                  setClienteId(id);
                  const cl = clientes.find((c) => c.id === id);
                  if (cl?.direccion) setUbicacionObra(cl.direccion);
                }}
              >
                <option value="">-- Seleccionar cliente --</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.id} · {c.nombre} {c.localidad ? `(${c.localidad})` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <div className="form-grid form-grid-2">
                <input
                  className="input"
                  placeholder="Nombre y Apellido *"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                />
                <input
                  className="input"
                  placeholder="Teléfono / WhatsApp"
                  value={newClientPhone}
                  onChange={(e) => setNewClientPhone(e.target.value)}
                />
                <input
                  className="input"
                  placeholder="Dirección"
                  value={newClientAddr}
                  onChange={(e) => setNewClientAddr(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleCreateQuickClient}
                >
                  Crear y Seleccionar
                </button>
              </div>
            )}
          </div>

          {/* Datos generales del proyecto */}
          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Presupuesto N° (ej: 233)</label>
              <input
                className="input mono"
                placeholder={`Auto (${draftId.toUpperCase()})`}
                value={numeroVisible}
                onChange={(e) => setNumeroVisible(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Fecha de emisión</label>
              <input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </div>
            <div className="field">
              <label>Validez (días)</label>
              <input
                type="number"
                min="1"
                className="input"
                value={validezDias}
                onChange={(e) => setValidezDias(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Rubro</label>
              <select className="select" value={rubro} onChange={(e) => setRubro(e.target.value)}>
                {RUBROS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Ubicación de obra</label>
              <input
                className="input"
                placeholder="Ej: Vía Aurelia Mz39 L. 20"
                value={ubicacionObra}
                onChange={(e) => setUbicacionObra(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Dirección de obra (responsable / obs.)</label>
              <input
                className="input"
                placeholder="Opcional (ej: Arq. / Capataz)"
                value={direccionObra}
                onChange={(e) => setDireccionObra(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Estado del presupuesto</label>
              <select className="select" value={estado} onChange={(e) => setEstado(e.target.value)}>
                {ESTADOS.map((es) => (
                  <option key={es} value={es}>
                    {es}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Título de la propuesta</label>
              <input
                className="input"
                value={tituloPropuesta}
                onChange={(e) => setTituloPropuesta(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label>1. Objetivo y Respaldo Profesional (dejar vacío para generar automático según rubro y domicilio)</label>
            <textarea
              className="textarea"
              rows={3}
              placeholder={buildDefaultObjetivo(rubro, ubicacionObra)}
              value={objetivoTexto}
              onChange={(e) => setObjetivoTexto(e.target.value)}
            />
          </div>

          {/* 1-tap Templates by Rubro */}
          <div className="card card-pad" style={{ background: 'var(--surface-2)', padding: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--primary)', marginBottom: 6 }}>
              <Sparkles size={14} />
              <span>2. Agregar ítems rápidos de {rubro}:</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {quickTemplates.map((tpl) => (
                <button
                  key={tpl.rubroSistema}
                  type="button"
                  className="chip chip-wrap"
                  style={{ fontSize: 11.5, padding: '5px 9px' }}
                  onClick={() => handleAddItem(tpl)}
                >
                  + {tpl.rubroSistema}
                </button>
              ))}
            </div>
          </div>

          {/* Section 2: Items table */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
              <label style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)' }}>
                2. Alcance técnico de obra incluido
              </label>
              <button type="button" className="btn btn-secondary btn-xs" onClick={() => handleAddItem()}>
                <Plus size={13} />
                <span>Agregar fila</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {items.map((it, idx) => (
                <div
                  key={it.id}
                  className="card card-pad"
                  style={{ background: 'var(--surface-2)', padding: 10 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                      Fila #{idx + 1}
                    </span>
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-xs"
                      onClick={() => removeItem(it.id)}
                      aria-label="Quitar fila"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  <div className="form-grid form-grid-2">
                    <input
                      className="input"
                      placeholder="Rubro / Sistema (ej: Boca de iluminación)"
                      value={it.rubroSistema || ''}
                      onChange={(e) => updateItem(it.id, 'rubroSistema', e.target.value)}
                    />
                    <select
                      className="select"
                      value={it.colorEstilo || 'green'}
                      onChange={(e) => updateItem(it.id, 'colorEstilo', e.target.value)}
                    >
                      <option value="green">Texto Verde (Incluido estándar)</option>
                      <option value="red">Texto Rojo (Adicional / Especial)</option>
                      <option value="normal">Texto Negro (Normal)</option>
                    </select>
                  </div>
                  <div style={{ marginTop: 8 }}>
                    <input
                      className="input"
                      placeholder="Detalle Técnico de Ejecución (ej: Cableado de circuitos)"
                      value={it.descripcion}
                      onChange={(e) => updateItem(it.id, 'descripcion', e.target.value)}
                    />
                  </div>
                  <div className="item-metrics-grid">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      className="input"
                      placeholder="Cantidad"
                      value={it.cantidad}
                      onChange={(e) => updateItem(it.id, 'cantidad', e.target.value)}
                    />
                    <input
                      className="input"
                      placeholder="Unidad (u / mts)"
                      value={it.unidad}
                      onChange={(e) => updateItem(it.id, 'unidad', e.target.value)}
                    />
                    <input
                      type="number"
                      min="0"
                      className="input mono"
                      placeholder="P. Unit. (opcional)"
                      value={it.precioUnitario}
                      onChange={(e) => updateItem(it.id, 'precioUnitario', e.target.value)}
                    />
                    <select
                      className="select"
                      value={it.tipo || 'Mano de Obra'}
                      onChange={(e) => updateItem(it.id, 'tipo', e.target.value)}
                    >
                      <option value="Mano de Obra">Mano de Obra</option>
                      <option value="Materiales">Materiales</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 3 */}
          <div className="field">
            <label>3. Aclaración técnica y trabajos no incluidos en esta etapa</label>
            <textarea
              className="textarea"
              rows={3}
              value={aclaracionTexto}
              onChange={(e) => setAclaracionTexto(e.target.value)}
            />
          </div>

          {/* Section 4: Inversión y Hitos */}
          <div className="card card-pad" style={{ background: 'var(--primary-soft)', borderColor: 'hsl(215, 65%, 84%)' }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--primary)', marginBottom: 10 }}>
              4. Inversión y forma de pago
            </div>

            <div className="form-grid form-grid-2">
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Encabezado de modalidad</label>
                <input
                  className="input"
                  value={modalidadTitulo}
                  onChange={(e) => setModalidadTitulo(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Valor de lista de la obra ($)</label>
                <input
                  type="number"
                  min="0"
                  className="input mono"
                  placeholder="Ej: 2800000 (opcional)"
                  value={valorLista}
                  onChange={(e) => handleValorListaChange(e.target.value)}
                />
              </div>
              <div className="field">
                <label>% Beneficio pago contado/efectivo</label>
                <input
                  type="number"
                  min="0"
                  max="90"
                  className="input mono"
                  value={descuentoContadoPct}
                  onChange={(e) => handlePctChange(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Valor promocional / Total Final ($) *</label>
                <input
                  type="number"
                  min="0"
                  className="input mono"
                  style={{ fontWeight: 800 }}
                  value={valorContado}
                  onChange={(e) => setValorContado(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
                  Total imputado a Deudores/Cobros: <strong className="mono">{formatARS(effectiveTotal)}</strong>
                </div>
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={mostrarPreciosPorItem}
                onChange={(e) => setMostrarPreciosPorItem(e.target.checked)}
              />
              <span>Mostrar columnas P. Unit. y Subtotal dentro de la tabla de alcance (Sección 2)</span>
            </label>

            {/* Hitos de avance */}
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid hsl(215, 60%, 82%)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--text)' }}>
                  Hitos de avance de obra
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-secondary btn-xs" onClick={handleSplitHitos}>
                    Repartir total en 3 hitos
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={() =>
                      setHitosPago((prev) => [
                        ...prev,
                        { id: generateShortId(), hito: 'Etapa', etapa: '', monto: 0 },
                      ])
                    }
                  >
                    + Hito
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {hitosPago.map((ht) => (
                  <div
                    key={ht.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(85px, 0.8fr) minmax(110px, 1.4fr) minmax(85px, 0.9fr) auto',
                      gap: 6,
                      alignItems: 'center',
                    }}
                  >
                    <input
                      className="input"
                      placeholder="Hito"
                      value={ht.hito}
                      onChange={(e) =>
                        setHitosPago((prev) =>
                          prev.map((x) => (x.id === ht.id ? { ...x, hito: e.target.value } : x))
                        )
                      }
                    />
                    <input
                      className="input"
                      placeholder="Etapa de ejecución"
                      value={ht.etapa}
                      onChange={(e) =>
                        setHitosPago((prev) =>
                          prev.map((x) => (x.id === ht.id ? { ...x, etapa: e.target.value } : x))
                        )
                      }
                    />
                    <input
                      type="number"
                      min="0"
                      className="input mono"
                      placeholder="Monto $"
                      value={ht.monto}
                      onChange={(e) =>
                        setHitosPago((prev) =>
                          prev.map((x) => (x.id === ht.id ? { ...x, monto: e.target.value } : x))
                        )
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-xs"
                      onClick={() => setHitosPago((prev) => prev.filter((x) => x.id !== ht.id))}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="field">
            <label>Resumen corto (para listas y WhatsApp)</label>
            <input
              className="input"
              placeholder="Ej: Instalación eléctrica integral en Vía Aurelia"
              value={detalle}
              onChange={(e) => setDetalle(e.target.value)}
            />
          </div>
        </div>
      )}
    </Modal>
  );
}

export function PresupuestoModule({
  data,
  onNewPresupuesto,
  onEditPresupuesto,
  onDeletePresupuesto,
  onPreviewPresupuesto,
  onApprovePresupuesto,
  onRegisterPago,
  onOpenWhatsApp,
  onOpenClient,
}) {
  const [query, setQuery] = useState('');
  const [estadoFilter, setEstadoFilter] = useState('TODOS');

  const clientMap = useMemo(() => {
    const map = {};
    data.clientes.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [data.clientes]);

  const enriched = useMemo(() => {
    return data.presupuestos
      .map((p) => ({
        ...p,
        client: clientMap[p.clienteId],
        fin: computePresupuestoFinancials(p, data.pagos),
      }))
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  }, [data.presupuestos, data.pagos, clientMap]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((p) => {
      if (estadoFilter !== 'TODOS' && String(p.estado).toUpperCase() !== estadoFilter) {
        return false;
      }
      if (!q) return true;
      const clientName = p.client?.nombre?.toLowerCase() || '';
      return (
        p.id.toLowerCase().includes(q) ||
        String(p.numeroVisible || '').toLowerCase().includes(q) ||
        clientName.includes(q) ||
        (p.rubro || '').toLowerCase().includes(q) ||
        (p.detalle || '').toLowerCase().includes(q)
      );
    });
  }, [enriched, query, estadoFilter]);

  const stats = useMemo(() => {
    const billable = enriched.filter((p) => p.fin.isBillableDebt);
    const total = billable.reduce((s, p) => s + p.fin.totalPresupuesto, 0);
    const cobrado = billable.reduce((s, p) => s + p.fin.totalPagado, 0);
    const saldo = billable.reduce((s, p) => s + p.fin.saldoPendiente, 0);
    return {
      total,
      cobrado,
      saldo,
      aprobados: enriched.filter((p) => String(p.estado).toUpperCase() === 'APROBADO').length,
    };
  }, [enriched]);

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <div>
            <h1 className="page-title">Presupuestos</h1>
            <p className="page-subtitle">
              Arma presupuestos en formato profesional A4 (PDF o Excel) con tu logo, alcance técnico, hitos de pago y firma.
            </p>
          </div>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => onNewPresupuesto()}>
            <Plus size={16} />
            <span>Hacer Nuevo Presupuesto</span>
          </button>
        </div>
      </div>

      <div className="summary-strip">
        <div className="kpi-box">
          <div className="kpi-label">Presupuestado</div>
          <div className="kpi-value mono">{formatARS(stats.total)}</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Cobrado</div>
          <div className="kpi-value success mono">{formatARS(stats.cobrado)}</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Saldo por cobrar</div>
          <div className={`kpi-value mono ${stats.saldo > 0 ? 'danger' : ''}`}>
            {formatARS(stats.saldo)}
          </div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Aprobados activos</div>
          <div className="kpi-value mono">{stats.aprobados}</div>
        </div>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            className="search-input"
            placeholder="Buscar por cliente, N° de presupuesto o detalle..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="chip-row">
        {['TODOS', 'PENDIENTE', 'APROBADO', 'FINALIZADO', 'BORRADOR', 'RECHAZADO'].map((st) => (
          <button
            key={st}
            type="button"
            className={`chip ${estadoFilter === st ? 'active' : ''}`}
            onClick={() => setEstadoFilter(st)}
          >
            {st === 'TODOS' ? 'Todos' : st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          No hay presupuestos que coincidan con el filtro actual.
        </div>
      ) : (
        <div className="record-list">
          {filtered.map((p) => (
            <div key={p.id} className="record-card">
              <div className="record-row-top">
                <div className="record-main">
                  <div className="record-title" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span className="mono" style={{ color: 'var(--primary)' }}>
                      {p.numeroVisible ? `N° ${p.numeroVisible}` : `#${p.id.toUpperCase()}`}
                    </span>
                    <button
                      type="button"
                      style={{
                        border: 'none',
                        background: 'transparent',
                        padding: 0,
                        fontWeight: 800,
                        color: 'var(--text)',
                        textDecoration: p.client ? 'underline' : 'none',
                      }}
                      onClick={() => p.client && onOpenClient(p.client)}
                    >
                      {p.client?.nombre || `Cliente #${p.clienteId}`}
                    </button>
                  </div>
                  <div className="record-meta">
                    <span>{formatDateAR(p.fecha)}</span>
                    <span>· {p.rubro || 'GENERAL'}</span>
                    {p.archivoNombre && <span>· PDF: {p.archivoNombre}</span>}
                  </div>
                  {p.detalle && (
                    <p style={{ margin: '5px 0 0', fontSize: 13, color: 'var(--text-2)' }}>
                      {p.detalle}
                    </p>
                  )}
                </div>
                <StatusBadge estado={p.estado} />
              </div>

              <div className="financial-strip">
                <div>
                  <span className="lbl">Total</span>
                  <span className="val">{formatARS(p.fin.totalPresupuesto)}</span>
                </div>
                <div>
                  <span className="lbl">Pagado</span>
                  <span className="val" style={{ color: 'var(--wa)' }}>
                    {formatARS(p.fin.totalPagado)}
                  </span>
                </div>
                <div>
                  <span className="lbl">Debe</span>
                  <span
                    className="val"
                    style={{ color: p.fin.saldoPendiente > 0 ? 'var(--danger)' : 'var(--wa)' }}
                  >
                    {formatARS(p.fin.saldoPendiente)}
                  </span>
                </div>
              </div>

              <div className="record-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-xs"
                  onClick={() => onPreviewPresupuesto(p)}
                >
                  <Eye size={13} />
                  <span>Ver / PDF / Excel</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => onEditPresupuesto(p)}
                >
                  <Edit3 size={13} />
                  <span>Editar</span>
                </button>
                {String(p.estado).toUpperCase() === 'PENDIENTE' && (
                  <button
                    type="button"
                    className="btn btn-wa-soft btn-xs"
                    onClick={() => onApprovePresupuesto(p.id)}
                  >
                    <CheckCircle2 size={13} />
                    <span>Aprobar</span>
                  </button>
                )}
                {p.fin.saldoPendiente > 0 && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={() => onRegisterPago(p.clienteId, p.id)}
                  >
                    <DollarSign size={13} />
                    <span>Cobrar</span>
                  </button>
                )}
                {p.client && (
                  <ContactButtons
                    client={p.client}
                    compact
                    onOpenWhatsApp={(cl) =>
                      onOpenWhatsApp(
                        cl,
                        buildQuoteWhatsAppMessage(
                          p,
                          cl,
                          p.fin,
                          data.configEmpresa.nombreEmpresa
                        )
                      )
                    }
                  />
                )}
                {onDeletePresupuesto && (
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-xs"
                    onClick={() => onDeletePresupuesto(p)}
                    title="Eliminar presupuesto"
                    aria-label="Eliminar presupuesto"
                  >
                    <Trash2 size={13} />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
