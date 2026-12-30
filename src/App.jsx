import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Calendar,
  Camera,
  CreditCard,
  DollarSign,
  FileText,
  Gauge,
  LayoutGrid,
  Plus,
  Send,
  Settings,
  Snowflake,
  Smartphone,
  Users,
  Wifi,
  WifiOff,
  Wrench,
  Zap,
} from 'lucide-react';
import { loadAppState, saveAppState } from './db/storage';
import {
  computePresupuestoFinancials,
  formatARS,
  formatDateAR,
  getNextClientId,
  todayISO,
} from './utils/formatters';
import {
  buildDebtReminderMessage,
  buildGreetingMessage,
} from './utils/contact';
import {
  buildDirectMaintenanceWhatsAppUrl,
  dispatchDailyMaintenanceNotification,
  getMaintenanceQueue,
} from './utils/maintenanceReminders';
import { ConfirmModal, WhatsAppSheet } from './components/SharedUI';
import { ClientDetailModal } from './components/ClientDetailModal';
import { ClientFormModal, ClientesModule } from './components/ClientesModule';
import {
  PresupuestoEditorModal,
  PresupuestoModule,
  QuotePreviewModal,
} from './components/PresupuestoModule';
import {
  DeudoresModule,
  PagoModal,
  PagosModule,
} from './components/DeudoresPagosModule';
import {
  AgendaFormModal,
  AgendaModule,
  ElectricidadFormModal,
  ElectricidadModule,
  MedicionFormModal,
  MedicionesModule,
  RefrigeracionFormModal,
  RefrigeracionModule,
  SeguridadFormModal,
  SeguridadModule,
  TrabajoFormModal,
  TrabajosModule,
} from './components/TechnicalModules';
import {
  CertificateEditorModal,
  CertificatePreviewModal,
} from './components/CertificatesModule';
import { AgendaPreviewModal } from './components/AgendaPreviewModal';
import { ConfigEmpresaView } from './components/ConfigEmpresaView';

export default function App() {
  const [data, setData] = useState(null);
  const [view, setView] = useState(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#refrigeracion') {
      return 'refrigeracion';
    }
    return 'inicio';
  });
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [installPrompt, setInstallPrompt] = useState(null);
  const [toast, setToast] = useState('');

  // Active modals
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [clientModal, setClientModal] = useState(null); // { initial }
  const [quoteModal, setQuoteModal] = useState(null); // { initial, defaultClientId }
  const [previewQuoteId, setPreviewQuoteId] = useState(null);
  const [pagoModal, setPagoModal] = useState(null); // { defaultClientId, defaultPresupuestoId }
  const [agendaModal, setAgendaModal] = useState(null); // { initial, defaultClientId }
  const [previewAgendaId, setPreviewAgendaId] = useState(null);
  const [trabajoModal, setTrabajoModal] = useState(null); // { initial, defaultClientId }
  const [medicionModal, setMedicionModal] = useState(null); // { initial }
  const [certModal, setCertModal] = useState(null); // { initial, fromMedicion }
  const [previewCertId, setPreviewCertId] = useState(null);
  const [refrigModal, setRefrigModal] = useState(null); // { initial }
  const [elecModal, setElecModal] = useState(null); // { initial }
  const [segModal, setSegModal] = useState(null); // { initial }
  const [waModal, setWaModal] = useState(null); // { client, initialMessage, presets, onSent }
  const [confirmDialog, setConfirmDialog] = useState(null);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? '' : cur));
    }, 2800);
  };

  useEffect(() => {
    loadAppState().then((loaded) => setData(loaded));
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onSwMessage = (event) => {
      if (event.data?.type === 'OPEN_VIEW' && event.data?.view) {
        setView(event.data.view);
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
    };
  }, []);

  const updateData = (updater) => {
    setData((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveAppState(next);
      return next;
    });
  };

  const handleTriggerInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res?.outcome === 'accepted') {
      setInstallPrompt(null);
      notify('App instalada en tu dispositivo');
    }
  };

  const maintQueue = useMemo(() => {
    if (!data) {
      return { evaluated: [], dueToNotify: [], dueWithoutPhone: [], totalPendingCount: 0 };
    }
    const cMap = {};
    data.clientes.forEach((c) => {
      cMap[c.id] = c;
    });
    const daysLead = Number(data.configEmpresa?.diasAnticipacionMantenimiento ?? 7);
    return getMaintenanceQueue(data.refrigeracion, cMap, daysLead);
  }, [data]);

  useEffect(() => {
    if (!data) return;
    if (data.configEmpresa?.recordatorioAutoRefrigeracion === false) return;
    if (maintQueue.dueToNotify.length > 0) {
      dispatchDailyMaintenanceNotification(maintQueue.dueToNotify, data.configEmpresa);
    }
  }, [data, maintQueue.dueToNotify]);

  const summary = useMemo(() => {
    if (!data) {
      return {
        debtorsCount: 0,
        totalDebt: 0,
        pendingAgenda: 0,
        approvedQuotes: 0,
      };
    }
    const debtorIds = new Set();
    let totalDebt = 0;
    let approvedQuotes = 0;

    data.presupuestos.forEach((p) => {
      const est = String(p.estado || '').toUpperCase();
      if (est === 'APROBADO') approvedQuotes += 1;
      const fin = computePresupuestoFinancials(p, data.pagos);
      if (fin.isBillableDebt && fin.saldoPendiente > 0) {
        debtorIds.add(p.clienteId);
        totalDebt += fin.saldoPendiente;
      }
    });

    const pendingAgenda = data.agenda.filter((a) => {
      const est = String(a.estado || 'PENDIENTE').toUpperCase();
      return est === 'PENDIENTE' || est === 'EN CURSO';
    }).length;

    return {
      debtorsCount: debtorIds.size,
      totalDebt,
      pendingAgenda,
      approvedQuotes,
    };
  }, [data]);

  if (!data) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
        Cargando base local...
      </div>
    );
  }

  const selectedClient = selectedClientId
    ? data.clientes.find((c) => c.id === selectedClientId) || null
    : null;

  const previewQuote = previewQuoteId
    ? data.presupuestos.find((p) => p.id === previewQuoteId) || null
    : null;

  const previewClient = previewQuote
    ? data.clientes.find((c) => c.id === previewQuote.clienteId) || null
    : null;

  const previewCert = previewCertId
    ? (data.certificados || []).find((c) => c.id === previewCertId) || null
    : null;

  const previewCertClient = previewCert
    ? data.clientes.find((c) => c.id === previewCert.clienteId) || null
    : null;

  const previewAgenda = previewAgendaId
    ? (data.agenda || []).find((a) => a.id === previewAgendaId) || null
    : null;

  const previewAgendaClient = previewAgenda
    ? data.clientes.find((c) => c.id === previewAgenda.clienteId) || null
    : null;

  // CRUD helpers
  const upsertItem = (key, record) => {
    updateData((prev) => {
      const list = Array.isArray(prev[key]) ? prev[key] : [];
      const exists = list.some((x) => x.id === record.id);
      return {
        ...prev,
        [key]: exists
          ? list.map((x) => (x.id === record.id ? record : x))
          : [record, ...list],
      };
    });
  };

  const deleteItem = (key, id) => {
    updateData((prev) => ({
      ...prev,
      [key]: (Array.isArray(prev[key]) ? prev[key] : []).filter((x) => x.id !== id),
    }));
  };

  const handleSaveCertificado = (cert, openPreview) => {
    upsertItem('certificados', cert);
    setCertModal(null);
    notify('Certificado guardado');
    if (openPreview) {
      setPreviewCertId(cert.id);
    }
  };

  const handleSaveAgenda = (ag, openPdfPreview) => {
    upsertItem('agenda', ag);
    setAgendaModal(null);
    notify('Turno guardado');
    if (openPdfPreview) {
      setPreviewAgendaId(ag.id);
    }
  };

  const requestDeleteAgenda = (ag) => {
    setConfirmDialog({
      title: 'Eliminar turno',
      message: `¿Seguro que quieres eliminar este turno programado (${ag.rubro || 'Agenda'})?`,
      confirmLabel: 'Eliminar turno',
      danger: true,
      onConfirm: () => {
        deleteItem('agenda', ag.id);
        setAgendaModal((cur) => (cur?.initial?.id === ag.id ? null : cur));
        setPreviewAgendaId((cur) => (cur === ag.id ? null : cur));
        setConfirmDialog(null);
        notify('Turno eliminado');
      },
    });
  };

  const requestDeleteCertificado = (cert) => {
    const label = cert.numeroVisible || `#${String(cert.id || '').toUpperCase()}`;
    setConfirmDialog({
      title: `Eliminar certificado ${label}`,
      message: `¿Seguro que quieres eliminar el certificado / resolución ${label}?`,
      confirmLabel: 'Eliminar certificado',
      danger: true,
      onConfirm: () => {
        deleteItem('certificados', cert.id);
        setCertModal((cur) => (cur?.initial?.id === cert.id ? null : cur));
        setPreviewCertId((cur) => (cur === cert.id ? null : cur));
        setConfirmDialog(null);
        notify('Certificado eliminado');
      },
    });
  };

  const handleMarkTaskPaid = (areaKey, record) => {
    upsertItem(areaKey, {
      ...record,
      montoCobrado: Number(record.precioTotal || 0),
      estado: 'FINALIZADO',
    });
    notify('Saldo marcado como pagado ($0)');
  };

  const handleZeroOutTask = (areaKey, record) => {
    upsertItem(areaKey, {
      ...record,
      precioTotal: 0,
      montoCobrado: 0,
    });
    notify('Precio y saldo puestos en $0');
  };

  const handleMarkAllClientTasksPaid = (items) => {
    const idsByArea = { electricidad: new Set(), refrigeracion: new Set(), seguridad: new Set() };
    items.forEach((it) => {
      if (it.areaKey && idsByArea[it.areaKey]) {
        idsByArea[it.areaKey].add(it.id);
      }
    });
    updateData((prev) => ({
      ...prev,
      electricidad: prev.electricidad.map((r) =>
        idsByArea.electricidad.has(r.id)
          ? { ...r, montoCobrado: Number(r.precioTotal || 0), estado: 'FINALIZADO' }
          : r
      ),
      refrigeracion: prev.refrigeracion.map((r) =>
        idsByArea.refrigeracion.has(r.id)
          ? { ...r, montoCobrado: Number(r.precioTotal || 0), estado: 'FINALIZADO' }
          : r
      ),
      seguridad: prev.seguridad.map((r) =>
        idsByArea.seguridad.has(r.id)
          ? { ...r, montoCobrado: Number(r.precioTotal || 0), estado: 'FINALIZADO' }
          : r
      ),
    }));
    notify('Saldos de trabajos marcados como pagados ($0)');
  };

  const handleEditTask = (areaKey, record) => {
    if (areaKey === 'electricidad') setElecModal({ initial: record });
    else if (areaKey === 'refrigeracion') setRefrigModal({ initial: record });
    else if (areaKey === 'seguridad') setSegModal({ initial: record });
  };

  const requestDeleteTechnicalTask = (areaKey, record) => {
    const areaLabels = {
      electricidad: 'Electricidad',
      refrigeracion: 'Refrigeración',
      seguridad: 'Seguridad',
    };
    const areaLabel = areaLabels[areaKey] || 'Área técnica';
    const recId = record?.id || record;
    setConfirmDialog({
      title: `Eliminar trabajo de ${areaLabel}`,
      message: `¿Seguro que quieres eliminar este registro de ${areaLabel}? Esta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar registro',
      danger: true,
      onConfirm: () => {
        deleteItem(areaKey, recId);
        if (areaKey === 'electricidad') setElecModal((cur) => (cur?.initial?.id === recId ? null : cur));
        if (areaKey === 'refrigeracion') setRefrigModal((cur) => (cur?.initial?.id === recId ? null : cur));
        if (areaKey === 'seguridad') setSegModal((cur) => (cur?.initial?.id === recId ? null : cur));
        setConfirmDialog(null);
        notify('Registro eliminado');
      },
    });
  };

  const handleSaveClient = (client) => {
    upsertItem('clientes', client);
    setClientModal(null);
    notify('Cliente guardado');
  };

  const handleQuickCreateClient = (partial) => {
    const created = {
      id: getNextClientId(data.clientes),
      nombre: partial.nombre,
      telefono: partial.telefono || '',
      direccion: partial.direccion || '',
      localidad: partial.localidad || '',
      fecha: partial.fecha || '',
      notas: '',
    };
    updateData((prev) => ({ ...prev, clientes: [...prev.clientes, created] }));
    notify(`Cliente #${created.id} creado`);
    return created;
  };

  const handleDeleteClient = (client) => {
    setConfirmDialog({
      title: `Eliminar a ${client.nombre}`,
      message: `¿Seguro que quieres eliminar a "${client.nombre}"? Sus presupuestos o trabajos históricos permanecerán sin referencia de cliente.`,
      confirmLabel: 'Eliminar cliente',
      danger: true,
      onConfirm: () => {
        deleteItem('clientes', client.id);
        setSelectedClientId(null);
        setConfirmDialog(null);
        notify('Cliente eliminado');
      },
    });
  };

  const requestDeletePresupuesto = (q) => {
    const label = q.numeroVisible ? `N° ${q.numeroVisible}` : `#${q.id.toUpperCase()}`;
    const linkedCount = data.pagos.filter((p) => p.presupuestoId === q.id).length;
    const extraMsg =
      linkedCount > 0
        ? ` Tiene ${linkedCount} pago(s) asociado(s), que se conservarán en Pagos sin vínculo a este presupuesto.`
        : '';
    setConfirmDialog({
      title: `Eliminar presupuesto ${label}`,
      message: `¿Seguro que quieres eliminar el presupuesto ${label}?${extraMsg}`,
      confirmLabel: 'Eliminar presupuesto',
      danger: true,
      onConfirm: () => {
        updateData((prev) => ({
          ...prev,
          presupuestos: prev.presupuestos.filter((x) => x.id !== q.id),
          pagos: prev.pagos.map((pg) =>
            pg.presupuestoId === q.id
              ? {
                  ...pg,
                  presupuestoId: '',
                  notaRecibo: [pg.notaRecibo, `(Presupuesto ${label} eliminado)`]
                    .filter(Boolean)
                    .join(' '),
                }
              : pg
          ),
        }));
        setQuoteModal((cur) => (cur?.initial?.id === q.id ? null : cur));
        setPreviewQuoteId((cur) => (cur === q.id ? null : cur));
        setConfirmDialog(null);
        notify('Presupuesto eliminado');
      },
    });
  };

  const handleSavePresupuesto = (quote, openPdfPreview) => {
    upsertItem('presupuestos', quote);
    setQuoteModal(null);
    notify('Presupuesto guardado');
    if (openPdfPreview) {
      setPreviewQuoteId(quote.id);
    }
  };

  const handleApprovePresupuesto = (id) => {
    updateData((prev) => ({
      ...prev,
      presupuestos: prev.presupuestos.map((p) =>
        p.id === id ? { ...p, estado: 'APROBADO' } : p
      ),
    }));
    notify('Presupuesto marcado como APROBADO');
  };

  const handleOpenWhatsApp = (client, customMsg = '', onSent = null) => {
    const company = data.configEmpresa.nombreEmpresa || 'Mi Empresa';
    const clientDebt = data.presupuestos
      .filter((p) => p.clienteId === client.id)
      .reduce((s, p) => {
        const fin = computePresupuestoFinancials(p, data.pagos);
        return fin.isBillableDebt ? s + fin.saldoPendiente : s;
      }, 0);

    const presets = [
      { label: 'Saludo', text: buildGreetingMessage(client, company) },
      ...(clientDebt > 0
        ? [
            {
              label: `Recordar saldo (${formatARS(clientDebt)})`,
              text: buildDebtReminderMessage(client, clientDebt, company),
            },
          ]
        : []),
      {
        label: 'En camino a visita',
        text: `Hola ${client.nombre}, soy de ${company}. Te aviso que ya estoy yendo para tu domicilio.`,
      },
    ];

    setWaModal({
      client,
      initialMessage: customMsg || presets[0].text,
      presets,
      onSent,
    });
  };

  const handleFabAction = () => {
    if (view === 'clientes') setClientModal({ initial: null });
    else if (view === 'presupuestos' || view === 'inicio') setQuoteModal({ initial: null });
    else if (view === 'deudores' || view === 'pagos') setPagoModal({});
    else if (view === 'agenda') setAgendaModal({ initial: null });
    else if (view === 'trabajos') setTrabajoModal({ initial: null });
    else if (view === 'mediciones') setCertModal({ initial: null });
    else if (view === 'refrigeracion') setRefrigModal({ initial: null });
    else if (view === 'electricidad') setElecModal({ initial: null });
    else if (view === 'seguridad') setSegModal({ initial: null });
  };

  const modules = [
    {
      id: 'clientes',
      label: 'Clientes',
      desc: 'Lista, teléfono, WhatsApp e historial',
      icon: Users,
      tone: 'blue',
      count: data.clientes.length,
    },
    {
      id: 'presupuestos',
      label: 'Presupuestos',
      desc: 'Armar presupuestos y PDF con logo',
      icon: FileText,
      tone: 'amber',
      count: data.presupuestos.length,
    },
    {
      id: 'deudores',
      label: 'Deudores',
      desc: 'Saldos pendientes por cliente',
      icon: AlertTriangle,
      tone: 'danger',
      count: summary.debtorsCount,
      dangerCount: summary.debtorsCount > 0,
    },
    {
      id: 'pagos',
      label: 'Pagos',
      desc: 'Señas, transferencias y recibos',
      icon: CreditCard,
      tone: 'green',
      count: data.pagos.length,
    },
    {
      id: 'agenda',
      label: 'Agenda',
      desc: 'Turnos, visitas y recordatorios',
      icon: Calendar,
      tone: 'blue',
      count: summary.pendingAgenda,
    },
    {
      id: 'trabajos',
      label: 'Trabajos',
      desc: 'Historial general y fotos Antes/Después',
      icon: Wrench,
      tone: 'slate',
      count: data.trabajos.length,
    },
    {
      id: 'mediciones',
      label: 'Mediciones',
      desc: 'Certificados, resoluciones y SRT 900/15',
      icon: Gauge,
      tone: 'amber',
      count: (data.certificados?.length || 0) + data.mediciones.length,
    },
    {
      id: 'refrigeracion',
      label: 'Refrigeración',
      desc:
        maintQueue.totalPendingCount > 0
          ? `${maintQueue.totalPendingCount} aviso(s) de mantenimiento hoy`
          : 'Instalaciones y avisos automáticos',
      icon: Snowflake,
      tone: 'cyan',
      count:
        maintQueue.totalPendingCount > 0
          ? maintQueue.totalPendingCount
          : data.refrigeracion.length,
      dangerCount: maintQueue.totalPendingCount > 0,
    },
    {
      id: 'electricidad',
      label: 'Electricidad',
      desc: 'Obras, reparaciones y AEA 770',
      icon: Zap,
      tone: 'amber',
      count: data.electricidad.length,
    },
    {
      id: 'seguridad',
      label: 'Seguridad',
      desc: 'Cámaras, DVR, apps y claves',
      icon: Camera,
      tone: 'slate',
      count: data.seguridad.length,
    },
  ];

  const customLogo = data.configEmpresa.logoDataUrl;
  const logoSrc = customLogo || './icon-192.png';

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="topbar no-print">
        <div
          className="topbar-brand"
          style={{ cursor: 'pointer' }}
          onClick={() => setView('inicio')}
        >
          <img
            src={logoSrc}
            alt={data.configEmpresa.nombreEmpresa || 'Logo'}
            className="topbar-logo"
          />
          <div className="topbar-title-wrap">
            <h2 className="topbar-title">{data.configEmpresa.nombreEmpresa || 'Mi Empresa'}</h2>
            <span className="topbar-subtitle">
              {data.configEmpresa.subtitulo || 'Servicios Técnicos e Instalaciones'}
            </span>
          </div>
        </div>

        <div className="topbar-actions">
          <span
            className={`status-pill ${isOnline ? 'online' : 'offline'}`}
            title={
              isOnline
                ? 'Conectado · Base local sincronizada en dispositivo'
                : 'Sin internet · Todo se guarda en tu dispositivo'
            }
          >
            <span className="dot" />
            {isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
            <span>{isOnline ? 'Offline listo' : 'Sin internet'}</span>
          </span>

          {installPrompt && (
            <button
              type="button"
              className="btn btn-primary btn-xs"
              onClick={handleTriggerInstall}
            >
              <Smartphone size={13} />
              <span>Instalar</span>
            </button>
          )}

          <button
            type="button"
            className={`btn btn-icon ${view === 'config' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setView('config')}
            title="Empresa, Logo y Respaldo"
            aria-label="Configuración de empresa y respaldo"
          >
            <Settings size={17} />
          </button>
        </div>
      </header>

      <div className="shell-body">
        {/* Desktop Sidebar */}
        <aside className="desktop-sidebar no-print">
          <button
            type="button"
            className={`sidebar-btn ${view === 'inicio' ? 'active' : ''}`}
            onClick={() => setView('inicio')}
          >
            <span className="sidebar-btn-left">
              <LayoutGrid size={17} />
              <span>Menú Principal</span>
            </span>
          </button>

          <div className="sidebar-section-label">Gestión Comercial</div>
          {modules.slice(0, 5).map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                className={`sidebar-btn ${view === m.id ? 'active' : ''}`}
                onClick={() => setView(m.id)}
              >
                <span className="sidebar-btn-left">
                  <Icon size={17} />
                  <span>{m.label}</span>
                </span>
                <span className={`sidebar-count ${m.dangerCount ? 'danger' : ''}`}>
                  {m.count}
                </span>
              </button>
            );
          })}

          <div className="sidebar-section-label">Áreas Técnicas</div>
          {modules.slice(5).map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                className={`sidebar-btn ${view === m.id ? 'active' : ''}`}
                onClick={() => setView(m.id)}
              >
                <span className="sidebar-btn-left">
                  <Icon size={17} />
                  <span>{m.label}</span>
                </span>
                <span className={`sidebar-count ${m.dangerCount ? 'danger' : ''}`}>
                  {m.count}
                </span>
              </button>
            );
          })}

          <div className="sidebar-section-label">Sistema</div>
          <button
            type="button"
            className={`sidebar-btn ${view === 'config' ? 'active' : ''}`}
            onClick={() => setView('config')}
          >
            <span className="sidebar-btn-left">
              <Settings size={17} />
              <span>Empresa, Logo y Backup</span>
            </span>
          </button>
        </aside>

        {/* Main Content */}
        <main className="main-content">
          {view === 'inicio' && (
            <div>
              <div className="page-header">
                <div>
                  <h1 className="page-title">Menú Principal</h1>
                  <p className="page-subtitle">
                    Control integral de clientes, presupuestos con logo PDF, pagos, deudores y trabajos técnicos.
                  </p>
                </div>
                <div className="page-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setClientModal({ initial: null })}
                  >
                    <Plus size={15} />
                    <span>Cliente</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setQuoteModal({ initial: null })}
                  >
                    <FileText size={15} />
                    <span>Hacer Presupuesto</span>
                  </button>
                </div>
              </div>

              {data.clientes.length === 0 && (
                <div
                  className="card card-pad"
                  style={{
                    marginBottom: 14,
                    background: 'var(--primary-soft)',
                    borderColor: 'hsl(215, 65%, 84%)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div style={{ fontSize: 13.5, color: 'var(--text-2)' }}>
                    <strong>Base local vacía y lista para usar:</strong> agrega tu primer cliente o importa tu archivo de respaldo <span className="mono">.json</span> para cargarlo en este teléfono.
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setView('config')}
                  >
                    Importar Respaldo (.json)
                  </button>
                </div>
              )}

              {data.configEmpresa?.recordatorioAutoRefrigeracion !== false &&
                maintQueue.totalPendingCount > 0 && (
                  <div
                    className="card card-pad"
                    style={{
                      marginBottom: 14,
                      background: 'var(--amber-soft)',
                      borderColor: 'hsl(38, 70%, 78%)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <BellRing size={19} style={{ color: 'var(--amber)', flexShrink: 0 }} />
                      <div style={{ fontSize: 13.5, color: 'var(--text)' }}>
                        <strong>
                          Refrigeración · {maintQueue.totalPendingCount} mantenimiento(s) en fecha de aviso
                        </strong>
                        {maintQueue.dueToNotify[0] && (
                          <div style={{ fontSize: 12.5, color: 'var(--text-2)', marginTop: 2 }}>
                            Siguiente: <strong>{maintQueue.dueToNotify[0].client.nombre}</strong> ({maintQueue.dueToNotify[0].status.label} · {formatDateAR(maintQueue.dueToNotify[0].record.proximoMantenimiento)})
                          </div>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {maintQueue.dueToNotify[0] && (
                        <button
                          type="button"
                          className="btn btn-wa btn-sm"
                          onClick={() => {
                            const nextItem = maintQueue.dueToNotify[0];
                            const url = buildDirectMaintenanceWhatsAppUrl(
                              nextItem.record,
                              nextItem.client,
                              data.configEmpresa
                            );
                            if (!url) return;
                            const today = todayISO();
                            upsertItem('refrigeracion', {
                              ...nextItem.record,
                              ultimoAvisoFecha: today,
                              avisoCicloParaFecha: nextItem.record.proximoMantenimiento || today,
                              avisoSilenciadoParaFecha: '',
                            });
                            window.open(url, '_blank', 'noopener,noreferrer');
                            notify(`WhatsApp abierto y aviso registrado para ${nextItem.client.nombre}`);
                          }}
                        >
                          <Send size={14} />
                          <span>Enviar WhatsApp a {maintQueue.dueToNotify[0].client.nombre}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setView('refrigeracion')}
                      >
                        Ir a Refrigeración
                      </button>
                    </div>
                  </div>
                )}

              <div className="summary-strip">
                <div className="kpi-box" style={{ cursor: 'pointer' }} onClick={() => setView('clientes')}>
                  <div className="kpi-label">Clientes</div>
                  <div className="kpi-value mono">{data.clientes.length}</div>
                </div>
                <div className="kpi-box" style={{ cursor: 'pointer' }} onClick={() => setView('presupuestos')}>
                  <div className="kpi-label">Presup. Aprobados</div>
                  <div className="kpi-value success mono">{summary.approvedQuotes}</div>
                </div>
                <div className="kpi-box" style={{ cursor: 'pointer' }} onClick={() => setView('deudores')}>
                  <div className="kpi-label">Por Cobrar (Presup.)</div>
                  <div className={`kpi-value mono ${summary.totalDebt > 0 ? 'danger' : ''}`}>
                    {formatARS(summary.totalDebt)}
                  </div>
                </div>
                <div className="kpi-box" style={{ cursor: 'pointer' }} onClick={() => setView('agenda')}>
                  <div className="kpi-label">Turnos Pendientes</div>
                  <div className="kpi-value mono">{summary.pendingAgenda}</div>
                </div>
              </div>

              <div className="menu-grid">
                {modules.map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className="module-tile"
                      onClick={() => setView(m.id)}
                    >
                      <div className="module-tile-top">
                        <div className={`module-icon ${m.tone}`}>
                          <Icon size={20} />
                        </div>
                        <span className={`badge ${m.dangerCount ? 'badge-danger' : 'badge-neutral'} mono`}>
                          {m.count}
                        </span>
                      </div>
                      <div>
                        <div className="module-title">{m.label}</div>
                        <div className="module-desc">{m.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'clientes' && (
            <ClientesModule
              data={data}
              onNewClient={() => setClientModal({ initial: null })}
              onSelectClient={(c) => setSelectedClientId(c.id)}
              onOpenWhatsApp={(c, msg) => handleOpenWhatsApp(c, msg)}
            />
          )}

          {view === 'presupuestos' && (
            <PresupuestoModule
              data={data}
              onNewPresupuesto={(clientId) => setQuoteModal({ initial: null, defaultClientId: clientId })}
              onEditPresupuesto={(p) => setQuoteModal({ initial: p })}
              onDeletePresupuesto={requestDeletePresupuesto}
              onPreviewPresupuesto={(p) => setPreviewQuoteId(p.id)}
              onApprovePresupuesto={handleApprovePresupuesto}
              onRegisterPago={(clientId, presupuestoId) =>
                setPagoModal({ defaultClientId: clientId, defaultPresupuestoId: presupuestoId })
              }
              onOpenWhatsApp={(c, msg) => handleOpenWhatsApp(c, msg)}
              onOpenClient={(c) => setSelectedClientId(c.id)}
            />
          )}

          {view === 'deudores' && (
            <DeudoresModule
              data={data}
              onRegisterPago={(clientId, presupuestoId) =>
                setPagoModal({ defaultClientId: clientId, defaultPresupuestoId: presupuestoId })
              }
              onPreviewPresupuesto={(p) => setPreviewQuoteId(p.id)}
              onMarkTaskPaid={handleMarkTaskPaid}
              onZeroOutTask={handleZeroOutTask}
              onMarkAllClientTasksPaid={handleMarkAllClientTasksPaid}
              onEditTask={handleEditTask}
              onDeleteTask={requestDeleteTechnicalTask}
              onOpenWhatsApp={(c, msg) => handleOpenWhatsApp(c, msg)}
              onOpenClient={(c) => setSelectedClientId(c.id)}
            />
          )}

          {view === 'pagos' && (
            <PagosModule
              data={data}
              onNewPago={() => setPagoModal({})}
              onDeletePago={(id) => {
                setConfirmDialog({
                  title: 'Eliminar pago',
                  message: '¿Seguro que quieres eliminar este registro de pago?',
                  confirmLabel: 'Eliminar pago',
                  danger: true,
                  onConfirm: () => {
                    deleteItem('pagos', id);
                    setConfirmDialog(null);
                    notify('Pago eliminado');
                  },
                });
              }}
              onOpenClient={(c) => setSelectedClientId(c.id)}
            />
          )}

          {view === 'agenda' && (
            <AgendaModule
              data={data}
              onNewTurno={(clientId) => setAgendaModal({ initial: null, defaultClientId: clientId })}
              onEditTurno={(t) => setAgendaModal({ initial: t })}
              onPreviewTurno={(t) => setPreviewAgendaId(t.id)}
              onFinishTurno={(id) => {
                updateData((prev) => ({
                  ...prev,
                  agenda: prev.agenda.map((a) =>
                    a.id === id ? { ...a, estado: 'FINALIZADO' } : a
                  ),
                }));
                notify('Turno marcado como Finalizado');
              }}
              onOpenWhatsApp={(c, msg) => handleOpenWhatsApp(c, msg)}
              onOpenClient={(c) => setSelectedClientId(c.id)}
            />
          )}

          {view === 'trabajos' && (
            <TrabajosModule
              data={data}
              onNewTrabajo={(clientId) => setTrabajoModal({ initial: null, defaultClientId: clientId })}
              onEditTrabajo={(t) => setTrabajoModal({ initial: t })}
              onOpenClient={(c) => setSelectedClientId(c.id)}
            />
          )}

          {view === 'mediciones' && (
            <MedicionesModule
              data={data}
              onNewMedicion={() => setMedicionModal({ initial: null })}
              onEditMedicion={(m) => setMedicionModal({ initial: m })}
              onNewCertificado={(initialDraft = null, fromMedicion = null) =>
                setCertModal({ initial: initialDraft, fromMedicion })
              }
              onEditCertificado={(c) => setCertModal({ initial: c })}
              onPreviewCertificado={(c) => setPreviewCertId(c.id)}
              onDeleteCertificado={requestDeleteCertificado}
              onOpenWhatsApp={handleOpenWhatsApp}
              onOpenClient={(c) => setSelectedClientId(c.id)}
            />
          )}

          {view === 'refrigeracion' && (
            <RefrigeracionModule
              data={data}
              onNew={() => setRefrigModal({ initial: null })}
              onEdit={(r) => setRefrigModal({ initial: r })}
              onDelete={(r) => requestDeleteTechnicalTask('refrigeracion', r)}
              onMarkPaid={(r) => handleMarkTaskPaid('refrigeracion', r)}
              onUpdateRecord={(rf) => upsertItem('refrigeracion', rf)}
              onSaveConfig={(cfg) => updateData((prev) => ({ ...prev, configEmpresa: cfg }))}
              onOpenWhatsApp={handleOpenWhatsApp}
              onOpenClient={(c) => setSelectedClientId(c.id)}
              onNotify={notify}
            />
          )}

          {view === 'electricidad' && (
            <ElectricidadModule
              data={data}
              onNew={() => setElecModal({ initial: null })}
              onEdit={(r) => setElecModal({ initial: r })}
              onDelete={(r) => requestDeleteTechnicalTask('electricidad', r)}
              onMarkPaid={(r) => handleMarkTaskPaid('electricidad', r)}
              onOpenWhatsApp={(c, msg) => handleOpenWhatsApp(c, msg)}
              onOpenClient={(c) => setSelectedClientId(c.id)}
            />
          )}

          {view === 'seguridad' && (
            <SeguridadModule
              data={data}
              onNew={() => setSegModal({ initial: null })}
              onEdit={(s) => setSegModal({ initial: s })}
              onDelete={(s) => requestDeleteTechnicalTask('seguridad', s)}
              onMarkPaid={(s) => handleMarkTaskPaid('seguridad', s)}
              onOpenWhatsApp={(c, msg) => handleOpenWhatsApp(c, msg)}
              onOpenClient={(c) => setSelectedClientId(c.id)}
              onNotify={notify}
            />
          )}

          {view === 'config' && (
            <ConfigEmpresaView
              data={data}
              isOnline={isOnline}
              installPrompt={installPrompt}
              onTriggerInstall={handleTriggerInstall}
              onSaveConfig={(cfg) => updateData((prev) => ({ ...prev, configEmpresa: cfg }))}
              onReplaceAllData={(next) => updateData(next)}
              onRequestConfirm={(cfg) =>
                setConfirmDialog({
                  ...cfg,
                  onConfirm: () => {
                    cfg.onConfirm?.();
                    setConfirmDialog(null);
                  },
                })
              }
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Contextual Mobile Floating + Button */}
      {view !== 'config' && (
        <button
          type="button"
          className="fab-mobile no-print"
          onClick={handleFabAction}
          aria-label="Crear nuevo registro"
        >
          <Plus size={24} />
        </button>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav no-print" aria-label="Navegación principal">
        <button
          type="button"
          className={`bottom-nav-btn ${view === 'inicio' ? 'active' : ''}`}
          onClick={() => setView('inicio')}
        >
          <LayoutGrid size={19} />
          <span>Inicio</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${view === 'clientes' ? 'active' : ''}`}
          onClick={() => setView('clientes')}
        >
          <Users size={19} />
          <span>Clientes</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${view === 'presupuestos' ? 'active' : ''}`}
          onClick={() => setView('presupuestos')}
        >
          <FileText size={19} />
          <span>Presup.</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${view === 'agenda' ? 'active' : ''}`}
          onClick={() => setView('agenda')}
        >
          <Calendar size={19} />
          <span>Agenda</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${view === 'deudores' ? 'active' : ''}`}
          onClick={() => setView('deudores')}
        >
          <DollarSign size={19} />
          <span>Deudores</span>
          {summary.debtorsCount > 0 && (
            <span className="nav-badge-count">{summary.debtorsCount}</span>
          )}
        </button>
      </nav>

      {/* Modals */}
      {selectedClient && (
        <ClientDetailModal
          client={selectedClient}
          data={data}
          onClose={() => setSelectedClientId(null)}
          onEditClient={(c) => setClientModal({ initial: c })}
          onDeleteClient={handleDeleteClient}
          onOpenWhatsApp={handleOpenWhatsApp}
          onNewPresupuesto={(clientId) => setQuoteModal({ initial: null, defaultClientId: clientId })}
          onOpenPresupuestoPreview={(p) => setPreviewQuoteId(p.id)}
          onApprovePresupuesto={handleApprovePresupuesto}
          onDeletePresupuesto={requestDeletePresupuesto}
          onRegisterPago={(clientId, presupuestoId) =>
            setPagoModal({ defaultClientId: clientId, defaultPresupuestoId: presupuestoId })
          }
          onNewTurno={(clientId) => setAgendaModal({ initial: null, defaultClientId: clientId })}
          onNewTrabajo={(clientId) => setTrabajoModal({ initial: null, defaultClientId: clientId })}
          onOpenCertificadoPreview={(c) => setPreviewCertId(c.id)}
          onOpenAgendaPreview={(ag) => setPreviewAgendaId(ag.id)}
        />
      )}

      {clientModal && (
        <ClientFormModal
          initial={clientModal.initial}
          clientes={data.clientes}
          onSave={handleSaveClient}
          onClose={() => setClientModal(null)}
        />
      )}

      {quoteModal && (
        <PresupuestoEditorModal
          initial={quoteModal.initial}
          defaultClientId={quoteModal.defaultClientId}
          clientes={data.clientes}
          config={data.configEmpresa}
          onQuickCreateClient={handleQuickCreateClient}
          onSave={handleSavePresupuesto}
          onDelete={requestDeletePresupuesto}
          onClose={() => setQuoteModal(null)}
        />
      )}

      {previewQuote && (
        <QuotePreviewModal
          presupuesto={previewQuote}
          client={previewClient}
          pagos={data.pagos}
          config={data.configEmpresa}
          onClose={() => setPreviewQuoteId(null)}
          onEdit={(p) => {
            setPreviewQuoteId(null);
            setQuoteModal({ initial: p });
          }}
          onDelete={requestDeletePresupuesto}
          onApprove={handleApprovePresupuesto}
          onRegisterPago={(clientId, presupuestoId) =>
            setPagoModal({ defaultClientId: clientId, defaultPresupuestoId: presupuestoId })
          }
          onOpenWhatsApp={handleOpenWhatsApp}
          onNotify={notify}
        />
      )}

      {pagoModal && (
        <PagoModal
          clientes={data.clientes}
          presupuestos={data.presupuestos}
          pagos={data.pagos}
          defaultClientId={pagoModal.defaultClientId}
          defaultPresupuestoId={pagoModal.defaultPresupuestoId}
          onSave={(pg) => {
            upsertItem('pagos', pg);
            setPagoModal(null);
            notify('Pago registrado');
          }}
          onClose={() => setPagoModal(null)}
        />
      )}

      {agendaModal && (
        <AgendaFormModal
          initial={agendaModal.initial}
          defaultClientId={agendaModal.defaultClientId}
          clientes={data.clientes}
          onSave={handleSaveAgenda}
          onDelete={(id) => requestDeleteAgenda(agendaModal.initial || { id })}
          onClose={() => setAgendaModal(null)}
        />
      )}

      {previewAgenda && (
        <AgendaPreviewModal
          turno={previewAgenda}
          client={previewAgendaClient}
          config={data.configEmpresa}
          onEdit={(ag) => {
            setPreviewAgendaId(null);
            setAgendaModal({ initial: ag });
          }}
          onDelete={requestDeleteAgenda}
          onOpenWhatsApp={handleOpenWhatsApp}
          onClose={() => setPreviewAgendaId(null)}
          onNotify={notify}
        />
      )}

      {trabajoModal && (
        <TrabajoFormModal
          initial={trabajoModal.initial}
          defaultClientId={trabajoModal.defaultClientId}
          clientes={data.clientes}
          onSave={(tr) => {
            upsertItem('trabajos', tr);
            setTrabajoModal(null);
            notify('Trabajo guardado');
          }}
          onDelete={(id) => {
            deleteItem('trabajos', id);
            setTrabajoModal(null);
            notify('Trabajo eliminado');
          }}
          onClose={() => setTrabajoModal(null)}
        />
      )}

      {medicionModal && (
        <MedicionFormModal
          initial={medicionModal.initial}
          clientes={data.clientes}
          onSave={(md) => {
            upsertItem('mediciones', md);
            setMedicionModal(null);
            notify('Medición guardada');
          }}
          onDelete={(id) => {
            deleteItem('mediciones', id);
            setMedicionModal(null);
            notify('Medición eliminada');
          }}
          onClose={() => setMedicionModal(null)}
        />
      )}

      {certModal && (
        <CertificateEditorModal
          initial={certModal.initial}
          fromMedicion={certModal.fromMedicion}
          clientes={data.clientes}
          existingCerts={data.certificados || []}
          config={data.configEmpresa}
          onSave={handleSaveCertificado}
          onDelete={requestDeleteCertificado}
          onClose={() => setCertModal(null)}
        />
      )}

      {previewCert && (
        <CertificatePreviewModal
          cert={previewCert}
          client={previewCertClient}
          config={data.configEmpresa}
          onEdit={() => {
            setPreviewCertId(null);
            setCertModal({ initial: previewCert });
          }}
          onDelete={requestDeleteCertificado}
          onOpenWhatsApp={handleOpenWhatsApp}
          onClose={() => setPreviewCertId(null)}
          onNotify={notify}
        />
      )}

      {refrigModal && (
        <RefrigeracionFormModal
          initial={refrigModal.initial}
          clientes={data.clientes}
          onSave={(rf) => {
            upsertItem('refrigeracion', rf);
            setRefrigModal(null);
            notify('Registro de refrigeración guardado');
          }}
          onDelete={(id) => requestDeleteTechnicalTask('refrigeracion', { id })}
          onClose={() => setRefrigModal(null)}
        />
      )}

      {elecModal && (
        <ElectricidadFormModal
          initial={elecModal.initial}
          clientes={data.clientes}
          onSave={(el) => {
            upsertItem('electricidad', el);
            setElecModal(null);
            notify('Registro de electricidad guardado');
          }}
          onDelete={(id) => requestDeleteTechnicalTask('electricidad', { id })}
          onClose={() => setElecModal(null)}
        />
      )}

      {segModal && (
        <SeguridadFormModal
          initial={segModal.initial}
          clientes={data.clientes}
          onSave={(sg) => {
            upsertItem('seguridad', sg);
            setSegModal(null);
            notify('Registro de seguridad guardado');
          }}
          onDelete={(id) => requestDeleteTechnicalTask('seguridad', { id })}
          onClose={() => setSegModal(null)}
        />
      )}

      {waModal && (
        <WhatsAppSheet
          client={waModal.client}
          initialMessage={waModal.initialMessage}
          presets={waModal.presets}
          companyName={data.configEmpresa.nombreEmpresa}
          onSent={waModal.onSent}
          onClose={() => setWaModal(null)}
          onNotify={notify}
        />
      )}

      {confirmDialog && (
        <ConfirmModal
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmLabel={confirmDialog.confirmLabel}
          danger={confirmDialog.danger}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog(null)}
        />
      )}

      {toast && <div className="toast no-print">{toast}</div>}
    </div>
  );
}
