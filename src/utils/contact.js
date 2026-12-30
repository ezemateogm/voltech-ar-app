import { formatARS, formatDateAR, formatDateTimeAR } from './formatters';

export function normalizePhoneDigits(raw) {
  if (!raw) return '';
  return String(raw).replace(/[^\d+]/g, '');
}

export function getTelHref(rawPhone) {
  const cleaned = normalizePhoneDigits(rawPhone);
  if (!cleaned) return '';
  return `tel:${cleaned}`;
}

export function normalizeWhatsAppDigits(rawPhone) {
  if (!rawPhone) return '';
  let digits = String(rawPhone).replace(/\D/g, '');
  if (!digits) return '';

  // Already has Argentina country code 54
  if (digits.startsWith('54')) {
    // Ensure mobile '9' after 54 for 12-digit numbers missing 9
    if (!digits.startsWith('549') && digits.length === 12) {
      digits = `549${digits.slice(2)}`;
    }
    return digits;
  }

  // Remove trunk 0 if entered (e.g., 01150000000)
  if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  // Remove local 15 prefix if present in 12-digit AR format
  if (digits.length === 12 && digits.slice(3, 5) === '15') {
    digits = digits.slice(0, 3) + digits.slice(5);
  }

  // Standard 10-digit Argentine mobile number (area + local)
  if (digits.length === 10) {
    return `549${digits}`;
  }

  return digits;
}

export function getWhatsAppUrl(rawPhone, message = '') {
  const waDigits = normalizeWhatsAppDigits(rawPhone);
  if (!waDigits) return '';
  const base = `https://wa.me/${waDigits}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function buildGreetingMessage(client, companyName = 'Mi Empresa') {
  return `Hola ${client?.nombre || ''}, te escribimos de ${companyName}. ¿Cómo estás?`;
}

export function buildQuoteWhatsAppMessage(presupuesto, client, financials, companyName = 'Mi Empresa') {
  const numDisp = presupuesto.numeroVisible || presupuesto.id.toUpperCase();
  const lines = [
    `*${companyName} · Presupuesto N° ${numDisp}*`,
    `Hola ${client?.nombre || ''}, te compartimos tu propuesta técnica y económica:`,
    `• Fecha: ${formatDateAR(presupuesto.fecha)}`,
    `• Rubro: ${presupuesto.rubro || 'Servicio técnico'}`,
  ];
  if (presupuesto.ubicacionObra) {
    lines.push(`• Ubicación de obra: ${presupuesto.ubicacionObra}`);
  }
  if (presupuesto.detalle) {
    lines.push(`• Detalle: ${presupuesto.detalle}`);
  }
  if (Array.isArray(presupuesto.items) && presupuesto.items.length > 0) {
    lines.push('');
    lines.push('*Alcance técnico incluido:*');
    presupuesto.items.forEach((it) => {
      const label = [it.rubroSistema, it.descripcion].filter(Boolean).join(': ');
      const unitStr = it.unidad && it.unidad !== 'u' && it.unidad !== 'global' ? ` ${it.unidad}` : '';
      const sub = Number(it.cantidad || 1) * Number(it.precioUnitario || 0);
      lines.push(
        sub > 0
          ? `- ${label} (${it.cantidad ?? 1}${unitStr}): ${formatARS(sub)}`
          : `- ${label} (Cant: ${it.cantidad ?? 1}${unitStr})`
      );
    });
  } else {
    if (Number(presupuesto.costoMateriales) > 0) {
      lines.push(`• Materiales: ${formatARS(presupuesto.costoMateriales)}`);
    }
    if (Number(presupuesto.manoDeObra) > 0) {
      lines.push(`• Mano de Obra: ${formatARS(presupuesto.manoDeObra)}`);
    }
  }
  lines.push('');
  if (Number(presupuesto.valorLista) > 0) {
    lines.push(`Valor de lista: ${formatARS(presupuesto.valorLista)}`);
  }
  lines.push(`*INVERSIÓN TOTAL CONTADO/EFECTIVO: ${formatARS(financials.totalPresupuesto)}*`);
  if (Array.isArray(presupuesto.hitosPago) && presupuesto.hitosPago.some((h) => Number(h.monto) > 0)) {
    lines.push('');
    lines.push('*Hitos de avance:*');
    presupuesto.hitosPago
      .filter((h) => h.hito || Number(h.monto) > 0)
      .forEach((h) => {
        lines.push(`• ${h.hito} (${h.etapa}): ${formatARS(h.monto || 0)}`);
      });
  }
  if (financials.totalPagado > 0) {
    lines.push(`Abonado: ${formatARS(financials.totalPagado)}`);
    lines.push(`*Saldo pendiente: ${formatARS(financials.saldoPendiente)}*`);
  }
  lines.push(`Estado: ${presupuesto.estado}`);
  lines.push('');
  lines.push('Cualquier consulta quedamos a disposición.');
  return lines.join('\n');
}

export function buildDebtReminderMessage(client, totalDeuda, companyName = 'Mi Empresa') {
  return `Hola ${client?.nombre || ''}, te escribimos de ${companyName} para recordarte que registrás un saldo pendiente de ${formatARS(totalDeuda)}. Cuando puedas confirmarnos o enviarnos el comprobante, ¡muchas gracias!`;
}

export function buildAgendaReminderMessage(turno, client, companyName = 'Mi Empresa') {
  const address = [client?.direccion, client?.localidad].filter(Boolean).join(', ');
  const lines = [
    `*${companyName} · Confirmación de Turno Agendado*`,
    `Hola ${client?.nombre || ''}, te confirmamos que tu turno quedó agendado:`,
    `• Fecha y horario: *${formatDateTimeAR(turno.fechaHora)}*`,
    `• Rubro: ${turno.rubro || 'Servicio técnico'}`,
    ...(address ? [`• Domicilio: ${address}`] : []),
    ...(turno.detalleVisita ? [`• Detalle: ${turno.detalleVisita}`] : []),
    `• Estado: ${turno.estado === 'PENDIENTE' || !turno.estado ? 'AGENDADO' : turno.estado}`,
    '',
    'Te enviamos el comprobante en PDF. Ante cualquier consulta o reprogramación avisanos por acá. ¡Muchas gracias!',
  ];
  return lines.join('\n');
}

export function buildCertificateWhatsAppMessage(cert, client, companyName = 'Mi Empresa') {
  const numDisp = cert.numeroVisible || String(cert.id || '').toUpperCase();
  const lines = [
    `*${companyName} · Certificado N° ${numDisp}*`,
    `Hola ${client?.nombre || ''}, te enviamos el detalle de tu certificado / protocolo técnico:`,
    `• Documento: ${cert.tituloDocumento || 'Certificado Eléctrico'}`,
    ...(cert.normativaAplicable ? [`• Norma / Resolución: ${cert.normativaAplicable}`] : []),
    `• Fecha de emisión: ${formatDateAR(cert.fechaEmision)}`,
    ...(cert.fechaVencimiento ? [`• Vigencia / Próx. control: ${formatDateAR(cert.fechaVencimiento)}`] : []),
    ...(cert.ubicacionInmueble ? [`• Inmueble / Obra: ${cert.ubicacionInmueble}`] : []),
    `• Dictamen: *${cert.estado || 'APTO'}*`,
    '',
    'Te adjuntamos o dejamos disponible el PDF firmado. Cualquier consulta estamos a disposición.',
  ];
  return lines.join('\n');
}
