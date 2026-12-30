import React, { useState } from 'react';
import {
  Download,
  Edit3,
  FileCheck2,
  MessageCircle,
  Plus,
  Printer,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CERTIFICATE_ESTADOS,
  CERTIFICATE_TEMPLATES,
  CERTIFICATE_TEMPLATE_LIST,
  createCertificateDraft,
} from '../data/certificates';
import {
  addMonthsISO,
  formatDateAR,
  generateShortId,
  todayISO,
} from '../utils/formatters';
import { buildCertificateWhatsAppMessage } from '../utils/contact';
import {
  downloadCertificatePdf,
  shareCertificatePdf,
} from '../utils/pdfCertificate';
import { compressImageFile } from '../utils/image';
import { ContactButtons, Modal, StatusBadge } from './SharedUI';

export function CertificateDocumentPaper({ cert, client, config }) {
  const logoSrc = config?.logoDataUrl || '';
  const firmaSrc = config?.firmaDataUrl || '';
  const tpl = CERTIFICATE_TEMPLATES[cert.tipoCertificado] || CERTIFICATE_TEMPLATES.CUSTOM_RESOLUCION;

  const contactLine = [
    config?.direccion || '',
    config?.telefono ? `Tel: ${config.telefono}` : '',
    config?.email || '',
    config?.cuit ? `CUIT: ${config.cuit}` : '',
  ]
    .filter(Boolean)
    .join(' – ');

  const numDisp = cert.numeroVisible || String(cert.id || '').toUpperCase();
  const ubicacion =
    cert.ubicacionInmueble || [client?.direccion, client?.localidad].filter(Boolean).join(', ') || '—';

  return (
    <div className="quote-paper">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div className="quote-brand-row">
          {logoSrc ? (
            <img
              src={logoSrc}
              alt={config?.nombreEmpresa || 'Logo'}
              className="quote-brand-logo"
            />
          ) : (
            <div style={{ fontSize: 18, fontWeight: 800, color: '#1f3864' }}>
              {config?.nombreEmpresa || 'Certificado Técnico'}
            </div>
          )}
          {contactLine && <div className="excel-contact-line">{contactLine}</div>}
        </div>
        <div
          style={{
            border: '1.5px solid #1f3864',
            background: '#edf2f8',
            borderRadius: 8,
            padding: '8px 12px',
            textAlign: 'center',
            minWidth: 165,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 800, color: '#1f3864' }} className="mono">
            DOC. N° {numDisp}
          </div>
          <div style={{ marginTop: 4 }}>
            <StatusBadge estado={cert.estado || 'APTO'} />
          </div>
        </div>
      </div>

      <div className="excel-doc-title" style={{ marginBottom: 4 }}>
        {cert.tituloDocumento || tpl.tituloDocumento}
      </div>
      <div
        style={{
          textAlign: 'center',
          fontSize: 12,
          fontWeight: 700,
          color: '#1f3864',
          marginBottom: 12,
        }}
      >
        {cert.normativaAplicable || tpl.normativaAplicable}
      </div>

      <div className="excel-table-wrap">
        <table className="excel-table">
          <thead>
            <tr>
              <th className="navy-center" colSpan={4}>
                1. Datos generales del establecimiento, inmueble e instrumental
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="lbl" style={{ width: '21%' }}>Titular / Cliente:</td>
              <td style={{ width: '29%' }}>{cert.razonSocialObra || client?.nombre || '—'}</td>
              <td className="lbl" style={{ width: '21%' }}>Fecha de emisión:</td>
              <td style={{ width: '29%' }}>{formatDateAR(cert.fechaEmision)}</td>
            </tr>
            <tr>
              <td className="lbl">Ubicación / Obra:</td>
              <td>{ubicacion}</td>
              <td className="lbl">Vigencia / Próx. rev.:</td>
              <td>{cert.fechaVencimiento ? formatDateAR(cert.fechaVencimiento) : 'Según normativa'}</td>
            </tr>
            <tr>
              <td className="lbl">Organismo / Destino:</td>
              <td>{cert.organismoDestino || '—'}</td>
              <td className="lbl">CUIT / Suministro:</td>
              <td>
                {[cert.cuitDni, cert.suministroMedidor ? `Med: ${cert.suministroMedidor}` : '']
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </td>
            </tr>
            <tr>
              <td className="lbl">Destino / Tablero:</td>
              <td>{[cert.destinoUso, cert.tipoTablero].filter(Boolean).join(' · ') || '—'}</td>
              <td className="lbl">Instrumento:</td>
              <td>
                {[cert.equipoUtilizado, cert.certificadoCalibracion ? `Cal: ${cert.certificadoCalibracion}` : '']
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="excel-table-wrap">
        <table className="excel-table">
          <thead>
            <tr>
              <th className="navy-center" colSpan={4}>
                2. Valores de ensayo y parámetros eléctricos medidos
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="lbl">Esquema / Tensión:</td>
              <td>{cert.esquemaConexion || 'TT'} · {cert.tensionNominal || '220/380 V'}</td>
              <td className="lbl">Resistencia PAT (Rpat):</td>
              <td className="mono">{cert.resistenciaPat || '—'}</td>
            </tr>
            <tr className="excel-row-ice">
              <td className="lbl">Tensión L-N / L-T:</td>
              <td className="mono">{cert.tensionLN || '—'} / {cert.tensionLT || '—'}</td>
              <td className="lbl">Neutro flotante:</td>
              <td style={{ fontWeight: 700, color: cert.alertaNeutroFlotante === 'Sí' ? '#c00000' : '#0f172a' }}>
                {cert.alertaNeutroFlotante || 'No'}
              </td>
            </tr>
            <tr>
              <td className="lbl">Continuidad masas:</td>
              <td>{cert.continuidadMasas || '—'}</td>
              <td className="lbl">Impedancia de lazo:</td>
              <td className="mono">{cert.impedanciaLazo || '—'}</td>
            </tr>
            <tr className="excel-row-ice">
              <td className="lbl">Prueba ID (IΔn / t):</td>
              <td className="mono">{cert.corrienteId || '30 mA'} · {cert.tiempoDisparoId || 'En tiempo'}</td>
              <td className="lbl">Aislación (MΩ):</td>
              <td className="mono">{cert.resistenciaAislacion || '—'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {Array.isArray(cert.verificaciones) && cert.verificaciones.length > 0 && (
        <>
          <div className="excel-section-title">3. Verificación técnica y cumplimiento normativo</div>
          <div className="excel-table-wrap">
            <table className="excel-table">
              <thead>
                <tr>
                  <th className="navy" style={{ width: '27%' }}>Punto / Requisito</th>
                  <th className="navy" style={{ width: '41%' }}>Detalle técnico</th>
                  <th className="navy" style={{ width: '18%' }}>Registro / Valor</th>
                  <th className="navy-center" style={{ width: '14%' }}>Resultado</th>
                </tr>
              </thead>
              <tbody>
                {cert.verificaciones.map((v, idx) => {
                  const resUp = String(v.resultado || 'CUMPLE').toUpperCase();
                  const rowCls =
                    resUp === 'OBSERVADO' || resUp === 'NO CUMPLE'
                      ? 'excel-row-red'
                      : resUp === 'CUMPLE'
                        ? 'excel-row-green'
                        : '';
                  return (
                    <tr key={v.id || idx} className={rowCls}>
                      <td style={{ fontWeight: 700 }}>{v.punto || '—'}</td>
                      <td>{v.detalle || '—'}</td>
                      <td className="mono">{v.valorMedido || '—'}</td>
                      <td style={{ textAlign: 'center', fontWeight: 800 }}>{resUp}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="excel-section-title">4. Dictamen técnico y conclusiones</div>
      <div
        style={{
          background: '#edf2f8',
          border: '1px solid #334155',
          padding: '8px 10px',
          fontSize: 12.5,
          lineHeight: 1.5,
          color: '#0f172a',
        }}
      >
        {cert.conclusionTecnica || tpl.conclusionDefault}
      </div>

      {cert.anomaliasDetectadas && (
        <div style={{ marginTop: 8, fontSize: 12.5, fontWeight: 700, color: '#c00000' }}>
          Anomalías / Seguridad detectada: {cert.anomaliasDetectadas}
        </div>
      )}
      {cert.observaciones && (
        <div style={{ marginTop: 6, fontSize: 12, color: '#475569' }}>
          Observaciones: {cert.observaciones}
        </div>
      )}

      {cert.fotoAdjunta && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Registro fotográfico:</div>
          <img
            src={cert.fotoAdjunta}
            alt="Registro de ensayo"
            style={{ maxWidth: 260, maxHeight: 160, borderRadius: 6, border: '1px solid #cbd5e1', objectFit: 'cover' }}
          />
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 20, marginTop: 22 }}>
        <div style={{ minWidth: 170, textAlign: 'center', paddingTop: 32 }}>
          <div style={{ borderTop: '1px solid #475569', paddingTop: 4, fontSize: 11.5, color: '#475569' }}>
            Firma / Conformidad del Comitente
          </div>
        </div>
        <div className="excel-signature-block" style={{ marginTop: 0 }}>
          {firmaSrc && <img src={firmaSrc} alt="Firma profesional" className="excel-signature-img" />}
          {config?.titular && <div style={{ fontWeight: 700 }}>{config.titular}</div>}
          {config?.matricula && <div>{config.matricula}</div>}
          {config?.nombreEmpresa && (
            <div style={{ fontSize: 11.5, color: '#475569' }}>{config.nombreEmpresa}</div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CertificateEditorModal({
  initial,
  fromMedicion,
  clientes,
  existingCerts,
  config,
  onSave,
  onDelete,
  onClose,
}) {
  const initialDraft = initial?.id
    ? initial
    : createCertificateDraft({
        tipoCertificado: initial?.tipoCertificado || 'SRT_900_15',
        medicion: fromMedicion || null,
        client:
          clientes.find((c) => c.id === (fromMedicion?.clienteId || initial?.clienteId)) || null,
        existingCerts,
      });

  const [editorTab, setEditorTab] = useState('armar');
  const [form, setForm] = useState(initialDraft);
  const isEditing = Boolean(initial?.id);

  const selectedClient = clientes.find((c) => c.id === form.clienteId) || null;

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectClient = (nextClientId) => {
    const cl = clientes.find((c) => c.id === nextClientId);
    setForm((prev) => ({
      ...prev,
      clienteId: nextClientId,
      razonSocialObra: cl ? cl.nombre : prev.razonSocialObra,
      ubicacionInmueble: cl
        ? [cl.direccion, cl.localidad].filter(Boolean).join(', ')
        : prev.ubicacionInmueble,
    }));
  };

  const handleApplyTemplate = (tipoKey) => {
    const tpl = CERTIFICATE_TEMPLATES[tipoKey] || CERTIFICATE_TEMPLATES.SRT_900_15;
    setForm((prev) => ({
      ...prev,
      tipoCertificado: tpl.key,
      tituloDocumento: tpl.tituloDocumento,
      normativaAplicable: tpl.normativaAplicable,
      organismoDestino: tpl.organismoDestino,
      esquemaConexion: prev.esquemaConexion || tpl.esquemaConexion,
      tensionNominal: prev.tensionNominal || tpl.tensionNominal,
      equipoUtilizado: prev.equipoUtilizado || tpl.instrumentoDefault,
      fechaVencimiento: addMonthsISO(prev.fechaEmision || todayISO(), tpl.vigenciaMeses),
      conclusionTecnica: tpl.conclusionDefault,
      verificaciones: tpl.verificacionesDefault.map((it) => ({
        id: generateShortId(),
        ...it,
      })),
    }));
  };

  const updateVerification = (id, key, value) => {
    setForm((prev) => ({
      ...prev,
      verificaciones: (prev.verificaciones || []).map((v) =>
        v.id === id ? { ...v, [key]: value } : v
      ),
    }));
  };

  const addVerification = () => {
    setForm((prev) => ({
      ...prev,
      verificaciones: [
        ...(prev.verificaciones || []),
        {
          id: generateShortId(),
          punto: '',
          detalle: '',
          valorMedido: '',
          resultado: 'CUMPLE',
        },
      ],
    }));
  };

  const removeVerification = (id) => {
    setForm((prev) => ({
      ...prev,
      verificaciones: (prev.verificaciones || []).filter((v) => v.id !== id),
    }));
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, { maxWidth: 1100, quality: 0.78 });
      updateField('fotoAdjunta', dataUrl);
    } catch {
      // ignore invalid image
    }
  };

  return (
    <Modal
      title={
        isEditing
          ? `Editar Certificado ${form.numeroVisible || `#${form.id.toUpperCase()}`}`
          : 'Crear Certificado de Habilitación / Resolución'
      }
      wide
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 8 }}>
          <div>
            {isEditing && onDelete && (
              <button
                type="button"
                className="btn btn-danger-soft btn-sm"
                onClick={() => onDelete(form)}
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
              onClick={() => onSave(form, false)}
            >
              Guardar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onSave(form, true)}
            >
              <FileCheck2 size={15} />
              <span>Guardar y Ver PDF</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="chip-row" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`chip ${editorTab === 'armar' ? 'active' : ''}`}
          onClick={() => setEditorTab('armar')}
        >
          1. Datos y Puntos Técnicos
        </button>
        <button
          type="button"
          className={`chip ${editorTab === 'preview' ? 'active' : ''}`}
          onClick={() => setEditorTab('preview')}
        >
          2. Vista Previa PDF
        </button>
      </div>

      {editorTab === 'preview' ? (
        <CertificateDocumentPaper cert={form} client={selectedClient} config={config} />
      ) : (
        <div className="form-grid">
          {/* Template Selector */}
          <div className="card card-pad" style={{ background: 'var(--primary-soft)', borderColor: 'hsl(215, 65%, 84%)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 800, color: 'var(--primary)', marginBottom: 8 }}>
              <Sparkles size={14} />
              <span>Tipo de certificado o resolución (plantilla automática):</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {CERTIFICATE_TEMPLATE_LIST.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  className={`chip chip-wrap ${form.tipoCertificado === tpl.key ? 'active' : ''}`}
                  onClick={() => handleApplyTemplate(tpl.key)}
                >
                  {tpl.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Cliente asociado (opcional)</label>
              <select
                className="select"
                value={form.clienteId}
                onChange={(e) => handleSelectClient(e.target.value)}
              >
                <option value="">-- Carga manual sin vincular --</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.id} · {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>N° Documento / Certificado</label>
              <input
                className="input mono"
                value={form.numeroVisible}
                onChange={(e) => updateField('numeroVisible', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Titular / Razón social / Obra *</label>
              <input
                className="input"
                placeholder="Ej: Les freres / Comercio / Titular"
                value={form.razonSocialObra}
                onChange={(e) => updateField('razonSocialObra', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Dictamen / Estado</label>
              <select
                className="select"
                value={form.estado}
                onChange={(e) => updateField('estado', e.target.value)}
              >
                {CERTIFICATE_ESTADOS.map((es) => (
                  <option key={es} value={es}>
                    {es}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Título del certificado / resolución</label>
              <input
                className="input"
                value={form.tituloDocumento}
                onChange={(e) => updateField('tituloDocumento', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Normativa / Resolución aplicable</label>
              <input
                className="input"
                value={form.normativaAplicable}
                onChange={(e) => updateField('normativaAplicable', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Organismo / Destino de presentación</label>
              <input
                className="input"
                placeholder="Ej: Municipalidad / EDESA / SRT / COPAIPA"
                value={form.organismoDestino}
                onChange={(e) => updateField('organismoDestino', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Ubicación del inmueble / obra</label>
              <input
                className="input"
                value={form.ubicacionInmueble}
                onChange={(e) => updateField('ubicacionInmueble', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Fecha de emisión</label>
              <input
                type="date"
                className="input"
                value={form.fechaEmision}
                onChange={(e) => updateField('fechaEmision', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Vigencia / Próxima revisión</label>
              <input
                type="date"
                className="input"
                value={form.fechaVencimiento}
                onChange={(e) => updateField('fechaVencimiento', e.target.value)}
              />
            </div>
            <div className="field">
              <label>CUIT / DNI titular (opcional)</label>
              <input
                className="input mono"
                value={form.cuitDni}
                onChange={(e) => updateField('cuitDni', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Suministro / Medidor N° (opcional)</label>
              <input
                className="input mono"
                value={form.suministroMedidor}
                onChange={(e) => updateField('suministroMedidor', e.target.value)}
              />
            </div>
          </div>

          <div className="card card-pad" style={{ background: 'var(--surface-2)' }}>
            <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>
              Parámetros eléctricos e instrumental
            </div>
            <div className="form-grid form-grid-2">
              <div className="field">
                <label>Destino / Uso del inmueble</label>
                <input
                  className="input"
                  value={form.destinoUso}
                  onChange={(e) => updateField('destinoUso', e.target.value)}
                />
              </div>
              <div className="field">
                <label>Tablero(s) ensayado(s)</label>
                <input
                  className="input"
                  placeholder="Ej: TP + TS1 + TS2"
                  value={form.tipoTablero}
                  onChange={(e) => updateField('tipoTablero', e.target.value)}
                />
              </div>
              <div className="field">
                <label>Instrumento utilizado</label>
                <input
                  className="input"
                  value={form.equipoUtilizado}
                  onChange={(e) => updateField('equipoUtilizado', e.target.value)}
                />
              </div>
              <div className="field">
                <label>Certificado de calibración (opcional)</label>
                <input
                  className="input mono"
                  placeholder="Ej: CAL-2026-041"
                  value={form.certificadoCalibracion}
                  onChange={(e) => updateField('certificadoCalibracion', e.target.value)}
                />
              </div>
              <div className="field">
                <label>Resistencia PAT (Ω)</label>
                <input
                  className="input mono"
                  placeholder="Ej: 4.5 Ohm"
                  value={form.resistenciaPat}
                  onChange={(e) => updateField('resistenciaPat', e.target.value)}
                />
              </div>
              <div className="field">
                <label>Continuidad de masas / PE</label>
                <input
                  className="input"
                  value={form.continuidadMasas}
                  onChange={(e) => updateField('continuidadMasas', e.target.value)}
                />
              </div>
              <div className="field">
                <label>Tensión L-N / L-T (V)</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="input mono"
                    placeholder="L-N: 224V"
                    value={form.tensionLN}
                    onChange={(e) => updateField('tensionLN', e.target.value)}
                  />
                  <input
                    className="input mono"
                    placeholder="L-T: 222V"
                    value={form.tensionLT}
                    onChange={(e) => updateField('tensionLT', e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label>Impedancia de lazo (Ω)</label>
                <input
                  className="input mono"
                  placeholder="Ej: 1.2 Ohm"
                  value={form.impedanciaLazo}
                  onChange={(e) => updateField('impedanciaLazo', e.target.value)}
                />
              </div>
              <div className="field">
                <label>Prueba Disparo ID (mA / ms)</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="input mono"
                    placeholder="30 mA"
                    value={form.corrienteId}
                    onChange={(e) => updateField('corrienteId', e.target.value)}
                  />
                  <input
                    className="input mono"
                    placeholder="18 ms"
                    value={form.tiempoDisparoId}
                    onChange={(e) => updateField('tiempoDisparoId', e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label>Aislación (MΩ) y Neutro flotante</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="input mono"
                    placeholder="> 200 MOhm"
                    value={form.resistenciaAislacion}
                    onChange={(e) => updateField('resistenciaAislacion', e.target.value)}
                  />
                  <select
                    className="select"
                    value={form.alertaNeutroFlotante}
                    onChange={(e) => updateField('alertaNeutroFlotante', e.target.value)}
                  >
                    <option value="No">Neutro: No</option>
                    <option value="Sí">Alerta Sí</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Checklist / Puntos verificados */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
              <label style={{ fontSize: 13, fontWeight: 800 }}>
                Puntos verificados y cumplimiento normativo
              </label>
              <button type="button" className="btn btn-secondary btn-xs" onClick={addVerification}>
                <Plus size={13} />
                <span>Agregar punto</span>
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(form.verificaciones || []).map((v, idx) => (
                <div key={v.id || idx} className="card card-pad" style={{ background: 'var(--surface-2)', padding: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                      Punto #{idx + 1}
                    </span>
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-xs"
                      onClick={() => removeVerification(v.id)}
                      aria-label="Quitar punto"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  <div className="form-grid form-grid-2">
                    <input
                      className="input"
                      placeholder="Punto / Requisito"
                      value={v.punto}
                      onChange={(e) => updateVerification(v.id, 'punto', e.target.value)}
                    />
                    <select
                      className="select"
                      value={v.resultado}
                      onChange={(e) => updateVerification(v.id, 'resultado', e.target.value)}
                    >
                      <option value="CUMPLE">CUMPLE</option>
                      <option value="OBSERVADO">OBSERVADO</option>
                      <option value="NO CUMPLE">NO CUMPLE</option>
                      <option value="N/A">N/A</option>
                    </select>
                  </div>
                  <div className="form-grid form-grid-2" style={{ marginTop: 8 }}>
                    <input
                      className="input"
                      placeholder="Detalle técnico"
                      value={v.detalle}
                      onChange={(e) => updateVerification(v.id, 'detalle', e.target.value)}
                    />
                    <input
                      className="input mono"
                      placeholder="Valor / Registro"
                      value={v.valorMedido}
                      onChange={(e) => updateVerification(v.id, 'valorMedido', e.target.value)}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Dictamen / Conclusión técnica</label>
            <textarea
              className="textarea"
              rows={3}
              value={form.conclusionTecnica}
              onChange={(e) => updateField('conclusionTecnica', e.target.value)}
            />
          </div>

          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Anomalías o correcciones obligatorias (opcional)</label>
              <textarea
                className="textarea"
                rows={2}
                placeholder="Ej: Instalar jabalina o reemplazar diferencial..."
                value={form.anomaliasDetectadas}
                onChange={(e) => updateField('anomaliasDetectadas', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Observaciones adicionales</label>
              <textarea
                className="textarea"
                rows={2}
                value={form.observaciones}
                onChange={(e) => updateField('observaciones', e.target.value)}
              />
            </div>
          </div>

          <div className="photo-box">
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, color: 'var(--text-2)' }}>
              Foto del tablero / ensayo (opcional en PDF)
            </div>
            {form.fotoAdjunta ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
                <img src={form.fotoAdjunta} alt="Registro adjunto" style={{ maxWidth: 220 }} />
                <button
                  type="button"
                  className="btn btn-danger-soft btn-xs"
                  onClick={() => updateField('fotoAdjunta', '')}
                >
                  <Trash2 size={12} />
                  <span>Quitar foto</span>
                </button>
              </div>
            ) : (
              <label className="btn btn-secondary btn-xs" style={{ cursor: 'pointer' }}>
                <span>Adjuntar / Sacar foto</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  style={{ display: 'none' }}
                  onChange={handlePhotoUpload}
                />
              </label>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

export function CertificatePreviewModal({
  cert,
  client,
  config,
  onEdit,
  onDelete,
  onOpenWhatsApp,
  onClose,
  onNotify,
}) {
  const [busy, setBusy] = useState(false);

  const handleDownloadPdf = async () => {
    setBusy(true);
    try {
      const filename = await downloadCertificatePdf(cert, client, config);
      onNotify?.(`PDF descargado: ${filename}`);
    } catch {
      onNotify?.('No se pudo generar el PDF');
    } finally {
      setBusy(false);
    }
  };

  const handleSharePdf = async () => {
    setBusy(true);
    try {
      const res = await shareCertificatePdf(cert, client, config);
      onNotify?.(
        res.shared
          ? 'PDF compartido desde el dispositivo'
          : `PDF descargado (${res.filename}) para adjuntar`
      );
    } catch {
      onNotify?.('Compartir cancelado o descargado como PDF');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Vista Previa · Certificado ${cert.numeroVisible || `#${cert.id.toUpperCase()}`}`}
      wide
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 8 }}>
          <div>
            {onDelete && (
              <button
                type="button"
                className="btn btn-danger-soft btn-sm"
                onClick={() => onDelete(cert)}
              >
                <Trash2 size={14} />
                <span>Eliminar</span>
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
              <Printer size={14} />
              <span>Imprimir</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={handleDownloadPdf}>
              <Download size={14} />
              <span>Descargar PDF</span>
            </button>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={handleSharePdf}>
              <Share2 size={14} />
              <span>Compartir PDF</span>
            </button>
            {client && (
              <button
                type="button"
                className="btn btn-wa btn-sm"
                onClick={() =>
                  onOpenWhatsApp(
                    client,
                    buildCertificateWhatsAppMessage(cert, client, config?.nombreEmpresa)
                  )
                }
              >
                <MessageCircle size={14} />
                <span>Enviar WhatsApp</span>
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={onEdit}>
              <Edit3 size={14} />
              <span>Editar</span>
            </button>
          </div>
        </div>
      }
    >
      <CertificateDocumentPaper cert={cert} client={client} config={config} />
    </Modal>
  );
}

export function CertificateCard({ cert, client, companyName, onPreview, onEdit, onDelete, onOpenWhatsApp, onOpenClient }) {
  const tpl = CERTIFICATE_TEMPLATES[cert.tipoCertificado] || CERTIFICATE_TEMPLATES.CUSTOM_RESOLUCION;

  return (
    <div className="record-card">
      <div className="record-row-top">
        <div className="record-main">
          <div className="record-title" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span className="mono" style={{ color: 'var(--primary)' }}>
              {cert.numeroVisible || `#${cert.id.toUpperCase()}`}
            </span>
            {client ? (
              <button
                type="button"
                style={{ border: 'none', background: 'transparent', padding: 0, fontWeight: 800, textDecoration: 'underline' }}
                onClick={() => onOpenClient(client)}
              >
                {cert.razonSocialObra || client.nombre}
              </button>
            ) : (
              <span>{cert.razonSocialObra || 'Sin titular'}</span>
            )}
          </div>
          <div className="record-meta">
            <span>{tpl.shortLabel}</span>
            <span>· Emisión: {formatDateAR(cert.fechaEmision)}</span>
            {cert.fechaVencimiento && <span>· Vigencia: {formatDateAR(cert.fechaVencimiento)}</span>}
            {cert.organismoDestino && <span>· {cert.organismoDestino}</span>}
          </div>
          <div style={{ marginTop: 5, fontSize: 13, fontWeight: 600, color: 'var(--text-2)' }}>
            {cert.tituloDocumento}
          </div>
          {cert.ubicacionInmueble && (
            <div style={{ marginTop: 2, fontSize: 12.5, color: 'var(--text-muted)' }}>
              {cert.ubicacionInmueble}
            </div>
          )}
        </div>
        <StatusBadge estado={cert.estado} />
      </div>

      <div className="financial-strip" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))' }}>
        <div>
          <span className="lbl">Rpat</span>
          <span className="val mono">{cert.resistenciaPat || '—'}</span>
        </div>
        <div>
          <span className="lbl">Tensión L-N / L-T</span>
          <span className="val mono">{cert.tensionLN || '—'} / {cert.tensionLT || '—'}</span>
        </div>
        <div>
          <span className="lbl">Disparo ID</span>
          <span className="val mono">{cert.corrienteId || '30 mA'} · {cert.tiempoDisparoId || '—'}</span>
        </div>
        <div>
          <span className="lbl">Puntos</span>
          <span className="val mono">{cert.verificaciones?.length || 0} ítems</span>
        </div>
      </div>

      <div className="record-actions">
        <button type="button" className="btn btn-primary btn-xs" onClick={() => onPreview(cert)}>
          <FileCheck2 size={13} />
          <span>Ver / PDF</span>
        </button>
        <button type="button" className="btn btn-secondary btn-xs" onClick={() => onEdit(cert)}>
          <Edit3 size={13} />
          <span>Editar</span>
        </button>
        {client && (
          <ContactButtons
            client={client}
            compact
            onOpenWhatsApp={(cl) =>
              onOpenWhatsApp(
                cl,
                buildCertificateWhatsAppMessage(cert, cl, companyName)
              )
            }
          />
        )}
        {onDelete && (
          <button
            type="button"
            className="btn btn-danger-soft btn-xs"
            onClick={() => onDelete(cert)}
          >
            <Trash2 size={13} />
            <span>Eliminar</span>
          </button>
        )}
      </div>
    </div>
  );
}
