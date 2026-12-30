import { jsPDF } from 'jspdf';
import { formatDateAR, formatDateTimeAR } from './formatters';

function toPdfSafeText(val) {
  return String(val ?? '')
    .replace(/Ω/g, 'Ohm')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/→/g, '->')
    .replace(/✓/g, 'OK')
    .replace(/✕/g, 'X');
}

function loadImageAsDataUrl(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    if (src.startsWith('data:image/png') || src.startsWith('data:image/jpeg')) {
      const img = new Image();
      img.onload = () => resolve({ dataUrl: src, w: img.naturalWidth, h: img.naturalHeight });
      img.onerror = () => resolve(null);
      img.src = src;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 256;
        canvas.height = img.naturalHeight || 256;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          w: canvas.width,
          h: canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function generateAgendaPdfDoc(turno, client, config) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const margin = 15;
  const contentW = pageW - margin * 2; // 180mm

  const navy = [31, 56, 100];
  const iceBlue = [237, 242, 248];
  const borderDark = [51, 65, 85];
  const darkText = [15, 23, 42];
  const mutedText = [71, 85, 105];
  const greenText = [0, 112, 74];
  const amberText = [180, 83, 9];
  const tealLink = [31, 78, 120];

  // Outer voucher border box for clean WhatsApp/mobile readability
  let y = 16;

  // 1. Header: Logo + Turno badge
  const logoSrc = config?.logoDataUrl || '';
  const loadedLogo = logoSrc ? await loadImageAsDataUrl(logoSrc) : null;
  let headerBottomY = y + 14;
  if (loadedLogo) {
    const ratio = loadedLogo.w && loadedLogo.h ? loadedLogo.w / loadedLogo.h : 3.1;
    const maxW = 58;
    const maxH = 18;
    let drawW = maxW;
    let drawH = drawW / ratio;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * ratio;
    }
    doc.addImage(loadedLogo.dataUrl, 'PNG', margin, y, drawW, drawH);
    headerBottomY = y + drawH + 3.5;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(...navy);
    doc.text(toPdfSafeText(config?.nombreEmpresa || 'Confirmación de Turno'), margin, y + 7);
    headerBottomY = y + 12;
  }

  const numDisp = toPdfSafeText(String(turno.id || 'TURNO').toUpperCase());
  const estadoRaw = String(turno.estado || 'PENDIENTE').toUpperCase();
  const estadoDisp = estadoRaw === 'PENDIENTE' ? 'AGENDADO' : toPdfSafeText(estadoRaw);
  const badgeColor =
    estadoRaw === 'FINALIZADO' || estadoRaw === 'CONFIRMADO' ? greenText : amberText;

  doc.setFillColor(...iceBlue);
  doc.setDrawColor(...navy);
  doc.setLineWidth(0.35);
  doc.roundedRect(pageW - margin - 54, y, 54, 15, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...navy);
  doc.text(`TURNO #${numDisp}`, pageW - margin - 27, y + 5.5, { align: 'center' });
  doc.setFontSize(9.5);
  doc.setTextColor(...badgeColor);
  doc.text(`ESTADO: ${estadoDisp}`, pageW - margin - 27, y + 11.5, { align: 'center' });

  y = Math.max(headerBottomY, y + 18);

  const contactLine = toPdfSafeText(
    [
      config?.direccion || '',
      config?.telefono ? `Tel: ${config.telefono}` : '',
      config?.email || '',
    ]
      .filter(Boolean)
      .join(' – ')
  );

  if (contactLine) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(...tealLink);
    doc.text(contactLine, margin, y);
    const textW = Math.min(contentW, doc.getTextWidth(contactLine));
    doc.setDrawColor(...tealLink);
    doc.setLineWidth(0.22);
    doc.line(margin, y + 0.8, margin + textW, y + 0.8);
    y += 10;
  } else {
    y += 6;
  }

  // 2. Document Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...darkText);
  doc.text('CONSTANCIA DE TURNO Y VISITA TÉCNICA AGENDADA', pageW / 2, y, { align: 'center' });
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...mutedText);
  doc.text(
    toPdfSafeText(config?.subtitulo || 'Energía · Climatización · Seguridad'),
    pageW / 2,
    y,
    { align: 'center' }
  );
  y += 8;

  // 3. Highlight Date & Time Box
  doc.setFillColor(...navy);
  doc.setDrawColor(...navy);
  doc.roundedRect(margin, y, contentW, 20, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text('FECHA Y HORARIO RESERVADO', pageW / 2, y + 6.5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text(toPdfSafeText(formatDateTimeAR(turno.fechaHora)), pageW / 2, y + 14.2, {
    align: 'center',
  });
  y += 26;

  // 4. Structured Details Table
  doc.setLineWidth(0.25);
  doc.setDrawColor(...borderDark);
  doc.setFillColor(...navy);
  doc.rect(margin, y, contentW, 6.8, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text('Detalles de la visita programada', pageW / 2, y + 4.7, { align: 'center' });
  y += 6.8;

  const colW = [48, contentW - 48];
  const domicilio = [client?.direccion, client?.localidad].filter(Boolean).join(', ') || 'A confirmar';
  const rows = [
    ['Cliente / Solicitante:', client?.nombre || `Cliente #${turno.clienteId || '—'}`],
    ['Teléfono de contacto:', client?.telefono || '—'],
    ['Domicilio / Ubicación:', domicilio],
    ['Rubro / Área técnica:', turno.rubro || 'Servicio técnico'],
    ['Detalle del trabajo:', turno.detalleVisita || 'Visita técnica y asesoramiento'],
  ];

  rows.forEach((row, idx) => {
    const valLines = doc.splitTextToSize(toPdfSafeText(row[1]), colW[1] - 5);
    const rowH = Math.max(7.2, valLines.length * 4.4 + 2.8);

    if (idx % 2 === 1) {
      doc.setFillColor(...iceBlue);
      doc.rect(margin, y, colW[0], rowH, 'FD');
      doc.rect(margin + colW[0], y, colW[1], rowH, 'FD');
    } else {
      doc.rect(margin, y, colW[0], rowH);
      doc.rect(margin + colW[0], y, colW[1], rowH);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...darkText);
    doc.text(toPdfSafeText(row[0]), margin + 2.5, y + 4.8);

    doc.setFont('helvetica', 'normal');
    doc.text(valLines, margin + colW[0] + 2.5, y + 4.8);
    y += rowH;
  });

  y += 8;

  // 5. Note Box
  const notaCliente =
    (turno.notasCliente && turno.notasCliente.trim()) ||
    'Su turno quedó confirmado en nuestra agenda técnica. En caso de precisar reprogramar el día o la franja horaria, por favor avisenos con anticipación por WhatsApp o teléfono.';
  const notaLines = doc.splitTextToSize(toPdfSafeText(notaCliente), contentW - 8);
  const boxH = Math.max(15, notaLines.length * 4.5 + 7);

  doc.setFillColor(...iceBlue);
  doc.setDrawColor(...borderDark);
  doc.roundedRect(margin, y, contentW, boxH, 2, 2, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.3);
  doc.setTextColor(...darkText);
  doc.text(notaLines, margin + 4, y + 5.5);
  y += boxH + 10;

  // 6. Signature & Emit Info Footer
  const sigCenterX = pageW - margin - 36;
  const firmaSrc = config?.firmaDataUrl || '';
  const loadedFirma = firmaSrc ? await loadImageAsDataUrl(firmaSrc) : null;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...mutedText);
  doc.text(`Emitido el ${formatDateAR(new Date().toISOString().slice(0, 10))}`, margin, y + 12);
  if (config?.telefono) {
    doc.text(`Consultas / WhatsApp: ${toPdfSafeText(config.telefono)}`, margin, y + 17);
  }

  let textY = y + 15;
  if (loadedFirma) {
    const fRatio = loadedFirma.w && loadedFirma.h ? loadedFirma.w / loadedFirma.h : 1.5;
    const fH = 15;
    const fW = Math.min(34, fH * fRatio);
    doc.addImage(loadedFirma.dataUrl, 'PNG', sigCenterX - fW / 2, y, fW, fH);
    textY = y + fH + 2;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...darkText);
  if (config?.titular) {
    doc.text(toPdfSafeText(config.titular), sigCenterX, textY, { align: 'center' });
    textY += 4.2;
  }
  doc.setFont('helvetica', 'normal');
  if (config?.matricula) {
    doc.text(toPdfSafeText(config.matricula), sigCenterX, textY, { align: 'center' });
    textY += 4;
  }
  if (config?.nombreEmpresa) {
    doc.setFontSize(8.2);
    doc.setTextColor(...mutedText);
    doc.text(toPdfSafeText(config.nombreEmpresa), sigCenterX, textY, {
      align: 'center',
    });
  }

  return doc;
}

function buildAgendaPdfFilename(turno, client, config) {
  const safeClient = String(client?.nombre || 'Cliente')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 22);
  const datePart = String(turno?.fechaHora || '').slice(0, 10) || 'turno';
  const company = String(config?.nombreEmpresa || 'Empresa').replace(/[^a-zA-Z0-9_-]+/g, '') || 'Empresa';
  return `Turno_${company}_${safeClient}_${datePart}.pdf`;
}

export async function downloadAgendaPdf(turno, client, config) {
  const doc = await generateAgendaPdfDoc(turno, client, config);
  const filename = buildAgendaPdfFilename(turno, client, config);
  doc.save(filename);
  return filename;
}

export async function shareAgendaPdf(turno, client, config) {
  const doc = await generateAgendaPdfDoc(turno, client, config);
  const filename = buildAgendaPdfFilename(turno, client, config);
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      title: `Turno Agendado - ${config?.nombreEmpresa || 'Servicio Técnico'}`,
      text: `Confirmación de turno para ${client?.nombre || 'Cliente'} el ${formatDateTimeAR(turno.fechaHora)} (${turno.rubro || 'Visita técnica'}).`,
      files: [file],
    });
    return { shared: true, filename };
  }
  doc.save(filename);
  return { shared: false, filename };
}
