import { addDaysISO, diffDaysISO, formatDateAR, todayISO } from './formatters';
import { getWhatsAppUrl } from './contact';

export const DEFAULT_MAINTENANCE_TEMPLATE =
  'Hola {cliente}, te escribimos de {empresa}. Te recordamos que tu equipo de refrigeración ({equipo}) tiene programado su próximo mantenimiento preventivo para el {fecha}. ¿Querés que coordinemos día y horario para revisarlo?';

const LAST_NOTIF_STORAGE_KEY = 'app_last_maint_notif_date';

export function renderMaintenanceMessage(template, record, client, config) {
  const tpl =
    template && String(template).trim()
      ? template
      : config?.plantillaMensajeRefrigeracion || DEFAULT_MAINTENANCE_TEMPLATE;
  const cliente = client?.nombre || `Cliente #${record?.clienteId || ''}`;
  const empresa = config?.nombreEmpresa || 'Mi Empresa';
  const fecha = formatDateAR(record?.proximoMantenimiento);
  const equipo = record?.descripcion?.trim() || 'equipo de aire acondicionado / refrigeración';

  return tpl
    .replace(/\{cliente\}/gi, cliente)
    .replace(/\{empresa\}/gi, empresa)
    .replace(/\{fecha\}/gi, fecha)
    .replace(/\{equipo\}/gi, equipo);
}

export function evaluateMaintenanceStatus(record, diasAnticipacion = 7, today = todayISO()) {
  if (!record?.proximoMantenimiento || String(record.estado || '').toUpperCase() === 'CANCELADO') {
    return {
      statusKey: 'NONE',
      daysLeft: null,
      isDueWindow: false,
      isOverdue: false,
      isToday: false,
      alreadyNotifiedForCycle: false,
      isSnoozedForCycle: false,
      needsAction: false,
      label: 'Sin fecha',
      tone: 'neutral',
    };
  }

  const leadDays = Math.max(0, Number(diasAnticipacion ?? 7));
  const daysLeft = diffDaysISO(record.proximoMantenimiento, today);
  if (daysLeft === null) {
    return {
      statusKey: 'NONE',
      daysLeft: null,
      isDueWindow: false,
      isOverdue: false,
      isToday: false,
      alreadyNotifiedForCycle: false,
      isSnoozedForCycle: false,
      needsAction: false,
      label: 'Sin fecha',
      tone: 'neutral',
    };
  }

  const windowStart = addDaysISO(record.proximoMantenimiento, -leadDays);
  const notifiedByCycle =
    Boolean(record.avisoCicloParaFecha) &&
    record.avisoCicloParaFecha === record.proximoMantenimiento;
  const notifiedByDate = Boolean(
    record.ultimoAvisoFecha && windowStart && record.ultimoAvisoFecha >= windowStart
  );
  const alreadyNotifiedForCycle = notifiedByCycle || notifiedByDate;
  const isSnoozedForCycle =
    Boolean(record.avisoSilenciadoParaFecha) &&
    record.avisoSilenciadoParaFecha === record.proximoMantenimiento;

  const isOverdue = daysLeft < 0;
  const isToday = daysLeft === 0;
  const isDueWindow = daysLeft <= leadDays;
  const needsAction = isDueWindow && !alreadyNotifiedForCycle && !isSnoozedForCycle;

  let statusKey = 'FUTURE';
  let label = `En ${daysLeft} días`;
  let tone = 'info';

  if (alreadyNotifiedForCycle) {
    statusKey = 'NOTIFIED';
    label = `Avisado (${formatDateAR(record.ultimoAvisoFecha)})`;
    tone = 'success';
  } else if (isSnoozedForCycle) {
    statusKey = 'SNOOZED';
    label = 'Ciclo omitido';
    tone = 'neutral';
  } else if (isOverdue) {
    statusKey = 'OVERDUE';
    label = `Vencido hace ${Math.abs(daysLeft)} d`;
    tone = 'danger';
  } else if (isToday) {
    statusKey = 'TODAY';
    label = 'Vence HOY';
    tone = 'danger';
  } else if (daysLeft <= leadDays) {
    statusKey = 'UPCOMING';
    label = daysLeft === 1 ? 'Vence mañana' : `Faltan ${daysLeft} días`;
    tone = 'warning';
  }

  return {
    statusKey,
    daysLeft,
    isDueWindow,
    isOverdue,
    isToday,
    alreadyNotifiedForCycle,
    isSnoozedForCycle,
    needsAction,
    label,
    tone,
  };
}

export function getMaintenanceQueue(refrigeracionList = [], clientMap = {}, diasAnticipacion = 7, today = todayISO()) {
  const evaluated = refrigeracionList.map((r) => ({
    record: r,
    client: clientMap[r.clienteId] || null,
    status: evaluateMaintenanceStatus(r, diasAnticipacion, today),
  }));

  const dueToNotify = evaluated
    .filter((entry) => entry.status.needsAction && Boolean(entry.client?.telefono))
    .sort((a, b) => (a.status.daysLeft ?? 9999) - (b.status.daysLeft ?? 9999));

  const dueWithoutPhone = evaluated.filter(
    (entry) => entry.status.needsAction && !entry.client?.telefono
  );

  return {
    evaluated,
    dueToNotify,
    dueWithoutPhone,
    totalPendingCount: dueToNotify.length + dueWithoutPhone.length,
  };
}

export function buildDirectMaintenanceWhatsAppUrl(record, client, config) {
  if (!client?.telefono) return '';
  const msg = renderMaintenanceMessage(config?.plantillaMensajeRefrigeracion, record, client, config);
  return getWhatsAppUrl(client.telefono, msg);
}

export function getNotificationPermissionState() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

export async function requestMaintenanceNotificationsPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission || 'denied';
  }
}

export async function dispatchDailyMaintenanceNotification(dueToNotify, config, options = {}) {
  const { force = false } = options;
  if (!dueToNotify || dueToNotify.length === 0) return false;
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const today = todayISO();
  if (!force) {
    try {
      const last = localStorage.getItem(LAST_NOTIF_STORAGE_KEY);
      if (last === today) return false;
    } catch {
      // ignore storage failure
    }
  }

  const names = dueToNotify
    .slice(0, 3)
    .map((x) => x.client?.nombre || `Cliente #${x.record.clienteId}`)
    .join(', ');
  const extra = dueToNotify.length > 3 ? ` y ${dueToNotify.length - 3} más` : '';
  const title = `${config?.nombreEmpresa || 'Mi Empresa'} · Mantenimientos por avisar (${dueToNotify.length})`;
  const body = `Toca para enviar WhatsApp a: ${names}${extra}.`;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: './icon-192.png',
          badge: './icon-192.png',
          tag: `maint-reminder-${today}`,
          data: { view: 'refrigeracion' },
        });
      } else {
        new Notification(title, { body, icon: './icon-192.png' });
      }
    } else {
      new Notification(title, { body, icon: './icon-192.png' });
    }
    try {
      localStorage.setItem(LAST_NOTIF_STORAGE_KEY, today);
    } catch {
      // ignore
    }
    return true;
  } catch {
    return false;
  }
}
