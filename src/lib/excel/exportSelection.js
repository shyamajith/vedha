import ExcelJS from 'exceljs';

async function tryFetchImageBuffer(url) {
  if (!url || typeof window === 'undefined') return null;
  try {
    if (url.startsWith('data:image/')) {
      const match = url.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/i);
      if (!match) return null;
      const ext = match[1].toLowerCase() === 'jpg' ? 'jpeg' : match[1].toLowerCase();
      const binary = atob(match[2]);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return { buffer: bytes.buffer, extension: ext };
    }

    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    let extension = null;
    if (contentType.includes('png')) extension = 'png';
    else if (contentType.includes('jpeg') || contentType.includes('jpg')) extension = 'jpeg';
    if (!extension) return null;

    const buffer = await res.arrayBuffer();
    return { buffer, extension };
  } catch {
    return null;
  }
}

/**
 * Generate and download a clean .xlsx selection workbook for VEDHA JEWELZ.
 */
export async function exportSelectionToExcel(selectionItems, categories = [], options = {}) {
  if (!Array.isArray(selectionItems) || selectionItems.length === 0) {
    throw new Error('No designs in the selection to export.');
  }

  const categoryNameMap = new Map(categories.map((c) => [c.id, c.name]));
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'VEDHA JEWELZ Wholesale Catalogue';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Selection Sheet', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  const exportNow = new Date();
  const exportTimestamp = exportNow.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const totalUnits = selectionItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  // Row 1: Title
  sheet.mergeCells('A1:F1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = 'VEDHA JEWELZ — PRODUCT SELECTION';
  titleCell.font = { name: 'Georgia', size: 15, bold: true, color: { argb: 'FF210817' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5EFE6' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 30;

  // Row 2: Export Metadata
  sheet.mergeCells('A2:F2');
  const metaParts = [
    `Exported: ${exportTimestamp}`,
    `Designs: ${selectionItems.length}`,
    `Total Units: ${totalUnits}`,
  ];
  if (options.buyerReference && options.buyerReference.trim()) {
    metaParts.push(`Client / Reference: ${options.buyerReference.trim()}`);
  }
  const metaCell = sheet.getCell('A2');
  metaCell.value = metaParts.join('   |   ');
  metaCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF471E37' } };
  metaCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFBF8F3' } };
  metaCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 22;

  sheet.getRow(3).height = 10;

  const columns = [
    { header: 'Serial Number', width: 15 },
    { header: 'Design ID', width: 20 },
    { header: 'Category', width: 20 },
    { header: 'Product Sheet', width: 24 },
    { header: 'Selected Quantity', width: 18 },
    { header: 'Remarks', width: 34 },
  ];

  columns.forEach((col, index) => {
    sheet.getColumn(index + 1).width = col.width;
  });

  const headerRow = sheet.getRow(4);
  columns.forEach((col, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = col.header;
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFF5EFE6' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF210817' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFC9A227' } },
      bottom: { style: 'medium', color: { argb: 'FFC9A227' } },
      left: { style: 'thin', color: { argb: 'FF471E37' } },
      right: { style: 'thin', color: { argb: 'FF471E37' } },
    };
  });
  headerRow.height = 28;

  sheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4, column: columns.length },
  };

  for (let i = 0; i < selectionItems.length; i += 1) {
    const { product, quantity, remarks } = selectionItems[i];
    const rowNumber = 5 + i;
    const row = sheet.getRow(rowNumber);

    const categoryName = categoryNameMap.get(product.categoryId) || '';
    const imageSrc = product.cadImageUrl || null;
    const imageData = imageSrc ? await tryFetchImageBuffer(imageSrc) : null;

    const values = [
      i + 1,
      product.designCode || '',
      categoryName,
      imageData ? '' : imageSrc && !imageSrc.startsWith('data:') ? imageSrc : '',
      Number(quantity) || 1,
      remarks ? String(remarks).trim() : '',
    ];

    values.forEach((val, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      cell.value = val;
      cell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF12050D' } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: [0, 4].includes(colIdx) ? 'center' : 'left',
        wrapText: true,
      };
      if (i % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAF7F2' } };
      }
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2D9CC' } },
        left: { style: 'thin', color: { argb: 'FFECE5DA' } },
        right: { style: 'thin', color: { argb: 'FFECE5DA' } },
      };
    });

    if (imageData) {
      row.height = 68;
      const imageId = workbook.addImage({
        buffer: imageData.buffer,
        extension: imageData.extension,
      });
      sheet.addImage(imageId, {
        tl: { col: 3.15, row: rowNumber - 0.9 },
        ext: { width: 88, height: 76 },
      });
    } else {
      row.height = 24;
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const pad = (n) => String(n).padStart(2, '0');
  const fileName = `VEDHA-JEWELZ-Selection-${exportNow.getFullYear()}-${pad(exportNow.getMonth() + 1)}-${pad(exportNow.getDate())}-${pad(exportNow.getHours())}${pad(exportNow.getMinutes())}.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return {
    fileName,
    rowCount: selectionItems.length,
    totalUnits,
  };
}
