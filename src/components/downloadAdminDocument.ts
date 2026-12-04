const text = (element?: Element | null) => element?.textContent?.trim() || "";

function pdfColor(cssColor: string, fallback: string) {
  if (/^#[\da-f]{6}$/i.test(cssColor)) return cssColor;
  const rgb = /^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/i.exec(cssColor);
  return rgb ? `#${rgb.slice(1).map(channel => Number(channel).toString(16).padStart(2, "0")).join("")}` : fallback;
}

async function loadLogo(src: string) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = src;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

export async function downloadAdminDocument(sheet: HTMLElement, company: string) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "letter" });
  const width = 612;
  const margin = 54;
  const contentWidth = width - margin * 2;
  const footerContacts = [...sheet.querySelectorAll(".pdf-invoice-contact span")].map(text);
  const maxFooterY = footerContacts.length ? 688 : 738;
  const ink = "#19262e";
  const styles = getComputedStyle(sheet);
  const isPayment = sheet.classList.contains("document-pdf-sheet--payment");
  const titleBlock = sheet.querySelector(".pdf-title");
  const titleHeading = titleBlock?.querySelector("h2");
  const title = text(titleHeading);
  const border = pdfColor(styles.borderTopColor, "#957548");
  const accent = isPayment ? border : pdfColor(styles.getPropertyValue("--document-accent").trim(), "#957548");
  const brand = isPayment && titleBlock ? pdfColor(getComputedStyle(titleBlock, "::before").backgroundColor, ink) : border;
  const titleInk = titleHeading ? pdfColor(getComputedStyle(titleHeading).color, "#ffffff") : "#ffffff";
  const paymentHeader = sheet.querySelector(".pdf-received thead th");
  const headerFill = paymentHeader ? pdfColor(getComputedStyle(paymentHeader).backgroundColor, brand) : brand;
  const headerInk = paymentHeader ? pdfColor(getComputedStyle(paymentHeader).color, "#ffffff") : "#ffffff";
  const footerBand = sheet.querySelector(".pdf-invoice-contact");
  const footerInk = footerBand ? pdfColor(getComputedStyle(footerBand).color, ink) : ink;
  const logo = sheet.querySelector<HTMLImageElement>(".pdf-issuer img");
  const image = logo ? await loadLogo(logo.currentSrc || logo.src) : null;
  const contact = [...sheet.querySelectorAll(".pdf-contact p")].map(text).filter(Boolean);
  let y = 0;

  function wrapped(value: string, x: number, top: number, maxWidth: number, size = 11, bold = false, align: "left" | "center" | "right" = "left", color = ink) {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(color);
    const lines: string[] = pdf.splitTextToSize(value, maxWidth);
    pdf.text(lines, x, top, { align, lineHeightFactor: 1.35 });
    return lines.length * size * 1.35;
  }

  function startPage() {
    pdf.setFillColor(border);
    pdf.rect(0, 0, width, 6, "F");
    y = 70;
  }

  function footer() {
    const footerY = Math.min(y + 12, maxFooterY);
    pdf.setDrawColor("#dce1e3");
    pdf.line(margin, footerY, width - margin, footerY);
    wrapped(company, margin, footerY + 16, contentWidth / 2, 9, true);
    wrapped(text(sheet.querySelector(".pdf-colophon span")), width - margin, footerY + 16, contentWidth / 2, 9, false, "right");
    if (footerContacts.length) {
      pdf.setFillColor(accent);
      pdf.rect(margin, footerY + 30, contentWidth, 47, "F");
      const columnWidth = contentWidth / footerContacts.length;
      footerContacts.forEach((value, index) => {
        wrapped(value, margin + columnWidth * (index + 0.5), footerY + 49, columnWidth - 16, 9, true, "center", footerInk);
      });
    }
  }

  function ensureSpace(height: number) {
    if (y + height <= maxFooterY - 24) return;
    footer();
    pdf.addPage();
    startPage();
  }

  startPage();
  if (image) {
    const ratio = Math.min((isPayment ? 215 : 152) / image.naturalWidth, (isPayment ? 132 : 76) / image.naturalHeight);
    const logoWidth = image.naturalWidth * ratio;
    pdf.addImage(image, margin, y - 18, logoWidth, image.naturalHeight * ratio);
  } else {
    wrapped(company, margin, y + 12, 180, 14, true);
  }
  let contactY = isPayment ? y + 76 : y + 8;
  for (const line of contact) {
    contactY += wrapped(line, width - margin, contactY, isPayment ? 265 : 290, 10, true, "right");
  }
  const info = [...sheet.querySelectorAll(".pdf-project > div")];
  if (isPayment) {
    const bannerX = 292;
    const bannerY = 48;
    const bannerRight = width - margin;
    const bannerWidth = bannerRight - bannerX;
    pdf.setFillColor(accent);
    pdf.lines([[bannerWidth, 0], [0, 76], [-24, -18], [48 - bannerWidth + 24, 0]], bannerX, bannerY, [1, 1], "F", true);
    pdf.setFillColor(brand);
    pdf.lines([[bannerWidth - 16, 0], [0, 58], [48 - bannerWidth, 0]], bannerX + 16, bannerY, [1, 1], "F", true);
    wrapped(title.toUpperCase(), bannerX + (bannerWidth + 48) / 2, bannerY + 38, bannerWidth - 58, 26, true, "center", titleInk);
    y = Math.max(200, contactY + 11);
    pdf.setDrawColor("#dce1e3");
    pdf.line(margin, y, width - margin, y);
    y += 25;
    let leftY = y;
    let rightY = y;
    info.forEach((item, index) => {
      const left = index !== 0;
      const x = left ? margin : width - margin;
      const align = left ? "left" : "right";
      let top = left ? leftY : rightY;
      top += wrapped(text(item.querySelector("dt")), x, top, contentWidth * 0.43, 10, true, align) + 3;
      for (const detail of item.querySelectorAll("dd")) {
        top += wrapped(text(detail), x, top, contentWidth * 0.43, 11, !!detail.querySelector("strong"), align);
      }
      if (left) leftY = top + 8;
      else rightY = top;
    });
    y = Math.max(leftY, rightY) + 18;
  } else {
    y = Math.max(150, contactY + 20);
    pdf.setDrawColor(accent);
    pdf.line(margin, y, width - margin, y);
    y += wrapped(title, width / 2, y + 34, contentWidth, 30, true, "center") + 47;

    const cell = contentWidth / info.length;
    const blockTop = y;
    pdf.setFontSize(11);
    const blockHeight = Math.max(92, ...info.map(item => 44 + [...item.querySelectorAll("dd")].reduce(
      (height, detail) => height + pdf.splitTextToSize(text(detail), cell - 18).length * 15, 0)));
    pdf.setFillColor("#f5f7f7");
    pdf.rect(margin, blockTop, contentWidth, blockHeight, "F");
    info.forEach((item, index) => {
      const x = margin + cell * (index + 0.5);
      wrapped(text(item.querySelector("dt")).toUpperCase(), x, blockTop + 22, cell - 18, 9, true, "center");
      let detailY = blockTop + 44;
      for (const detail of item.querySelectorAll("dd")) {
        detailY += wrapped(text(detail), x, detailY, cell - 18, 11, !!detail.querySelector("strong"), "center");
      }
    });
    y += blockHeight + 24;
  }

  const table = sheet.querySelector("table");
  if (table) {
    const paymentTable = table.closest(".pdf-received");
    const heading = text(paymentTable?.querySelector("h3"));
    const renderRow = (row: HTMLTableRowElement) => {
      const cells = [...row.cells];
      const header = row.parentElement?.tagName === "THEAD";
      const total = row.parentElement?.tagName === "TFOOT";
      const pendingStyle = row.classList.contains("pdf-pending-balance") && cells[0] ? getComputedStyle(cells[0]) : null;
      const columnWidths = cells.length === 3 ? [0.52, 0.25, 0.23] : [0.75, 0.25];
      pdf.setFontSize(11);
      const height = Math.max(35, ...cells.map((item, index) => 20 + pdf.splitTextToSize(text(item), contentWidth * columnWidths[index] - 20).length * 15));
      ensureSpace(height);
      if (header || total || paymentTable) {
        pdf.setFillColor(pendingStyle ? pdfColor(pendingStyle.backgroundColor, "#fbf2f2") : header && paymentTable ? headerFill : total || header ? "#edf2f4" : "#f1f3f4");
        pdf.rect(margin, y, contentWidth, height, "F");
      }
      let x = margin;
      cells.forEach((item, index) => {
        const columnWidth = contentWidth * columnWidths[index];
        const last = index === cells.length - 1;
        const color = pendingStyle ? pdfColor(pendingStyle.color, "#945157") : header && paymentTable ? headerInk : ink;
        wrapped(text(item), x + (last ? columnWidth - 10 : 10), y + 21, columnWidth - 20, 11, header || total, last ? "right" : "left", color);
        x += columnWidth;
      });
      y += height;
      pdf.setDrawColor("#dce1e3");
      pdf.line(margin, y, width - margin, y);
    };
    if (heading) {
      ensureSpace(60);
      wrapped(heading, margin, y, contentWidth, 14, true);
      y += 15;
    }
    for (const row of table.rows) renderRow(row);
  }

  const notes = sheet.querySelectorAll(".pdf-received > p, .pdf-payment > *, .pdf-attestation p, .pdf-attestation li");
  y += 22;
  for (const note of notes) {
    const value = text(note);
    if (!value) continue;
    ensureSpace(38);
    y += wrapped(note.tagName === "LI" ? `• ${value}` : value, margin, y, contentWidth, 11, note.matches(".pdf-label, strong")) + 8;
  }
  footer();
  pdf.save(`${title.replace(/[^a-zA-Z0-9]+/g, "-").replace(/-$/, "")}.pdf`);
}
