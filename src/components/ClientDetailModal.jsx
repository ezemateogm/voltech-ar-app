import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  DollarSign,
  Edit3,
  FileCheck2,
  FileText,
  Gauge,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Snowflake,
  Trash2,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  computePresupuestoFinancials,
  formatARS,
  formatDateAR,
  formatDateTimeAR,
} from '../utils/formatters';
import {
  buildAgendaReminderMessage,
  buildDebtReminderMessage,
  buildQuoteWhatsAppMessage,
  getTelHref,
} from '../utils/contact';
import { Modal, StatusBadge } from './SharedUI';

export function ClientDetailModal({
  client,
  data,
  onClose,
  onEditClient,
  onDeleteClient,
  onOpenWhatsApp,
  onNewPresupuesto,
  onOpenPresupuestoPreview,
  onApprovePresupuesto,
  onDeletePresupuesto,
  onRegisterPago,
  onNewTurno,
  onNewTrabajo,
  onOpenCertificadoPreview,
  onOpenAgendaPreview,
}) {
  const [tab, setTab] = useState('presupuestos');

  const clientPresupuestos = useMemo(
    () =>
      data.presupuestos
        .filter((p) => p.clienteId === client.id)
        .map((p) => ({
          ...p,
          fin: computePresupuestoFinancials(p, data.pagos),
        }))
        .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))),
    [data.presupuestos, data.pagos, client.id]
  );

  const clientPagos = useMemo(
    () =>
      data.pagos
        .filter((p) => p.clienteId === client.id)
        .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))),
    [data.pagos, client.id]
  );

  const clientAgenda = useMemo(
    () =>
      data.agenda
        .filter((a) => a.clienteId === client.id)
        .sort((a, b) => String(b.fechaHora).localeCompare(String(a.fechaHora))),
    [data.agenda, client.id]
  );

  const clientHistorial = useMemo(() => {
    const items = [];
    data.trabajos
      .filter((t) => t.clienteId === client.id)
      .forEach((t) => items.push({ kind: 'TRABAJO', icon: Wrench, date: t.fecha, raw: t }));
    data.electricidad
      .filter((e) => e.clienteId === client.id)
      .forEach((e) => items.push({ kind: 'ELECTRICIDAD', icon: Zap, date: e.fecha || e.fechaInicio, raw: e }));
    data.refrigeracion
      .filter((r) => r.clienteId === client.id)
      .forEach((r) => items.push({ kind: 'REFRIGERACIÓN', icon: Snowflake, date: r.fecha || r.fechaInstalacion, raw: r }));
    data.seguridad
      .filter((s) => s.clienteId === client.id)
      .forEach((s) => items.push({ kind: 'SEGURIDAD', icon: Camera, date: s.fecha, raw: s }));
    (data.certificados || [])
      .filter((c) => c.clienteId === client.id)
      .forEach((c) =>
        items.push({
          kind: `CERTIFICADO ${c.numeroVisible || ''}`.trim(),
          icon: FileCheck2,
          date: c.fechaEmision,
          isCert: true,
          raw: c,
        })
      );
    data.mediciones
      .filter((m) => m.clienteId === client.id)
      .forEach((m) => items.push({ kind: 'MEDICIÓN 900/15', icon: Gauge, date: m.fechaEnsayo, raw: m }));
    return items.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [data, client.id]);

  const totals = useMemo(() => {
    const billableBudgets = clientPresupuestos.filter((p) => p.fin.isBillableDebt);
    const totalPresupuestado = billableBudgets.reduce((s, p) => s + p.fin.totalPresupuesto, 0);
    const totalPagado = clientPagos.reduce((s, p) => s + Number(p.montoPagado || 0), 0);
    const totalDebe = billableBudgets.reduce((s, p) => s + p.fin.saldoPendiente, 0);
    return { totalPresupuestado, totalPagado, totalDebe };
  }, [clientPresupuestos, clientPagos]);

  const telHref = getTelHref(client.telefono);

  return (
    <Modal
      title={`Cliente #${client.id} · ${client.nombre}`}
      wide
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn btn-danger-soft btn-sm"
            onClick={() => onDeleteClient(client)}
          >
            <Trash2 size={14} />
            <span>Eliminar cliente</span>
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEditClient(client)}>
              <Edit3 size={14} />
              <span>Editar datos</span>
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
              Listo
            </button>
          </div>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Contact & address header */}
        <div className="card card-pad" style={{ background: 'var(--surface-2)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, color: 'var(--text-2)' }}>
                <MapPin size={15} />
                <span>
                  {[client.direccion, client.localidad].filter(Boolean).join(' · ') || 'Sin dirección cargada'}
                </span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Teléfono: <strong className="mono">{client.telefono || 'No registrado'}</strong>
                {client.fecha ? ` · Alta: ${formatDateAR(client.fecha)}` : ''}
              </div>
              {client.notas && (
                <div style={{ fontSize: 12.5, color: 'var(--text-2)', marginTop: 2 }}>
                  Nota: {client.notas}
                </div>
              )}
            </div>

            {client.telefono && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <a href={telHref} className="btn btn-secondary btn-sm">
                  <Phone size={15} />
                  <span>Llamar</span>
                </a>
                <button
                  type="button"
                  className="btn btn-wa btn-sm"
                  onClick={() =>
                    onOpenWhatsApp(
                      client,
                      totals.totalDebe > 0
                        ? buildDebtReminderMessage(client, totals.totalDebe, data.configEmpresa.nombreEmpresa)
                        : ''
                    )
                  }
                >
                  <MessageCircle size={15} />
                  <span>WhatsApp</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Financial summary */}
        <div className="financial-strip">
          <div>
            <span className="lbl">Presupuestado</span>
            <span className="val">{formatARS(totals.totalPresupuestado)}</span>
          </div>
          <div>
            <span className="lbl">Pagado</span>
            <span className="val" style={{ color: 'var(--wa)' }}>
              {formatARS(totals.totalPagado)}
            </span>
          </div>
          <div>
            <span className="lbl">Saldo que debe</span>
            <span className="val" style={{ color: totals.totalDebe > 0 ? 'var(--danger)' : 'var(--wa)' }}>
              {formatARS(totals.totalDebe)}
            </span>
          </div>
        </div>

        {/* Quick actions */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onNewPresupuesto(client.id)}>
            <Plus size={14} />
            <span>Presupuesto</span>
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onRegisterPago(client.id)}>
            <DollarSign size={14} />
            <span>Registrar Pago</span>
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNewTrabajo(client.id)}>
            <Wrench size={14} />
            <span>Trabajo / Foto</span>
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNewTurno(client.id)}>
            <Calendar size={14} />
            <span>Agendar Turno</span>
          </button>
        </div>

        {/* History sub-tabs */}
        <div className="chip-row" style={{ marginBottom: 4 }}>
          <button
            type="button"
            className={`chip ${tab === 'presupuestos' ? 'active' : ''}`}
            onClick={() => setTab('presupuestos')}
          >
            Presupuestos ({clientPresupuestos.length})
          </button>
          <button
            type="button"
            className={`chip ${tab === 'pagos' ? 'active' : ''}`}
            onClick={() => setTab('pagos')}
          >
            Pagos ({clientPagos.length})
          </button>
          <button
            type="button"
            className={`chip ${tab === 'trabajos' ? 'active' : ''}`}
            onClick={() => setTab('trabajos')}
          >
            Historial Trabajos ({clientHistorial.length})
          </button>
          <button
            type="button"
            className={`chip ${tab === 'agenda' ? 'active' : ''}`}
            onClick={() => setTab('agenda')}
          >
            Agenda ({clientAgenda.length})
          </button>
        </div>

        {tab === 'presupuestos' && (
          <div className="record-list">
            {clientPresupuestos.length === 0 ? (
              <div className="empty-state">Este cliente todavía no tiene presupuestos.</div>
            ) : (
              clientPresupuestos.map((p) => (
                <div key={p.id} className="record-card">
                  <div className="record-row-top">
                    <div className="record-main">
                      <div className="record-title">
                        <span className="mono">#{p.id.toUpperCase()}</span> · {p.rubro || 'GENERAL'}
                      </div>
                      <div className="record-meta">
                        <span>{formatDateAR(p.fecha)}</span>
                        {p.detalle && <span>· {p.detalle}</span>}
                      </div>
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
                      <span className="val" style={{ color: p.fin.saldoPendiente > 0 ? 'var(--danger)' : 'var(--wa)' }}>
                        {formatARS(p.fin.saldoPendiente)}
                      </span>
                    </div>
                  </div>

                  <div className="record-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      onClick={() => onOpenPresupuestoPreview(p)}
                    >
                      <FileText size={13} />
                      <span>Ver / PDF</span>
                    </button>
                    {String(p.estado).toUpperCase() === 'PENDIENTE' && (
                      <button
                        type="button"
                        className="btn btn-wa-soft btn-xs"
                        onClick={() => onApprovePresupuesto(p.id)}
                      >
                        <CheckCircle2 size={13} />
                        <span>Marcar Aprobado</span>
                      </button>
                    )}
                    {p.fin.saldoPendiente > 0 && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => onRegisterPago(client.id, p.id)}
                      >
                        <DollarSign size={13} />
                        <span>Cobrar</span>
                      </button>
                    )}
                    {client.telefono && (
                      <button
                        type="button"
                        className="btn btn-wa-soft btn-xs"
                        onClick={() =>
                          onOpenWhatsApp(
                            client,
                            buildQuoteWhatsAppMessage(p, client, p.fin, data.configEmpresa.nombreEmpresa)
                          )
                        }
                      >
                        <MessageCircle size={13} />
                        <span>Enviar WA</span>
                      </button>
                    )}
                    {onDeletePresupuesto && (
                      <button
                        type="button"
                        className="btn btn-danger-soft btn-xs"
                        onClick={() => onDeletePresupuesto(p)}
                        title="Eliminar presupuesto"
                      >
                        <Trash2 size={13} />
                        <span>Eliminar</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'pagos' && (
          <div className="record-list">
            {clientPagos.length === 0 ? (
              <div className="empty-state">No hay pagos registrados para este cliente.</div>
            ) : (
              clientPagos.map((pg) => (
                <div key={pg.id} className="record-card">
                  <div className="record-row-top">
                    <div className="record-main">
                      <div className="record-title" style={{ color: 'var(--wa)' }}>
                        {formatARS(pg.montoPagado)}
                      </div>
                      <div className="record-meta">
                        <span>{formatDateAR(pg.fecha)}</span>
                        <span>· {pg.medioPago}</span>
                        {pg.presupuestoId && (
                          <span className="mono">· Presupuesto #{pg.presupuestoId.toUpperCase()}</span>
                        )}
                        {pg.notaRecibo && <span>· {pg.notaRecibo}</span>}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'trabajos' && (
          <div className="record-list">
            {clientHistorial.length === 0 ? (
              <div className="empty-state">Todavía no hay trabajos registrados en el historial.</div>
            ) : (
              clientHistorial.map((item, idx) => {
                const IconComp = item.icon;
                const r = item.raw;
                const total = Number(r.precioTotal || 0);
                const cobrado = Number(r.montoCobrado || 0);
                const debe = Math.max(0, total - cobrado);
                return (
                  <div key={`${item.kind}-${r.id || idx}`} className="record-card">
                    <div className="record-row-top">
                      <div className="record-main">
                        <div className="record-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <IconComp size={15} />
                          <span>{item.kind}</span>
                          {r.rubro ? ` · ${r.rubro}` : ''}
                        </div>
                        <div className="record-meta">
                          <span>{formatDateAR(item.date)}</span>
                          {r.normativaAplicable && <span>· {r.normativaAplicable}</span>}
                          {r.appCamaras && <span>· App: {r.appCamaras}</span>}
                          {r.proximoMantenimiento && (
                            <span>· Próx. mant.: {formatDateAR(r.proximoMantenimiento)}</span>
                          )}
                        </div>
                        {(r.tituloDocumento || r.descripcion || r.detalleTrabajo || r.observacion) && (
                          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-2)' }}>
                            {r.tituloDocumento || r.descripcion || r.detalleTrabajo || r.observacion}
                          </p>
                        )}
                      </div>
                      {r.estado && <StatusBadge estado={r.estado} />}
                    </div>
                    {item.isCert && onOpenCertificadoPreview && (
                      <div className="record-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          onClick={() => onOpenCertificadoPreview(r)}
                        >
                          <FileCheck2 size={13} />
                          <span>Ver / Descargar PDF</span>
                        </button>
                      </div>
                    )}
                    {total > 0 && (
                      <div className="financial-strip">
                        <div>
                          <span className="lbl">Total</span>
                          <span className="val">{formatARS(total)}</span>
                        </div>
                        <div>
                          <span className="lbl">Cobrado</span>
                          <span className="val" style={{ color: 'var(--wa)' }}>
                            {formatARS(cobrado)}
                          </span>
                        </div>
                        <div>
                          <span className="lbl">Pendiente</span>
                          <span className="val" style={{ color: debe > 0 ? 'var(--danger)' : 'var(--wa)' }}>
                            {formatARS(debe)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'agenda' && (
          <div className="record-list">
            {clientAgenda.length === 0 ? (
              <div className="empty-state">No hay turnos agendados para este cliente.</div>
            ) : (
              clientAgenda.map((ag) => (
                <div key={ag.id} className="record-card">
                  <div className="record-row-top">
                    <div className="record-main">
                      <div className="record-title">{ag.rubro}</div>
                      <div className="record-meta">
                        <span>{formatDateTimeAR(ag.fechaHora)}</span>
                      </div>
                      {ag.detalleVisita && (
                        <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-2)' }}>
                          {ag.detalleVisita}
                        </p>
                      )}
                    </div>
                    <StatusBadge estado={ag.estado} />
                  </div>
                  <div className="record-actions">
                    {onOpenAgendaPreview && (
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        onClick={() => onOpenAgendaPreview(ag)}
                      >
                        <FileCheck2 size={13} />
                        <span>Comprobante PDF</span>
                      </button>
                    )}
                    {client.telefono && (
                      <button
                        type="button"
                        className="btn btn-wa-soft btn-xs"
                        onClick={() =>
                          onOpenWhatsApp(
                            client,
                            buildAgendaReminderMessage(ag, client, data.configEmpresa.nombreEmpresa)
                          )
                        }
                      >
                        <MessageCircle size={13} />
                        <span>Recordar turno por WA</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
