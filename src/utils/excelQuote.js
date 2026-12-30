import { formatARS, formatDateAR } from './formatters';
import { buildDefaultObjetivo, resolveQuoteTitle } from './pdfQuote';
import { DEFAULT_ACLARACION_TECNICA } from '../data/seedData';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadQuoteExcel(presupuesto, client, financials, config) {
  const ubicacion =
    presupuesto.ubicacionObra || [client?.direccion, client?.localidad].filter(Boolean).join(', ') || '';
  const numDisp = presupuesto.numeroVisible
    ? String(presupuesto.numeroVisible)
    : String(presupuesto.id || '').toUpperCase();
  const validez = `${presupuesto.validezDias || config?.validezDias || 30} días`;
  const titulo = resolveQuoteTitle(presupuesto);
  const objetivo =
    presupuesto.objetivoTexto?.trim() || buildDefaultObjetivo(presupuesto.rubro, ubicacion);
  const aclaracion =
    presupuesto.aclaracionTexto?.trim() ||
    presupuesto.condiciones?.trim() ||
    DEFAULT_ACLARACION_TECNICA;

  const valorLista = Number(presupuesto.valorLista || 0);
  const pctDesc = Number(presupuesto.descuentoContadoPct || 0);
  const valorFinal = Number(
    presupuesto.valorContado > 0 ? presupuesto.valorContado : financials.totalPresupuesto || 0
  );
  const hitos = Array.isArray(presupuesto.hitosPago)
    ? presupuesto.hitosPago.filter((h) => h.hito || h.etapa || Number(h.monto) > 0)
    : [];

  const itemsList =
    Array.isArray(presupuesto.items) && presupuesto.items.length > 0
      ? presupuesto.items
      : [
          ...(Number(presupuesto.costoMateriales) > 0
            ? [{ rubroSistema: 'Materiales e insumos', descripcion: 'Provisión de materiales', cantidad: 1, unidad: 'global', colorEstilo: 'green' }]
            : []),
          ...(Number(presupuesto.manoDeObra) > 0
            ? [{ rubroSistema: 'Mano de obra técnica', descripcion: presupuesto.detalle || 'Ejecución técnica', cantidad: 1, unidad: 'global', colorEstilo: 'green' }]
            : []),
        ];

  const contactLine = [
    config?.direccion || '',
    config?.telefono ? `Tel: ${config.telefono}` : '',
    config?.email || '',
  ]
    .filter(Boolean)
    .join(' – ');

  const itemRowsHtml = itemsList
    .map((it) => {
      const colorHex =
        it.colorEstilo === 'red' ? '#C00000' : it.colorEstilo === 'normal' ? '#0F172A' : '#00704A';
      const unitStr = it.unidad && it.unidad !== 'u' && it.unidad !== 'global' ? it.unidad : '';
      const cantStr = `${it.cantidad ?? 1}${unitStr}`;
      return `<tr>
        <td style="border:1px solid #334155;color:${colorHex};padding:6px;">${esc(it.rubroSistema || it.tipo || 'Servicio')}</td>
        <td colspan="2" style="border:1px solid #334155;color:${colorHex};padding:6px;">${esc(it.descripcion || '—')}</td>
        <td style="border:1px solid #334155;color:${colorHex};padding:6px;text-align:center;">${esc(cantStr)}</td>
      </tr>`;
    })
    .join('');

  const hitosHtml =
    hitos.length > 0
      ? `<tr><td colspan="4" style="height:10px;"></td></tr>
         <tr>
           <th style="background:#1F3864;color:#FFFFFF;border:1px solid #334155;padding:6px;text-align:left;">Hito de avance de obra</th>
           <th colspan="2" style="background:#1F3864;color:#FFFFFF;border:1px solid #334155;padding:6px;text-align:left;">Etapa de ejecución</th>
           <th style="background:#1F3864;color:#FFFFFF;border:1px solid #334155;padding:6px;text-align:left;">Monto contado</th>
         </tr>
         ${hitos
           .map(
             (h) => `<tr>
               <td style="background:#EDF2F8;border:1px solid #334155;padding:6px;font-weight:bold;">${esc(h.hito)}</td>
               <td colspan="2" style="background:#EDF2F8;border:1px solid #334155;padding:6px;">${esc(h.etapa)}</td>
               <td style="background:#EDF2F8;border:1px solid #334155;padding:6px;">${esc(formatARS(h.monto || 0))}</td>
             </tr>`
           )
           .join('')}`
      : '';

  const html = `
  <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
    <head>
      <meta charset="UTF-8" />
      <style>
        @page {
          size: A4 portrait;
          margin: 1cm;
          mso-page-orientation: portrait;
        }
        body {
          margin: 0;
        }
      </style>
      <!--[if gte mso 9]><xml>
        <x:ExcelWorkbook>
          <x:ExcelWorksheets>
            <x:ExcelWorksheet>
              <x:Name>Presupuesto</x:Name>
              <x:WorksheetOptions>
                <x:PageSetup>
                  <x:Layout x:Orientation="Portrait" />
                  <x:PageMargins x:Bottom="0.4" x:Left="0.4" x:Right="0.4" x:Top="0.4" />
                </x:PageSetup>
                <x:FitToPage />
                <x:Print>
                  <x:ValidPrinterInfo />
                  <x:PaperSizeIndex>9</x:PaperSizeIndex>
                  <x:FitWidth>1</x:FitWidth>
                  <x:FitHeight>0</x:FitHeight>
                </x:Print>
              </x:WorksheetOptions>
            </x:ExcelWorksheet>
          </x:ExcelWorksheets>
        </x:ExcelWorkbook>
      </xml><![endif]-->
    </head>
    <body style="font-family:Calibri,Arial,sans-serif;font-size:11pt;">
      <table style="border-collapse:collapse;width:100%;max-width:720px;">
        <tr><td colspan="4" style="font-size:15pt;font-weight:bold;color:#1F4E78;">${esc(config?.nombreEmpresa || 'Presupuesto Técnico')}${config?.subtitulo ? ` — ${esc(config.subtitulo)}` : ''}</td></tr>
        <tr><td colspan="4" style="color:#1F4E78;text-decoration:underline;">${esc(contactLine)}</td></tr>
        <tr><td colspan="4" style="height:12px;"></td></tr>
        <tr><td colspan="4" style="font-weight:bold;font-size:12pt;text-align:center;">${esc(titulo)}</td></tr>
        <tr><td colspan="4" style="height:10px;"></td></tr>
        <tr><th colspan="4" style="background:#1F3864;color:#FFFFFF;border:1px solid #334155;padding:6px;text-align:center;">Datos generales del proyecto y presupuesto</th></tr>
        <tr>
          <td style="border:1px solid #334155;padding:5px;font-weight:bold;">Presupuesto N°:</td>
          <td style="border:1px solid #334155;padding:5px;">${esc(numDisp)}</td>
          <td style="border:1px solid #334155;padding:5px;font-weight:bold;">Fecha de emisión:</td>
          <td style="border:1px solid #334155;padding:5px;">${esc(formatDateAR(presupuesto.fecha))}</td>
        </tr>
        <tr>
          <td style="border:1px solid #334155;padding:5px;font-weight:bold;">Cliente:</td>
          <td style="border:1px solid #334155;padding:5px;">${esc(client?.nombre || '—')}</td>
          <td style="border:1px solid #334155;padding:5px;font-weight:bold;">Validez:</td>
          <td style="border:1px solid #334155;padding:5px;">${esc(validez)}</td>
        </tr>
        <tr>
          <td style="border:1px solid #334155;padding:5px;font-weight:bold;">Ubicación de obra:</td>
          <td style="border:1px solid #334155;padding:5px;">${esc(ubicacion)}</td>
          <td style="border:1px solid #334155;padding:5px;font-weight:bold;">Dirección de obra:</td>
          <td style="border:1px solid #334155;padding:5px;">${esc(presupuesto.direccionObra || '')}</td>
        </tr>
        <tr><td colspan="4" style="height:10px;"></td></tr>
        <tr><td colspan="4" style="font-weight:bold;">1. Objetivo y Respaldo Profesional</td></tr>
        <tr><td colspan="4">${esc(objetivo)}</td></tr>
        <tr><td colspan="4" style="height:10px;"></td></tr>
        <tr><td colspan="4" style="font-weight:bold;">2. Alcance técnico de obra incluido</td></tr>
        <tr>
          <th style="background:#1F3864;color:#FFFFFF;border:1px solid #334155;padding:6px;text-align:left;">Rubro/Sistema</th>
          <th colspan="2" style="background:#1F3864;color:#FFFFFF;border:1px solid #334155;padding:6px;text-align:left;">Detalle Técnico de Ejecución</th>
          <th style="background:#1F3864;color:#FFFFFF;border:1px solid #334155;padding:6px;text-align:center;">Cantidades</th>
        </tr>
        ${itemRowsHtml}
        <tr><td colspan="4" style="height:10px;"></td></tr>
        <tr><td colspan="4" style="font-weight:bold;">3. Aclaración técnica y trabajos no incluidos en esta etapa</td></tr>
        <tr><td colspan="4">${esc(aclaracion)}</td></tr>
        <tr><td colspan="4" style="height:10px;"></td></tr>
        <tr><td colspan="4" style="font-weight:bold;">4. Inversión y forma de pago</td></tr>
        <tr>
          <th colspan="3" style="background:#1F3864;color:#FFFFFF;border:1px solid #334155;padding:6px;text-align:left;">${esc(presupuesto.modalidadTitulo || 'Modalidad de contratación (mano de obra integral)')}</th>
          <th style="background:#1F3864;color:#FFFFFF;border:1px solid #334155;padding:6px;text-align:left;">Inversión Total</th>
        </tr>
        ${
          valorLista > 0
            ? `<tr>
                 <td colspan="3" style="border:1px solid #334155;padding:6px;">Valor de lista de la obra</td>
                 <td style="border:1px solid #334155;padding:6px;">${esc(formatARS(valorLista))}</td>
               </tr>`
            : ''
        }
        <tr>
          <td colspan="3" style="background:#EDF2F8;border:1px solid #334155;padding:6px;font-weight:bold;">${esc(
            valorLista > 0 && pctDesc > 0
              ? `Valor promocional con ${pctDesc}% de beneficio con pago contado/efectivo`
              : 'Valor total de inversión (contado / transferencia)'
          )}</td>
          <td style="background:#EDF2F8;border:1px solid #334155;padding:6px;font-weight:bold;">${esc(formatARS(valorFinal))}</td>
        </tr>
        ${hitosHtml}
        <tr><td colspan="4" style="height:16px;"></td></tr>
        <tr><td colspan="3"></td><td style="text-align:center;">${esc(config?.titular || '')}</td></tr>
        <tr><td colspan="3"></td><td style="text-align:center;">${esc(config?.matricula || '')}</td></tr>
      </table>
    </body>
  </html>`;

  const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeClient = String(client?.nombre || 'Cliente')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 24);
  const safeCompany = String(config?.nombreEmpresa || 'Empresa').replace(/[^a-zA-Z0-9_-]+/g, '') || 'Empresa';
  a.href = url;
  a.download = `Presupuesto_${safeCompany}_${safeClient}_${numDisp}.xls`;
  a.click();
  URL.revokeObjectURL(url);
  return a.download;
}
