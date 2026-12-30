import { jsPDF } from 'jspdf';
import { formatARS, formatDateAR } from './formatters';
import { DEFAULT_ACLARACION_TECNICA, DEFAULT_TITULO_PROPUESTA } from '../data/seedData';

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

export function buildDefaultObjetivo(rubro, ubicacion) {
  const dom = ubicacion ? `DOMICILIO ${ubicacion}` : 'su inmueble / obra';
  const r = String(rubro || 'ELECTRICIDAD').toUpperCase();
  if (r === 'REFRIGERACION') {
    return `Presentamos la propuesta técnica para la ejecución de trabajos de climatización y refrigeración en ${dom}, en coordinación permanente con el cliente. Todos los trabajos se realizan siguiendo buenas prácticas técnicas y estándares de seguridad operativa.`;
  }
  if (r === 'SEGURIDAD') {
    return `Presentamos la propuesta técnica para la instalación y puesta en marcha del sistema de seguridad electrónica en ${dom}, garantizando cobertura, grabación confiable y acceso remoto seguro.`;
  }
  return `Presentamos la propuesta técnica para la ejecución integral de la instalación eléctrica de su vivienda/obra en ${dom}, en coordinación permanente con la dirección de obra. Todos los trabajos se desarrollan bajo reglamentación AEA 90364 vigente, priorizando la seguridad eléctrica de las personas, la selectividad de protecciones y la confiabilidad operativa de cada circuito.`;
}

export function resolveQuoteTitle(presupuesto) {
  if (presupuesto.tituloPropuesta && presupuesto.tituloPropuesta.trim()) {
    return presupuesto.tituloPropuesta.trim();
  }
  const r = String(presupuesto.rubro || 'ELECTRICIDAD').toUpperCase();
  if (r === 'REFRIGERACION') return 'PROPUESTA TÉCNICA Y ECONÓMICA — CLIMATIZACIÓN Y REFRIGERACIÓN';
  if (r === 'SEGURIDAD') return 'PROPUESTA TÉCNICA Y ECONÓMICA — SEGURIDAD ELECTRÓNICA Y CCTV';
  if (r === 'MEDICIONES') return 'PROPUESTA TÉCNICA Y ECONÓMICA — MEDICIONES ELÉCTRICAS RES. SRT 900/15';
  return DEFAULT_TITULO_PROPUESTA;
}

export async function generateQuotePdfDoc(presupuesto, client, financials, config) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const margin = 13;
  const contentW = pageW - margin * 2; // 184mm

  const navy = [31, 56, 100]; // #1F3864 exact Excel header navy
  const iceBlue = [237, 242, 248]; // #EDF2F8 shaded rows
  const borderDark = [51, 65, 85];
  const darkText = [15, 23, 42];
  const greenText = [0, 112, 74]; // #00704A standard items
  const redText = [192, 0, 0]; // #C00000 additional items
  const tealLink = [31, 78, 120];

  let y = 12;

  // 1. Logo + single-line contact header
  const logoSrc = config?.logoDataUrl || '';
  const loadedLogo = logoSrc ? await loadImageAsDataUrl(logoSrc) : null;
  if (loadedLogo) {
    const ratio = loadedLogo.w && loadedLogo.h ? loadedLogo.w / loadedLogo.h : 3.1;
    const maxW = 58;
    const maxH = 19;
    let drawW = maxW;
    let drawH = drawW / ratio;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * ratio;
    }
    doc.addImage(loadedLogo.dataUrl, 'PNG', margin + 12, y, drawW, drawH);
    y += drawH + 3.5;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...navy);
    doc.text(String(config?.nombreEmpresa || 'Presupuesto Técnico'), margin, y + 6);
    y += 10;
  }

  const contactLine = [
    config?.direccion || '',
    config?.telefono ? `Tel: ${config.telefono}` : '',
    config?.email || '',
    config?.cuit ? `CUIT: ${config.cuit}` : '',
  ]
    .filter(Boolean)
    .join(' – ');

  if (contactLine) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...tealLink);
    doc.text(contactLine, margin, y);
    const textW = Math.min(contentW, doc.getTextWidth(contactLine));
    doc.setDrawColor(...tealLink);
    doc.setLineWidth(0.25);
    doc.line(margin, y + 0.8, margin + textW, y + 0.8);
    y += 10;
  } else {
    y += 6;
  }

  // 2. Centered Title
  const titulo = resolveQuoteTitle(presupuesto);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.2);
  doc.setTextColor(...darkText);
  const titleLines = doc.splitTextToSize(titulo, contentW);
  doc.text(titleLines, pageW / 2, y, { align: 'center' });
  y += titleLines.length * 5.2 + 5;

  // 3. Excel Table: Datos generales del proyecto y presupuesto
  doc.setLineWidth(0.25);
  doc.setDrawColor(...borderDark);
  doc.setFillColor(...navy);
  doc.rect(margin, y, contentW, 6.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text('Datos generales del proyecto y presupuesto', pageW / 2, y + 4.5, { align: 'center' });
  y += 6.5;

  const colW = [38, 54, 38, 54]; // 184mm total
  const ubicacion = presupuesto.ubicacionObra || [client?.direccion, client?.localidad].filter(Boolean).join(', ') || '';
  const numDisp = presupuesto.numeroVisible
    ? String(presupuesto.numeroVisible)
    : String(presupuesto.id || '').toUpperCase();
  const validez = `${presupuesto.validezDias || config?.validezDias || 30} días`;

  const metaRows = [
    ['Presupuesto N°:', numDisp, 'Fecha de emisión:', formatDateAR(presupuesto.fecha)],
    ['Cliente:', client?.nombre || '—', 'Validez:', validez],
    ['Ubicación de obra:', ubicacion || '—', 'Dirección de obra:', presupuesto.direccionObra || ''],
  ];

  metaRows.forEach((row) => {
    const c1Lines = doc.splitTextToSize(String(row[1]), colW[1] - 4);
    const c3Lines = doc.splitTextToSize(String(row[3]), colW[3] - 4);
    const rowH = Math.max(6.2, Math.max(c1Lines.length, c3Lines.length) * 4.1 + 2.2);

    let cx = margin;
    [0, 1, 2, 3].forEach((ci) => {
      doc.setDrawColor(...borderDark);
      doc.rect(cx, y, colW[ci], rowH);
      doc.setFont('helvetica', ci === 0 || ci === 2 ? 'bold' : 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...darkText);
      const cellLines =
        ci === 1 ? c1Lines : ci === 3 ? c3Lines : doc.splitTextToSize(String(row[ci]), colW[ci] - 4);
      doc.text(cellLines, cx + 2, y + 4.3);
      cx += colW[ci];
    });
    y += rowH;
  });

  y += 7;

  const ensureSpace = (neededH) => {
    if (y + neededH > pageH - 16) {
      doc.addPage();
      y = 16;
    }
  };

  // 4. Section 1: Objetivo y Respaldo Profesional
  const objetivoText =
    presupuesto.objetivoTexto?.trim() || buildDefaultObjetivo(presupuesto.rubro, ubicacion);
  const objLines = doc.splitTextToSize(objetivoText, contentW);
  ensureSpace(12 + objLines.length * 4.4);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...darkText);
  doc.text('1. Objetivo y Respaldo Profesional', margin, y);
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(objLines, margin, y);
  y += objLines.length * 4.4 + 6;

  // 5. Section 2: Alcance técnico de obra incluido
  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...darkText);
  doc.text('2. Alcance técnico de obra incluido', margin, y);
  y += 4;

  const showPrices = Boolean(presupuesto.mostrarPreciosPorItem);
  const itemCols = showPrices ? [46, 74, 20, 22, 22] : [54, 90, 40]; // sum = 184

  const drawScopeHeader = (curY) => {
    doc.setFillColor(...navy);
    doc.setDrawColor(...borderDark);
    doc.rect(margin, curY, contentW, 6.8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(255, 255, 255);
    let cx = margin;
    const headers = showPrices
      ? ['Rubro/Sistema', 'Detalle Técnico de Ejecución', 'Cantidades', 'P. Unit.', 'Subtotal']
      : ['Rubro/Sistema', 'Detalle Técnico de Ejecución', 'Cantidades'];
    headers.forEach((h, i) => {
      if (i > 0) doc.line(cx, curY, cx, curY + 6.8);
      if (i >= 3) {
        doc.text(h, cx + itemCols[i] - 2, curY + 4.7, { align: 'right' });
      } else {
        doc.text(h, cx + 2, curY + 4.7);
      }
      cx += itemCols[i];
    });
    return curY + 6.8;
  };

  y = drawScopeHeader(y);

  const itemsList =
    Array.isArray(presupuesto.items) && presupuesto.items.length > 0
      ? presupuesto.items
      : [
          ...(Number(presupuesto.costoMateriales) > 0
            ? [
                {
                  rubroSistema: 'Materiales e insumos',
                  descripcion: 'Provisión de materiales técnicos',
                  cantidad: 1,
                  unidad: 'global',
                  precioUnitario: Number(presupuesto.costoMateriales),
                  colorEstilo: 'green',
                },
              ]
            : []),
          ...(Number(presupuesto.manoDeObra) > 0
            ? [
                {
                  rubroSistema: 'Mano de obra técnica',
                  descripcion: presupuesto.detalle || 'Ejecución integral de tareas técnicas',
                  cantidad: 1,
                  unidad: 'global',
                  precioUnitario: Number(presupuesto.manoDeObra),
                  colorEstilo: 'green',
                },
              ]
            : []),
        ];

  if (itemsList.length === 0) {
    doc.setDrawColor(...borderDark);
    doc.rect(margin, y, contentW, 8);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...darkText);
    doc.text(presupuesto.detalle || 'Sin ítems cargados.', margin + 2, y + 5.3);
    y += 8;
  } else {
    itemsList.forEach((it) => {
      const rubroCol = it.rubroSistema || it.tipo || 'Servicio';
      const detalleCol = it.descripcion || '—';
      const unitStr = it.unidad && it.unidad !== 'u' && it.unidad !== 'global' ? `${it.unidad}` : '';
      const cantCol = `${it.cantidad ?? 1}${unitStr ? unitStr : ''}`;
      const rLines = doc.splitTextToSize(String(rubroCol), itemCols[0] - 4);
      const dLines = doc.splitTextToSize(String(detalleCol), itemCols[1] - 4);
      const maxLines = Math.max(rLines.length, dLines.length, 1);
      const rowH = Math.max(6.4, maxLines * 4.2 + 2.4);

      if (y + rowH > pageH - 18) {
        doc.addPage();
        y = 16;
        y = drawScopeHeader(y);
      }

      const txtColor =
        it.colorEstilo === 'red' ? redText : it.colorEstilo === 'normal' ? darkText : greenText;

      let cx = margin;
      doc.setDrawColor(...borderDark);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...txtColor);

      // Col 0
      doc.rect(cx, y, itemCols[0], rowH);
      doc.text(rLines, cx + 2, y + 4.4);
      cx += itemCols[0];

      // Col 1
      doc.rect(cx, y, itemCols[1], rowH);
      doc.text(dLines, cx + 2, y + 4.4);
      cx += itemCols[1];

      // Col 2 (Cantidades centered)
      doc.rect(cx, y, itemCols[2], rowH);
      doc.text(String(cantCol), cx + itemCols[2] / 2, y + 4.4, { align: 'center' });
      cx += itemCols[2];

      if (showPrices) {
        const sub = Number(it.cantidad || 1) * Number(it.precioUnitario || 0);
        doc.rect(cx, y, itemCols[3], rowH);
        doc.text(formatARS(it.precioUnitario || 0), cx + itemCols[3] - 2, y + 4.4, { align: 'right' });
        cx += itemCols[3];

        doc.rect(cx, y, itemCols[4], rowH);
        doc.setFont('helvetica', 'bold');
        doc.text(formatARS(sub), cx + itemCols[4] - 2, y + 4.4, { align: 'right' });
      }

      y += rowH;
    });
  }

  y += 7;

  // 6. Section 3: Aclaración técnica y trabajos no incluidos
  const aclaracion =
    presupuesto.aclaracionTexto?.trim() ||
    presupuesto.condiciones?.trim() ||
    DEFAULT_ACLARACION_TECNICA;
  const aclLines = doc.splitTextToSize(aclaracion, contentW);
  ensureSpace(12 + aclLines.length * 4.4);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...darkText);
  doc.text('3. Aclaración técnica y trabajos no incluidos en esta etapa', margin, y);
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(aclLines, margin, y);
  y += aclLines.length * 4.4 + 6;

  // 7. Section 4: Inversión y forma de pago
  const valorLista = Number(presupuesto.valorLista || 0);
  const pctDesc = Number(presupuesto.descuentoContadoPct || 0);
  const valorFinal = Number(
    presupuesto.valorContado > 0 ? presupuesto.valorContado : financials.totalPresupuesto || 0
  );
  const hitos = Array.isArray(presupuesto.hitosPago) ? presupuesto.hitosPago.filter((h) => h.hito || h.etapa || Number(h.monto) > 0) : [];

  const invNeeded = 28 + (valorLista > 0 ? 8 : 0) + (hitos.length > 0 ? 14 + hitos.length * 8 : 0) + 36;
  ensureSpace(Math.min(invNeeded, 110));

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...darkText);
  doc.text('4. Inversión y forma de pago', margin, y);
  y += 4.5;

  // Table A: Modality
  const modCols = [104, 80];
  const modHeader = presupuesto.modalidadTitulo || 'Modalidad de contratación (mano de obra integral)';
  const modHdrLines = doc.splitTextToSize(modHeader, modCols[0] - 4);
  const modHdrH = Math.max(7, modHdrLines.length * 4.2 + 2.5);

  doc.setFillColor(...navy);
  doc.setDrawColor(...borderDark);
  doc.rect(margin, y, modCols[0], modHdrH, 'FD');
  doc.rect(margin + modCols[0], y, modCols[1], modHdrH, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.3);
  doc.setTextColor(255, 255, 255);
  doc.text(modHdrLines, margin + 2, y + 4.7);
  doc.text('Inversión Total', margin + modCols[0] + 2, y + 4.7);
  y += modHdrH;

  if (valorLista > 0) {
    doc.setDrawColor(...borderDark);
    doc.rect(margin, y, modCols[0], 7);
    doc.rect(margin + modCols[0], y, modCols[1], 7);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.3);
    doc.setTextColor(...darkText);
    doc.text('Valor de lista de la obra', margin + 2, y + 4.8);
    doc.text(formatARS(valorLista), margin + modCols[0] + 2, y + 4.8);
    y += 7;
  }

  const promoLabel =
    valorLista > 0 && pctDesc > 0
      ? `Valor promocional con ${pctDesc}% de beneficio con pago contado/efectivo`
      : 'Valor total de inversión (contado / transferencia)';
  const promoLines = doc.splitTextToSize(promoLabel, modCols[0] - 4);
  const promoH = Math.max(7, promoLines.length * 4.2 + 2.6);

  doc.setFillColor(...iceBlue);
  doc.setDrawColor(...borderDark);
  doc.rect(margin, y, modCols[0], promoH, 'FD');
  doc.rect(margin + modCols[0], y, modCols[1], promoH, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.3);
  doc.setTextColor(...darkText);
  doc.text(promoLines, margin + 2, y + 4.8);
  doc.text(formatARS(valorFinal), margin + modCols[0] + 2, y + 4.8);
  y += promoH + 6;

  // Table B: Hitos de avance
  if (hitos.length > 0) {
    const hCols = [56, 66, 62];
    ensureSpace(16 + hitos.length * 7);
    doc.setFillColor(...navy);
    doc.setDrawColor(...borderDark);
    doc.rect(margin, y, contentW, 6.8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(255, 255, 255);

    let hx = margin;
    ['Hito de avance de obra', 'Etapa de ejecución', 'Monto contado'].forEach((h, i) => {
      if (i > 0) doc.line(hx, y, hx, y + 6.8);
      doc.text(h, hx + 2, y + 4.7);
      hx += hCols[i];
    });
    y += 6.8;

    hitos.forEach((ht) => {
      const eLines = doc.splitTextToSize(String(ht.etapa || '—'), hCols[1] - 4);
      const rowH = Math.max(6.8, eLines.length * 4.2 + 2.4);
      ensureSpace(rowH + 10);

      let cx = margin;
      doc.setFillColor(...iceBlue);
      doc.setDrawColor(...borderDark);
      doc.rect(cx, y, hCols[0], rowH, 'FD');
      doc.rect(cx + hCols[0], y, hCols[1], rowH, 'FD');
      doc.rect(cx + hCols[0] + hCols[1], y, hCols[2], rowH, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...darkText);
      doc.text(String(ht.hito || '—'), cx + 2, y + 4.6);

      doc.setFont('helvetica', 'normal');
      doc.text(eLines, cx + hCols[0] + 2, y + 4.6);

      doc.text(formatARS(ht.monto || 0), cx + hCols[0] + hCols[1] + 2, y + 4.6);
      y += rowH;
    });
    y += 5;
  }

  // Optional payment status note if already partially paid
  if (financials?.totalPagado > 0) {
    ensureSpace(10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...greenText);
    doc.text(
      `Abonado a la fecha: ${formatARS(financials.totalPagado)}   |   Saldo pendiente: ${formatARS(financials.saldoPendiente)}`,
      margin,
      y
    );
    y += 7;
  }

  // 8. Signature Block
  ensureSpace(34);
  y += 4;
  const sigCenterX = pageW - margin - 38;
  const firmaSrc = config?.firmaDataUrl || '';
  const loadedFirma = firmaSrc ? await loadImageAsDataUrl(firmaSrc) : null;
  if (loadedFirma) {
    const fRatio = loadedFirma.w && loadedFirma.h ? loadedFirma.w / loadedFirma.h : 1.5;
    const fH = 16;
    const fW = Math.min(34, fH * fRatio);
    doc.addImage(loadedFirma.dataUrl, 'PNG', sigCenterX - fW / 2, y, fW, fH);
    y += fH + 2;
  } else {
    y += 14;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...darkText);
  if (config?.titular) {
    doc.text(String(config.titular), sigCenterX, y, { align: 'center' });
    y += 4.3;
  }
  if (config?.matricula) {
    doc.text(String(config.matricula), sigCenterX, y, { align: 'center' });
  }

  return doc;
}

export async function downloadQuotePdf(presupuesto, client, financials, config) {
  const doc = await generateQuotePdfDoc(presupuesto, client, financials, config);
  const safeClient = String(client?.nombre || 'Cliente')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 24);
  const num = presupuesto.numeroVisible || presupuesto.id;
  const safeCompany = String(config?.nombreEmpresa || 'Empresa').replace(/[^a-zA-Z0-9_-]+/g, '');
  const filename = `Presupuesto_${safeCompany || 'Empresa'}_${safeClient}_${num}.pdf`;
  doc.save(filename);
  return filename;
}

export async function shareQuotePdf(presupuesto, client, financials, config) {
  const doc = await generateQuotePdfDoc(presupuesto, client, financials, config);
  const safeClient = String(client?.nombre || 'Cliente')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 24);
  const num = presupuesto.numeroVisible || presupuesto.id;
  const safeCompany = String(config?.nombreEmpresa || 'Empresa').replace(/[^a-zA-Z0-9_-]+/g, '');
  const filename = `Presupuesto_${safeCompany || 'Empresa'}_${safeClient}_${num}.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      title: `Presupuesto ${num} - ${config?.nombreEmpresa || 'Mi Empresa'}`,
      text: `Propuesta técnica y económica para ${client?.nombre || 'Cliente'} por ${formatARS(financials.totalPresupuesto)}`,
      files: [file],
    });
    return { shared: true, filename };
  }
  doc.save(filename);
  return { shared: false, filename };
}
