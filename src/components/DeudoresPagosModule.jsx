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
  const [sourceTab, setSourceTab] = useState('ambos');
  const [openPresupuestos, setOpenPresupuestos] = useState(true);
  const [openTrabajos, setOpenTrabajos] = useState(true);
  const budgetSectionRef = useRef(null);
  const taskSectionRef = useRef(null);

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

  const totalBudgetDebt = budgetDebtors.reduce((s, d) => s + d.totalDeuda, 0);
  const totalTaskDebt = taskDebtors.reduce((s, d) => s + d.totalDeuda, 0);
  const totalBudgetItems = budgetDebtors.reduce((s, d) => s + d.items.length, 0);
  const totalTaskItems = taskDebtors.reduce((s, d) => s + d.items.length, 0);

  const handleKpiSelect = (target) => {
    if (target === 'presupuestos') {
      if (sourceTab === 'presupuestos' && openPresupuestos) {
        setSourceTab('ambos');
        setOpenPresupuestos(true);
        setOpenTrabajos(true);
      } else {
        setSourceTab('presupuestos');
        setOpenPresupuestos(true);
        setTimeout(() => {
          budgetSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 40);
      }
      return;
    }
    if (target === 'trabajos') {
      if (sourceTab === 'trabajos' && openTrabajos) {
        setSourceTab('ambos');
        setOpenPresupuestos(true);
        setOpenTrabajos(true);
      } else {
        setSourceTab('trabajos');
        setOpenTrabajos(true);
        setTimeout(() => {
          taskSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 40);
      }
      return;
    }
    setSourceTab('ambos');
    setOpenPresupuestos(true);
    setOpenTrabajos(true);
  };

  const renderGroupList = (groups, kind) => {
    if (groups.length === 0) {
      return (
        <div className="empty-state">
          <AlertCircle size={24} style={{ marginBottom: 6 }} />
          <div>
            {kind === 'presupuestos'
              ? 'No hay trabajos presupuestados con saldo pendiente.'
              : 'No hay trabajos sin presupuestar con saldo pendiente.'}
          </div>
        </div>
      );
    }

    return (
      <div className="record-list">
        {groups.map((group) => (
          <div key={`${kind}-${group.clienteId}`} className="record-card">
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
                <div className="record-meta">
                  {group.client?.telefono && <span className="mono">{group.client.telefono}</span>}
                  {group.client?.localidad && <span>· {group.client.localidad}</span>}
                </div>
              </div>

              <div className="record-actions">
                {kind === 'trabajos' && onMarkAllClientTasksPaid && group.items.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-wa-soft btn-xs"
                    onClick={() => onMarkAllClientTasksPaid(group.items)}
                  >
                    <CheckCircle2 size={13} />
                    <span>Saldar todo ($0)</span>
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
              {group.items.map((item) => (
                <div
                  key={`${kind}-${item.id}`}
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
                      {kind === 'presupuestos'
                        ? `Presupuesto N° ${item.numeroVisible || item.id.toUpperCase()}`
                        : `#${item.id.toUpperCase()}`}
                    </span>{' '}
                    <span>· {formatDateAR(item.fecha)}</span>{' '}
                    <span>· {item.area || item.rubro}</span>
                    {item.titulo || item.detalle || item.descripcion ? (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        {item.titulo || item.detalle || item.descripcion}
                      </div>
                    ) : null}
                    {kind === 'presupuestos' ? (
                      <div style={{ fontSize: 11.5, color: 'var(--text-2)', marginTop: 2 }}>
                        Total: <span className="mono">{formatARS(item.fin.totalPresupuesto)}</span> · Abonado:{' '}
                        <span className="mono">{formatARS(item.fin.totalPagado)}</span>
                      </div>
                    ) : (
                      <div style={{ fontSize: 11.5, color: 'var(--text-2)', marginTop: 2 }}>
                        Total: <span className="mono">{formatARS(item.precioTotal)}</span> · Cobrado:{' '}
                        <span className="mono">{formatARS(item.montoCobrado)}</span>
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                    <span className="mono" style={{ fontWeight: 700, color: 'var(--danger)' }}>
                      {formatARS(kind === 'presupuestos' ? item.fin.saldoPendiente : item.saldo)}
                    </span>
                    {kind === 'presupuestos' ? (
                      <>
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
                          onClick={() => onRegisterPago(group.clienteId, item.id)}
                        >
                          <DollarSign size={12} />
                          <span>Cobrar</span>
                        </button>
                      </>
                    ) : (
                      <>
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
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Deudores</h1>
          <p className="page-subtitle">
            Tocá cualquier tarjeta de resumen para desplegar el listado de trabajos presupuestados o sin presupuestar.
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
          className={`kpi-box clickable ${sourceTab === 'presupuestos' ? 'active' : ''}`}
          onClick={() => handleKpiSelect('presupuestos')}
        >
          <div className="kpi-label">Deuda en Presupuestos</div>
          <div className="kpi-value danger mono">{formatARS(totalBudgetDebt)}</div>
          <div className="kpi-hint">
            <span>{sourceTab === 'presupuestos' ? 'Mostrando listado (ver ambos)' : 'Desplegar presupuestados'}</span>
            {sourceTab === 'presupuestos' ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </div>
        </button>

        <button
          type="button"
          className={`kpi-box clickable ${sourceTab === 'presupuestos' ? 'active' : ''}`}
          onClick={() => handleKpiSelect('presupuestos')}
        >
          <div className="kpi-label">Clientes con saldo (Presup.)</div>
          <div className="kpi-value mono">{budgetDebtors.length}</div>
          <div className="kpi-hint">
            <span>{totalBudgetItems} trabajo(s)</span>
            <ChevronDown size={13} />
          </div>
        </button>

        <button
          type="button"
          className={`kpi-box clickable ${sourceTab === 'trabajos' ? 'active' : ''}`}
          onClick={() => handleKpiSelect('trabajos')}
        >
          <div className="kpi-label">Trabajos sin Presupuesto</div>
          <div className="kpi-value danger mono">{formatARS(totalTaskDebt)}</div>
          <div className="kpi-hint">
            <span>{sourceTab === 'trabajos' ? 'Mostrando listado (ver ambos)' : 'Desplegar sin presupuestar'}</span>
            {sourceTab === 'trabajos' ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </div>
        </button>

        <button
          type="button"
          className={`kpi-box clickable ${sourceTab === 'ambos' ? 'active' : ''}`}
          onClick={() => handleKpiSelect('ambos')}
        >
          <div className="kpi-label">Total General Pendiente</div>
          <div className="kpi-value danger mono">{formatARS(totalBudgetDebt + totalTaskDebt)}</div>
          <div className="kpi-hint">
            <span>{sourceTab === 'ambos' ? 'Desplegando ambos listados' : 'Desplegar ambos listados'}</span>
            {sourceTab === 'ambos' ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </div>
        </button>
      </div>

      <div className="chip-row">
        <button
          type="button"
          className={`chip ${sourceTab === 'ambos' ? 'active' : ''}`}
          onClick={() => handleKpiSelect('ambos')}
        >
          Todos (Ambos: {budgetDebtors.length + taskDebtors.length})
        </button>
        <button
          type="button"
          className={`chip ${sourceTab === 'presupuestos' ? 'active' : ''}`}
          onClick={() => handleKpiSelect('presupuestos')}
        >
          Trabajos Presupuestados ({budgetDebtors.length})
        </button>
        <button
          type="button"
          className={`chip ${sourceTab === 'trabajos' ? 'active' : ''}`}
          onClick={() => handleKpiSelect('trabajos')}
        >
          Trabajos sin Presupuesto ({taskDebtors.length})
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {(sourceTab === 'ambos' || sourceTab === 'presupuestos') && (
          <div ref={budgetSectionRef} className="debt-section-card">
            <button
              type="button"
              className={`debt-section-toggle ${openPresupuestos ? 'open' : ''}`}
              onClick={() => setOpenPresupuestos((v) => !v)}
            >
              <div>
                <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text)' }}>
                  Trabajos Presupuestados con Saldo
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  {budgetDebtors.length} cliente(s) · {totalBudgetItems} presupuesto(s)
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="badge badge-danger mono" style={{ fontSize: 12.5 }}>
                  {formatARSExact(totalBudgetDebt)}
                </span>
                {openPresupuestos ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </div>
            </button>
            {openPresupuestos && renderGroupList(budgetDebtors, 'presupuestos')}
          </div>
        )}

        {(sourceTab === 'ambos' || sourceTab === 'trabajos') && (
          <div ref={taskSectionRef} className="debt-section-card">
            <button
              type="button"
              className={`debt-section-toggle ${openTrabajos ? 'open' : ''}`}
              onClick={() => setOpenTrabajos((v) => !v)}
            >
              <div>
                <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text)' }}>
                  Trabajos sin Presupuestar (Electricidad / Refrigeración / Seguridad)
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  {taskDebtors.length} cliente(s) · {totalTaskItems} trabajo(s) técnico(s)
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="badge badge-danger mono" style={{ fontSize: 12.5 }}>
                  {formatARSExact(totalTaskDebt)}
                </span>
                {openTrabajos ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </div>
            </button>
            {openTrabajos && renderGroupList(taskDebtors, 'trabajos')}
          </div>
        )}
      </div>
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
