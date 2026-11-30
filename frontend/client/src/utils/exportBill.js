// Minimal pure-JS PDF 1.4 generator (ASCII-safe) so downloads produce genuine .pdf files without external dependencies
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
  // 1: Catalog, 2: Pages, 3: Font
  objects.push("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj");
  const pageIds = [];
  const nextObjStart = 4;

  pages.forEach((_, idx) => {
    pageIds.push(nextObjStart + idx * 2);
  });

  objects.push(`2 0 obj << /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(" ")}] /Count ${pages.length} >> endobj`);
  objects.push("3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj");

  pages.forEach((pageLines, idx) => {
    const pageObjId = nextObjStart + idx * 2;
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
  const lines = [
    `INVOICE - ${currentUser?.shopName || "Chhotu POS"}`,
    `GSTIN: ${currentUser?.gstin || "N/A"} | Phone: ${currentUser?.phone || "N/A"}`,
    `Bill ID: #${bill.id}`,
    `Customer: ${bill.customer_name || "Cash Customer"}`,
    `Date: ${dateStr}`,
    "------------------------------------------------------------",
    "ITEMS:"
  ];
  items.forEach((it, idx) => {
    lines.push(`${idx + 1}. ${it.name} (${it.qty} ${it.unit || "unit"})  -  Rs. ${it.price}`);
  });
  lines.push("------------------------------------------------------------");
  lines.push(`TOTAL AMOUNT: Rs. ${bill.total}`);
  lines.push("Thank you for shopping with us!");

  triggerDownload(buildSimplePdfBlob(lines), `bill_${bill.id}.pdf`);
}

export function exportAllBillsPdf(bills, currentUser) {
  const lines = [
    `ORDERED BILLS REPORT - ${currentUser?.shopName || "Chhotu POS"}`,
    `Exported: ${new Date().toLocaleString()}`,
    "============================================================"
  ];
  bills.forEach((b) => {
    const items = parseBillItems(b.items);
    const d = (b.date || b.created_at || "").slice(0, 10);
    lines.push(`Bill #${b.id} | ${b.customer_name || "Cash Customer"} | ${d} | Total: Rs. ${b.total}`);
    items.forEach((it) => {
      lines.push(`   - ${it.name} (${it.qty} ${it.unit || "unit"}): Rs. ${it.price}`);
    });
    lines.push("");
  });
  triggerDownload(buildSimplePdfBlob(lines), "ordered_bills.pdf");
}

export function exportInventoryPdf(products, currentUser) {
  const lines = [
    `INVENTORY STOCK REPORT - ${currentUser?.shopName || "Chhotu POS"}`,
    `Date: ${new Date().toLocaleDateString()} | Total Items: ${products.length}`,
    "============================================================"
  ];
  products.forEach((p, idx) => {
    lines.push(`${idx + 1}. ${p.name}: ${p.stock} ${p.unit} @ Rs. ${p.price}/${p.unit}`);
  });
  triggerDownload(buildSimplePdfBlob(lines), "inventory_report.pdf");
}

export function shareBillOnWhatsApp(bill, currentUser) {
  const items = parseBillItems(bill.items);
  const itemLines = items.map(it => `• ${it.name} (${it.qty} ${it.unit || "unit"}): ₹${it.price}`).join("\n");
  const msg = `*${currentUser?.shopName || "Chhotu POS"}* - Bill #${bill.id}\nCustomer: ${bill.customer_name || "Cash Customer"}\n${itemLines}\n*Total: ₹${bill.total}*\nThank you!`;
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
}

export function shareUdhaarReminderOnWhatsApp(customer, currentUser) {
  const phone = (customer.phone || "").replace(/\D/g, "");
  const prefix = phone.length === 10 ? `91${phone}` : phone;
  const msg = `Namaste ${customer.name} ji, reminder from *${currentUser?.shopName || "Chhotu POS"}*: your pending Udhaar balance is *₹${customer.balance}*. Please settle at your convenience. Dhanyavaad!`;
  const url = prefix
    ? `https://wa.me/${prefix}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}
