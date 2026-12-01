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

    const pageImages = [];
    for (let pageIdx = 0; pageIdx < chunks.length; pageIdx++) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return buildSimplePdfBlob(lines);

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);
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

      const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
      const base64 = dataUrl.split(",")[1];
      if (!base64) return buildSimplePdfBlob(lines);
      const binaryStr = atob(base64);
      const imgBytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        imgBytes[i] = binaryStr.charCodeAt(i);
      }
      pageImages.push(imgBytes);
    }

    const pageW = 612;
    const pageH = Math.round((height / width) * pageW);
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

    pageImages.forEach((imgBytes, idx) => {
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

  triggerDownload(buildUnicodePdfBlob(lines), `bill_${bill.id}.pdf`);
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
  const msg = `*${currentUser?.shopName || "Chhotu"}* - Bill #${bill.id}\nCustomer: ${bill.customer_name || "Cash Customer"}\n${itemLines}\n*Total: ₹${bill.total}*\nThank you!`;
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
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
