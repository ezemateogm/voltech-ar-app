import { DEFAULT_COMPANY_CONFIG, INITIAL_SEED_DATA } from '../data/seedData';
import { generateShortId, getNextClientId } from '../utils/formatters';

const DB_NAME = 'voltech_ar_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'voltech_data_v1';
const LS_FALLBACK_KEY = 'voltech_ar_fallback_v1';
const PREV_BACKUP_KEY = 'voltech_prev_backup_v1';
const LS_PREV_BACKUP_KEY = 'voltech_ar_prev_backup_v1';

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

export function summarizeAppState(state) {
  const s = normalizeState(state);
  return {
    clientes: s.clientes.length,
    presupuestos: s.presupuestos.length,
    pagos: s.pagos.length,
    agenda: s.agenda.length,
    trabajos: s.trabajos.length,
    mediciones: s.mediciones.length,
    certificados: s.certificados.length,
    refrigeracion: s.refrigeracion.length,
    electricidad: s.electricidad.length,
    seguridad: s.seguridad.length,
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

export async function savePreviousBackupSnapshot(state, reason = 'Antes de restaurar') {
  const cleanState = normalizeState(state);
  const snapshot = {
    savedAt: new Date().toISOString(),
    reason,
    summary: summarizeAppState(cleanState),
    state: cleanState,
  };
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(snapshot, PREV_BACKUP_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // fallback if IndexedDB unavailable
  }
  try {
    localStorage.setItem(LS_PREV_BACKUP_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore localStorage quota overflow
  }
  return snapshot;
}

export async function loadPreviousBackupSnapshot() {
  try {
    const db = await openDB();
    const result = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(PREV_BACKUP_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (result && result.state) {
      return {
        savedAt: result.savedAt || '',
        reason: result.reason || 'Copia previa',
        summary: result.summary || summarizeAppState(result.state),
        state: normalizeState(result.state),
      };
    }
  } catch {
    // fallback to localStorage
  }
  try {
    const raw = localStorage.getItem(LS_PREV_BACKUP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.state) {
        return {
          savedAt: parsed.savedAt || '',
          reason: parsed.reason || 'Copia previa',
          summary: parsed.summary || summarizeAppState(parsed.state),
          state: normalizeState(parsed.state),
        };
      }
    }
  } catch {
    // ignore localStorage failure
  }
  return null;
}

function normText(v) {
  return String(v ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function normPhoneTail(v) {
  return String(v ?? '')
    .replace(/\D/g, '')
    .slice(-8);
}

function makeUniqueId(usedSet) {
  let id = generateShortId();
  while (usedSet.has(id)) {
    id = generateShortId();
  }
  return id;
}

function sameClientRecord(a, b) {
  const na = normText(a?.nombre);
  const nb = normText(b?.nombre);
  if (!na || !nb || na !== nb) return false;
  const pa = normPhoneTail(a?.telefono);
  const pb = normPhoneTail(b?.telefono);
  if (pa && pb && pa !== pb) return false;
  return true;
}

function fillMissingFields(target, source, keys) {
  keys.forEach((k) => {
    if (!target[k] && source[k]) {
      target[k] = source[k];
    }
  });
}

export function mergeAppStates(currentRaw, incomingRaw) {
  const cur = normalizeState(currentRaw);
  const inc = normalizeState(incomingRaw);

  const stats = {
    clientesAdded: 0,
    presupuestosAdded: 0,
    pagosAdded: 0,
    agendaAdded: 0,
    otrosAdded: 0,
  };

  // 1. Merge clientes and build clientIdMap
  const mergedClientes = cloneData(cur.clientes);
  const usedClientIds = new Set(mergedClientes.map((c) => String(c.id)));
  const clientIdMap = {};

  inc.clientes.forEach((inC) => {
    const rawId = String(inC?.id || '');
    const exactIdMatch = mergedClientes.find(
      (c) => String(c.id) === rawId && sameClientRecord(c, inC)
    );
    const semanticMatch =
      exactIdMatch || mergedClientes.find((c) => sameClientRecord(c, inC));

    if (semanticMatch) {
      fillMissingFields(semanticMatch, inC, ['telefono', 'direccion', 'localidad', 'fecha', 'notas']);
      if (rawId) clientIdMap[rawId] = String(semanticMatch.id);
      return;
    }

    const nextId =
      rawId && !usedClientIds.has(rawId) ? rawId : getNextClientId(mergedClientes);
    usedClientIds.add(nextId);
    if (rawId) clientIdMap[rawId] = nextId;
    mergedClientes.push({ ...cloneData(inC), id: nextId });
    stats.clientesAdded += 1;
  });

  // 2. Merge presupuestos and build presIdMap
  const mergedPresupuestos = cloneData(cur.presupuestos);
  const usedPresIds = new Set(mergedPresupuestos.map((p) => String(p.id)));
  const presIdMap = {};

  inc.presupuestos.forEach((inP) => {
    const rawId = String(inP?.id || '');
    const mappedCid = clientIdMap[String(inP?.clienteId || '')] || String(inP?.clienteId || '');
    const exactMatch = mergedPresupuestos.find(
      (p) => String(p.id) === rawId && String(p.clienteId) === mappedCid
    );
    const semanticMatch =
      exactMatch ||
      mergedPresupuestos.find(
        (p) =>
          String(p.clienteId) === mappedCid &&
          String(p.fecha || '') === String(inP.fecha || '') &&
          Number(p.totalPresupuesto || 0) === Number(inP.totalPresupuesto || 0) &&
          normText(p.numeroVisible || p.titulo || p.detalle) ===
            normText(inP.numeroVisible || inP.titulo || inP.detalle)
      );

    if (semanticMatch) {
      if (rawId) presIdMap[rawId] = String(semanticMatch.id);
      return;
    }

    const nextPid = rawId && !usedPresIds.has(rawId) ? rawId : makeUniqueId(usedPresIds);
    usedPresIds.add(nextPid);
    if (rawId) presIdMap[rawId] = nextPid;
    mergedPresupuestos.push({
      ...cloneData(inP),
      id: nextPid,
      clienteId: mappedCid,
    });
    stats.presupuestosAdded += 1;
  });

  // 3. Merge mediciones and build medIdMap
  const mergedMediciones = cloneData(cur.mediciones);
  const usedMedIds = new Set(mergedMediciones.map((m) => String(m.id)));
  const medIdMap = {};

  inc.mediciones.forEach((inM) => {
    const rawId = String(inM?.id || '');
    const mappedCid = clientIdMap[String(inM?.clienteId || '')] || String(inM?.clienteId || '');
    const exactMatch = mergedMediciones.find(
      (m) => String(m.id) === rawId && String(m.clienteId) === mappedCid
    );
    const semanticMatch =
      exactMatch ||
      mergedMediciones.find(
        (m) =>
          String(m.clienteId) === mappedCid &&
          String(m.fecha || '') === String(inM.fecha || '') &&
          normText(m.resultado || m.observaciones) === normText(inM.resultado || inM.observaciones)
      );
    if (semanticMatch) {
      if (rawId) medIdMap[rawId] = String(semanticMatch.id);
      return;
    }
    const nextMid = rawId && !usedMedIds.has(rawId) ? rawId : makeUniqueId(usedMedIds);
    usedMedIds.add(nextMid);
    if (rawId) medIdMap[rawId] = nextMid;
    mergedMediciones.push({ ...cloneData(inM), id: nextMid, clienteId: mappedCid });
    stats.otrosAdded += 1;
  });

  // 4. Merge pagos
  const mergedPagos = cloneData(cur.pagos);
  const usedPagoIds = new Set(mergedPagos.map((pg) => String(pg.id)));
  inc.pagos.forEach((inPg) => {
    const rawId = String(inPg?.id || '');
    const mappedCid = clientIdMap[String(inPg?.clienteId || '')] || String(inPg?.clienteId || '');
    const mappedPid = inPg?.presupuestoId
      ? presIdMap[String(inPg.presupuestoId)] || String(inPg.presupuestoId)
      : '';
    const dup = mergedPagos.find(
      (pg) =>
        (rawId && String(pg.id) === rawId && String(pg.clienteId) === mappedCid) ||
        (String(pg.clienteId) === mappedCid &&
          String(pg.presupuestoId || '') === mappedPid &&
          String(pg.fecha || '') === String(inPg.fecha || '') &&
          Number(pg.montoPagado || 0) === Number(inPg.montoPagado || 0) &&
          normText(pg.medioPago) === normText(inPg.medioPago))
    );
    if (dup) return;
    const nextId = rawId && !usedPagoIds.has(rawId) ? rawId : makeUniqueId(usedPagoIds);
    usedPagoIds.add(nextId);
    mergedPagos.push({
      ...cloneData(inPg),
      id: nextId,
      clienteId: mappedCid,
      presupuestoId: mappedPid,
    });
    stats.pagosAdded += 1;
  });

  // 5. Merge generic client-linked collections
  const mergeGeneric = (curArr, incArr, signatureFn, extraRemapFn, countKey) => {
    const merged = cloneData(curArr);
    const usedIds = new Set(merged.map((x) => String(x.id)));
    incArr.forEach((item) => {
      const rawId = String(item?.id || '');
      const mappedCid = clientIdMap[String(item?.clienteId || '')] || String(item?.clienteId || '');
      const remapped = {
        ...cloneData(item),
        clienteId: mappedCid,
        ...(extraRemapFn ? extraRemapFn(item) : {}),
      };
      const dup = merged.find(
        (curItem) =>
          (rawId && String(curItem.id) === rawId && String(curItem.clienteId) === mappedCid) ||
          (String(curItem.clienteId) === mappedCid && signatureFn(curItem) === signatureFn(remapped))
      );
      if (dup) return;
      const nextId = rawId && !usedIds.has(rawId) ? rawId : makeUniqueId(usedIds);
      usedIds.add(nextId);
      merged.push({ ...remapped, id: nextId });
      stats[countKey] += 1;
    });
    return merged;
  };

  const mergedAgenda = mergeGeneric(
    cur.agenda,
    inc.agenda,
    (a) => `${a.fechaHora || ''}|${normText(a.rubro)}|${normText(a.detalleVisita)}`,
    null,
    'agendaAdded'
  );
  const mergedTrabajos = mergeGeneric(
    cur.trabajos,
    inc.trabajos,
    (t) => `${t.fecha || ''}|${normText(t.descripcion)}`,
    null,
    'otrosAdded'
  );
  const mergedCertificados = mergeGeneric(
    cur.certificados,
    inc.certificados,
    (c) =>
      `${c.fechaEmision || ''}|${normText(c.numeroVisible || c.tituloDocumento)}|${normText(c.tipoCertificado)}`,
    (c) => ({
      medicionId: c.medicionId ? medIdMap[String(c.medicionId)] || c.medicionId : '',
    }),
    'otrosAdded'
  );
  const mergedRefrig = mergeGeneric(
    cur.refrigeracion,
    inc.refrigeracion,
    (r) => `${r.fecha || ''}|${normText(r.descripcion)}|${Number(r.precioTotal || 0)}`,
    null,
    'otrosAdded'
  );
  const mergedElec = mergeGeneric(
    cur.electricidad,
    inc.electricidad,
    (e) => `${e.fecha || ''}|${normText(e.descripcion)}|${Number(e.precioTotal || 0)}`,
    null,
    'otrosAdded'
  );
  const mergedSeg = mergeGeneric(
    cur.seguridad,
    inc.seguridad,
    (s) => `${s.fecha || ''}|${normText(s.descripcion)}|${Number(s.precioTotal || 0)}`,
    null,
    'otrosAdded'
  );

  // 6. Merge configEmpresa keeping non-empty current values first
  const mergedConfig = { ...cur.configEmpresa };
  if (
    (!mergedConfig.nombreEmpresa || mergedConfig.nombreEmpresa === DEFAULT_COMPANY_CONFIG.nombreEmpresa) &&
    inc.configEmpresa?.nombreEmpresa &&
    inc.configEmpresa.nombreEmpresa !== DEFAULT_COMPANY_CONFIG.nombreEmpresa
  ) {
    mergedConfig.nombreEmpresa = inc.configEmpresa.nombreEmpresa;
  }
  if (
    (!mergedConfig.subtitulo || mergedConfig.subtitulo === DEFAULT_COMPANY_CONFIG.subtitulo) &&
    inc.configEmpresa?.subtitulo
  ) {
    mergedConfig.subtitulo = inc.configEmpresa.subtitulo;
  }
  fillMissingFields(mergedConfig, inc.configEmpresa || {}, [
    'titular',
    'matricula',
    'cuit',
    'condicionIva',
    'telefono',
    'email',
    'direccion',
    'aliasCbu',
    'pieDocumento',
    'logoDataUrl',
    'firmaDataUrl',
  ]);

  return {
    mergedState: normalizeState({
      clientes: mergedClientes,
      presupuestos: mergedPresupuestos,
      pagos: mergedPagos,
      agenda: mergedAgenda,
      trabajos: mergedTrabajos,
      mediciones: mergedMediciones,
      certificados: mergedCertificados,
      refrigeracion: mergedRefrig,
      electricidad: mergedElec,
      seguridad: mergedSeg,
      configEmpresa: mergedConfig,
    }),
    stats,
  };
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
