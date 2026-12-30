import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Calendar,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileCheck2,
  Gauge,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  addMonthsISO,
  formatARS,
  formatDateAR,
  formatDateTimeAR,
  generateShortId,
  nowDateTimeISO,
  todayISO,
} from '../utils/formatters';
import { buildAgendaReminderMessage } from '../utils/contact';
import { compressImageFile } from '../utils/image';
import { CERTIFICATE_TEMPLATE_LIST } from '../data/certificates';
import {
  buildDirectMaintenanceWhatsAppUrl,
  DEFAULT_MAINTENANCE_TEMPLATE,
  dispatchDailyMaintenanceNotification,
  getMaintenanceQueue,
  getNotificationPermissionState,
  renderMaintenanceMessage,
  requestMaintenanceNotificationsPermission,
} from '../utils/maintenanceReminders';
import { CertificateCard } from './CertificatesModule';
import { ContactButtons, Modal, StatusBadge } from './SharedUI';

const ESTADOS_TAREA = ['PENDIENTE', 'EN CURSO', 'FINALIZADO', 'CANCELADO'];
const RUBROS_GENERALES = ['ELECTRICIDAD', 'REFRIGERACION', 'SEGURIDAD', 'MEDICIONES', 'PRESUPUESTO'];
const RUBROS_ELEC = [
  'Relevamiento',
  'Reparación eléctrica',
  'Certificado habilitante',
  'Obra eléctrica',
  'Mantenimiento',
];
const APPS_CAMARA = ['Yoosee', 'EZVIZ', 'Hik-Connect', 'DMSS / Dahua', 'iVMS-4500', 'Otro'];

function useClientMap(clientes) {
  return useMemo(() => {
    const map = {};
    clientes.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [clientes]);
}

function PhotoUploader({ label, value, onChange }) {
  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, { maxWidth: 1100, quality: 0.78 });
      onChange(dataUrl);
    } catch {
      // ignore invalid image
    }
  };

  return (
    <div className="photo-box">
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, color: 'var(--text-2)' }}>
        {label}
      </div>
      {value ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <img src={value} alt={label} />
          <button type="button" className="btn btn-danger-soft btn-xs" onClick={() => onChange('')}>
            <Trash2 size={12} />
            <span>Quitar foto</span>
          </button>
        </div>
      ) : (
        <label className="btn btn-secondary btn-xs" style={{ cursor: 'pointer', width: '100%' }}>
          <Upload size={13} />
          <span>Subir / Cámara</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: 'none' }}
            onChange={handleFile}
          />
        </label>
      )}
    </div>
  );
}

/* ==================== AGENDA ==================== */
export function AgendaFormModal({ initial, defaultClientId, clientes, onSave, onDelete, onClose }) {
  const [clienteId, setClienteId] = useState(
    initial?.clienteId || defaultClientId || (clientes[0]?.id ?? '')
  );
  const [fechaHora, setFechaHora] = useState(initial?.fechaHora || nowDateTimeISO());
  const [rubro, setRubro] = useState(initial?.rubro || 'ELECTRICIDAD');
  const [detalleVisita, setDetalleVisita] = useState(initial?.detalleVisita || '');
  const [notasCliente, setNotasCliente] = useState(initial?.notasCliente || '');
  const [estado, setEstado] = useState(initial?.estado || 'PENDIENTE');

  const buildPayload = () => ({
    id: initial?.id || generateShortId(),
    clienteId,
    fechaHora,
    rubro,
    detalleVisita: detalleVisita.trim(),
    notasCliente: notasCliente.trim(),
    estado,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!clienteId) return;
    onSave(buildPayload(), false);
  };

  return (
    <Modal
      title={initial?.id ? 'Editar Turno / Visita' : 'Nuevo Turno en Agenda'}
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 8 }}>
          <div>
            {initial?.id && onDelete && (
              <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => onDelete(initial.id)}>
                <Trash2 size={14} />
                <span>Eliminar</span>
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" form="agenda-form" className="btn btn-secondary">
              Guardar Turno
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!clienteId}
              onClick={() => clienteId && onSave(buildPayload(), true)}
            >
              <FileCheck2 size={15} />
              <span>Guardar y Ver PDF</span>
            </button>
          </div>
        </div>
      }
    >
      <form id="agenda-form" onSubmit={handleSubmit} className="form-grid">
        <div className="field">
          <label>Cliente *</label>
          <select className="select" required value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
            <option value="">-- Seleccionar cliente --</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                #{c.id} · {c.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Fecha y hora *</label>
            <input
              type="datetime-local"
              required
              className="input"
              value={fechaHora}
              onChange={(e) => setFechaHora(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Rubro</label>
            <select className="select" value={rubro} onChange={(e) => setRubro(e.target.value)}>
              {RUBROS_GENERALES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label>Detalle de visita</label>
          <textarea
            className="textarea"
            rows={2}
            placeholder="Ej: Relevamiento para presupuesto, instalación de aire, revisión de DVR..."
            value={detalleVisita}
            onChange={(e) => setDetalleVisita(e.target.value)}
          />
        </div>

        <div className="field">
          <label>Nota visible en comprobante PDF (opcional)</label>
          <textarea
            className="textarea"
            rows={2}
            placeholder="Ej: Llegada estimada entre 15:00 y 15:30 hs. Por favor tener acceso al tablero."
            value={notasCliente}
            onChange={(e) => setNotasCliente(e.target.value)}
          />
        </div>

        <div className="field">
          <label>Estado</label>
          <select className="select" value={estado} onChange={(e) => setEstado(e.target.value)}>
            {ESTADOS_TAREA.map((es) => (
              <option key={es} value={es}>
                {es}
              </option>
            ))}
          </select>
        </div>
      </form>
    </Modal>
  );
}

export function AgendaModule({
  data,
  onNewTurno,
  onEditTurno,
  onPreviewTurno,
  onFinishTurno,
  onOpenWhatsApp,
  onOpenClient,
}) {
  const [filter, setFilter] = useState('PENDIENTE');
  const [query, setQuery] = useState('');
  const clientMap = useClientMap(data.clientes);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.agenda]
      .sort((a, b) => String(a.fechaHora).localeCompare(String(b.fechaHora)))
      .filter((t) => {
        const est = String(t.estado || 'PENDIENTE').toUpperCase();
        if (filter === 'PENDIENTE' && est !== 'PENDIENTE' && est !== 'EN CURSO') return false;
        if (filter === 'FINALIZADO' && est !== 'FINALIZADO') return false;
        if (!q) return true;
        const cl = clientMap[t.clienteId]?.nombre?.toLowerCase() || '';
        return (
          cl.includes(q) ||
          (t.rubro || '').toLowerCase().includes(q) ||
          (t.detalleVisita || '').toLowerCase().includes(q)
        );
      });
  }, [data.agenda, clientMap, filter, query]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Agenda y Turnos</h1>
          <p className="page-subtitle">
            Control de visitas programadas con comprobante PDF y confirmación directa por WhatsApp.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => onNewTurno()}>
          <Plus size={16} />
          <span>Agendar Turno</span>
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            className="search-input"
            placeholder="Buscar turno por cliente, rubro o detalle..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="chip-row">
        <button
          type="button"
          className={`chip ${filter === 'PENDIENTE' ? 'active' : ''}`}
          onClick={() => setFilter('PENDIENTE')}
        >
          Pendientes
        </button>
        <button
          type="button"
          className={`chip ${filter === 'FINALIZADO' ? 'active' : ''}`}
          onClick={() => setFilter('FINALIZADO')}
        >
          Finalizados
        </button>
        <button
          type="button"
          className={`chip ${filter === 'TODOS' ? 'active' : ''}`}
          onClick={() => setFilter('TODOS')}
        >
          Todos ({data.agenda.length})
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <Calendar size={26} style={{ marginBottom: 6 }} />
          <div>No hay turnos en esta vista.</div>
        </div>
      ) : (
        <div className="record-list">
          {filtered.map((t) => {
            const client = clientMap[t.clienteId];
            return (
              <div key={t.id} className="record-card">
                <div className="record-row-top">
                  <div className="record-main">
                    <div className="record-title" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <button
                        type="button"
                        style={{
                          border: 'none',
                          background: 'transparent',
                          padding: 0,
                          fontWeight: 800,
                          textDecoration: client ? 'underline' : 'none',
                        }}
                        onClick={() => client && onOpenClient(client)}
                      >
                        {client?.nombre || `Cliente #${t.clienteId}`}
                      </button>
                      <span className="badge badge-info">{t.rubro}</span>
                    </div>
                    <div className="record-meta">
                      <span className="mono" style={{ fontWeight: 700, color: 'var(--text-2)' }}>
                        {formatDateTimeAR(t.fechaHora)}
                      </span>
                      {client?.direccion && <span>· {client.direccion}</span>}
                    </div>
                    {t.detalleVisita && (
                      <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--text-2)' }}>
                        {t.detalleVisita}
                      </p>
                    )}
                  </div>
                  <StatusBadge estado={t.estado || 'PENDIENTE'} />
                </div>

                <div className="record-actions">
                  {onPreviewTurno && (
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      onClick={() => onPreviewTurno(t)}
                    >
                      <FileCheck2 size={13} />
                      <span>Ver / PDF / WA</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={() => onEditTurno(t)}
                  >
                    <Edit3 size={13} />
                    <span>Editar</span>
                  </button>
                  {String(t.estado).toUpperCase() !== 'FINALIZADO' && (
                    <button
                      type="button"
                      className="btn btn-wa-soft btn-xs"
                      onClick={() => onFinishTurno(t.id)}
                    >
                      <CheckCircle2 size={13} />
                      <span>Marcar Finalizado</span>
                    </button>
                  )}
                  {client && (
                    <ContactButtons
                      client={client}
                      compact
                      onOpenWhatsApp={(cl) =>
                        onOpenWhatsApp(
                          cl,
                          buildAgendaReminderMessage(t, cl, data.configEmpresa.nombreEmpresa)
                        )
                      }
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ==================== TRABAJOS GENERALES (CON FOTOS ANTES / DESPUES) ==================== */
export function TrabajoFormModal({ initial, defaultClientId, clientes, onSave, onDelete, onClose }) {
  const [clienteId, setClienteId] = useState(
    initial?.clienteId || defaultClientId || (clientes[0]?.id ?? '')
  );
  const [fecha, setFecha] = useState(initial?.fecha || todayISO());
  const [rubro, setRubro] = useState(initial?.rubro || 'ELECTRICIDAD');
  const [estado, setEstado] = useState(initial?.estado || 'EN CURSO');
  const [descripcion, setDescripcion] = useState(initial?.descripcion || '');
  const [detalleTrabajo, setDetalleTrabajo] = useState(initial?.detalleTrabajo || '');
  const [fotoAntes, setFotoAntes] = useState(initial?.fotoAntes || '');
  const [fotoDespues, setFotoDespues] = useState(initial?.fotoDespues || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!clienteId) return;
    onSave({
      id: initial?.id || generateShortId(),
      clienteId,
      fecha,
      rubro,
      estado,
      descripcion: descripcion.trim(),
      detalleTrabajo: detalleTrabajo.trim(),
      fotoAntes,
      fotoDespues,
    });
  };

  return (
    <Modal
      title={initial?.id ? 'Editar Trabajo' : 'Registrar Trabajo Realizado'}
      wide
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: 8 }}>
          <div>
            {initial?.id && onDelete && (
              <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => onDelete(initial.id)}>
                <Trash2 size={14} />
                <span>Eliminar</span>
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" form="trabajo-form" className="btn btn-primary">
              Guardar Trabajo
            </button>
          </div>
        </div>
      }
    >
      <form id="trabajo-form" onSubmit={handleSubmit} className="form-grid">
        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Cliente *</label>
            <select className="select" required value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
              <option value="">-- Seleccionar --</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.id} · {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Fecha</label>
            <input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <div className="field">
            <label>Rubro</label>
            <select className="select" value={rubro} onChange={(e) => setRubro(e.target.value)}>
              {RUBROS_GENERALES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Estado</label>
            <select className="select" value={estado} onChange={(e) => setEstado(e.target.value)}>
              {ESTADOS_TAREA.map((es) => (
                <option key={es} value={es}>
                  {es}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label>Título / Descripción corta</label>
          <input
            className="input"
            placeholder="Ej: Armado de tablero principal"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />
        </div>

        <div className="field">
          <label>Descripción detallada del trabajo</label>
          <textarea
            className="textarea"
            rows={3}
            value={detalleTrabajo}
            onChange={(e) => setDetalleTrabajo(e.target.value)}
          />
        </div>

        <div className="photo-grid">
          <PhotoUploader label="Foto Antes" value={fotoAntes} onChange={setFotoAntes} />
          <PhotoUploader label="Foto Después" value={fotoDespues} onChange={setFotoDespues} />
        </div>
      </form>
    </Modal>
  );
}

export function TrabajosModule({ data, onNewTrabajo, onEditTrabajo, onOpenClient }) {
  const clientMap = useClientMap(data.clientes);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.trabajos]
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
      .filter((t) => {
        if (!q) return true;
        const cl = clientMap[t.clienteId]?.nombre?.toLowerCase() || '';
        return (
          cl.includes(q) ||
          (t.descripcion || '').toLowerCase().includes(q) ||
          (t.detalleTrabajo || '').toLowerCase().includes(q)
        );
      });
  }, [data.trabajos, clientMap, query]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Trabajos Generales</h1>
          <p className="page-subtitle">
            Registro técnico con evidencia fotográfica Antes y Después guardada offline en el dispositivo.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => onNewTrabajo()}>
          <Plus size={16} />
          <span>Nuevo Trabajo</span>
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            className="search-input"
            placeholder="Buscar trabajo por cliente o descripción..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <Wrench size={26} style={{ marginBottom: 6 }} />
          <div>Todavía no hay trabajos generales cargados. Crea uno para adjuntar fotos Antes / Después.</div>
        </div>
      ) : (
        <div className="record-list">
          {filtered.map((t) => {
            const client = clientMap[t.clienteId];
            return (
              <div key={t.id} className="record-card">
                <div className="record-row-top">
                  <div className="record-main">
                    <div className="record-title">
                      {t.descripcion || 'Trabajo técnico'} ·{' '}
                      <button
                        type="button"
                        style={{ border: 'none', background: 'transparent', padding: 0, fontWeight: 700, textDecoration: 'underline' }}
                        onClick={() => client && onOpenClient(client)}
                      >
                        {client?.nombre || `Cliente #${t.clienteId}`}
                      </button>
                    </div>
                    <div className="record-meta">
                      <span>{formatDateAR(t.fecha)}</span>
                      <span>· {t.rubro}</span>
                    </div>
                    {t.detalleTrabajo && (
                      <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-2)' }}>
                        {t.detalleTrabajo}
                      </p>
                    )}
                  </div>
                  <StatusBadge estado={t.estado} />
                </div>

                {(t.fotoAntes || t.fotoDespues) && (
                  <div className="photo-grid">
                    {t.fotoAntes && (
                      <div className="photo-box">
                        <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 4 }}>Antes</div>
                        <img src={t.fotoAntes} alt="Antes" />
                      </div>
                    )}
                    {t.fotoDespues && (
                      <div className="photo-box">
                        <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 4 }}>Después</div>
                        <img src={t.fotoDespues} alt="Después" />
                      </div>
                    )}
                  </div>
                )}

                <div className="record-actions">
                  <button type="button" className="btn btn-secondary btn-xs" onClick={() => onEditTrabajo(t)}>
                    <Edit3 size={13} />
                    <span>Editar / Fotos</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ==================== MEDICIONES, CERTIFICADOS Y RESOLUCIONES ==================== */
export function MedicionFormModal({ initial, clientes, onSave, onDelete, onClose }) {
  const [clienteId, setClienteId] = useState(initial?.clienteId || '');
  const [trabajoId, setTrabajoId] = useState(initial?.trabajoId || generateShortId());
  const [fechaEnsayo, setFechaEnsayo] = useState(initial?.fechaEnsayo || todayISO());
  const [tipoTablero, setTipoTablero] = useState(initial?.tipoTablero || '');
  const [equipoUtilizado, setEquipoUtilizado] = useState(initial?.equipoUtilizado || 'Multifunción');
  const [resistenciaPat, setResistenciaPat] = useState(initial?.resistenciaPat || '');
  const [continuidadMasas, setContinuidadMasas] = useState(initial?.continuidadMasas || '');
  const [tensionLN, setTensionLN] = useState(initial?.tensionLN || '');
  const [tensionLT, setTensionLT] = useState(initial?.tensionLT || '');
  const [alertaNeutroFlotante, setAlertaNeutroFlotante] = useState(
    initial?.alertaNeutroFlotante || 'No'
  );
  const [impedanciaLazo, setImpedanciaLazo] = useState(initial?.impedanciaLazo || '');
  const [corrienteId, setCorrienteId] = useState(initial?.corrienteId || '30 mA');
  const [tiempoDisparoId, setTiempoDisparoId] = useState(initial?.tiempoDisparoId || '');
  const [aislamiento, setAislamiento] = useState(initial?.aislamiento || '');
  const [problemaSeguridad, setProblemaSeguridad] = useState(initial?.problemaSeguridad || '');
  const [observacion, setObservacion] = useState(initial?.observacion || '');
  const [descripcionTrabajo, setDescripcionTrabajo] = useState(initial?.descripcionTrabajo || '');
  const [estado, setEstado] = useState(initial?.estado || 'EN CURSO');
  const [fotoEnsayo, setFotoEnsayo] = useState(initial?.fotoEnsayo || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      id: initial?.id || generateShortId(),
      clienteId,
      trabajoId: trabajoId.trim(),
      fechaEnsayo,
      tipoTablero: tipoTablero.trim(),
      equipoUtilizado: equipoUtilizado.trim(),
      resistenciaPat: resistenciaPat.trim(),
      continuidadMasas: continuidadMasas.trim(),
      tensionLN: tensionLN.trim(),
      tensionLT: tensionLT.trim(),
      alertaNeutroFlotante,
      impedanciaLazo: impedanciaLazo.trim(),
      corrienteId: corrienteId.trim(),
      tiempoDisparoId: tiempoDisparoId.trim(),
      aislamiento: aislamiento.trim(),
      problemaSeguridad: problemaSeguridad.trim(),
      observacion: observacion.trim(),
      descripcionTrabajo: descripcionTrabajo.trim(),
      estado,
      fotoEnsayo,
    });
  };

  return (
    <Modal
      title={initial?.id ? `Editar Medición #${initial.id.toUpperCase()}` : 'Nueva Medición · Res. SRT 900/15'}
      wide
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: 8 }}>
          <div>
            {initial?.id && onDelete && (
              <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => onDelete(initial.id)}>
                <Trash2 size={14} />
                <span>Eliminar</span>
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" form="medicion-form" className="btn btn-primary">
              Guardar Medición
            </button>
          </div>
        </div>
      }
    >
      <form id="medicion-form" onSubmit={handleSubmit} className="form-grid">
        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Cliente (opcional)</label>
            <select className="select" value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
              <option value="">-- Sin cliente asociado --</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.id} · {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>ID Trabajo</label>
            <input className="input mono" value={trabajoId} onChange={(e) => setTrabajoId(e.target.value)} />
          </div>
          <div className="field">
            <label>Fecha de ensayo</label>
            <input type="date" className="input" value={fechaEnsayo} onChange={(e) => setFechaEnsayo(e.target.value)} />
          </div>
          <div className="field">
            <label>Estado</label>
            <select className="select" value={estado} onChange={(e) => setEstado(e.target.value)}>
              {['EN CURSO', 'APROBADO', 'OBSERVADO', 'FINALIZADO'].map((es) => (
                <option key={es} value={es}>
                  {es}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Tipo de tablero y protección</label>
            <input
              className="input"
              placeholder="Ej: Circuito de motores / Tablero Seccional"
              value={tipoTablero}
              onChange={(e) => setTipoTablero(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Equipo utilizado</label>
            <input
              className="input"
              placeholder="Ej: Multifunción / Telurímetro"
              value={equipoUtilizado}
              onChange={(e) => setEquipoUtilizado(e.target.value)}
            />
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Resistencia PAT (Ω)</label>
            <input
              className="input mono"
              placeholder="Ej: 4.2 Ohm"
              value={resistenciaPat}
              onChange={(e) => setResistenciaPat(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Continuidad de masas / PE</label>
            <input
              className="input"
              placeholder="Ej: Verifica (< 1 Ohm)"
              value={continuidadMasas}
              onChange={(e) => setContinuidadMasas(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Tensión línea-neutro (V)</label>
            <input
              className="input mono"
              placeholder="Ej: 224 V"
              value={tensionLN}
              onChange={(e) => setTensionLN(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Tensión línea-tierra (V)</label>
            <input
              className="input mono"
              placeholder="Ej: 222 V"
              value={tensionLT}
              onChange={(e) => setTensionLT(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Alerta neutro flotante</label>
            <select
              className="select"
              value={alertaNeutroFlotante}
              onChange={(e) => setAlertaNeutroFlotante(e.target.value)}
            >
              <option value="No">No</option>
              <option value="Sí">Sí (Alerta)</option>
            </select>
          </div>
          <div className="field">
            <label>Impedancia de lazo (Ω)</label>
            <input
              className="input mono"
              placeholder="Ej: 1.4 Ohm"
              value={impedanciaLazo}
              onChange={(e) => setImpedanciaLazo(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Prueba ID (IΔn / Tiempo disparo)</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input mono"
                placeholder="30 mA"
                value={corrienteId}
                onChange={(e) => setCorrienteId(e.target.value)}
              />
              <input
                className="input mono"
                placeholder="18 ms"
                value={tiempoDisparoId}
                onChange={(e) => setTiempoDisparoId(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label>Aislación (MΩ)</label>
            <input
              className="input mono"
              placeholder="Ej: > 200 MOhm"
              value={aislamiento}
              onChange={(e) => setAislamiento(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label>Problema de seguridad Res. 900/15</label>
          <input
            className="input"
            placeholder="Ej: Sin puesta a tierra / Disyuntor no dispara en tiempo"
            value={problemaSeguridad}
            onChange={(e) => setProblemaSeguridad(e.target.value)}
          />
        </div>

        <div className="field">
          <label>Descripción del trabajo</label>
          <input
            className="input"
            placeholder="Detalle del circuito o tablero ensayado"
            value={descripcionTrabajo}
            onChange={(e) => setDescripcionTrabajo(e.target.value)}
          />
        </div>

        <div className="field">
          <label>Observación</label>
          <textarea
            className="textarea"
            rows={2}
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
          />
        </div>

        <div className="photo-grid">
          <PhotoUploader label="Foto de ensayo / instrumento" value={fotoEnsayo} onChange={setFotoEnsayo} />
        </div>
      </form>
    </Modal>
  );
}

export function MedicionesModule({
  data,
  onNewMedicion,
  onEditMedicion,
  onNewCertificado,
  onEditCertificado,
  onPreviewCertificado,
  onDeleteCertificado,
  onOpenWhatsApp,
  onOpenClient,
}) {
  const clientMap = useClientMap(data.clientes);
  const certificados = useMemo(() => data.certificados || [], [data.certificados]);
  const [subTab, setSubTab] = useState('certificados'); // 'certificados' | 'ensayos'
  const [tipoFilter, setTipoFilter] = useState('TODOS');
  const [query, setQuery] = useState('');

  const filteredCerts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...certificados]
      .sort((a, b) => String(b.fechaEmision || '').localeCompare(String(a.fechaEmision || '')))
      .filter((c) => {
        if (tipoFilter !== 'TODOS' && c.tipoCertificado !== tipoFilter) return false;
        if (!q) return true;
        const cl = clientMap[c.clienteId]?.nombre?.toLowerCase() || '';
        return (
          cl.includes(q) ||
          (c.numeroVisible || '').toLowerCase().includes(q) ||
          (c.razonSocialObra || '').toLowerCase().includes(q) ||
          (c.tituloDocumento || '').toLowerCase().includes(q) ||
          (c.normativaAplicable || '').toLowerCase().includes(q) ||
          (c.organismoDestino || '').toLowerCase().includes(q)
        );
      });
  }, [certificados, clientMap, tipoFilter, query]);

  const filteredMediciones = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.mediciones]
      .sort((a, b) => String(b.fechaEnsayo || '').localeCompare(String(a.fechaEnsayo || '')))
      .filter((m) => {
        if (!q) return true;
        const cl = clientMap[m.clienteId]?.nombre?.toLowerCase() || '';
        return (
          cl.includes(q) ||
          (m.tipoTablero || '').toLowerCase().includes(q) ||
          (m.observacion || '').toLowerCase().includes(q) ||
          (m.descripcionTrabajo || '').toLowerCase().includes(q)
        );
      });
  }, [data.mediciones, clientMap, query]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Mediciones, Certificados y Resoluciones</h1>
          <p className="page-subtitle">
            Protocolos Res. SRT 900/15, habilitaciones AEA 770/771, conformidad AEA 90364, resoluciones libres en PDF y ensayos de campo.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNewCertificado?.()}
          >
            <FileCheck2 size={16} />
            <span>Nuevo Certificado / Resolución</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={onNewMedicion}>
            <Plus size={16} />
            <span>Nuevo Ensayo</span>
          </button>
        </div>
      </div>

      {/* Mode switcher */}
      <div className="chip-row" style={{ marginBottom: 12 }}>
        <button
          type="button"
          className={`chip ${subTab === 'certificados' ? 'active' : ''}`}
          onClick={() => setSubTab('certificados')}
        >
          Certificados y Resoluciones ({certificados.length})
        </button>
        <button
          type="button"
          className={`chip ${subTab === 'ensayos' ? 'active' : ''}`}
          onClick={() => setSubTab('ensayos')}
        >
          Ensayos de Campo ({data.mediciones.length})
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            className="search-input"
            placeholder={
              subTab === 'certificados'
                ? 'Buscar certificado por N°, cliente, norma o destino...'
                : 'Buscar ensayo por cliente, tablero u observación...'
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {subTab === 'certificados' ? (
        <>
          <div className="chip-row" style={{ marginBottom: 14 }}>
            <button
              type="button"
              className={`chip ${tipoFilter === 'TODOS' ? 'active' : ''}`}
              onClick={() => setTipoFilter('TODOS')}
            >
              Todos
            </button>
            {CERTIFICATE_TEMPLATE_LIST.map((tpl) => (
              <button
                key={tpl.key}
                type="button"
                className={`chip ${tipoFilter === tpl.key ? 'active' : ''}`}
                onClick={() => setTipoFilter(tpl.key)}
              >
                {tpl.shortLabel}
              </button>
            ))}
          </div>

          {filteredCerts.length === 0 ? (
            <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 15 }}>
                <FileCheck2 size={20} style={{ color: 'var(--primary)' }} />
                <span>Crear certificado de habilitación o resolución en PDF</span>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                Elegí una plantilla lista para completar con los datos del inmueble, mediciones y tu firma y matrícula profesional:
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                {CERTIFICATE_TEMPLATE_LIST.map((tpl) => (
                  <button
                    key={tpl.key}
                    type="button"
                    className="module-tile"
                    style={{ textAlign: 'left', padding: 12 }}
                    onClick={() => onNewCertificado?.({ tipoCertificado: tpl.key })}
                  >
                    <div style={{ fontWeight: 800, fontSize: 13.5, color: 'var(--primary)' }}>
                      + {tpl.shortLabel}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      {tpl.label}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="record-list">
              {filteredCerts.map((cert) => (
                <CertificateCard
                  key={cert.id}
                  cert={cert}
                  client={cert.clienteId ? clientMap[cert.clienteId] : null}
                  companyName={data.configEmpresa.nombreEmpresa}
                  onPreview={(c) => onPreviewCertificado?.(c)}
                  onEdit={(c) => onEditCertificado?.(c)}
                  onDelete={(c) => onDeleteCertificado?.(c)}
                  onOpenWhatsApp={onOpenWhatsApp}
                  onOpenClient={onOpenClient}
                />
              ))}
            </div>
          )}
        </>
      ) : filteredMediciones.length === 0 ? (
        <div className="empty-state">
          <Gauge size={26} style={{ marginBottom: 6 }} />
          <div>No hay ensayos de campo cargados.</div>
        </div>
      ) : (
        <div className="record-list">
          {filteredMediciones.map((m) => {
            const client = m.clienteId ? clientMap[m.clienteId] : null;
            return (
              <div key={m.id} className="record-card">
                <div className="record-row-top">
                  <div className="record-main">
                    <div className="record-title">
                      <span className="mono" style={{ color: 'var(--primary)' }}>
                        #{m.id.toUpperCase()}
                      </span>{' '}
                      · {m.tipoTablero || 'Ensayo eléctrico'}
                    </div>
                    <div className="record-meta">
                      <span>Ensayo: {formatDateAR(m.fechaEnsayo)}</span>
                      {m.equipoUtilizado && <span>· Equipo: {m.equipoUtilizado}</span>}
                      {m.trabajoId && <span className="mono">· Trabajo #{m.trabajoId}</span>}
                      {client && (
                        <button
                          type="button"
                          style={{ border: 'none', background: 'transparent', padding: 0, textDecoration: 'underline', fontWeight: 700 }}
                          onClick={() => onOpenClient(client)}
                        >
                          · {client.nombre}
                        </button>
                      )}
                    </div>
                  </div>
                  <StatusBadge estado={m.estado} />
                </div>

                <div className="financial-strip" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))' }}>
                  <div>
                    <span className="lbl">Resistencia PAT</span>
                    <span className="val mono">{m.resistenciaPat || '—'}</span>
                  </div>
                  <div>
                    <span className="lbl">Tensión L-N / L-T</span>
                    <span className="val mono">{m.tensionLN || '—'} / {m.tensionLT || '—'}</span>
                  </div>
                  <div>
                    <span className="lbl">Impedancia lazo</span>
                    <span className="val mono">{m.impedanciaLazo || '—'}</span>
                  </div>
                  <div>
                    <span className="lbl">Disparo ID / Neutro</span>
                    <span className="val" style={{ color: m.alertaNeutroFlotante === 'Sí' ? 'var(--danger)' : 'var(--text)' }}>
                      {m.tiempoDisparoId || '—'} · Flotante: {m.alertaNeutroFlotante || 'No'}
                    </span>
                  </div>
                </div>

                {(m.problemaSeguridad || m.observacion) && (
                  <div style={{ fontSize: 13, color: 'var(--text-2)' }}>
                    {m.problemaSeguridad && (
                      <div style={{ color: 'var(--danger)', fontWeight: 600 }}>
                        Res. 900/15: {m.problemaSeguridad}
                      </div>
                    )}
                    {m.observacion && <div>Obs.: {m.observacion}</div>}
                  </div>
                )}

                {m.fotoEnsayo && (
                  <div className="photo-grid">
                    <div className="photo-box">
                      <img src={m.fotoEnsayo} alt="Foto de ensayo" />
                    </div>
                  </div>
                )}

                <div className="record-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-xs"
                    onClick={() => onNewCertificado?.(null, m)}
                  >
                    <FileCheck2 size={13} />
                    <span>Emitir Certificado PDF</span>
                  </button>
                  <button type="button" className="btn btn-secondary btn-xs" onClick={() => onEditMedicion(m)}>
                    <Edit3 size={13} />
                    <span>Editar</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ==================== REFRIGERACIÓN ==================== */
export function RefrigeracionFormModal({ initial, clientes, onSave, onDelete, onClose }) {
  const [clienteId, setClienteId] = useState(initial?.clienteId || (clientes[0]?.id ?? ''));
  const [fecha, setFecha] = useState(initial?.fecha || todayISO());
  const [fechaInstalacion, setFechaInstalacion] = useState(initial?.fechaInstalacion || todayISO());
  const [ultimoMantenimiento, setUltimoMantenimiento] = useState(
    initial?.ultimoMantenimiento || todayISO()
  );
  const [proximoMantenimiento, setProximoMantenimiento] = useState(
    initial?.proximoMantenimiento || addMonthsISO(todayISO(), 6)
  );
  const [precioTotal, setPrecioTotal] = useState(Number(initial?.precioTotal || 0));
  const [montoCobrado, setMontoCobrado] = useState(Number(initial?.montoCobrado || 0));
  const [descripcion, setDescripcion] = useState(initial?.descripcion || '');
  const [estado, setEstado] = useState(initial?.estado || 'FINALIZADO');

  const saldo = Math.max(0, Number(precioTotal || 0) - Number(montoCobrado || 0));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!clienteId) return;
    const sameCycle = initial?.proximoMantenimiento === proximoMantenimiento;
    onSave({
      ...(initial || {}),
      id: initial?.id || generateShortId(),
      clienteId,
      fecha,
      fechaInstalacion,
      ultimoMantenimiento,
      proximoMantenimiento,
      ultimoAvisoFecha: sameCycle ? initial?.ultimoAvisoFecha || '' : '',
      avisoCicloParaFecha: sameCycle ? initial?.avisoCicloParaFecha || '' : '',
      avisoSilenciadoParaFecha: sameCycle ? initial?.avisoSilenciadoParaFecha || '' : '',
      precioTotal: Number(precioTotal || 0),
      montoCobrado: Number(montoCobrado || 0),
      descripcion: descripcion.trim(),
      estado,
    });
  };

  return (
    <Modal
      title={initial?.id ? 'Editar Tarea de Refrigeración' : 'Nueva Tarea · Refrigeración'}
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: 8 }}>
          <div>
            {initial?.id && onDelete && (
              <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => onDelete(initial.id)}>
                <Trash2 size={14} />
                <span>Eliminar</span>
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" form="refrig-form" className="btn btn-primary">
              Guardar
            </button>
          </div>
        </div>
      }
    >
      <form id="refrig-form" onSubmit={handleSubmit} className="form-grid">
        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Cliente *</label>
            <select className="select" required value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
              <option value="">-- Seleccionar --</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.id} · {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Estado</label>
            <select className="select" value={estado} onChange={(e) => setEstado(e.target.value)}>
              {ESTADOS_TAREA.map((es) => (
                <option key={es} value={es}>
                  {es}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Fecha de instalación</label>
            <input
              type="date"
              className="input"
              value={fechaInstalacion}
              onChange={(e) => setFechaInstalacion(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Último mantenimiento</label>
            <input
              type="date"
              className="input"
              value={ultimoMantenimiento}
              onChange={(e) => {
                setUltimoMantenimiento(e.target.value);
                setProximoMantenimiento(addMonthsISO(e.target.value, 6));
              }}
            />
          </div>
          <div className="field">
            <label>Próximo mantenimiento (auto +6 meses)</label>
            <input
              type="date"
              className="input"
              value={proximoMantenimiento}
              onChange={(e) => setProximoMantenimiento(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Fecha del trabajo</label>
            <input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
        </div>

        {initial?.ultimoAvisoFecha && (
          <div style={{ fontSize: 12.5, color: 'var(--wa)', fontWeight: 700 }}>
            Último aviso de mantenimiento enviado el {formatDateAR(initial.ultimoAvisoFecha)} (si cambias la fecha de próximo mantenimiento se reactiva el aviso para el nuevo ciclo).
          </div>
        )}

        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Precio Total ($)</label>
            <input
              type="number"
              min="0"
              className="input mono"
              value={precioTotal}
              onChange={(e) => setPrecioTotal(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Monto Cobrado ($)</label>
            <input
              type="number"
              min="0"
              className="input mono"
              value={montoCobrado}
              onChange={(e) => setMontoCobrado(e.target.value)}
            />
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: saldo > 0 ? 'var(--danger)' : 'var(--wa)' }}>
            Saldo Pendiente: <span className="mono">{formatARS(saldo)}</span>
          </div>
          {(saldo > 0 || Number(precioTotal || 0) > 0) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {saldo > 0 && (
                <button
                  type="button"
                  className="btn btn-wa-soft btn-xs"
                  onClick={() => {
                    setMontoCobrado(Number(precioTotal || 0));
                    setEstado('FINALIZADO');
                  }}
                >
                  <CheckCircle2 size={13} />
                  <span>Marcar Pagado ($0)</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => {
                  setPrecioTotal(0);
                  setMontoCobrado(0);
                }}
              >
                <span>Dejar en $0</span>
              </button>
            </div>
          )}
        </div>

        <div className="field">
          <label>Descripción del trabajo / equipo</label>
          <textarea
            className="textarea"
            rows={2}
            placeholder="Ej: Split inverter 3500F living - limpieza e instalación"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}

export function RefrigeracionModule({
  data,
  onNew,
  onEdit,
  onDelete,
  onMarkPaid,
  onUpdateRecord,
  onSaveConfig,
  onOpenWhatsApp,
  onOpenClient,
  onNotify,
}) {
  const clientMap = useClientMap(data.clientes);
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState('TODOS'); // 'TODOS' | 'POR_AVISAR' | 'AVISADOS' | 'VENCIDOS'
  const [showConfig, setShowConfig] = useState(false);

  const diasAnticipacion = Number(data.configEmpresa?.diasAnticipacionMantenimiento ?? 7);
  const autoOnOpen = data.configEmpresa?.recordatorioAutoRefrigeracion !== false;
  const templateValue =
    data.configEmpresa?.plantillaMensajeRefrigeracion || DEFAULT_MAINTENANCE_TEMPLATE;

  const [draftDays, setDraftDays] = useState(String(diasAnticipacion));
  const [draftAuto, setDraftAuto] = useState(autoOnOpen);
  const [draftTemplate, setDraftTemplate] = useState(templateValue);
  const [notifPermission, setNotifPermission] = useState(getNotificationPermissionState);

  const queue = useMemo(
    () => getMaintenanceQueue(data.refrigeracion, clientMap, diasAnticipacion),
    [data.refrigeracion, clientMap, diasAnticipacion]
  );

  const urgentCount = useMemo(
    () => queue.evaluated.filter((e) => e.status.isOverdue || e.status.isToday).length,
    [queue.evaluated]
  );
  const avisadosCount = useMemo(
    () => queue.evaluated.filter((e) => e.status.alreadyNotifiedForCycle).length,
    [queue.evaluated]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...queue.evaluated]
      .sort((a, b) => {
        if (filterMode === 'POR_AVISAR') {
          return (a.status.daysLeft ?? 9999) - (b.status.daysLeft ?? 9999);
        }
        return String(b.record.fecha || '').localeCompare(String(a.record.fecha || ''));
      })
      .filter(({ record: r, client, status }) => {
        if (filterMode === 'POR_AVISAR' && !status.needsAction) return false;
        if (filterMode === 'AVISADOS' && !status.alreadyNotifiedForCycle) return false;
        if (filterMode === 'VENCIDOS' && !status.isOverdue && !status.isToday) return false;
        if (!q) return true;
        const cl = client?.nombre?.toLowerCase() || '';
        return cl.includes(q) || (r.descripcion || '').toLowerCase().includes(q);
      });
  }, [queue.evaluated, filterMode, query]);

  const markAsNotified = (record) => {
    const today = todayISO();
    onUpdateRecord?.({
      ...record,
      ultimoAvisoFecha: today,
      avisoCicloParaFecha: record.proximoMantenimiento || today,
      avisoSilenciadoParaFecha: '',
    });
  };

  const handleOneTapSendWhatsApp = (record, client) => {
    const url = buildDirectMaintenanceWhatsAppUrl(record, client, data.configEmpresa);
    if (!url) {
      onNotify?.('Este cliente no tiene teléfono cargado');
      return;
    }
    markAsNotified(record);
    window.open(url, '_blank', 'noopener,noreferrer');
    onNotify?.(`WhatsApp abierto y aviso registrado para ${client.nombre}`);
  };

  const handleRenewCycle = (record) => {
    const today = todayISO();
    const nextDate = addMonthsISO(today, 6);
    onUpdateRecord?.({
      ...record,
      ultimoMantenimiento: today,
      proximoMantenimiento: nextDate,
      ultimoAvisoFecha: '',
      avisoCicloParaFecha: '',
      avisoSilenciadoParaFecha: '',
    });
    onNotify?.(`Mantenimiento renovado hasta ${formatDateAR(nextDate)}`);
  };

  const handleSnoozeCycle = (record) => {
    onUpdateRecord?.({
      ...record,
      avisoSilenciadoParaFecha: record.proximoMantenimiento || todayISO(),
    });
    onNotify?.('Aviso omitido para este ciclo');
  };

  const handleEnablePhoneAlerts = async () => {
    const res = await requestMaintenanceNotificationsPermission();
    setNotifPermission(res);
    if (res === 'granted') {
      if (queue.dueToNotify.length > 0) {
        await dispatchDailyMaintenanceNotification(queue.dueToNotify, data.configEmpresa, {
          force: true,
        });
      }
      onNotify?.('Notificaciones activadas en este dispositivo');
    } else if (res === 'denied') {
      onNotify?.('Permiso bloqueado en el navegador (puedes habilitarlo en Configuración del sitio)');
    } else {
      onNotify?.('Este navegador no admite notificaciones locales');
    }
  };

  const handleSaveReminderConfig = (e) => {
    e.preventDefault();
    const parsedDays = Math.max(0, Math.min(90, Number(draftDays || 0)));
    onSaveConfig?.({
      ...data.configEmpresa,
      diasAnticipacionMantenimiento: parsedDays,
      recordatorioAutoRefrigeracion: Boolean(draftAuto),
      plantillaMensajeRefrigeracion: draftTemplate.trim() || DEFAULT_MAINTENANCE_TEMPLATE,
    });
    setShowConfig(false);
    onNotify?.('Configuración de avisos de mantenimiento guardada');
  };

  const nextToNotify = queue.dueToNotify[0] || null;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Refrigeración</h1>
          <p className="page-subtitle">
            Instalaciones, programación de mantenimiento y recordatorios automáticos por WhatsApp según fecha.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onNew}>
          <Plus size={16} />
          <span>Nueva Tarea</span>
        </button>
      </div>

      {/* Centro de Avisos Automáticos */}
      <div
        className="card card-pad"
        style={{
          marginBottom: 14,
          background: queue.totalPendingCount > 0 ? 'var(--amber-soft)' : 'var(--primary-soft)',
          borderColor: queue.totalPendingCount > 0 ? 'hsl(38, 70%, 78%)' : 'hsl(215, 65%, 84%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {queue.totalPendingCount > 0 ? (
              <BellRing size={19} style={{ color: 'var(--amber)', flexShrink: 0 }} />
            ) : (
              <Bell size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
            )}
            <div>
              <div style={{ fontWeight: 800, fontSize: 14, color: 'var(--text)' }}>
                {queue.totalPendingCount > 0
                  ? `${queue.totalPendingCount} mantenimiento(s) para avisar ahora`
                  : 'Mantenimientos al día · Sin avisos pendientes'}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
                Revisión automática al abrir la app · Anticipación: <strong>{diasAnticipacion === 0 ? 'Mismo día' : `${diasAnticipacion} días antes`}</strong>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={handleEnablePhoneAlerts}
            >
              <Bell size={13} />
              <span>
                {notifPermission === 'granted'
                  ? 'Notificaciones activas'
                  : notifPermission === 'denied'
                    ? 'Notif. bloqueadas'
                    : 'Activar alertas en celular'}
              </span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => setShowConfig((v) => !v)}
            >
              <Settings size={13} />
              <span>{showConfig ? 'Cerrar config.' : 'Configurar avisos'}</span>
            </button>
          </div>
        </div>

        {nextToNotify && (
          <div
            className="card card-pad"
            style={{
              background: 'var(--surface)',
              padding: 10,
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
                Siguiente aviso en cola ({queue.dueToNotify.length} con teléfono):
              </div>
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 2 }}>
                <strong style={{ fontSize: 14 }}>{nextToNotify.client.nombre}</strong>
                <span className={`badge badge-${nextToNotify.status.tone}`}>
                  {nextToNotify.status.label}
                </span>
                <span style={{ fontSize: 12.5, color: 'var(--text-2)' }}>
                  Fecha prog.: {formatDateAR(nextToNotify.record.proximoMantenimiento)}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button
                type="button"
                className="btn btn-wa btn-sm"
                onClick={() => handleOneTapSendWhatsApp(nextToNotify.record, nextToNotify.client)}
              >
                <Send size={14} />
                <span>Enviar WhatsApp ahora</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() =>
                  onOpenWhatsApp(
                    nextToNotify.client,
                    renderMaintenanceMessage(
                      templateValue,
                      nextToNotify.record,
                      nextToNotify.client,
                      data.configEmpresa
                    ),
                    () => markAsNotified(nextToNotify.record)
                  )
                }
              >
                <MessageCircle size={13} />
                <span>Editar antes</span>
              </button>
            </div>
          </div>
        )}

        {queue.dueWithoutPhone.length > 0 && (
          <div style={{ fontSize: 12, color: 'var(--danger)', fontWeight: 600 }}>
            {queue.dueWithoutPhone.length} cliente(s) en fecha de aviso no tienen teléfono cargado: agregalo en Clientes para habilitar WhatsApp.
          </div>
        )}

        {showConfig && (
          <form
            onSubmit={handleSaveReminderConfig}
            className="card card-pad"
            style={{ background: 'var(--surface)', display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <div style={{ fontSize: 13, fontWeight: 800 }}>
              Configuración de avisos automáticos de mantenimiento
            </div>
            <div className="form-grid form-grid-2">
              <div className="field">
                <label>Avisar con anticipación (días antes)</label>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    className="input mono"
                    style={{ width: 90 }}
                    value={draftDays}
                    onChange={(e) => setDraftDays(e.target.value)}
                  />
                  {[0, 3, 7, 15, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`chip ${Number(draftDays) === d ? 'active' : ''}`}
                      onClick={() => setDraftDays(String(d))}
                    >
                      {d === 0 ? 'Mismo día' : `${d} d`}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field" style={{ justifyContent: 'center' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginTop: 14 }}>
                  <input
                    type="checkbox"
                    checked={draftAuto}
                    onChange={(e) => setDraftAuto(e.target.checked)}
                  />
                  <span>Mostrar recordatorio automático al abrir la app</span>
                </label>
              </div>
            </div>
            <div className="field">
              <label>
                Plantilla automática de WhatsApp (variables: {'{cliente}'}, {'{equipo}'}, {'{fecha}'}, {'{empresa}'})
              </label>
              <textarea
                className="textarea"
                rows={3}
                value={draftTemplate}
                onChange={(e) => setDraftTemplate(e.target.value)}
              />
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              Nota técnica: Por políticas de WhatsApp y del navegador, una app offline sin servidor externo abre el mensaje ya armado en WhatsApp en 1 toque para que confirmes el envío, y registra automáticamente la fecha del aviso.
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => setDraftTemplate(DEFAULT_MAINTENANCE_TEMPLATE)}
              >
                Restaurar texto por defecto
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                Guardar configuración de avisos
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            className="search-input"
            placeholder="Buscar por cliente o equipo..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="chip-row" style={{ marginBottom: 14 }}>
        {[
          { key: 'TODOS', label: `Todos (${data.refrigeracion.length})` },
          { key: 'POR_AVISAR', label: `Por avisar (${queue.totalPendingCount})` },
          { key: 'VENCIDOS', label: `Vencidos / Hoy (${urgentCount})` },
          { key: 'AVISADOS', label: `Avisados (${avisadosCount})` },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            className={`chip ${filterMode === f.key ? 'active' : ''}`}
            onClick={() => setFilterMode(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          No hay registros de refrigeración en este filtro.
        </div>
      ) : (
        <div className="record-list">
          {filtered.map(({ record: r, client, status }) => {
            const saldo = Math.max(0, Number(r.precioTotal || 0) - Number(r.montoCobrado || 0));
            const maintMsg = renderMaintenanceMessage(templateValue, r, client, data.configEmpresa);

            return (
              <div key={r.id} className="record-card">
                <div className="record-row-top">
                  <div className="record-main">
                    <div className="record-title" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <button
                        type="button"
                        style={{ border: 'none', background: 'transparent', padding: 0, fontWeight: 800, textDecoration: client ? 'underline' : 'none' }}
                        onClick={() => client && onOpenClient(client)}
                      >
                        {client?.nombre || `Cliente #${r.clienteId}`}
                      </button>
                      {status.statusKey !== 'NONE' && (
                        <span className={`badge badge-${status.tone}`}>
                          {status.label}
                        </span>
                      )}
                    </div>
                    <div className="record-meta">
                      <span>Instalación: {formatDateAR(r.fechaInstalacion)}</span>
                      <span>· Último mant.: {formatDateAR(r.ultimoMantenimiento)}</span>
                      <span>· Próx. mant.: <strong>{formatDateAR(r.proximoMantenimiento)}</strong></span>
                    </div>
                    {r.descripcion && (
                      <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-2)' }}>
                        {r.descripcion}
                      </p>
                    )}
                  </div>
                  <StatusBadge estado={r.estado} />
                </div>

                <div className="financial-strip">
                  <div>
                    <span className="lbl">Precio Total</span>
                    <span className="val">{formatARS(r.precioTotal)}</span>
                  </div>
                  <div>
                    <span className="lbl">Cobrado</span>
                    <span className="val" style={{ color: 'var(--wa)' }}>{formatARS(r.montoCobrado)}</span>
                  </div>
                  <div>
                    <span className="lbl">Saldo Pendiente</span>
                    <span className="val" style={{ color: saldo > 0 ? 'var(--danger)' : 'var(--wa)' }}>
                      {formatARS(saldo)}
                    </span>
                  </div>
                </div>

                <div className="record-actions">
                  {client?.telefono && (
                    <button
                      type="button"
                      className={`btn ${status.needsAction ? 'btn-wa' : 'btn-wa-soft'} btn-xs`}
                      onClick={() => handleOneTapSendWhatsApp(r, client)}
                    >
                      <Send size={13} />
                      <span>{status.alreadyNotifiedForCycle ? 'Reenviar aviso' : 'Enviar aviso (1 toque)'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={() => handleRenewCycle(r)}
                    title="Registrar mantenimiento realizado hoy y reprogramar +6 meses"
                  >
                    <RefreshCw size={13} />
                    <span>Renovar +6m</span>
                  </button>
                  {status.needsAction && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() => handleSnoozeCycle(r)}
                    >
                      <span>Omitir ciclo</span>
                    </button>
                  )}
                  {saldo > 0 && onMarkPaid && (
                    <button
                      type="button"
                      className="btn btn-wa-soft btn-xs"
                      onClick={() => onMarkPaid(r)}
                    >
                      <CheckCircle2 size={13} />
                      <span>Pagado ($0)</span>
                    </button>
                  )}
                  <button type="button" className="btn btn-secondary btn-xs" onClick={() => onEdit(r)}>
                    <Edit3 size={13} />
                    <span>Editar</span>
                  </button>
                  {client && (
                    <ContactButtons
                      client={client}
                      compact
                      onOpenWhatsApp={(cl) =>
                        onOpenWhatsApp(cl, maintMsg, () => markAsNotified(r))
                      }
                    />
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-xs"
                      onClick={() => onDelete(r)}
                    >
                      <Trash2 size={13} />
                      <span>Eliminar</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ==================== ELECTRICIDAD ==================== */
export function ElectricidadFormModal({ initial, clientes, onSave, onDelete, onClose }) {
  const [clienteId, setClienteId] = useState(initial?.clienteId || (clientes[0]?.id ?? ''));
  const [fechaInicio, setFechaInicio] = useState(initial?.fechaInicio || todayISO());
  const [fecha, setFecha] = useState(initial?.fecha || todayISO());
  const [rubro, setRubro] = useState(initial?.rubro || 'Reparación eléctrica');
  const [plazoFinalizacion, setPlazoFinalizacion] = useState(initial?.plazoFinalizacion || 'En el día');
  const [materiales, setMateriales] = useState(initial?.materiales || '');
  const [precioTotal, setPrecioTotal] = useState(Number(initial?.precioTotal || 0));
  const [montoCobrado, setMontoCobrado] = useState(Number(initial?.montoCobrado || 0));
  const [descripcion, setDescripcion] = useState(initial?.descripcion || '');
  const [estado, setEstado] = useState(initial?.estado || 'PENDIENTE');

  const saldo = Math.max(0, Number(precioTotal || 0) - Number(montoCobrado || 0));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!clienteId) return;
    onSave({
      id: initial?.id || generateShortId(),
      clienteId,
      fecha,
      fechaInicio,
      rubro,
      plazoFinalizacion: plazoFinalizacion.trim(),
      materiales: materiales.trim(),
      precioTotal: Number(precioTotal || 0),
      montoCobrado: Number(montoCobrado || 0),
      descripcion: descripcion.trim(),
      estado,
    });
  };

  return (
    <Modal
      title={initial?.id ? 'Editar Obra / Tarea Eléctrica' : 'Nueva Tarea · Electricidad'}
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: 8 }}>
          <div>
            {initial?.id && onDelete && (
              <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => onDelete(initial.id)}>
                <Trash2 size={14} />
                <span>Eliminar</span>
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" form="elec-form" className="btn btn-primary">
              Guardar
            </button>
          </div>
        </div>
      }
    >
      <form id="elec-form" onSubmit={handleSubmit} className="form-grid">
        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Cliente *</label>
            <select className="select" required value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
              <option value="">-- Seleccionar --</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.id} · {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Rubro eléctrico</label>
            <select className="select" value={rubro} onChange={(e) => setRubro(e.target.value)}>
              {RUBROS_ELEC.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Fecha de inicio</label>
            <input type="date" className="input" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
          </div>
          <div className="field">
            <label>Plazo de finalización</label>
            <input
              className="input"
              placeholder="Ej: En el día / 14 días / A confirmar"
              value={plazoFinalizacion}
              onChange={(e) => setPlazoFinalizacion(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Fecha registro</label>
            <input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <div className="field">
            <label>Estado</label>
            <select className="select" value={estado} onChange={(e) => setEstado(e.target.value)}>
              {ESTADOS_TAREA.map((es) => (
                <option key={es} value={es}>
                  {es}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label>Materiales</label>
          <input
            className="input"
            placeholder="Detalle de materiales o tableros utilizados"
            value={materiales}
            onChange={(e) => setMateriales(e.target.value)}
          />
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Precio Total ($)</label>
            <input
              type="number"
              min="0"
              className="input mono"
              value={precioTotal}
              onChange={(e) => setPrecioTotal(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Monto Cobrado ($)</label>
            <input
              type="number"
              min="0"
              className="input mono"
              value={montoCobrado}
              onChange={(e) => setMontoCobrado(e.target.value)}
            />
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: saldo > 0 ? 'var(--danger)' : 'var(--wa)' }}>
            Saldo Pendiente: <span className="mono">{formatARS(saldo)}</span>
          </div>
          {(saldo > 0 || Number(precioTotal || 0) > 0) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {saldo > 0 && (
                <button
                  type="button"
                  className="btn btn-wa-soft btn-xs"
                  onClick={() => {
                    setMontoCobrado(Number(precioTotal || 0));
                    setEstado('FINALIZADO');
                  }}
                >
                  <CheckCircle2 size={13} />
                  <span>Marcar Pagado ($0)</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => {
                  setPrecioTotal(0);
                  setMontoCobrado(0);
                }}
              >
                <span>Dejar en $0</span>
              </button>
            </div>
          )}
        </div>

        <div className="field">
          <label>Descripción del trabajo</label>
          <textarea
            className="textarea"
            rows={3}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}

export function ElectricidadModule({ data, onNew, onEdit, onDelete, onMarkPaid, onOpenWhatsApp, onOpenClient }) {
  const clientMap = useClientMap(data.clientes);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.electricidad]
      .sort((a, b) => String(b.fechaInicio || b.fecha || '').localeCompare(String(a.fechaInicio || a.fecha || '')))
      .filter((r) => {
        if (!q) return true;
        const cl = clientMap[r.clienteId]?.nombre?.toLowerCase() || '';
        return (
          cl.includes(q) ||
          (r.rubro || '').toLowerCase().includes(q) ||
          (r.descripcion || '').toLowerCase().includes(q)
        );
      });
  }, [data.electricidad, clientMap, query]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Electricidad</h1>
          <p className="page-subtitle">
            Relevamientos, reparaciones, certificados habilitantes AEA 770 y obras eléctricas.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onNew}>
          <Plus size={16} />
          <span>Nueva Obra / Tarea</span>
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            className="search-input"
            placeholder="Buscar por cliente, rubro o descripción..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="record-list">
        {filtered.map((r) => {
          const client = clientMap[r.clienteId];
          const saldo = Math.max(0, Number(r.precioTotal || 0) - Number(r.montoCobrado || 0));
          return (
            <div key={r.id} className="record-card">
              <div className="record-row-top">
                <div className="record-main">
                  <div className="record-title" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <button
                      type="button"
                      style={{ border: 'none', background: 'transparent', padding: 0, fontWeight: 800, textDecoration: client ? 'underline' : 'none' }}
                      onClick={() => client && onOpenClient(client)}
                    >
                      {client?.nombre || `Cliente #${r.clienteId}`}
                    </button>
                    <span className="badge badge-info">{r.rubro}</span>
                  </div>
                  <div className="record-meta">
                    <span>Inicio: {formatDateAR(r.fechaInicio)}</span>
                    {r.plazoFinalizacion && <span>· Plazo: {r.plazoFinalizacion}</span>}
                  </div>
                  {r.descripcion && (
                    <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-2)' }}>
                      {r.descripcion}
                    </p>
                  )}
                </div>
                <StatusBadge estado={r.estado} />
              </div>

              <div className="financial-strip">
                <div>
                  <span className="lbl">Precio Total</span>
                  <span className="val">{formatARS(r.precioTotal)}</span>
                </div>
                <div>
                  <span className="lbl">Cobrado</span>
                  <span className="val" style={{ color: 'var(--wa)' }}>{formatARS(r.montoCobrado)}</span>
                </div>
                <div>
                  <span className="lbl">Saldo Pendiente</span>
                  <span className="val" style={{ color: saldo > 0 ? 'var(--danger)' : 'var(--wa)' }}>
                    {formatARS(saldo)}
                  </span>
                </div>
              </div>

              <div className="record-actions">
                {saldo > 0 && onMarkPaid && (
                  <button
                    type="button"
                    className="btn btn-wa-soft btn-xs"
                    onClick={() => onMarkPaid(r)}
                  >
                    <CheckCircle2 size={13} />
                    <span>Pagado ($0)</span>
                  </button>
                )}
                <button type="button" className="btn btn-secondary btn-xs" onClick={() => onEdit(r)}>
                  <Edit3 size={13} />
                  <span>Editar</span>
                </button>
                {client && (
                  <ContactButtons
                    client={client}
                    compact
                    onOpenWhatsApp={(cl) => onOpenWhatsApp(cl)}
                  />
                )}
                {onDelete && (
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-xs"
                    onClick={() => onDelete(r)}
                  >
                    <Trash2 size={13} />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== SEGURIDAD (CAMARAS / DVR / ACCESOS) ==================== */
export function SeguridadFormModal({ initial, clientes, onSave, onDelete, onClose }) {
  const [clienteId, setClienteId] = useState(initial?.clienteId || (clientes[0]?.id ?? ''));
  const [fecha, setFecha] = useState(initial?.fecha || todayISO());
  const [appCamaras, setAppCamaras] = useState(initial?.appCamaras || 'EZVIZ');
  const [usuarioCamara, setUsuarioCamara] = useState(initial?.usuarioCamara || '');
  const [claveCamara, setClaveCamara] = useState(initial?.claveCamara || '');
  const [precioTotal, setPrecioTotal] = useState(Number(initial?.precioTotal || 0));
  const [montoCobrado, setMontoCobrado] = useState(Number(initial?.montoCobrado || 0));
  const [descripcion, setDescripcion] = useState(initial?.descripcion || '');
  const [estado, setEstado] = useState(initial?.estado || 'FINALIZADO');

  const saldo = Math.max(0, Number(precioTotal || 0) - Number(montoCobrado || 0));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!clienteId) return;
    onSave({
      id: initial?.id || generateShortId(),
      clienteId,
      fecha,
      appCamaras: appCamaras.trim(),
      usuarioCamara: usuarioCamara.trim(),
      claveCamara: claveCamara.trim(),
      precioTotal: Number(precioTotal || 0),
      montoCobrado: Number(montoCobrado || 0),
      descripcion: descripcion.trim(),
      estado,
    });
  };

  return (
    <Modal
      title={initial?.id ? 'Editar Tarea de Seguridad' : 'Nueva Tarea · Seguridad y Cámaras'}
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: 8 }}>
          <div>
            {initial?.id && onDelete && (
              <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => onDelete(initial.id)}>
                <Trash2 size={14} />
                <span>Eliminar</span>
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" form="seg-form" className="btn btn-primary">
              Guardar
            </button>
          </div>
        </div>
      }
    >
      <form id="seg-form" onSubmit={handleSubmit} className="form-grid">
        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Cliente *</label>
            <select className="select" required value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
              <option value="">-- Seleccionar --</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.id} · {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Fecha</label>
            <input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <div className="field">
            <label>APP de cámaras</label>
            <select className="select" value={appCamaras} onChange={(e) => setAppCamaras(e.target.value)}>
              {APPS_CAMARA.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
              <option value="">Sin especificar</option>
            </select>
          </div>
          <div className="field">
            <label>Estado</label>
            <select className="select" value={estado} onChange={(e) => setEstado(e.target.value)}>
              {ESTADOS_TAREA.map((es) => (
                <option key={es} value={es}>
                  {es}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Usuario cámara / DVR</label>
            <input
              className="input mono"
              placeholder="Ej: admin / S/n"
              value={usuarioCamara}
              onChange={(e) => setUsuarioCamara(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Clave cámara / DVR</label>
            <input
              className="input mono"
              placeholder="Clave de acceso"
              value={claveCamara}
              onChange={(e) => setClaveCamara(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Precio Total ($)</label>
            <input
              type="number"
              min="0"
              className="input mono"
              value={precioTotal}
              onChange={(e) => setPrecioTotal(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Monto Cobrado ($)</label>
            <input
              type="number"
              min="0"
              className="input mono"
              value={montoCobrado}
              onChange={(e) => setMontoCobrado(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: saldo > 0 ? 'var(--danger)' : 'var(--wa)' }}>
            Saldo Pendiente: <span className="mono">{formatARS(saldo)}</span>
          </div>
          {(saldo > 0 || Number(precioTotal || 0) > 0) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {saldo > 0 && (
                <button
                  type="button"
                  className="btn btn-wa-soft btn-xs"
                  onClick={() => {
                    setMontoCobrado(Number(precioTotal || 0));
                    setEstado('FINALIZADO');
                  }}
                >
                  <CheckCircle2 size={13} />
                  <span>Marcar Pagado ($0)</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => {
                  setPrecioTotal(0);
                  setMontoCobrado(0);
                }}
              >
                <span>Dejar en $0</span>
              </button>
            </div>
          )}
        </div>

        <div className="field">
          <label>Descripción del trabajo</label>
          <textarea
            className="textarea"
            rows={2}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}

export function SeguridadModule({ data, onNew, onEdit, onDelete, onMarkPaid, onOpenWhatsApp, onOpenClient, onNotify }) {
  const clientMap = useClientMap(data.clientes);
  const [revealed, setRevealed] = useState({});

  const toggleReveal = (id) => {
    setRevealed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text || '');
      onNotify?.('Clave copiada');
    } catch {
      onNotify?.('No se pudo copiar');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Seguridad y Cámaras</h1>
          <p className="page-subtitle">
            Instalaciones CCTV, DVR, apps de visualización (Yoosee, EZVIZ) y credenciales protegidas.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onNew}>
          <Plus size={16} />
          <span>Nueva Instalación</span>
        </button>
      </div>

      <div className="record-list">
        {data.seguridad.map((s) => {
          const client = clientMap[s.clienteId];
          const isShown = Boolean(revealed[s.id]);
          const saldo = Math.max(0, Number(s.precioTotal || 0) - Number(s.montoCobrado || 0));
          return (
            <div key={s.id} className="record-card">
              <div className="record-row-top">
                <div className="record-main">
                  <div className="record-title" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      style={{ border: 'none', background: 'transparent', padding: 0, fontWeight: 800, textDecoration: client ? 'underline' : 'none' }}
                      onClick={() => client && onOpenClient(client)}
                    >
                      {client?.nombre || `Cliente #${s.clienteId}`}
                    </button>
                    {s.appCamaras && <span className="badge badge-info">{s.appCamaras}</span>}
                  </div>
                  <div className="record-meta">
                    <span>{formatDateAR(s.fecha)}</span>
                    {s.usuarioCamara && <span>· Usuario: <strong className="mono">{s.usuarioCamara}</strong></span>}
                  </div>
                  {s.descripcion && (
                    <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-2)' }}>
                      {s.descripcion}
                    </p>
                  )}
                </div>
                {s.estado && <StatusBadge estado={s.estado} />}
              </div>

              {(s.usuarioCamara || s.claveCamara) && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-2)',
                    fontSize: 12.5,
                  }}
                >
                  <div>
                    Clave DVR/App:{' '}
                    <span className="mono" style={{ fontWeight: 700 }}>
                      {s.claveCamara ? (isShown ? s.claveCamara : '••••••••') : '—'}
                    </span>
                  </div>
                  {s.claveCamara && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="btn btn-secondary btn-xs" onClick={() => toggleReveal(s.id)}>
                        {isShown ? <EyeOff size={12} /> : <Eye size={12} />}
                        <span>{isShown ? 'Ocultar' : 'Ver'}</span>
                      </button>
                      <button type="button" className="btn btn-secondary btn-xs" onClick={() => handleCopy(s.claveCamara)}>
                        <Copy size={12} />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {Number(s.precioTotal) > 0 && (
                <div className="financial-strip">
                  <div>
                    <span className="lbl">Precio Total</span>
                    <span className="val">{formatARS(s.precioTotal)}</span>
                  </div>
                  <div>
                    <span className="lbl">Cobrado</span>
                    <span className="val" style={{ color: 'var(--wa)' }}>{formatARS(s.montoCobrado)}</span>
                  </div>
                  <div>
                    <span className="lbl">Saldo Pendiente</span>
                    <span className="val" style={{ color: saldo > 0 ? 'var(--danger)' : 'var(--wa)' }}>
                      {formatARS(saldo)}
                    </span>
                  </div>
                </div>
              )}

              <div className="record-actions">
                {saldo > 0 && onMarkPaid && (
                  <button
                    type="button"
                    className="btn btn-wa-soft btn-xs"
                    onClick={() => onMarkPaid(s)}
                  >
                    <CheckCircle2 size={13} />
                    <span>Pagado ($0)</span>
                  </button>
                )}
                <button type="button" className="btn btn-secondary btn-xs" onClick={() => onEdit(s)}>
                  <Edit3 size={13} />
                  <span>Editar</span>
                </button>
                {client && (
                  <ContactButtons
                    client={client}
                    compact
                    onOpenWhatsApp={(cl) => onOpenWhatsApp(cl)}
                  />
                )}
                {onDelete && (
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-xs"
                    onClick={() => onDelete(s)}
                  >
                    <Trash2 size={13} />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
