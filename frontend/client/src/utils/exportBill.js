// PDF 1.4 generator with Unicode/Hindi Canvas-to-JPEG embedding + ASCII fallback, CSV exports & WhatsApp helpers

function toPdfSafeAscii(text) {
  return String(text || "")
    .replace(/₹/g, "Rs. ")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

export function buildSimplePdfBlob(lines) {
  const pageHeight = 792;
  const startY = 750;
  const lineHeight = 15;
  const maxLinesPerPage = 45;

  const pages = [];
  for (let i = 0; i < lines.length; i += maxLinesPerPage) {
    pages.push(lines.slice(i, i + maxLinesPerPage));
  }
  if (pages.length === 0) pages.push(["Empty document"]);

  const objects = [];
  objects.push("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj");
  const pageIds = pages.map((_, idx) => 4 + idx * 2);

  objects.push(`2 0 obj << /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(" ")}] /Count ${pages.length} >> endobj`);
  objects.push("3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj");

  pages.forEach((pageLines, idx) => {
    const pageObjId = 4 + idx * 2;
    const contentObjId = pageObjId + 1;
    const streamOps = ["BT", "/F1 11 Tf"];
    pageLines.forEach((line, lineIdx) => {
      const y = startY - lineIdx * lineHeight;
      if (y > 30) {
        streamOps.push(`1 0 0 1 45 ${y} Tm (${toPdfSafeAscii(line)}) Tj`);
      }
    });
    streamOps.push("ET");
    const stream = streamOps.join("\n");
    objects.push(`${pageObjId} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 ${pageHeight}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjId} 0 R >> endobj`);
    objects.push(`${contentObjId} 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`);
  });

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + "\n";
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

function encodeCanvasesToPdfBlob(canvases, fallbackLines) {
  try {
    const pageImages = [];
    for (const canvas of canvases) {
      const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
      const base64 = dataUrl.split(",")[1];
      if (!base64) return buildSimplePdfBlob(fallbackLines);
      const binaryStr = atob(base64);
      const imgBytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        imgBytes[i] = binaryStr.charCodeAt(i);
      }
      pageImages.push({ imgBytes, width: canvas.width, height: canvas.height });
    }

    const pageW = 612;
    const encoder = new TextEncoder();
    const parts = [];
    const offsets = [0];
    let byteLen = 0;
    const pushStr = (s) => {
      const b = encoder.encode(s);
      parts.push(b);
      byteLen += b.length;
    };
    const pushBytes = (b) => {
      parts.push(b);
      byteLen += b.length;
    };

    const pageIds = pageImages.map((_, i) => 3 + i * 3);
    pushStr("%PDF-1.4\n");
    offsets.push(byteLen);
    pushStr("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n");
    offsets.push(byteLen);
    pushStr(`2 0 obj << /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(" ")}] /Count ${pageImages.length} >> endobj\n`);

    pageImages.forEach(({ imgBytes, width, height }, idx) => {
      const pageH = Math.round((height / width) * pageW);
      const pageObjId = 3 + idx * 3;
      const imgObjId = pageObjId + 1;
      const contentObjId = pageObjId + 2;
      const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im${idx} Do\nQ\n`;

      offsets.push(byteLen);
      pushStr(`${pageObjId} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im${idx} ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >> endobj\n`);
      offsets.push(byteLen);
      pushStr(`${imgObjId} 0 obj << /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >> stream\n`);
      pushBytes(imgBytes);
      pushStr("\nendstream endobj\n");
      offsets.push(byteLen);
      pushStr(`${contentObjId} 0 obj << /Length ${contentStream.length} >> stream\n${contentStream}endstream endobj\n`);
    });

    const xrefPos = byteLen;
    pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
    for (let i = 1; i < offsets.length; i++) {
      pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    }
    pushStr(`trailer << /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

    return new Blob(parts, { type: "application/pdf" });
  } catch {
    return buildSimplePdfBlob(fallbackLines);
  }
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function buildStyledInvoicePdfBlob(bill, currentUser, fallbackLines) {
  try {
    if (typeof document === "undefined") return buildSimplePdfBlob(fallbackLines);
    const items = parseBillItems(bill.items);
    const itemsPerPage = 14;
    const chunks = [];
    for (let i = 0; i < Math.max(1, items.length); i += itemsPerPage) {
      chunks.push(items.slice(i, i + itemsPerPage));
    }

    const width = 960;
    const height = 1280;
    const shopName = currentUser?.shopName || "Chhotu Kirana Store";
    const upiId = currentUser?.upiId || "rameshkirana@upi";
    const mode = bill.is_return ? "CREDIT NOTE" : (bill.payment_mode || "cash").toUpperCase();
    const dateStr = (bill.date || bill.created_at || new Date().toISOString()).slice(0, 19).replace("T", " ");

    const canvases = chunks.map((pageItems, pageIdx) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");

      // White paper background
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);

      // Top branded teal header band
      ctx.fillStyle = bill.is_return ? "#B91C1C" : "#0F766E";
      ctx.fillRect(0, 0, width, 168);

      // Brand monogram badge
      ctx.fillStyle = "#FFFFFF";
      drawRoundedRect(ctx, 48, 36, 56, 56, 14);
      ctx.fill();
      ctx.fillStyle = bill.is_return ? "#B91C1C" : "#0F766E";
      ctx.font = "800 28px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText((shopName[0] || "C").toUpperCase(), 66, 74);

      // Shop Header Text
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 26px 'Inter', 'Noto Sans Devanagari', sans-serif";
      ctx.fillText(shopName, 120, 62);
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.font = "500 15px 'Inter', 'Noto Sans Devanagari', sans-serif";
      ctx.fillText(
        `${currentUser?.address || "Retail Store"}  •  GSTIN: ${currentUser?.gstin || "Unregistered"}  •  Ph: ${currentUser?.phone || "N/A"}`,
        120,
        92
      );
      ctx.fillText(`UPI: ${upiId}${bill.upi_ref ? `  •  UTR: ${bill.upi_ref}` : ""}`, 120, 118);

      // Right Invoice Pill
      ctx.fillStyle = "rgba(15,23,42,0.28)";
      drawRoundedRect(ctx, width - 270, 34, 222, 98, 14);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 16px 'Inter', sans-serif";
      ctx.fillText(bill.is_return ? "CREDIT NOTE" : "TAX INVOICE", width - 250, 64);
      ctx.font = "700 17px 'Inter', sans-serif";
      ctx.fillText(bill.invoice_number || `#${bill.id}`, width - 250, 92);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "500 13px 'Inter', sans-serif";
      ctx.fillText(dateStr, width - 250, 116);

      // Metadata Cards
      ctx.fillStyle = "#F8FAFC";
      drawRoundedRect(ctx, 48, 194, 420, 92, 12);
      ctx.fill();
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#64748B";
      ctx.font = "700 12px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText("BILLED TO", 68, 220);
      ctx.fillStyle = "#0F172A";
      ctx.font = "700 20px 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif";
      ctx.fillText(bill.customer_name || "Cash Customer", 68, 248);
      ctx.fillStyle = "#475569";
      ctx.font = "500 14px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(`Payment Mode: ${mode}`, 68, 272);

      ctx.fillStyle = "#F0FDFA";
      drawRoundedRect(ctx, 492, 194, 420, 92, 12);
      ctx.fill();
      ctx.strokeStyle = "#99F6E4";
      ctx.stroke();

      ctx.fillStyle = "#0F766E";
      ctx.font = "700 12px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText("INVOICE TOTAL", 512, 220);
      ctx.fillStyle = "#0F172A";
      ctx.font = "800 26px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(`₹${bill.total}`, 512, 254);
      ctx.fillStyle = "#0F766E";
      ctx.font = "600 13px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(
        bill.payment_mode === "udhaar" ? "Added to Customer Khata" : bill.payment_mode === "split" ? `Paid ₹${bill.paid_amount ?? 0} • Due ₹${bill.udhaar_amount ?? 0}` : "Settled in Full",
        512,
        276
      );

      // Table Header
      const tableY = 314;
      ctx.fillStyle = "#0F172A";
      drawRoundedRect(ctx, 48, tableY, width - 96, 42, 8);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 13px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText("#", 64, tableY + 26);
      ctx.fillText("ITEM / HSN", 106, tableY + 26);
      ctx.fillText("QTY", 520, tableY + 26);
      ctx.fillText("RATE", 635, tableY + 26);
      ctx.fillText("GST", 740, tableY + 26);
      ctx.fillText("AMOUNT", 830, tableY + 26);

      // Rows
      let rowY = tableY + 46;
      pageItems.forEach((it, idx) => {
        const globalIdx = pageIdx * itemsPerPage + idx + 1;
        ctx.fillStyle = idx % 2 === 0 ? "#FFFFFF" : "#F8FAFC";
        ctx.fillRect(48, rowY, width - 96, 44);
        ctx.strokeStyle = "#E2E8F0";
        ctx.beginPath();
        ctx.moveTo(48, rowY + 44);
        ctx.lineTo(width - 48, rowY + 44);
        ctx.stroke();

        const qty = Number(it.qty || 1);
        const lineAmt = Number(it.price || 0);
        const rate = qty > 0 ? Number((lineAmt / qty).toFixed(2)) : lineAmt;
        const hsn = it.hsn_code ? ` [HSN ${it.hsn_code}]` : "";
        const itemLabel = `${it.name}${hsn}`;

        ctx.fillStyle = "#64748B";
        ctx.font = "600 14px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(String(globalIdx), 64, rowY + 28);

        ctx.fillStyle = "#0F172A";
        ctx.font = "600 15px 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif";
        ctx.fillText(itemLabel.slice(0, 34), 106, rowY + 28);

        ctx.fillStyle = "#334155";
        ctx.font = "500 14px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(`${qty} ${it.unit || "u"}`, 520, rowY + 28);
        ctx.fillText(`₹${rate}`, 635, rowY + 28);
        ctx.fillText(`${Number(it.gst_rate || 0)}%`, 740, rowY + 28);

        ctx.fillStyle = "#0F172A";
        ctx.font = "700 15px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(`₹${lineAmt}`, 830, rowY + 28);

        rowY += 44;
      });

      // Summary & Status Seal on last page
      if (pageIdx === chunks.length - 1) {
        const sumY = Math.max(rowY + 26, 940);

        // Status Seal
        ctx.save();
        ctx.translate(150, sumY + 75);
        ctx.rotate(-0.14);
        const stampColor = bill.is_return || bill.payment_mode === "udhaar" ? "#DC2626" : "#0F766E";
        ctx.strokeStyle = stampColor;
        ctx.lineWidth = 4;
        drawRoundedRect(ctx, -90, -28, 180, 56, 10);
        ctx.stroke();
        ctx.fillStyle = stampColor;
        ctx.font = "800 22px 'Plus Jakarta Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(bill.is_return ? "RETURNED" : bill.payment_mode === "udhaar" ? "UDHAAR DUE" : bill.payment_mode === "split" ? "SPLIT PAY" : "PAID", 0, 8);
        ctx.restore();
        ctx.textAlign = "left";

        // Summary Box
        ctx.fillStyle = "#F8FAFC";
        drawRoundedRect(ctx, 540, sumY, 372, 185, 14);
        ctx.fill();
        ctx.strokeStyle = "#CBD5E1";
        ctx.stroke();

        const sub = bill.subtotal ?? bill.total;
        const disc = Number(bill.discount || 0);
        const gst = Number(bill.gst_amount || 0);
        ctx.fillStyle = "#475569";
        ctx.font = "600 15px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText("Subtotal", 564, sumY + 34);
        ctx.fillText(`₹${sub}`, 820, sumY + 34);

        ctx.fillText("Discount", 564, sumY + 62);
        ctx.fillStyle = "#059669";
        ctx.fillText(`-₹${disc}`, 820, sumY + 62);

        ctx.fillStyle = "#475569";
        ctx.fillText(`CGST + SGST (${bill.gst_rate ?? 0}%)`, 564, sumY + 90);
        ctx.fillText(`₹${gst}`, 820, sumY + 90);

        ctx.fillStyle = "#0F766E";
        drawRoundedRect(ctx, 558, sumY + 114, 336, 52, 10);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "800 18px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(bill.is_return ? "CREDIT TOTAL" : "GRAND TOTAL", 576, sumY + 146);
        ctx.fillText(`₹${bill.total}`, 805, sumY + 146);
      }

      // Footer
      ctx.fillStyle = "#64748B";
      ctx.font = "500 13px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(`Generated by Chhotu POS • ${shopName} • Page ${pageIdx + 1}/${chunks.length}`, 48, height - 34);
      return canvas;
    });

    return encodeCanvasesToPdfBlob(canvases, fallbackLines);
  } catch {
    return buildUnicodePdfBlob(fallbackLines);
  }
}

// Render lines onto paginated HTML5 Canvases so Devanagari/Hindi & ₹ render crisply across multiple A4 pages
export function buildUnicodePdfBlob(lines) {
  try {
    if (typeof document === "undefined") return buildSimplePdfBlob(lines);
    const width = 900;
    const height = 1160;
    const lineHeight = 32;
    const padding = 52;
    const maxLinesPerPage = Math.floor((height - padding * 2) / lineHeight);

    const chunks = [];
    for (let i = 0; i < lines.length; i += maxLinesPerPage) {
      chunks.push(lines.slice(i, i + maxLinesPerPage));
    }
    if (chunks.length === 0) chunks.push(["Empty document"]);

    const canvases = [];
    for (let pageIdx = 0; pageIdx < chunks.length; pageIdx++) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return buildSimplePdfBlob(lines);

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#0F766E";
      ctx.fillRect(0, 0, width, 10);
      ctx.fillStyle = "#0F172A";

      chunks[pageIdx].forEach((line, idx) => {
        if (pageIdx === 0 && idx === 0) {
          ctx.font = "700 24px 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif";
        } else {
          ctx.font = "500 18px 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif";
        }
        ctx.fillText(String(line || ""), padding, padding + idx * lineHeight);
      });

      ctx.fillStyle = "#64748B";
      ctx.font = "500 13px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(`Page ${pageIdx + 1} of ${chunks.length}`, width - 135, height - 24);
      canvases.push(canvas);
    }

    return encodeCanvasesToPdfBlob(canvases, lines);
  } catch {
    return buildSimplePdfBlob(lines);
  }
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBillItems(rawItems) {
  if (Array.isArray(rawItems)) return rawItems;
  if (typeof rawItems === "string") {
    try {
      const parsed = JSON.parse(rawItems);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function exportBillPdf(bill, currentUser) {
  const items = parseBillItems(bill.items);
  const dateStr = (bill.date || bill.created_at || new Date().toISOString()).slice(0, 19).replace("T", " ");
  const modeLabel = bill.is_return ? "CREDIT NOTE (RETURN)" : (bill.payment_mode || "cash").toUpperCase();
  const lines = [
    `${bill.is_return ? "CREDIT NOTE" : "TAX INVOICE"} - ${currentUser?.shopName || "Chhotu"}`,
    `GSTIN: ${currentUser?.gstin || "N/A"} | Phone: ${currentUser?.phone || "N/A"}`,
    `Bill ID: #${bill.id} | Mode: ${modeLabel} | Date: ${dateStr}`,
    `Customer: ${bill.customer_name || "Cash Customer"}`,
    "------------------------------------------------------------"
  ];
  items.forEach((it, idx) => {
    const hsnTag = it.hsn_code ? ` [HSN ${it.hsn_code}]` : "";
    const gstTag = Number(it.gst_rate) > 0 ? ` (${it.gst_rate}% GST)` : "";
    lines.push(`${idx + 1}. ${it.name}${hsnTag} (${it.qty} ${it.unit || "unit"})${gstTag}  —  ₹${it.price}`);
  });
  lines.push("------------------------------------------------------------");
  if (bill.subtotal != null) lines.push(`Subtotal: ₹${bill.subtotal}`);
  if (Number(bill.discount) > 0) lines.push(`Discount: -₹${bill.discount}`);
  if (Number(bill.gst_amount) > 0) {
    const rateLabel = Number(bill.gst_rate) > 0 ? `${bill.gst_rate / 2}%` : "Slab";
    const halfGst = Number((Number(bill.gst_amount || 0) / 2).toFixed(2));
    lines.push(`CGST (${rateLabel}): ₹${halfGst} | SGST (${rateLabel}): ₹${halfGst}`);
  }
  lines.push(`TOTAL AMOUNT: ₹${bill.total}`);
  if (bill.payment_mode === "split") {
    lines.push(`Paid Now: ₹${bill.paid_amount ?? 0} | Added to Udhaar: ₹${bill.udhaar_amount ?? 0}`);
  }
  lines.push("Thank you for shopping with us!");

  triggerDownload(buildStyledInvoicePdfBlob(bill, currentUser, lines), `bill_${bill.id}.pdf`);
}

export function exportAllBillsPdf(bills, currentUser) {
  const lines = [
    `ORDERED BILLS REPORT - ${currentUser?.shopName || "Chhotu"}`,
    `Exported: ${new Date().toLocaleString()}`,
    "============================================================"
  ];
  bills.forEach((b) => {
    const items = parseBillItems(b.items);
    const d = (b.date || b.created_at || "").slice(0, 10);
    lines.push(`Bill #${b.id} | ${b.customer_name || "Cash Customer"} | ${d} | Total: ₹${b.total}`);
    items.forEach((it) => {
      lines.push(`   - ${it.name} (${it.qty} ${it.unit || "unit"}): ₹${it.price}`);
    });
  });
  triggerDownload(buildUnicodePdfBlob(lines), "ordered_bills.pdf");
}

export function exportInventoryPdf(products, currentUser) {
  const lines = [
    `INVENTORY STOCK REPORT - ${currentUser?.shopName || "Chhotu"}`,
    `Date: ${new Date().toLocaleDateString()} | Total Items: ${products.length}`,
    "============================================================"
  ];
  products.forEach((p, idx) => {
    lines.push(`${idx + 1}. ${p.name} (${p.hindi_name || ""}): ${p.stock} ${p.unit} @ ₹${p.price}`);
  });
  triggerDownload(buildUnicodePdfBlob(lines), "inventory_report.pdf");
}

export function exportDayEndPdf(summary, lowStockItems, currentUser) {
  const lines = [
    `DAY-END GALLA REPORT - ${currentUser?.shopName || "Chhotu"}`,
    `Date: ${new Date().toLocaleDateString()} | Shopkeeper: ${currentUser?.name || ""}`,
    "============================================================",
    `Today's Total Bills: ${summary.billCount}`,
    `Today's Sales Revenue: ₹${summary.salesTotal}`,
    `Estimated Profit: ₹${summary.estProfit}`,
    `Udhaar Given Today: ₹${summary.creditToday}`,
    `Udhaar Collected Today: ₹${summary.collectedToday}`,
    `Total Outstanding Udhaar: ₹${summary.totalOutstanding}`,
    "------------------------------------------------------------",
    `WHOLESALER REORDER LIST (${lowStockItems.length} low-stock items):`
  ];
  if (lowStockItems.length === 0) {
    lines.push("All stock levels are healthy.");
  } else {
    lowStockItems.forEach((p, idx) => {
      lines.push(`${idx + 1}. ${p.name} — Only ${p.stock} ${p.unit} left (Reorder ~20 ${p.unit})`);
    });
  }
  triggerDownload(buildUnicodePdfBlob(lines), "day_end_galla_report.pdf");
}

function escapeCsv(val) {
  const s = String(val ?? "");
  return s.includes(",") || s.includes('"') || s.includes("\n")
    ? `"${s.replace(/"/g, '""')}"`
    : s;
}

export function exportBillsCsv(bills) {
  const rows = [["Bill ID", "Date", "Customer", "Items", "Subtotal", "Discount", "GST %", "GST Amount", "Total"]];
  bills.forEach((b) => {
    const itemDesc = parseBillItems(b.items).map(it => `${it.name} x${it.qty}`).join("; ");
    rows.push([
      b.id,
      (b.date || b.created_at || "").slice(0, 10),
      b.customer_name || "Cash Customer",
      itemDesc,
      b.subtotal ?? b.total,
      b.discount ?? 0,
      b.gst_rate ?? 0,
      b.gst_amount ?? 0,
      b.total
    ]);
  });
  const csv = "\uFEFF" + rows.map(r => r.map(escapeCsv).join(",")).join("\n");
  triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8" }), "chhotu_bills_ca.csv");
}

export function exportGstr1Csv(bills) {
  const rows = [["Invoice No", "Invoice Date", "Customer Name", "Buyer GSTIN", "Supply Type", "HSN Codes", "Taxable Value", "GST Rate %", "CGST", "SGST", "IGST", "Total Invoice Value"]];
  bills.forEach((b) => {
    const items = parseBillItems(b.items);
    const hsnSet = Array.from(new Set(items.map(it => it.hsn_code).filter(Boolean))).join("; ") || "Mixed";
    const total = Number(b.total || 0);
    const gstAmt = Number(b.gst_amount || 0);
    const igst = Number(b.igst_amount || 0);
    const half = Number((gstAmt / 2).toFixed(2));
    const cgst = igst > 0 ? 0 : (b.cgst_amount != null ? Number(b.cgst_amount) : half);
    const sgst = igst > 0 ? 0 : (b.sgst_amount != null ? Number(b.sgst_amount) : Number((gstAmt - cgst).toFixed(2)));
    const taxable = Number(Math.max(0, total - gstAmt).toFixed(2));
    const supplyType = b.is_return ? "Credit Note" : (b.buyer_gstin ? "B2B" : "B2CS");
    rows.push([
      b.invoice_number || `INV-${b.id}`,
      (b.date || b.created_at || "").slice(0, 10),
      b.customer_name || "Cash Customer",
      b.buyer_gstin || "",
      supplyType,
      hsnSet,
      taxable,
      b.gst_rate ?? 0,
      cgst,
      sgst,
      igst,
      total
    ]);
  });
  const csv = "\uFEFF" + rows.map(r => r.map(escapeCsv).join(",")).join("\n");
  triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8" }), "chhotu_gstr1_summary.csv");
}

export function exportInventoryCsv(products) {
  const rows = [["ID", "Name", "Hindi Name", "Category", "Selling Price", "Cost Price", "Unit", "Stock", "Expiry", "Barcode"]];
  products.forEach((p) => {
    rows.push([p.id, p.name, p.hindi_name || "", p.category || "", p.price, p.cost_price ?? "", p.unit, p.stock, p.expiry || "", p.barcode || ""]);
  });
  const csv = "\uFEFF" + rows.map(r => r.map(escapeCsv).join(",")).join("\n");
  triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8" }), "chhotu_inventory.csv");
}

export function exportLedgerCsv(customers, ledger) {
  const rows = [["Transaction ID", "Date", "Customer", "Type", "Amount", "Note"]];
  ledger.forEach((l) => {
    rows.push([l.id, (l.created_at || "").slice(0, 10), l.customer_name, l.type, l.amount, l.note || ""]);
  });
  rows.push([]);
  rows.push(["Customer Summary", "Phone", "Pending Balance"]);
  customers.forEach((c) => {
    rows.push([c.name, c.phone || "", c.balance]);
  });
  const csv = "\uFEFF" + rows.map(r => r.map(escapeCsv).join(",")).join("\n");
  triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8" }), "chhotu_udhaar_ledger.csv");
}

export function exportFullBackupJson(data) {
  const payload = { exportedAt: new Date().toISOString(), ...data };
  triggerDownload(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), "chhotu_store_backup.json");
}

export function shareBillOnWhatsApp(bill, currentUser) {
  const items = parseBillItems(bill.items);
  const itemLines = items.map(it => `• ${it.name} (${it.qty} ${it.unit || "unit"}): ₹${it.price}`).join("\n");
  const invLabel = bill.invoice_number || `Bill #${bill.id}`;
  const msg = `*${currentUser?.shopName || "Chhotu"}* - ${invLabel}\nCustomer: ${bill.customer_name || "Cash Customer"}${bill.customer_phone ? ` (${bill.customer_phone})` : ""}\n${itemLines}\n*Total: ₹${bill.total}*\nThank you!`;
  const digits = String(bill.customer_phone || "").replace(/\D/g, "");
  const prefix = digits.length === 10 ? `91${digits}` : digits;
  const url = prefix
    ? `https://wa.me/${prefix}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

export function shareUdhaarReminderOnWhatsApp(customer, currentUser) {
  const phone = (customer.phone || "").replace(/\D/g, "");
  const prefix = phone.length === 10 ? `91${phone}` : phone;
  const msg = `Namaste ${customer.name} ji, reminder from *${currentUser?.shopName || "Chhotu"}*: your pending Udhaar balance is *₹${customer.balance}*. Please settle at your convenience. Dhanyavaad!`;
  const url = prefix
    ? `https://wa.me/${prefix}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

export function shareDayEndSummaryOnWhatsApp(summary, lowStockItems, currentUser) {
  const reorderText = lowStockItems.length > 0
    ? lowStockItems.map(p => `• ${p.name}: ${p.stock} ${p.unit} left`).join("\n")
    : "All stock levels healthy";
  const msg = `*${currentUser?.shopName || "Chhotu"} — Day-End Galla Report*\n📅 ${new Date().toLocaleDateString()}\n💰 Today's Sales: ₹${summary.salesTotal} (${summary.billCount} bills)\n📈 Est. Profit: ₹${summary.estProfit}\n📕 Udhaar Given: ₹${summary.creditToday}\n📗 Udhaar Collected: ₹${summary.collectedToday}\n🏦 Total Pending Udhaar: ₹${summary.totalOutstanding}\n\n*Wholesaler Reorder List:*\n${reorderText}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
}
