import { DEFAULT_COMPANY_CONFIG, INITIAL_SEED_DATA } from '../data/seedData';

const DB_NAME = 'voltech_ar_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'voltech_data_v1';
const LS_FALLBACK_KEY = 'voltech_ar_fallback_v1';

function cloneData(data) {
  return JSON.parse(JSON.stringify(data));
}

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function normalizeState(raw) {
  const base = cloneData(INITIAL_SEED_DATA);
  if (!raw || typeof raw !== 'object') return base;
  return {
    clientes: Array.isArray(raw.clientes) ? raw.clientes : base.clientes,
    presupuestos: Array.isArray(raw.presupuestos) ? raw.presupuestos : base.presupuestos,
    pagos: Array.isArray(raw.pagos) ? raw.pagos : base.pagos,
    agenda: Array.isArray(raw.agenda) ? raw.agenda : base.agenda,
    trabajos: Array.isArray(raw.trabajos) ? raw.trabajos : base.trabajos,
    mediciones: Array.isArray(raw.mediciones) ? raw.mediciones : base.mediciones,
    certificados: Array.isArray(raw.certificados) ? raw.certificados : base.certificados,
    refrigeracion: Array.isArray(raw.refrigeracion) ? raw.refrigeracion : base.refrigeracion,
    electricidad: Array.isArray(raw.electricidad) ? raw.electricidad : base.electricidad,
    seguridad: Array.isArray(raw.seguridad) ? raw.seguridad : base.seguridad,
    configEmpresa: {
      ...DEFAULT_COMPANY_CONFIG,
      ...(raw.configEmpresa || {}),
      nombreEmpresa: raw.configEmpresa?.nombreEmpresa || DEFAULT_COMPANY_CONFIG.nombreEmpresa,
      subtitulo: raw.configEmpresa?.subtitulo ?? DEFAULT_COMPANY_CONFIG.subtitulo,
      titular: raw.configEmpresa?.titular ?? DEFAULT_COMPANY_CONFIG.titular,
      matricula: raw.configEmpresa?.matricula ?? DEFAULT_COMPANY_CONFIG.matricula,
      telefono: raw.configEmpresa?.telefono ?? DEFAULT_COMPANY_CONFIG.telefono,
      email: raw.configEmpresa?.email ?? DEFAULT_COMPANY_CONFIG.email,
      direccion: raw.configEmpresa?.direccion ?? DEFAULT_COMPANY_CONFIG.direccion,
      pieDocumento: raw.configEmpresa?.pieDocumento ?? DEFAULT_COMPANY_CONFIG.pieDocumento,
      validezDias: raw.configEmpresa?.validezDias || DEFAULT_COMPANY_CONFIG.validezDias,
      diasAnticipacionMantenimiento:
        raw.configEmpresa?.diasAnticipacionMantenimiento ??
        DEFAULT_COMPANY_CONFIG.diasAnticipacionMantenimiento,
      recordatorioAutoRefrigeracion:
        raw.configEmpresa?.recordatorioAutoRefrigeracion ??
        DEFAULT_COMPANY_CONFIG.recordatorioAutoRefrigeracion,
      plantillaMensajeRefrigeracion:
        raw.configEmpresa?.plantillaMensajeRefrigeracion ||
        DEFAULT_COMPANY_CONFIG.plantillaMensajeRefrigeracion,
    },
  };
}

export async function loadAppState() {
  try {
    const db = await openDB();
    const result = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (result) {
      return normalizeState(result);
    }
    const seed = cloneData(INITIAL_SEED_DATA);
    await saveAppState(seed);
    return seed;
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) return normalizeState(JSON.parse(raw));
    } catch {
      // ignore localStorage failure
    }
    return cloneData(INITIAL_SEED_DATA);
  }
}

export async function saveAppState(state) {
  const clean = normalizeState(state);
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(clean, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // fallback if IndexedDB unavailable
  }
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(clean));
  } catch {
    // quota exceeded if many photos in localStorage fallback; IndexedDB still succeeds
  }
}

export function createEmptyState(currentConfig) {
  return {
    clientes: [],
    presupuestos: [],
    pagos: [],
    agenda: [],
    trabajos: [],
    mediciones: [],
    certificados: [],
    refrigeracion: [],
    electricidad: [],
    seguridad: [],
    configEmpresa: currentConfig || cloneData(DEFAULT_COMPANY_CONFIG),
  };
}

export function getSeedState() {
  return cloneData(INITIAL_SEED_DATA);
}

export function exportStateAsJson(state) {
  const payload = {
    app: state?.configEmpresa?.nombreEmpresa || 'Gestión Técnica',
    exportedAt: new Date().toISOString(),
    version: 1,
    data: state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `respaldo-gestion-tecnica-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportRowsAsCsv(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (/[",\n\r;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ];
  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
