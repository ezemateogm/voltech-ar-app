export function generateShortId() {
  const chars = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getNextClientId(clientes) {
  const maxNum = clientes.reduce((acc, c) => {
    const n = Number.parseInt(String(c.id), 10);
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 0);
  return String(maxNum + 1);
}

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function nowDateTimeISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

export function addMonthsISO(isoDate, months = 6) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function addDaysISO(isoDate, days = 15) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}

export function diffDaysISO(targetISO, baseISO = todayISO()) {
  if (!targetISO || !baseISO) return null;
  const [ty, tm, td] = String(targetISO).slice(0, 10).split('-').map(Number);
  const [by, bm, bd] = String(baseISO).slice(0, 10).split('-').map(Number);
  if (!ty || !tm || !td || !by || !bm || !bd) return null;
  const targetMs = Date.UTC(ty, tm - 1, td);
  const baseMs = Date.UTC(by, bm - 1, bd);
  return Math.round((targetMs - baseMs) / 86400000);
}

export function formatDateAR(iso) {
  if (!iso) return '—';
  const clean = String(iso).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTimeAR(isoDT) {
  if (!isoDT) return '—';
  const [datePart, timePart] = String(isoDT).split('T');
  const d = formatDateAR(datePart);
  if (!timePart) return d;
  return `${d} · ${timePart.slice(0, 5)} hs`;
}

export function formatARS(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatARSExact(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function getStatusMeta(estadoRaw) {
  const est = String(estadoRaw || 'PENDIENTE').toUpperCase().trim();
  if (est === 'APROBADO' || est === 'PAGADO' || est === 'APTO' || est === 'CUMPLE' || est === 'HABILITADO') {
    return { label: est, tone: 'success' };
  }
  if (est === 'FINALIZADO') {
    return { label: 'FINALIZADO', tone: 'info' };
  }
  if (est === 'EN CURSO' || est === 'CONDICIONAL') {
    return { label: est, tone: 'warning' };
  }
  if (est === 'RECHAZADO' || est === 'CANCELADO' || est === 'OBSERVADO' || est === 'NO APTO' || est === 'NO CUMPLE') {
    return { label: est, tone: 'danger' };
  }
  if (est === 'BORRADOR') {
    return { label: 'BORRADOR', tone: 'neutral' };
  }
  return { label: est || 'PENDIENTE', tone: 'warning' };
}

export function isBudgetBillableDebt(presupuesto, totalPagado = 0) {
  const est = String(presupuesto?.estado || '').toUpperCase().trim();
  if (est === 'RECHAZADO') return false;
  if (est === 'APROBADO' || est === 'FINALIZADO') return true;
  return Number(totalPagado || 0) > 0;
}

export function computePresupuestoFinancials(presupuesto, pagos) {
  const linkedPagos = pagos.filter((p) => p.presupuestoId === presupuesto.id);
  const totalPagado = linkedPagos.reduce((sum, p) => sum + Number(p.montoPagado || 0), 0);
  const totalPresupuesto = Number(presupuesto.totalPresupuesto || 0);
  const saldoPendiente = Math.max(0, totalPresupuesto - totalPagado);
  const isBillableDebt = isBudgetBillableDebt(presupuesto, totalPagado);
  return {
    totalPresupuesto,
    totalPagado,
    saldoPendiente,
    isBillableDebt,
    pagosCount: linkedPagos.length,
    linkedPagos,
  };
}
