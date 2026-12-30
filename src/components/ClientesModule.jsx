import React, { useMemo, useState } from 'react';
import { MapPin, Plus, Search, User } from 'lucide-react';
import {
  computePresupuestoFinancials,
  formatARS,
  formatDateAR,
  getNextClientId,
  todayISO,
} from '../utils/formatters';
import { ContactButtons, Modal } from './SharedUI';

export function ClientFormModal({ initial, clientes, onSave, onClose }) {
  const isEditing = Boolean(initial?.id);
  const [nombre, setNombre] = useState(initial?.nombre || '');
  const [telefono, setTelefono] = useState(initial?.telefono || '');
  const [direccion, setDireccion] = useState(initial?.direccion || '');
  const [localidad, setLocalidad] = useState(initial?.localidad || '');
  const [fecha, setFecha] = useState(initial?.fecha || todayISO());
  const [notas, setNotas] = useState(initial?.notas || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    onSave({
      id: initial?.id || getNextClientId(clientes),
      nombre: nombre.trim(),
      telefono: telefono.trim(),
      direccion: direccion.trim(),
      localidad: localidad.trim(),
      fecha,
      notas: notas.trim(),
    });
  };

  return (
    <Modal
      title={isEditing ? `Editar Cliente #${initial.id}` : 'Nuevo Cliente'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" form="client-form" className="btn btn-primary">
            {isEditing ? 'Guardar Cambios' : 'Dar de Alta Cliente'}
          </button>
        </>
      }
    >
      <form id="client-form" onSubmit={handleSubmit} className="form-grid">
        <div className="field">
          <label>Nombre y Apellido / Razón Social *</label>
          <input
            className="input"
            required
            placeholder="Ej: Juan Pérez / Comercio S.R.L."
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Teléfono / WhatsApp</label>
            <input
              type="tel"
              className="input mono"
              placeholder="Ej: 1150000000 o +54 9 11..."
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Fecha de alta</label>
            <input
              type="date"
              className="input"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Dirección</label>
            <input
              className="input"
              placeholder="Calle, manzana, lote, piso..."
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Localidad</label>
            <input
              className="input"
              placeholder="Ej: Ciudad / Localidad"
              value={localidad}
              onChange={(e) => setLocalidad(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label>Notas del cliente (opcional)</label>
          <textarea
            className="textarea"
            rows={2}
            placeholder="Horarios de atención, referencias de domicilio, CUIT..."
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}

export function ClientesModule({
  data,
  onNewClient,
  onSelectClient,
  onOpenWhatsApp,
}) {
  const [query, setQuery] = useState('');
  const [onlyDebtors, setOnlyDebtors] = useState(false);

  const clientStats = useMemo(() => {
    const map = {};
    data.clientes.forEach((c) => {
      map[c.id] = { presupuestos: 0, debe: 0, aprobados: 0 };
    });
    data.presupuestos.forEach((p) => {
      if (!map[p.clienteId]) return;
      map[p.clienteId].presupuestos += 1;
      if (String(p.estado).toUpperCase() === 'APROBADO') {
        map[p.clienteId].aprobados += 1;
      }
      const fin = computePresupuestoFinancials(p, data.pagos);
      if (fin.isBillableDebt) {
        map[p.clienteId].debe += fin.saldoPendiente;
      }
    });
    return map;
  }, [data.clientes, data.presupuestos, data.pagos]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.clientes.filter((c) => {
      if (onlyDebtors && (clientStats[c.id]?.debe || 0) <= 0) return false;
      if (!q) return true;
      return (
        String(c.id).toLowerCase().includes(q) ||
        (c.nombre || '').toLowerCase().includes(q) ||
        (c.telefono || '').toLowerCase().includes(q) ||
        (c.direccion || '').toLowerCase().includes(q) ||
        (c.localidad || '').toLowerCase().includes(q)
      );
    });
  }, [data.clientes, clientStats, query, onlyDebtors]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Clientes</h1>
          <p className="page-subtitle">
            Toca un cliente para ver su historial completo, presupuestos, pagos y deuda. Llamada y WhatsApp en 1 toque.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onNewClient}>
          <Plus size={16} />
          <span>Nuevo Cliente</span>
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            className="search-input"
            placeholder="Buscar cliente por nombre, teléfono o dirección..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button
          type="button"
          className={`chip ${onlyDebtors ? 'active' : ''}`}
          onClick={() => setOnlyDebtors((v) => !v)}
        >
          Solo con saldo pendiente
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <User size={26} style={{ marginBottom: 6 }} />
          <div>No se encontraron clientes.</div>
        </div>
      ) : (
        <div className="record-list">
          {filtered.map((c) => {
            const st = clientStats[c.id] || { presupuestos: 0, debe: 0, aprobados: 0 };
            return (
              <div
                key={c.id}
                className="record-card"
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectClient(c)}
              >
                <div className="record-row-top">
                  <div className="record-main">
                    <div className="record-title" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <span
                        className="mono"
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: 6,
                          background: 'var(--surface-2)',
                          color: 'var(--text-2)',
                        }}
                      >
                        #{c.id}
                      </span>
                      <span>{c.nombre}</span>
                      {st.debe > 0 && (
                        <span className="badge badge-danger mono">Debe {formatARS(st.debe)}</span>
                      )}
                      {st.aprobados > 0 && (
                        <span className="badge badge-success">Presup. Aprobado</span>
                      )}
                    </div>
                    <div className="record-meta">
                      {(c.direccion || c.localidad) && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <MapPin size={12} />
                          {[c.direccion, c.localidad].filter(Boolean).join(' · ')}
                        </span>
                      )}
                      {c.telefono && <span className="mono">· {c.telefono}</span>}
                      {c.fecha && <span>· Alta {formatDateAR(c.fecha)}</span>}
                    </div>
                  </div>

                  <div className="record-actions">
                    <ContactButtons
                      client={c}
                      compact
                      onOpenWhatsApp={(cl) => onOpenWhatsApp(cl)}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
