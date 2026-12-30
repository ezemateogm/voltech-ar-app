import { jsPDF } from 'jspdf';
import { formatDateAR } from './formatters';
import { CERTIFICATE_TEMPLATES } from '../data/certificates';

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

export async function generateCertificatePdfDoc(cert, client, config) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const margin = 13;
  const contentW = pageW - margin * 2; // 184mm

  const navy = [31, 56, 100];
  const iceBlue = [237, 242, 248];
  const borderDark = [51, 65, 85];
  const darkText = [15, 23, 42];
  const mutedText = [71, 85, 105];
  const greenText = [0, 112, 74];
  const redText = [192, 0, 0];
  const amberText = [180, 83, 9];
  const tealLink = [31, 78, 120];

  const tpl = CERTIFICATE_TEMPLATES[cert.tipoCertificado] || CERTIFICATE_TEMPLATES.CUSTOM_RESOLUCION;
  let y = 12;

  // 1. Logo + right certificate badge
  const logoSrc = config?.logoDataUrl || '';
  const loadedLogo = logoSrc ? await loadImageAsDataUrl(logoSrc) : null;
  let headerBottomY = y + 14;
  if (loadedLogo) {
    const ratio = loadedLogo.w && loadedLogo.h ? loadedLogo.w / loadedLogo.h : 3.1;
    const maxW = 56;
    const maxH = 18;
    let drawW = maxW;
    let drawH = drawW / ratio;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * ratio;
    }
    doc.addImage(loadedLogo.dataUrl, 'PNG', margin, y, drawW, drawH);
    headerBottomY = y + drawH + 3;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...navy);
    doc.text(toPdfSafeText(config?.nombreEmpresa || 'Certificado Técnico'), margin, y + 6);
    headerBottomY = y + 11;
  }

  // Right status/number box
  const numDisp = toPdfSafeText(cert.numeroVisible || String(cert.id || '').toUpperCase());
  const estadoDisp = toPdfSafeText(String(cert.estado || 'APTO').toUpperCase());
  const badgeColor =
    estadoDisp === 'APTO' || estadoDisp === 'CUMPLE' || estadoDisp === 'HABILITADO'
      ? greenText
      : estadoDisp === 'OBSERVADO' || estadoDisp === 'NO APTO' || estadoDisp === 'NO CUMPLE'
        ? redText
        : amberText;

  doc.setFillColor(...iceBlue);
  doc.setDrawColor(...navy);
  doc.setLineWidth(0.35);
  doc.roundedRect(pageW - margin - 54, y, 54, 15, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...navy);
  doc.text(`DOC. N° ${numDisp}`, pageW - margin - 27, y + 5.5, { align: 'center' });
  doc.setFontSize(9.5);
  doc.setTextColor(...badgeColor);
  doc.text(`DICTAMEN: ${estadoDisp}`, pageW - margin - 27, y + 11.5, { align: 'center' });

  y = Math.max(headerBottomY, y + 18);

  const contactLine = toPdfSafeText(
    [
      config?.direccion || '',
      config?.telefono ? `Tel: ${config.telefono}` : '',
      config?.email || '',
      config?.cuit ? `CUIT: ${config.cuit}` : '',
    ]
      .filter(Boolean)
      .join(' – ')
  );

  if (contactLine) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...tealLink);
    doc.text(contactLine, margin, y);
    const textW = Math.min(contentW, doc.getTextWidth(contactLine));
    doc.setDrawColor(...tealLink);
    doc.setLineWidth(0.22);
    doc.line(margin, y + 0.8, margin + textW, y + 0.8);
    y += 7;
  } else {
    y += 4;
  }

  // 2. Document Title & Normative Line
  const titulo = toPdfSafeText(cert.tituloDocumento || tpl.tituloDocumento);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.8);
  doc.setTextColor(...darkText);
  const titleLines = doc.splitTextToSize(titulo, contentW);
  doc.text(titleLines, pageW / 2, y, { align: 'center' });
  y += titleLines.length * 4.8 + 1.5;

  const norma = toPdfSafeText(cert.normativaAplicable || tpl.normativaAplicable);
  if (norma) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...navy);
    const normaLines = doc.splitTextToSize(norma, contentW);
    doc.text(normaLines, pageW / 2, y, { align: 'center' });
    y += normaLines.length * 4.2 + 3.5;
  }

  const ensureSpace = (neededH) => {
    if (y + neededH > pageH - 18) {
      doc.addPage();
      y = 15;
    }
  };

  // 3. Table 1: Datos del Establecimiento / Obra / Instrumento
  doc.setLineWidth(0.25);
  doc.setDrawColor(...borderDark);
  doc.setFillColor(...navy);
  doc.rect(margin, y, contentW, 6.4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(255, 255, 255);
  doc.text('1. Datos generales del establecimiento, inmueble e instrumental', pageW / 2, y + 4.4, {
    align: 'center',
  });
  y += 6.4;

  const titularCliente =
    cert.razonSocialObra || client?.nombre || '—';
  const ubicacion =
    cert.ubicacionInmueble || [client?.direccion, client?.localidad].filter(Boolean).join(', ') || '—';
  const metaCols = [38, 54, 38, 54];
  const metaRows = [
    [
      'Titular / Cliente:',
      titularCliente,
      'Fecha de emisión:',
      formatDateAR(cert.fechaEmision),
    ],
    [
      'Ubicación / Obra:',
      ubicacion,
      'Vigencia / Próx. rev.:',
      cert.fechaVencimiento ? formatDateAR(cert.fechaVencimiento) : 'Según normativa',
    ],
    [
      'Organismo / Destino:',
      cert.organismoDestino || '—',
      'CUIT / Suministro:',
      [cert.cuitDni, cert.suministroMedidor ? `Med: ${cert.suministroMedidor}` : '']
        .filter(Boolean)
        .join(' · ') || '—',
    ],
    [
      'Destino / Tablero:',
      [cert.destinoUso, cert.tipoTablero].filter(Boolean).join(' · ') || '—',
      'Instrumento:',
      [cert.equipoUtilizado, cert.certificadoCalibracion ? `Cal: ${cert.certificadoCalibracion}` : '']
        .filter(Boolean)
        .join(' · ') || '—',
    ],
  ];

  metaRows.forEach((row) => {
    const c1Lines = doc.splitTextToSize(toPdfSafeText(row[1]), metaCols[1] - 4);
    const c3Lines = doc.splitTextToSize(toPdfSafeText(row[3]), metaCols[3] - 4);
    const rowH = Math.max(6, Math.max(c1Lines.length, c3Lines.length) * 3.9 + 2);
    ensureSpace(rowH);

    let cx = margin;
    [0, 1, 2, 3].forEach((ci) => {
      doc.setDrawColor(...borderDark);
      doc.rect(cx, y, metaCols[ci], rowH);
      doc.setFont('helvetica', ci === 0 || ci === 2 ? 'bold' : 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...darkText);
      const cellLines =
        ci === 1
          ? c1Lines
          : ci === 3
            ? c3Lines
            : doc.splitTextToSize(toPdfSafeText(row[ci]), metaCols[ci] - 4);
      doc.text(cellLines, cx + 2, y + 4.1);
      cx += metaCols[ci];
    });
    y += rowH;
  });

  y += 5.5;

  // 4. Table 2: Mediciones Eléctricas Registradas
  ensureSpace(26);
  doc.setFillColor(...navy);
  doc.setDrawColor(...borderDark);
  doc.rect(margin, y, contentW, 6.4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(255, 255, 255);
  doc.text('2. Valores de ensayo y parámetros eléctricos medidos', pageW / 2, y + 4.4, {
    align: 'center',
  });
  y += 6.4;

  const paramRows = [
    [
      'Esquema / Tensión nom.:',
      `${cert.esquemaConexion || 'TT'} · ${cert.tensionNominal || '220/380 V'}`,
      'Resistencia PAT (Rpat):',
      cert.resistenciaPat || '—',
    ],
    [
      'Tensión L-N / L-T:',
      `${cert.tensionLN || '—'} / ${cert.tensionLT || '—'}`,
      'Neutro flotante:',
      cert.alertaNeutroFlotante || 'No',
    ],
    [
      'Continuidad de masas:',
      cert.continuidadMasas || '—',
      'Impedancia de lazo:',
      cert.impedanciaLazo || '—',
    ],
    [
      'Prueba ID (IΔn / t):',
      `${cert.corrienteId || '30 mA'} · ${cert.tiempoDisparoId || 'En tiempo'}`,
      'Aislación (MOhm):',
      cert.resistenciaAislacion || '—',
    ],
  ];

  paramRows.forEach((row, idx) => {
    const c1Lines = doc.splitTextToSize(toPdfSafeText(row[1]), metaCols[1] - 4);
    const c3Lines = doc.splitTextToSize(toPdfSafeText(row[3]), metaCols[3] - 4);
    const rowH = Math.max(5.8, Math.max(c1Lines.length, c3Lines.length) * 3.9 + 2);
    ensureSpace(rowH);

    let cx = margin;
    [0, 1, 2, 3].forEach((ci) => {
      if (idx % 2 === 1) {
        doc.setFillColor(...iceBlue);
        doc.rect(cx, y, metaCols[ci], rowH, 'FD');
      } else {
        doc.rect(cx, y, metaCols[ci], rowH);
      }
      doc.setFont('helvetica', ci === 0 || ci === 2 ? 'bold' : 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...darkText);
      const cellLines =
        ci === 1
          ? c1Lines
          : ci === 3
            ? c3Lines
            : doc.splitTextToSize(toPdfSafeText(row[ci]), metaCols[ci] - 4);
      doc.text(cellLines, cx + 2, y + 4);
      cx += metaCols[ci];
    });
    y += rowH;
  });

  y += 5.5;

  // 5. Table 3: Checklist / Puntos verificados
  const verificaciones = Array.isArray(cert.verificaciones) ? cert.verificaciones : [];
  if (verificaciones.length > 0) {
    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...darkText);
    doc.text('3. Verificación técnica y cumplimiento normativo', margin, y);
    y += 3.5;

    const vCols = [52, 76, 32, 24]; // 184mm
    const drawVerifHeader = (curY) => {
      doc.setFillColor(...navy);
      doc.setDrawColor(...borderDark);
      doc.rect(margin, curY, contentW, 6.4, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.6);
      doc.setTextColor(255, 255, 255);
      let cx = margin;
      ['Punto / Requisito', 'Detalle técnico', 'Registro / Valor', 'Resultado'].forEach((h, i) => {
        if (i > 0) doc.line(cx, curY, cx, curY + 6.4);
        if (i === 3) {
          doc.text(h, cx + vCols[i] / 2, curY + 4.4, { align: 'center' });
        } else {
          doc.text(h, cx + 2, curY + 4.4);
        }
        cx += vCols[i];
      });
      return curY + 6.4;
    };

    y = drawVerifHeader(y);

    verificaciones.forEach((it) => {
      const pLines = doc.splitTextToSize(toPdfSafeText(it.punto || '—'), vCols[0] - 4);
      const dLines = doc.splitTextToSize(toPdfSafeText(it.detalle || '—'), vCols[1] - 4);
      const valLines = doc.splitTextToSize(toPdfSafeText(it.valorMedido || '—'), vCols[2] - 4);
      const maxL = Math.max(pLines.length, dLines.length, valLines.length, 1);
      const rowH = Math.max(6, maxL * 3.9 + 2);

      if (y + rowH > pageH - 18) {
        doc.addPage();
        y = 15;
        y = drawVerifHeader(y);
      }

      const resStr = toPdfSafeText(String(it.resultado || 'CUMPLE').toUpperCase());
      const resColor =
        resStr === 'CUMPLE' || resStr === 'APTO'
          ? greenText
          : resStr === 'OBSERVADO' || resStr === 'NO CUMPLE'
            ? redText
            : mutedText;

      let cx = margin;
      doc.setDrawColor(...borderDark);
      doc.setFontSize(8.4);

      doc.rect(cx, y, vCols[0], rowH);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...darkText);
      doc.text(pLines, cx + 2, y + 4.1);
      cx += vCols[0];

      doc.rect(cx, y, vCols[1], rowH);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...darkText);
      doc.text(dLines, cx + 2, y + 4.1);
      cx += vCols[1];

      doc.rect(cx, y, vCols[2], rowH);
      doc.text(valLines, cx + 2, y + 4.1);
      cx += vCols[2];

      doc.rect(cx, y, vCols[3], rowH);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...resColor);
      doc.text(resStr, cx + vCols[3] / 2, y + 4.1, { align: 'center' });

      y += rowH;
    });

    y += 5.5;
  }

  // 6. Dictamen, anomalías y observaciones
  const conclusion = toPdfSafeText(cert.conclusionTecnica || tpl.conclusionDefault);
  const concLines = doc.splitTextToSize(conclusion, contentW - 4);
  ensureSpace(14 + concLines.length * 4);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...darkText);
  doc.text('4. Dictamen técnico y conclusiones', margin, y);
  y += 4;

  doc.setFillColor(...iceBlue);
  doc.setDrawColor(...borderDark);
  const boxH = concLines.length * 4.1 + 5;
  doc.rect(margin, y, contentW, boxH, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(...darkText);
  doc.text(concLines, margin + 2.5, y + 4.5);
  y += boxH + 4;

  if (cert.anomaliasDetectadas && String(cert.anomaliasDetectadas).trim()) {
    const anomLines = doc.splitTextToSize(
      `Anomalías / Seguridad detectada: ${toPdfSafeText(cert.anomaliasDetectadas)}`,
      contentW - 4
    );
    ensureSpace(anomLines.length * 4.1 + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...redText);
    doc.text(anomLines, margin, y);
    y += anomLines.length * 4.1 + 3;
  }

  if (cert.observaciones && String(cert.observaciones).trim()) {
    const obsLines = doc.splitTextToSize(
      `Observaciones / Recomendaciones: ${toPdfSafeText(cert.observaciones)}`,
      contentW
    );
    ensureSpace(obsLines.length * 4 + 5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    doc.setTextColor(...mutedText);
    doc.text(obsLines, margin, y);
    y += obsLines.length * 4 + 4;
  }

  // 7. Optional Photo
  if (cert.fotoAdjunta) {
    const loadedPhoto = await loadImageAsDataUrl(cert.fotoAdjunta);
    if (loadedPhoto) {
      const ratio = loadedPhoto.w && loadedPhoto.h ? loadedPhoto.w / loadedPhoto.h : 1.33;
      const pW = Math.min(72, 42 * ratio);
      const pH = pW / ratio;
      ensureSpace(pH + 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...darkText);
      doc.text('Registro fotográfico de ensayo / tablero:', margin, y);
      y += 3;
      const imgFormat = loadedPhoto.dataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(loadedPhoto.dataUrl, imgFormat, margin, y, pW, pH);
      y += pH + 6;
    }
  }

  // 8. Dual Signature Footer (Titular / Cliente left, Técnico Matriculado right)
  ensureSpace(34);
  y += 4;
  const sigTopY = y;

  // Left: Comitente / Receptor sign-off line
  const leftCenterX = margin + 40;
  doc.setDrawColor(...mutedText);
  doc.setLineWidth(0.25);
  doc.line(margin + 8, sigTopY + 18, margin + 72, sigTopY + 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...mutedText);
  doc.text('Firma / Conformidad del Comitente', leftCenterX, sigTopY + 22.5, { align: 'center' });

  // Right: Handwritten signature (when configured) + titular + MP
  const sigCenterX = pageW - margin - 38;
  const firmaSrc = config?.firmaDataUrl || '';
  const loadedFirma = firmaSrc ? await loadImageAsDataUrl(firmaSrc) : null;
  let textStartY = sigTopY + 18;
  if (loadedFirma) {
    const fRatio = loadedFirma.w && loadedFirma.h ? loadedFirma.w / loadedFirma.h : 1.5;
    const fH = 15;
    const fW = Math.min(34, fH * fRatio);
    doc.addImage(loadedFirma.dataUrl, 'PNG', sigCenterX - fW / 2, sigTopY, fW, fH);
    textStartY = sigTopY + fH + 2;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...darkText);
  if (config?.titular) {
    doc.text(toPdfSafeText(config.titular), sigCenterX, textStartY, { align: 'center' });
    textStartY += 4.1;
  }
  doc.setFont('helvetica', 'normal');
  if (config?.matricula) {
    doc.text(toPdfSafeText(config.matricula), sigCenterX, textStartY, { align: 'center' });
    textStartY += 4;
  }
  if (config?.nombreEmpresa) {
    doc.setFontSize(8);
    doc.setTextColor(...mutedText);
    doc.text(toPdfSafeText(config.nombreEmpresa), sigCenterX, textStartY, {
      align: 'center',
    });
  }

  return doc;
}

export async function downloadCertificatePdf(cert, client, config) {
  const doc = await generateCertificatePdfDoc(cert, client, config);
  const safeClient = String(cert.razonSocialObra || client?.nombre || 'Cliente')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 22);
  const num = String(cert.numeroVisible || cert.id || 'CERT').replace(/[^a-zA-Z0-9_-]+/g, '-');
  const filename = `Certificado_${num}_${safeClient}.pdf`;
  doc.save(filename);
  return filename;
}

export async function shareCertificatePdf(cert, client, config) {
  const doc = await generateCertificatePdfDoc(cert, client, config);
  const safeClient = String(cert.razonSocialObra || client?.nombre || 'Cliente')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 22);
  const num = String(cert.numeroVisible || cert.id || 'CERT').replace(/[^a-zA-Z0-9_-]+/g, '-');
  const filename = `Certificado_${num}_${safeClient}.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      title: `${num} - ${config?.nombreEmpresa || 'Servicio Técnico'}`,
      text: `${cert.tituloDocumento || 'Certificado eléctrico'} - ${cert.razonSocialObra || client?.nombre || ''}`,
      files: [file],
    });
    return { shared: true, filename };
  }
  doc.save(filename);
  return { shared: false, filename };
}
