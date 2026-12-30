import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Edit3,
  FileText,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  computePresupuestoFinancials,
  formatARS,
  formatARSExact,
  formatDateAR,
  generateShortId,
  todayISO,
} from '../utils/formatters';
import { buildDebtReminderMessage } from '../utils/contact';
import { ContactButtons, Modal } from './SharedUI';

const MEDIOS_PAGO = ['Transferencia', 'Efectivo', 'Mercado Pago', 'Tarjeta', 'Cheque', 'Otro'];

export function PagoModal({
  clientes,
  presupuestos,
  pagos,
  defaultClientId,
  defaultPresupuestoId,
  onSave,
  onClose,
}) {
  const [clienteId, setClienteId] = useState(defaultClientId || (clientes[0]?.id ?? ''));
  const [presupuestoId, setPresupuestoId] = useState(defaultPresupuestoId || '');
  const [fecha, setFecha] = useState(todayISO());
  const [montoPagado, setMontoPagado] = useState('');
  const [medioPago, setMedioPago] = useState('Transferencia');
  const [notaRecibo, setNotaRecibo] = useState('');

  const clientQuotes = useMemo(() => {
    return presupuestos
      .filter((p) => !clienteId || p.clienteId === clienteId)
      .map((p) => ({
        ...p,
        fin: computePresupuestoFinancials(p, pagos),
      }));
  }, [presupuestos, pagos, clienteId]);

  const selectedQuote = clientQuotes.find((q) => q.id === presupuestoId);

  const handleSubmit = (e) => {
    e.preventDefault();
    const monto = Number(montoPagado || 0);
    if (!clienteId || monto <= 0) return;
    onSave({
      id: generateShortId(),
      fecha,
      clienteId,
      presupuestoId,
      montoPagado: monto,
      medioPago,
      notaRecibo: notaRecibo.trim(),
    });
  };

  return (
    <Modal
      title="Registrar Pago / Seña"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" form="pago-form" className="btn btn-primary">
            Guardar Pago
          </button>
        </>
      }
    >
      <form id="pago-form" onSubmit={handleSubmit} className="form-grid">
        <div className="field">
          <label>Cliente *</label>
          <select
            className="select"
            required
            value={clienteId}
            onChange={(e) => {
              setClienteId(e.target.value);
              setPresupuestoId('');
            }}
          >
            <option value="">-- Seleccionar cliente --</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                #{c.id} · {c.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Presupuesto asociado</label>
          <select
            className="select"
            value={presupuestoId}
            onChange={(e) => setPresupuestoId(e.target.value)}
          >
            <option value="">Pago general / sin presupuesto vinculado</option>
            {clientQuotes.map((q) => (
              <option key={q.id} value={q.id}>
                #{q.id.toUpperCase()} · {q.rubro} (Saldo: {formatARS(q.fin.saldoPendiente)})
              </option>
            ))}
          </select>
        </div>

        {selectedQuote && (
          <div className="card card-pad" style={{ background: 'var(--surface-2)', fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                Saldo pendiente de #{selectedQuote.id.toUpperCase()}:{' '}
                <strong className="mono" style={{ color: 'var(--danger)' }}>
                  {formatARS(selectedQuote.fin.saldoPendiente)}
                </strong>
              </div>
              {selectedQuote.fin.saldoPendiente > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => setMontoPagado(String(selectedQuote.fin.saldoPendiente))}
                >
                  Completar saldo
                </button>
              )}
            </div>
          </div>
        )}

        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Monto pagado ($) *</label>
            <input
              type="number"
              min="1"
              step="any"
              required
              className="input mono"
              placeholder="Ej: 500000"
              value={montoPagado}
              onChange={(e) => setMontoPagado(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Fecha de pago *</label>
            <input
              type="date"
              required
              className="input"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Medio de pago</label>
            <select
              className="select"
              value={medioPago}
              onChange={(e) => setMedioPago(e.target.value)}
            >
              {MEDIOS_PAGO.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Nota / N° Recibo</label>
            <input
              className="input"
              placeholder="Ej: Seña 50% / Comprobante #..."
              value={notaRecibo}
              onChange={(e) => setNotaRecibo(e.target.value)}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function DeudoresModule({
  data,
  onRegisterPago,
  onPreviewPresupuesto,
  onMarkTaskPaid,
  onZeroOutTask,
  onMarkAllClientTasksPaid,
  onEditTask,
  onDeleteTask,
  onOpenWhatsApp,
  onOpenClient,
}) {
  const [activePanel, setActivePanel] = useState('presupuestos');
  const dropdownPanelRef = useRef(null);

  const clientMap = useMemo(() => {
    const map = {};
    data.clientes.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [data.clientes]);

  // Primary debtors: Approved/Finalized presupuestos with saldoPendiente > 0
  const budgetDebtors = useMemo(() => {
    const grouped = {};
    data.presupuestos.forEach((p) => {
      const fin = computePresupuestoFinancials(p, data.pagos);
      if (fin.isBillableDebt && fin.saldoPendiente > 0) {
        if (!grouped[p.clienteId]) {
          grouped[p.clienteId] = {
            clienteId: p.clienteId,
            client: clientMap[p.clienteId],
            totalDeuda: 0,
            items: [],
          };
        }
        grouped[p.clienteId].totalDeuda += fin.saldoPendiente;
        grouped[p.clienteId].items.push({ ...p, fin });
      }
    });
    return Object.values(grouped).sort((a, b) => b.totalDeuda - a.totalDeuda);
  }, [data.presupuestos, data.pagos, clientMap]);

  // Secondary debtors: Technical tasks (Electricidad, Refrigeración, Seguridad) with Saldo Pendiente > 0
  const taskDebtors = useMemo(() => {
    const grouped = {};
    const addRows = (rows, area, areaKey) => {
      rows.forEach((r) => {
        const total = Number(r.precioTotal || 0);
        const cobrado = Number(r.montoCobrado || 0);
        const saldo = Math.max(0, total - cobrado);
        if (saldo > 0) {
          if (!grouped[r.clienteId]) {
            grouped[r.clienteId] = {
              clienteId: r.clienteId,
              client: clientMap[r.clienteId],
              totalDeuda: 0,
              items: [],
            };
          }
          grouped[r.clienteId].totalDeuda += saldo;
          grouped[r.clienteId].items.push({ ...r, area, areaKey, saldo });
        }
      });
    };
    addRows(data.electricidad, 'ELECTRICIDAD', 'electricidad');
    addRows(data.refrigeracion, 'REFRIGERACIÓN', 'refrigeracion');
    addRows(data.seguridad, 'SEGURIDAD', 'seguridad');
    return Object.values(grouped).sort((a, b) => b.totalDeuda - a.totalDeuda);
  }, [data.electricidad, data.refrigeracion, data.seguridad, clientMap]);

  // Combined debtors across both Presupuestos and Trabajos sin Presupuesto (for Total General Pendiente)
  const combinedDebtors = useMemo(() => {
    const byClient = {};
    budgetDebtors.forEach((g) => {
      byClient[g.clienteId] = {
        clienteId: g.clienteId,
        client: g.client,
        budgetDeuda: g.totalDeuda,
        taskDeuda: 0,
        totalDeuda: g.totalDeuda,
        budgetItems: g.items,
        taskItems: [],
      };
    });
    taskDebtors.forEach((g) => {
      if (!byClient[g.clienteId]) {
        byClient[g.clienteId] = {
          clienteId: g.clienteId,
          client: g.client,
          budgetDeuda: 0,
          taskDeuda: g.totalDeuda,
          totalDeuda: g.totalDeuda,
          budgetItems: [],
          taskItems: g.items,
        };
      } else {
        byClient[g.clienteId].taskDeuda = g.totalDeuda;
        byClient[g.clienteId].totalDeuda += g.totalDeuda;
        byClient[g.clienteId].taskItems = g.items;
      }
    });
    return Object.values(byClient).sort((a, b) => b.totalDeuda - a.totalDeuda);
  }, [budgetDebtors, taskDebtors]);

  const totalBudgetDebt = budgetDebtors.reduce((s, d) => s + d.totalDeuda, 0);
  const totalTaskDebt = taskDebtors.reduce((s, d) => s + d.totalDeuda, 0);
  const totalGeneralDebt = totalBudgetDebt + totalTaskDebt;
  const totalBudgetItems = budgetDebtors.reduce((s, d) => s + d.items.length, 0);
  const totalTaskItems = taskDebtors.reduce((s, d) => s + d.items.length, 0);

  const toggleKpiDropdown = (target) => {
    setActivePanel((cur) => {
      const next = cur === target ? null : target;
      if (next) {
        setTimeout(() => {
          dropdownPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 40);
      }
      return next;
    });
  };

  const renderBudgetItemRow = (item, clienteId) => (
    <div
      key={`pres-${item.id}`}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        padding: '8px 10px',
        borderRadius: 8,
        background: 'var(--surface-2)',
        fontSize: 13,
      }}
    >
      <div style={{ minWidth: 0, flex: '1 1 200px' }}>
        <span className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>
          Presupuesto N° {item.numeroVisible || item.id.toUpperCase()}
        </span>{' '}
        <span>· {formatDateAR(item.fecha)}</span>{' '}
        <span>· {item.rubro}</span>
        {item.titulo || item.detalle ? (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {item.titulo || item.detalle}
          </div>
        ) : null}
        <div style={{ fontSize: 11.5, color: 'var(--text-2)', marginTop: 2 }}>
          Total: <span className="mono">{formatARS(item.fin.totalPresupuesto)}</span> · Abonado:{' '}
          <span className="mono">{formatARS(item.fin.totalPagado)}</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <span className="mono" style={{ fontWeight: 700, color: 'var(--danger)' }}>
          {formatARS(item.fin.saldoPendiente)}
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={() => onPreviewPresupuesto(item)}
        >
          <FileText size={12} />
          <span>PDF</span>
        </button>
        <button
          type="button"
          className="btn btn-primary btn-xs"
          onClick={() => onRegisterPago(clienteId, item.id)}
        >
          <DollarSign size={12} />
          <span>Cobrar</span>
        </button>
      </div>
    </div>
  );

  const renderTaskItemRow = (item) => (
    <div
      key={`task-${item.areaKey}-${item.id}`}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        padding: '8px 10px',
        borderRadius: 8,
        background: 'var(--surface-2)',
        fontSize: 13,
      }}
    >
      <div style={{ minWidth: 0, flex: '1 1 200px' }}>
        <span className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>
          #{item.id.toUpperCase()}
        </span>{' '}
        <span>· {formatDateAR(item.fecha)}</span>{' '}
        <span>· {item.area} (Sin presup.)</span>
        {item.detalle || item.descripcion ? (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {item.detalle || item.descripcion}
          </div>
        ) : null}
        <div style={{ fontSize: 11.5, color: 'var(--text-2)', marginTop: 2 }}>
          Total: <span className="mono">{formatARS(item.precioTotal)}</span> · Cobrado:{' '}
          <span className="mono">{formatARS(item.montoCobrado)}</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <span className="mono" style={{ fontWeight: 700, color: 'var(--danger)' }}>
          {formatARS(item.saldo)}
        </span>
        {onMarkTaskPaid && (
          <button
            type="button"
            className="btn btn-wa btn-xs"
            onClick={() => onMarkTaskPaid(item.areaKey, item)}
            title="Marcar este trabajo como pagado en su totalidad"
          >
            <CheckCircle2 size={12} />
            <span>Pagado ($0)</span>
          </button>
        )}
        {onZeroOutTask && (
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={() => onZeroOutTask(item.areaKey, item)}
            title="Dejar precio y saldo en $0 (por ejemplo si ya está incluido en un presupuesto)"
          >
            <span>En $0</span>
          </button>
        )}
        {onEditTask && (
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={() => onEditTask(item.areaKey, item)}
          >
            <Edit3 size={12} />
            <span>Editar</span>
          </button>
        )}
        {onDeleteTask && (
          <button
            type="button"
            className="btn btn-danger-soft btn-xs"
            onClick={() => onDeleteTask(item.areaKey, item)}
            aria-label="Eliminar trabajo"
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>
    </div>
  );

  const panelMeta =
    activePanel === 'presupuestos'
      ? {
          title: 'Clientes asignados · Deuda en Presupuestos',
          subtitle: `${budgetDebtors.length} cliente(s) · ${totalBudgetItems} presupuesto(s)`,
          amount: totalBudgetDebt,
          groups: budgetDebtors,
          emptyMsg: 'No hay clientes con deuda en presupuestos.',
        }
      : activePanel === 'trabajos'
        ? {
            title: 'Clientes asignados · Trabajos sin Presupuesto',
            subtitle: `${taskDebtors.length} cliente(s) · ${totalTaskItems} trabajo(s) técnico(s)`,
            amount: totalTaskDebt,
            groups: taskDebtors,
            emptyMsg: 'No hay clientes con trabajos sin presupuestar pendientes.',
          }
        : activePanel === 'general'
          ? {
              title: 'Clientes asignados · Total General Pendiente',
              subtitle: `${combinedDebtors.length} cliente(s) en total · ${totalBudgetItems} presup. + ${totalTaskItems} trab. sin presup.`,
              amount: totalGeneralDebt,
              groups: combinedDebtors,
              emptyMsg: 'No hay clientes con deuda pendiente.',
            }
          : null;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Deudores</h1>
          <p className="page-subtitle">
            Tocá cualquier tarjeta (<strong>Deuda en Presupuestos</strong>, <strong>Trabajos sin Presupuesto</strong> o <strong>Total General Pendiente</strong>) para desplegar la lista de clientes asignados.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => onRegisterPago()}>
          <Plus size={16} />
          <span>Registrar Pago</span>
        </button>
      </div>

      <div className="summary-strip">
        <button
          type="button"
          className={`kpi-box clickable ${activePanel === 'presupuestos' ? 'active' : ''}`}
          onClick={() => toggleKpiDropdown('presupuestos')}
        >
          <div className="kpi-label">Deuda en Presupuestos</div>
          <div className="kpi-value danger mono">{formatARS(totalBudgetDebt)}</div>
          <div className="kpi-hint">
            <span>{activePanel === 'presupuestos' ? 'Ocultar clientes' : `Ver clientes (${budgetDebtors.length})`}</span>
            {activePanel === 'presupuestos' ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </div>
        </button>

        <button
          type="button"
          className={`kpi-box clickable ${activePanel === 'presupuestos' ? 'active' : ''}`}
          onClick={() => toggleKpiDropdown('presupuestos')}
        >
          <div className="kpi-label">Clientes con saldo (Presup.)</div>
          <div className="kpi-value mono">{budgetDebtors.length}</div>
          <div className="kpi-hint">
            <span>{totalBudgetItems} presupuesto(s)</span>
            {activePanel === 'presupuestos' ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </div>
        </button>

        <button
          type="button"
          className={`kpi-box clickable ${activePanel === 'trabajos' ? 'active' : ''}`}
          onClick={() => toggleKpiDropdown('trabajos')}
        >
          <div className="kpi-label">Trabajos sin Presupuesto</div>
          <div className="kpi-value danger mono">{formatARS(totalTaskDebt)}</div>
          <div className="kpi-hint">
            <span>{activePanel === 'trabajos' ? 'Ocultar clientes' : `Ver clientes (${taskDebtors.length})`}</span>
            {activePanel === 'trabajos' ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </div>
        </button>

        <button
          type="button"
          className={`kpi-box clickable ${activePanel === 'general' ? 'active' : ''}`}
          onClick={() => toggleKpiDropdown('general')}
        >
          <div className="kpi-label">Total General Pendiente</div>
          <div className="kpi-value danger mono">{formatARS(totalGeneralDebt)}</div>
          <div className="kpi-hint">
            <span>{activePanel === 'general' ? 'Ocultar clientes' : `Ver todos (${combinedDebtors.length})`}</span>
            {activePanel === 'general' ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </div>
        </button>
      </div>

      <div className="chip-row">
        <button
          type="button"
          className={`chip ${activePanel === 'presupuestos' ? 'active' : ''}`}
          onClick={() => toggleKpiDropdown('presupuestos')}
        >
          Deuda en Presupuestos ({budgetDebtors.length})
        </button>
        <button
          type="button"
          className={`chip ${activePanel === 'trabajos' ? 'active' : ''}`}
          onClick={() => toggleKpiDropdown('trabajos')}
        >
          Trabajos sin Presupuesto ({taskDebtors.length})
        </button>
        <button
          type="button"
          className={`chip ${activePanel === 'general' ? 'active' : ''}`}
          onClick={() => toggleKpiDropdown('general')}
        >
          Total General ({combinedDebtors.length})
        </button>
      </div>

      {panelMeta && (
        <div ref={dropdownPanelRef} className="debt-section-card">
          <button
            type="button"
            className="debt-section-toggle open"
            onClick={() => setActivePanel(null)}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text)' }}>
                {panelMeta.title}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                {panelMeta.subtitle} · Tocá aquí para cerrar desplegable
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="badge badge-danger mono" style={{ fontSize: 12.5 }}>
                {formatARSExact(panelMeta.amount)}
              </span>
              <ChevronUp size={18} />
            </div>
          </button>

          {panelMeta.groups.length === 0 ? (
            <div className="empty-state">
              <AlertCircle size={24} style={{ marginBottom: 6 }} />
              <div>{panelMeta.emptyMsg}</div>
            </div>
          ) : (
            <>
              {/* Quick index of clients assigned to this KPI */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 6,
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', alignSelf: 'center', marginRight: 4 }}>
                  Clientes asignados:
                </span>
                {panelMeta.groups.map((g) => (
                  <button
                    key={`pill-${activePanel}-${g.clienteId}`}
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={() => g.client && onOpenClient(g.client)}
                    title="Abrir ficha del cliente"
                  >
                    <span>{g.client?.nombre || `Cliente #${g.clienteId}`}</span>
                    <span className="mono" style={{ color: 'var(--danger)', fontWeight: 700 }}>
                      {formatARS(g.totalDeuda)}
                    </span>
                  </button>
                ))}
              </div>

              <div className="record-list">
                {panelMeta.groups.map((group) => {
                  const budgetList =
                    activePanel === 'presupuestos'
                      ? group.items
                      : activePanel === 'general'
                        ? group.budgetItems
                        : [];
                  const taskList =
                    activePanel === 'trabajos'
                      ? group.items
                      : activePanel === 'general'
                        ? group.taskItems
                        : [];

                  return (
                    <div key={`${activePanel}-${group.clienteId}`} className="record-card">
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
                                fontSize: 16,
                                textDecoration: group.client ? 'underline' : 'none',
                              }}
                              onClick={() => group.client && onOpenClient(group.client)}
                            >
                              {group.client?.nombre || `Cliente #${group.clienteId}`}
                            </button>
                            <span className="badge badge-danger mono" style={{ fontSize: 12.5 }}>
                              {formatARSExact(group.totalDeuda)}
                            </span>
                          </div>

                          {activePanel === 'general' && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                              {group.budgetDeuda > 0 && (
                                <span className="badge badge-info" style={{ fontSize: 11 }}>
                                  Presupuestos: {formatARS(group.budgetDeuda)}
                                </span>
                              )}
                              {group.taskDeuda > 0 && (
                                <span className="badge badge-warning" style={{ fontSize: 11 }}>
                                  Sin presupuestar: {formatARS(group.taskDeuda)}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="record-meta">
                            {group.client?.telefono && <span className="mono">{group.client.telefono}</span>}
                            {group.client?.localidad && <span>· {group.client.localidad}</span>}
                          </div>
                        </div>

                        <div className="record-actions">
                          {taskList.length > 0 && onMarkAllClientTasksPaid && (
                            <button
                              type="button"
                              className="btn btn-wa-soft btn-xs"
                              onClick={() => onMarkAllClientTasksPaid(taskList)}
                            >
                              <CheckCircle2 size={13} />
                              <span>Saldar trab. ($0)</span>
                            </button>
                          )}
                          {group.client && (
                            <ContactButtons
                              client={group.client}
                              compact
                              onOpenWhatsApp={(cl) =>
                                onOpenWhatsApp(
                                  cl,
                                  buildDebtReminderMessage(
                                    cl,
                                    group.totalDeuda,
                                    data.configEmpresa.nombreEmpresa
                                  )
                                )
                              }
                            />
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {budgetList.map((item) => renderBudgetItemRow(item, group.clienteId))}
                        {taskList.map((item) => renderTaskItemRow(item))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function PagosModule({ data, onNewPago, onDeletePago, onOpenClient }) {
  const [query, setQuery] = useState('');

  const clientMap = useMemo(() => {
    const map = {};
    data.clientes.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [data.clientes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.pagos]
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
      .filter((p) => {
        if (!q) return true;
        const cl = clientMap[p.clienteId]?.nombre?.toLowerCase() || '';
        return (
          cl.includes(q) ||
          (p.presupuestoId || '').toLowerCase().includes(q) ||
          (p.medioPago || '').toLowerCase().includes(q) ||
          (p.notaRecibo || '').toLowerCase().includes(q)
        );
      });
  }, [data.pagos, clientMap, query]);

  const totalCobrado = data.pagos.reduce((s, p) => s + Number(p.montoPagado || 0), 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pagos</h1>
          <p className="page-subtitle">
            Historial de cobros, señas y transferencias imputadas a presupuestos y clientes.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => onNewPago()}>
          <Plus size={16} />
          <span>Registrar Pago</span>
        </button>
      </div>

      <div className="summary-strip">
        <div className="kpi-box">
          <div className="kpi-label">Total Cobrado en Pagos</div>
          <div className="kpi-value success mono">{formatARS(totalCobrado)}</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Cantidad de recibos</div>
          <div className="kpi-value mono">{data.pagos.length}</div>
        </div>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            className="search-input"
            placeholder="Buscar por cliente, presupuesto, medio de pago o nota..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">No hay pagos registrados.</div>
      ) : (
        <div className="record-list">
          {filtered.map((pg) => {
            const client = clientMap[pg.clienteId];
            return (
              <div key={pg.id} className="record-card">
                <div className="record-row-top">
                  <div className="record-main">
                    <div className="record-title" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="mono" style={{ color: 'var(--wa)', fontWeight: 800 }}>
                        {formatARS(pg.montoPagado)}
                      </span>
                      <button
                        type="button"
                        style={{
                          border: 'none',
                          background: 'transparent',
                          padding: 0,
                          fontWeight: 700,
                          textDecoration: client ? 'underline' : 'none',
                        }}
                        onClick={() => client && onOpenClient(client)}
                      >
                        {client?.nombre || `Cliente #${pg.clienteId}`}
                      </button>
                    </div>
                    <div className="record-meta">
                      <span>{formatDateAR(pg.fecha)}</span>
                      <span>· {pg.medioPago}</span>
                      {pg.presupuestoId && (
                        <span className="mono">· Presup. #{pg.presupuestoId.toUpperCase()}</span>
                      )}
                      {pg.notaRecibo && <span>· {pg.notaRecibo}</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-xs"
                    onClick={() => onDeletePago(pg.id)}
                    aria-label="Eliminar pago"
                  >
                    <Trash2 size={13} />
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
