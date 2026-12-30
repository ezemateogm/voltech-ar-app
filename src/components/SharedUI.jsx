import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  Phone,
  PhoneCall,
  Send,
  X,
} from 'lucide-react';
import { getStatusMeta } from '../utils/formatters';
import {
  buildGreetingMessage,
  getTelHref,
  getWhatsAppUrl,
  normalizeWhatsAppDigits,
} from '../utils/contact';

export function StatusBadge({ estado }) {
  const { label, tone } = getStatusMeta(estado);
  return <span className={`badge badge-${tone}`}>{label}</span>;
}

export function Modal({ title, onClose, wide = false, zIndex, children, footer }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      style={zIndex ? { zIndex } : undefined}
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`modal-panel ${wide ? 'wide' : ''}`}>
        <div className="modal-header no-print">
          <h3 className="modal-title">{title}</h3>
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-footer no-print">{footer}</div> : null}
      </div>
    </div>
  );
}

export function ConfirmModal({
  title,
  message,
  confirmLabel = 'Eliminar',
  danger = true,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      zIndex={85}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger-soft' : 'btn-primary'}`}
            style={danger ? { background: 'var(--danger)', color: '#fff', borderColor: 'var(--danger)' } : undefined}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p style={{ margin: 0, fontSize: 14, color: 'var(--text-2)', lineHeight: 1.5 }}>{message}</p>
    </Modal>
  );
}

export function ContactButtons({ client, onOpenWhatsApp, compact = false }) {
  const hasPhone = Boolean(client?.telefono && String(client.telefono).trim());
  const telHref = getTelHref(client?.telefono);

  if (!hasPhone) {
    return compact ? null : (
      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Sin teléfono</span>
    );
  }

  return (
    <>
      <a
        href={telHref}
        className={`btn btn-secondary ${compact ? 'btn-xs' : 'btn-sm'}`}
        title={`Llamar a ${client.telefono}`}
        onClick={(e) => e.stopPropagation()}
      >
        <Phone size={compact ? 14 : 15} />
        {!compact && <span>Llamar</span>}
      </a>
      <button
        type="button"
        className={`btn btn-wa-soft ${compact ? 'btn-xs' : 'btn-sm'}`}
        title="WhatsApp: chat, mensaje o llamada"
        onClick={(e) => {
          e.stopPropagation();
          onOpenWhatsApp(client);
        }}
      >
        <MessageCircle size={compact ? 14 : 15} />
        {!compact && <span>WhatsApp</span>}
      </button>
    </>
  );
}

export function WhatsAppSheet({
  client,
  initialMessage,
  presets = [],
  companyName = 'Mi Empresa',
  onSent,
  onClose,
  onNotify,
}) {
  const [message, setMessage] = useState(
    initialMessage || buildGreetingMessage(client, companyName)
  );
  const [copied, setCopied] = useState(false);

  const waDirectUrl = getWhatsAppUrl(client?.telefono, '');
  const waMsgUrl = getWhatsAppUrl(client?.telefono, message);
  const telHref = getTelHref(client?.telefono);
  const normalizedNum = normalizeWhatsAppDigits(client?.telefono);

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(client?.telefono || '');
      setCopied(true);
      onNotify?.('Número copiado');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify?.('No se pudo copiar');
    }
  };

  return (
    <Modal
      title={`Contactar a ${client?.nombre || 'Cliente'}`}
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          className="card card-pad"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
                Teléfono registrado
              </div>
              <div className="mono" style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>
                {client?.telefono || '—'}
              </div>
              {normalizedNum && (
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  Formato WhatsApp: +{normalizedNum}
                </div>
              )}
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyPhone}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
          <a href={telHref} className="btn btn-secondary" style={{ width: '100%' }}>
            <PhoneCall size={16} />
            <span>Llamar por línea telefónica</span>
          </a>
          <a
            href={waDirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-wa-soft"
            style={{ width: '100%' }}
          >
            <Phone size={16} />
            <span>Abrir WhatsApp (llamar/chat)</span>
          </a>
        </div>

        <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
          En WhatsApp, al abrir el chat del cliente tienes el botón de llamada de voz/video arriba a la derecha en un toque.
        </p>

        {presets.length > 0 && (
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-2)', marginBottom: 6 }}>
              Plantillas rápidas
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="chip"
                  onClick={() => setMessage(p.text)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="field">
          <label htmlFor="wa-custom-msg">Mensaje para enviar por WhatsApp</label>
          <textarea
            id="wa-custom-msg"
            className="textarea"
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>

        <a
          href={waMsgUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-wa"
          style={{ width: '100%', padding: '11px 16px' }}
          onClick={() => onSent?.(message)}
        >
          <Send size={16} />
          <span>Enviar mensaje por WhatsApp</span>
        </a>
      </div>
    </Modal>
  );
}
