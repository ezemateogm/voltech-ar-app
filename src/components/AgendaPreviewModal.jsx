import React, { useState } from 'react';
import {
  CalendarCheck2,
  Download,
  Edit3,
  MessageCircle,
  Printer,
  Share2,
  Trash2,
} from 'lucide-react';
import { formatDateAR, formatDateTimeAR, todayISO } from '../utils/formatters';
import { buildAgendaReminderMessage } from '../utils/contact';
import { downloadAgendaPdf, shareAgendaPdf } from '../utils/pdfAgenda';
import { Modal, StatusBadge } from './SharedUI';

export function AgendaDocumentPaper({ turno, client, config }) {
  const [emittedDate] = useState(() => formatDateAR(turno.fechaEmision || todayISO()));
  const logoSrc = config?.logoDataUrl || '';
  const firmaSrc = config?.firmaDataUrl || '';

  const contactLine = [
    config?.direccion || '',
    config?.telefono ? `Tel: ${config.telefono}` : '',
    config?.email || '',
  ]
    .filter(Boolean)
    .join(' – ');

  const numDisp = String(turno.id || 'TURNO').toUpperCase();
  const estadoRaw = String(turno.estado || 'PENDIENTE').toUpperCase();
  const estadoLabel = estadoRaw === 'PENDIENTE' ? 'AGENDADO' : estadoRaw;
  const domicilio =
    [client?.direccion, client?.localidad].filter(Boolean).join(', ') || 'A confirmar';
  const notaCliente =
    (turno.notasCliente && turno.notasCliente.trim()) ||
    'Su turno quedó confirmado en nuestra agenda técnica. En caso de precisar reprogramar el día o la franja horaria, por favor avisenos con anticipación por WhatsApp o teléfono.';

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
              {config?.nombreEmpresa || 'Confirmación de Turno'}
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
            minWidth: 155,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 800, color: '#1f3864' }} className="mono">
            TURNO #{numDisp}
          </div>
          <div style={{ marginTop: 4 }}>
            <StatusBadge
              estado={estadoLabel === 'AGENDADO' ? 'APROBADO' : estadoLabel}
            />
          </div>
        </div>
      </div>

      <div className="excel-doc-title" style={{ marginBottom: 4 }}>
        CONSTANCIA DE TURNO Y VISITA TÉCNICA AGENDADA
      </div>
      <div
        style={{
          textAlign: 'center',
          fontSize: 12,
          fontWeight: 600,
          color: '#475569',
          marginBottom: 12,
        }}
      >
        {config?.subtitulo || 'Energía · Climatización · Seguridad'}
      </div>

      <div
        style={{
          background: '#1f3864',
          color: '#fff',
          borderRadius: 8,
          padding: '12px 14px',
          textAlign: 'center',
          marginBottom: 12,
        }}
      >
        <div style={{ fontSize: 11, fontWeight: 700, color: '#cbd5e1', letterSpacing: '0.04em' }}>
          FECHA Y HORARIO RESERVADO
        </div>
        <div className="mono" style={{ fontSize: 17, fontWeight: 800, marginTop: 4 }}>
          {formatDateTimeAR(turno.fechaHora)}
        </div>
      </div>

      <div className="excel-table-wrap">
        <table className="excel-table">
          <thead>
            <tr>
              <th className="navy-center" colSpan={2}>
                Detalles de la visita programada
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="lbl" style={{ width: '32%' }}>Cliente / Solicitante:</td>
              <td>{client?.nombre || `Cliente #${turno.clienteId || '—'}`}</td>
            </tr>
            <tr className="excel-row-ice">
              <td className="lbl">Teléfono de contacto:</td>
              <td className="mono">{client?.telefono || '—'}</td>
            </tr>
            <tr>
              <td className="lbl">Domicilio / Ubicación:</td>
              <td>{domicilio}</td>
            </tr>
            <tr className="excel-row-ice">
              <td className="lbl">Rubro / Área técnica:</td>
              <td>{turno.rubro || 'Servicio técnico'}</td>
            </tr>
            <tr>
              <td className="lbl">Detalle del trabajo:</td>
              <td>{turno.detalleVisita || 'Visita técnica y asesoramiento'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        style={{
          background: '#edf2f8',
          border: '1px solid #334155',
          borderRadius: 6,
          padding: '9px 11px',
          fontSize: 12.5,
          lineHeight: 1.5,
          color: '#0f172a',
          marginTop: 10,
        }}
      >
        {notaCliente}
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 16,
          marginTop: 18,
        }}
      >
        <div style={{ fontSize: 11.5, color: '#475569' }}>
          <div>Emitido el {emittedDate}</div>
          {config?.telefono && <div>Consultas / WhatsApp: {config.telefono}</div>}
        </div>
        <div className="excel-signature-block" style={{ marginTop: 0 }}>
          {firmaSrc && <img src={firmaSrc} alt="Firma profesional" className="excel-signature-img" />}
          {config?.titular && <div style={{ fontWeight: 700 }}>{config.titular}</div>}
          {config?.matricula && <div>{config.matricula}</div>}
          {config?.nombreEmpresa && (
            <div style={{ fontSize: 11.5, color: '#475569' }}>
              {config.nombreEmpresa}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AgendaPreviewModal({
  turno,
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
      const filename = await downloadAgendaPdf(turno, client, config);
      onNotify?.(`Comprobante PDF descargado: ${filename}`);
    } catch {
      onNotify?.('No se pudo generar el PDF del turno');
    } finally {
      setBusy(false);
    }
  };

  const handleSharePdf = async () => {
    setBusy(true);
    try {
      const res = await shareAgendaPdf(turno, client, config);
      onNotify?.(
        res.shared
          ? 'PDF del turno compartido desde el dispositivo'
          : `PDF descargado (${res.filename}) para adjuntar por WhatsApp`
      );
    } catch {
      onNotify?.('Compartir cancelado o descargado como PDF');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Comprobante de Turno · ${client?.nombre || `#${String(turno.id || '').toUpperCase()}`}`}
      wide
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 8 }}>
          <div>
            {onDelete && (
              <button
                type="button"
                className="btn btn-danger-soft btn-sm"
                onClick={() => onDelete(turno)}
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
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={busy}
              onClick={handleDownloadPdf}
            >
              <Download size={14} />
              <span>Descargar PDF</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy}
              onClick={handleSharePdf}
            >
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
                    buildAgendaReminderMessage(turno, client, config?.nombreEmpresa)
                  )
                }
              >
                <MessageCircle size={14} />
                <span>Enviar WhatsApp</span>
              </button>
            )}
            {onEdit && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEdit(turno)}>
                <Edit3 size={14} />
                <span>Editar</span>
              </button>
            )}
          </div>
        </div>
      }
    >
      <div
        className="card card-pad no-print"
        style={{
          marginBottom: 12,
          background: 'var(--wa-soft)',
          borderColor: 'hsl(142, 48%, 78%)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 12.5,
          color: 'var(--text-2)',
        }}
      >
        <CalendarCheck2 size={16} style={{ color: 'var(--wa)', flexShrink: 0 }} />
        <span>
          En el celular tocá <strong>Compartir PDF</strong> para enviarlo directo al chat de WhatsApp del cliente, o <strong>Enviar WhatsApp</strong> para mandar el aviso escrito.
        </span>
      </div>

      <AgendaDocumentPaper turno={turno} client={client} config={config} />
    </Modal>
  );
}
