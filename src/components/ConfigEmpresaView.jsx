import React, { useEffect, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  RotateCcw,
  Save,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  WifiOff,
} from 'lucide-react';
import {
  createEmptyState,
  exportRowsAsCsv,
  exportStateAsJson,
  loadPreviousBackupSnapshot,
  mergeAppStates,
  savePreviousBackupSnapshot,
  summarizeAppState,
} from '../db/storage';
import { compressImageFile } from '../utils/image';
import { Modal } from './SharedUI';

function formatSnapshotDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('es-AR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return String(iso).slice(0, 16).replace('T', ' ');
  }
}

export function ConfigEmpresaView({
  data,
  isOnline,
  installPrompt,
  onTriggerInstall,
  onSaveConfig,
  onReplaceAllData,
  onRequestConfirm,
  onNotify,
}) {
  const [form, setForm] = useState(data.configEmpresa);
  const [savedFlag, setSavedFlag] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [prevBackup, setPrevBackup] = useState(null);
  const [pendingImport, setPendingImport] = useState(null);

  useEffect(() => {
    let active = true;
    loadPreviousBackupSnapshot().then((snap) => {
      if (active) setPrevBackup(snap);
    });
    return () => {
      active = false;
    };
  }, []);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSavedFlag(false);
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, {
        maxWidth: 600,
        quality: 0.92,
        preserveTransparency: true,
      });
      const updated = { ...form, logoDataUrl: dataUrl };
      setForm(updated);
      onSaveConfig(updated);
      onNotify?.('Logo de empresa guardado offline');
    } catch {
      onNotify?.('No se pudo cargar la imagen del logo');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveConfig(form);
    setSavedFlag(true);
    onNotify?.('Configuración guardada');
  };

  const executeReplaceImport = async (nextData, clearPaste = false) => {
    const snap = await savePreviousBackupSnapshot(data, 'Antes de reemplazar respaldo');
    setPrevBackup(snap);
    const mergedConfig = nextData.configEmpresa
      ? {
          ...nextData.configEmpresa,
          logoDataUrl: nextData.configEmpresa.logoDataUrl || form.logoDataUrl || '',
          firmaDataUrl: nextData.configEmpresa.firmaDataUrl || form.firmaDataUrl || '',
        }
      : form;
    onReplaceAllData({ ...nextData, configEmpresa: mergedConfig });
    setForm(mergedConfig);
    if (clearPaste) setPasteText('');
    setPendingImport(null);
    onNotify?.(
      `Base restaurada (${nextData.clientes.length} clientes). Copia previa guardada para deshacer.`
    );
  };

  const executeMergeImport = async () => {
    if (!pendingImport) return;
    const snap = await savePreviousBackupSnapshot(data, 'Antes de combinar respaldo');
    setPrevBackup(snap);
    const { mergedState, stats } = mergeAppStates(data, pendingImport.nextData);
    onReplaceAllData(mergedState);
    setForm(mergedState.configEmpresa);
    if (pendingImport.clearPaste) setPasteText('');
    setPendingImport(null);

    const addedParts = [
      stats.clientesAdded > 0 ? `+${stats.clientesAdded} cliente(s)` : '',
      stats.presupuestosAdded > 0 ? `+${stats.presupuestosAdded} presupuesto(s)` : '',
      stats.pagosAdded > 0 ? `+${stats.pagosAdded} pago(s)` : '',
      stats.agendaAdded > 0 ? `+${stats.agendaAdded} turno(s)` : '',
      stats.otrosAdded > 0 ? `+${stats.otrosAdded} registro(s)` : '',
    ].filter(Boolean);

    onNotify?.(
      addedParts.length > 0
        ? `Combinado sin borrar: ${addedParts.join(', ')} (copia previa guardada)`
        : 'Sin registros nuevos para agregar; se conservaron todos tus datos actuales'
    );
  };

  const applyJsonText = async (rawText, fromPaste = false) => {
    try {
      const parsed = JSON.parse(String(rawText || '').trim());
      if (
        parsed?.type === 'company_profile' ||
        (parsed?.configEmpresa && !parsed?.clientes && !parsed?.data?.clientes)
      ) {
        const snap = await savePreviousBackupSnapshot(data, 'Antes de cargar perfil de empresa');
        setPrevBackup(snap);
        const nextCfg = {
          ...form,
          ...(parsed.configEmpresa || {}),
        };
        setForm(nextCfg);
        onSaveConfig(nextCfg);
        setSavedFlag(true);
        if (fromPaste) setPasteText('');
        onNotify?.('Perfil de empresa, logo y firma cargados localmente');
        return true;
      }

      const nextData = parsed?.data || parsed;
      if (!nextData || !Array.isArray(nextData.clientes)) {
        onNotify?.('El formato del respaldo JSON no es válido');
        return false;
      }

      const currentSummary = summarizeAppState(data);
      const incomingSummary = summarizeAppState(nextData);
      const currentTotal = Object.values(currentSummary).reduce((sum, n) => sum + Number(n || 0), 0);

      if (currentTotal === 0) {
        await executeReplaceImport(nextData, fromPaste);
        return true;
      }

      setPendingImport({
        nextData,
        currentSummary,
        incomingSummary,
        exportedAt: parsed?.exportedAt || '',
        clearPaste: fromPaste,
      });
      return false;
    } catch {
      onNotify?.('Error leyendo el respaldo JSON');
      return false;
    }
  };

  const handleImportJson = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await applyJsonText(text, false);
    } catch {
      onNotify?.('Error leyendo el archivo JSON');
    } finally {
      e.target.value = '';
    }
  };

  const handleRestorePreviousBackup = () => {
    if (!prevBackup?.state) return;
    const sum = prevBackup.summary || summarizeAppState(prevBackup.state);
    onRequestConfirm({
      title: 'Volver atrás (Copia automática)',
      message: `¿Querés recuperar la copia guardada (${sum.clientes} clientes, ${sum.presupuestos} presupuestos, ${sum.agenda} turnos)? Se resguardará tu estado actual por si querés volver nuevamente.`,
      confirmLabel: 'Sí, recuperar copia',
      danger: false,
      onConfirm: async () => {
        const undoSnap = await savePreviousBackupSnapshot(data, 'Antes de volver atrás');
        onReplaceAllData(prevBackup.state);
        setForm(prevBackup.state.configEmpresa);
        setPrevBackup(undoSnap);
        onNotify?.(`Estado anterior recuperado (${sum.clientes} clientes)`);
      },
    });
  };

  const handleExportCsvs = () => {
    exportRowsAsCsv(
      'clientes.csv',
      ['ID Cliente', 'Nombre y Apellido', 'Telefono', 'Direccion', 'Localidad', 'Fecha'],
      data.clientes.map((c) => [c.id, c.nombre, c.telefono, c.direccion, c.localidad, c.fecha])
    );
    exportRowsAsCsv(
      'presupuestos.csv',
      ['ID Presupuesto', 'Fecha', 'ID Cliente', 'Rubro', 'Detalle', 'Materiales', 'Mano de Obra', 'Total', 'Estado'],
      data.presupuestos.map((p) => [
        p.id,
        p.fecha,
        p.clienteId,
        p.rubro,
        p.detalle,
        p.costoMateriales,
        p.manoDeObra,
        p.totalPresupuesto,
        p.estado,
      ])
    );
    exportRowsAsCsv(
      'pagos.csv',
      ['ID Pagos', 'Fecha Pagos', 'ID Presupuesto', 'ID Cliente', 'Monto Pagado', 'Medio de Pago', 'Nota/Recibo'],
      data.pagos.map((pg) => [
        pg.id,
        pg.fecha,
        pg.presupuestoId,
        pg.clienteId,
        pg.montoPagado,
        pg.medioPago,
        pg.notaRecibo,
      ])
    );
    onNotify?.('Planillas CSV descargadas para Excel / Google Sheets');
  };

  const handleClearAll = () => {
    onRequestConfirm({
      title: 'Vaciar registros',
      message:
        '¿Seguro que quieres borrar todos los registros cargados y dejar la app vacía para empezar desde cero? (Se guardará una copia previa automática y se mantiene tu configuración y logo).',
      confirmLabel: 'Sí, vaciar todo',
      danger: true,
      onConfirm: async () => {
        const snap = await savePreviousBackupSnapshot(data, 'Antes de vaciar registros');
        setPrevBackup(snap);
        onReplaceAllData(createEmptyState(form));
        onNotify?.('Registros limpiados (copia previa guardada para deshacer)');
      },
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Empresa, Logo y Respaldo Offline</h1>
          <p className="page-subtitle">
            Personaliza el logo y encabezado de tus presupuestos PDF, instala la app en tu teléfono y gestiona copias de seguridad.
          </p>
        </div>
      </div>

      {/* Offline & Install card */}
      <div className="card card-pad" style={{ background: 'var(--primary-soft)', borderColor: 'hsl(215, 65%, 84%)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, maxWidth: 640 }}>
            <div className="module-icon blue" style={{ background: '#fff' }}>
              {isOnline ? <Smartphone size={20} /> : <WifiOff size={20} />}
            </div>
            <div>
              <div style={{ fontWeight: 800, color: 'var(--primary)' }}>
                Modo Sin Internet (PWA Offline) Activo
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>
                Todos tus clientes, presupuestos, pagos y fotos se guardan localmente en la memoria de tu teléfono (IndexedDB). Podés abrir la app, crear presupuestos en PDF y registrar pagos sin señal ni datos móviles.
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                <strong>Instalar en Android:</strong> Menú de Chrome (⋮) → <em>"Instalar aplicación"</em> o <em>"Agregar a pantalla principal"</em>.<br />
                <strong>Instalar en iPhone:</strong> Botón Compartir en Safari → <em>"Agregar a inicio"</em>.
              </div>
            </div>
          </div>

          {installPrompt && (
            <button type="button" className="btn btn-primary" onClick={onTriggerInstall}>
              <Smartphone size={16} />
              <span>Instalar en este dispositivo</span>
            </button>
          )}
        </div>
      </div>

      {/* Logo & Company Info Form */}
      <form onSubmit={handleSubmit} className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 16, fontWeight: 800 }}>Logo y Datos para Presupuestos PDF</div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 14,
            padding: 12,
            borderRadius: 10,
            background: 'var(--surface-2)',
            border: '1px solid var(--border)',
          }}
        >
          {form.logoDataUrl ? (
            <img
              src={form.logoDataUrl}
              alt="Logo de la empresa"
              style={{
                maxWidth: 220,
                height: 64,
                objectFit: 'contain',
                borderRadius: 10,
                background: '#fff',
                padding: '6px 10px',
                border: '1px solid var(--border)',
              }}
            />
          ) : (
            <div
              style={{
                width: 180,
                height: 64,
                borderRadius: 10,
                border: '1px dashed var(--border)',
                background: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                color: 'var(--text-muted)',
                fontWeight: 600,
              }}
            >
              Sin logo cargado
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              {form.logoDataUrl ? 'Logo guardado localmente en tu dispositivo' : 'Logo no cargado (solo se guarda en tu dispositivo)'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} />
                <span>Subir logo de tu empresa (PNG/JPG)</span>
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleLogoUpload} />
              </label>
              {form.logoDataUrl && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    const updated = { ...form, logoDataUrl: '' };
                    setForm(updated);
                    onSaveConfig(updated);
                  }}
                >
                  Quitar logo
                </button>
              )}
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 14,
            padding: 12,
            borderRadius: 10,
            background: 'var(--surface-2)',
            border: '1px solid var(--border)',
          }}
        >
          {form.firmaDataUrl ? (
            <img
              src={form.firmaDataUrl}
              alt="Firma profesional"
              style={{
                maxWidth: 160,
                height: 58,
                objectFit: 'contain',
                borderRadius: 8,
                background: '#fff',
                padding: '4px 10px',
                border: '1px solid var(--border)',
              }}
            />
          ) : (
            <div
              style={{
                width: 160,
                height: 58,
                borderRadius: 8,
                border: '1px dashed var(--border)',
                background: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                color: 'var(--text-muted)',
                fontWeight: 600,
              }}
            >
              Sin firma cargada
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              {form.firmaDataUrl ? 'Firma guardada localmente en tu dispositivo' : 'Firma no cargada (solo se guarda en tu dispositivo)'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} />
                <span>Subir firma (PNG/JPG)</span>
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const dataUrl = await compressImageFile(file, {
                        maxWidth: 500,
                        quality: 0.92,
                        preserveTransparency: true,
                      });
                      const updated = { ...form, firmaDataUrl: dataUrl };
                      setForm(updated);
                      onSaveConfig(updated);
                      onNotify?.('Firma guardada offline');
                    } catch {
                      onNotify?.('No se pudo cargar la firma');
                    }
                  }}
                />
              </label>
              {form.firmaDataUrl && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    const updated = { ...form, firmaDataUrl: '' };
                    setForm(updated);
                    onSaveConfig(updated);
                  }}
                >
                  Quitar firma
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Nombre comercial</label>
            <input
              className="input"
              placeholder="Ej: Mi Empresa"
              value={form.nombreEmpresa}
              onChange={(e) => updateField('nombreEmpresa', e.target.value)}
            />
          </div>
          <div className="field">
            <label>Subtítulo / Rubros</label>
            <input
              className="input"
              placeholder="Ej: Energía · Climatización · Seguridad"
              value={form.subtitulo}
              onChange={(e) => updateField('subtitulo', e.target.value)}
            />
          </div>
          <div className="field">
            <label>Titular / Responsable (pie de presupuesto)</label>
            <input
              className="input"
              placeholder="Ej: Nombre y Apellido"
              value={form.titular}
              onChange={(e) => updateField('titular', e.target.value)}
            />
          </div>
          <div className="field">
            <label>Matrícula profesional (pie de presupuesto)</label>
            <input
              className="input mono"
              placeholder="Ej: MP / Matrícula profesional"
              value={form.matricula || ''}
              onChange={(e) => updateField('matricula', e.target.value)}
            />
          </div>
          <div className="field">
            <label>CUIT (opcional)</label>
            <input
              className="input mono"
              placeholder="Ej: 20-XXXXXXXX-X"
              value={form.cuit}
              onChange={(e) => updateField('cuit', e.target.value)}
            />
          </div>
          <div className="field">
            <label>Condición frente al IVA</label>
            <input
              className="input"
              placeholder="Ej: Monotributista / Responsable Inscripto"
              value={form.condicionIva}
              onChange={(e) => updateField('condicionIva', e.target.value)}
            />
          </div>
          <div className="field">
            <label>Teléfono de la empresa</label>
            <input
              className="input mono"
              placeholder="Ej: +54 9 11 ..."
              value={form.telefono}
              onChange={(e) => updateField('telefono', e.target.value)}
            />
          </div>
          <div className="field">
            <label>Email</label>
            <input
              className="input"
              placeholder="contacto@miempresa.com"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
            />
          </div>
          <div className="field">
            <label>Dirección / Localidad</label>
            <input
              className="input"
              placeholder="Ej: Av. Principal 123"
              value={form.direccion}
              onChange={(e) => updateField('direccion', e.target.value)}
            />
          </div>
          <div className="field">
            <label>Alias / CBU para transferencias (sale en PDF)</label>
            <input
              className="input mono"
              placeholder="Ej: MI.EMPRESA.ALIAS"
              value={form.aliasCbu}
              onChange={(e) => updateField('aliasCbu', e.target.value)}
            />
          </div>
          <div className="field">
            <label>Validez por defecto (días)</label>
            <input
              type="number"
              min="1"
              className="input"
              value={form.validezDias}
              onChange={(e) => updateField('validezDias', e.target.value)}
            />
          </div>
        </div>

        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Plazo de ejecución por defecto</label>
            <input
              className="input"
              value={form.plazoDefault}
              onChange={(e) => updateField('plazoDefault', e.target.value)}
            />
          </div>
          <div className="field">
            <label>Forma de pago por defecto</label>
            <input
              className="input"
              value={form.formaPagoDefault}
              onChange={(e) => updateField('formaPagoDefault', e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label>Condiciones y garantía por defecto en Presupuestos</label>
          <textarea
            className="textarea"
            rows={4}
            value={form.condicionesDefault}
            onChange={(e) => updateField('condicionesDefault', e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10 }}>
          {savedFlag && <span style={{ fontSize: 13, color: 'var(--wa)', fontWeight: 700 }}>Guardado</span>}
          <button type="submit" className="btn btn-primary">
            <Save size={15} />
            <span>Guardar Configuración</span>
          </button>
        </div>
      </form>

      {/* Backups & CSV Export */}
      <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 16, fontWeight: 800 }}>Respaldo y Exportación a Excel / Google Sheets</div>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
          Como los datos viven en tu teléfono para funcionar sin internet, te recomendamos descargar un respaldo JSON periódicamente o exportar las planillas CSV.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              exportStateAsJson(data);
              onNotify?.('Respaldo JSON descargado');
            }}
          >
            <Download size={14} />
            <span>Descargar Respaldo Completo (.json)</span>
          </button>

          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} />
            <span>Restaurar Respaldo o Perfil (.json)</span>
            <input type="file" accept=".json,.txt,application/json,text/plain" style={{ display: 'none' }} onChange={handleImportJson} />
          </label>

          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsvs}>
            <FileSpreadsheet size={14} />
            <span>Exportar CSV (Clientes, Presupuestos, Pagos)</span>
          </button>
        </div>

        <div style={{ paddingTop: 8, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-2)' }}>
            O pegar respaldo completo o perfil de empresa como texto (ideal en el celular):
          </div>
          <textarea
            className="textarea mono"
            rows={3}
            style={{ fontSize: 12 }}
            placeholder='Pega aquí el texto JSON del respaldo o del perfil privado de empresa...'
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
          <div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!pasteText.trim()}
              onClick={() => applyJsonText(pasteText, true)}
            >
              <Upload size={14} />
              <span>Cargar desde texto pegado</span>
            </button>
          </div>
        </div>

        {prevBackup && (
          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: 'var(--primary-soft)',
              border: '1px solid hsl(215, 65%, 82%)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ minWidth: 0, flex: '1 1 220px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13, color: 'var(--primary)' }}>
                <ShieldCheck size={16} />
                <span>Copia automática previa disponible</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 3 }}>
                {prevBackup.reason || 'Copia previa'}
                {prevBackup.savedAt ? ` · ${formatSnapshotDate(prevBackup.savedAt)}` : ''} ·{' '}
                <strong>{prevBackup.summary?.clientes ?? 0}</strong> clientes ·{' '}
                <strong>{prevBackup.summary?.presupuestos ?? 0}</strong> presupuestos ·{' '}
                <strong>{prevBackup.summary?.agenda ?? 0}</strong> turnos
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleRestorePreviousBackup}
            >
              <RotateCcw size={14} />
              <span>Deshacer última restauración</span>
            </button>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
          <button type="button" className="btn btn-danger-soft btn-xs" onClick={handleClearAll}>
            <Trash2 size={13} />
            <span>Vaciar todos los registros</span>
          </button>
        </div>
      </div>

      {pendingImport && (
        <Modal
          title="Cómo cargar este respaldo"
          onClose={() => setPendingImport(null)}
          zIndex={82}
          footer={
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, width: '100%' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPendingImport(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger-soft btn-sm"
                onClick={() => executeReplaceImport(pendingImport.nextData, pendingImport.clearPaste)}
              >
                Reemplazar todo
              </button>
              <button
                type="button"
                className="btn btn-wa btn-sm"
                onClick={executeMergeImport}
              >
                <ShieldCheck size={15} />
                <span>Combinar sin borrar (Recomendado)</span>
              </button>
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-2)' }}>
              Ya tenés datos guardados en este dispositivo. Elegí si querés <strong>combinarlos</strong> (suma los registros que falten sin borrar los actuales) o <strong>reemplazar</strong> toda la base.
            </p>

            <div className="form-grid form-grid-2">
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--surface-2)',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Ahora en tu dispositivo
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 6 }}>
                  {pendingImport.currentSummary.clientes} cliente(s) · {pendingImport.currentSummary.presupuestos} presupuesto(s)
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {pendingImport.currentSummary.pagos} pago(s) · {pendingImport.currentSummary.agenda} turno(s)
                </div>
              </div>

              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: '1px solid hsl(215, 65%, 82%)',
                  background: 'var(--primary-soft)',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase' }}>
                  Respaldo seleccionado
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 6 }}>
                  {pendingImport.incomingSummary.clientes} cliente(s) · {pendingImport.incomingSummary.presupuestos} presupuesto(s)
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 2 }}>
                  {pendingImport.incomingSummary.pagos} pago(s) · {pendingImport.incomingSummary.agenda} turno(s)
                  {pendingImport.exportedAt ? ` · ${formatSnapshotDate(pendingImport.exportedAt)}` : ''}
                </div>
              </div>
            </div>

            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                fontSize: 12.5,
                color: '#065f46',
              }}
            >
              <strong>Protección automática activa:</strong> antes de aplicar cualquiera de las dos opciones se guardará una copia previa automática para que puedas volver atrás con 1 toque.
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
