// Safe DOM helpers (zero raw innerHTML with untrusted data), URL validation,
// JPEG photo compression, Android-compatible 450KB chunked Base64 file codec,
// and Excel (.xlsx) / PDF / QR utilities.

export const CHUNK_BINARY_SIZE_BYTES = 450_000;
export const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024;
export const MAX_PHOTO_BASE64_CHARS = 330_000;

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs || {})) {
    if (val === null || val === undefined || val === false) continue;
    if (key === "className") {
      node.className = val;
    } else if (key === "style" && typeof val === "object") {
      Object.assign(node.style, val);
    } else if (key.startsWith("on") && typeof val === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), val);
    } else if (key === "dataset" && typeof val === "object") {
      for (const [dk, dv] of Object.entries(val)) node.dataset[dk] = String(dv);
    } else if (key === "checked" || key === "disabled" || key === "selected" || key === "readOnly" || key === "required") {
      node[key] = Boolean(val);
    } else if (key === "value") {
      node.value = val;
    } else {
      node.setAttribute(key, String(val));
    }
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) {
      node.appendChild(child);
    } else {
      node.appendChild(document.createTextNode(String(child)));
    }
  }
  return node;
}

export function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function safeHttpUrl(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    return "";
  }
  return "";
}

export function safeHttpsUrl(raw) {
  const checked = safeHttpUrl(raw);
  return checked.startsWith("https://") ? checked : "";
}

export function openSafeExternalUrl(raw) {
  const url = safeHttpUrl(raw);
  if (!url) {
    showToast("Blocked invalid or unsafe URL.", true);
    return false;
  }
  window.open(url, "_blank", "noopener,noreferrer");
  return true;
}

export function safeImageDataUrl(base64, mime = "image/jpeg") {
  if (typeof base64 !== "string") return "";
  const clean = base64.replace(/\s+/g, "");
  if (!clean || !/^[A-Za-z0-9+/=]+$/.test(clean)) return "";
  const allowedMime = ["image/jpeg", "image/png", "image/webp"].includes(mime) ? mime : "image/jpeg";
  return `data:${allowedMime};base64,${clean}`;
}

export function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function nowTimeHm() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function formatIsoDisplay(iso) {
  if (!iso || typeof iso !== "string") return "—";
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export function formatFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${n} B`;
}

export function formatNumber(value) {
  const n = Number(value) || 0;
  return Number.isInteger(n)
    ? n.toLocaleString("en-US")
    : n.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

export function randomId(prefix = "doc", len = 14) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  let out = "";
  for (let i = 0; i < len; i++) out += chars[arr[i] % chars.length];
  return prefix ? `${prefix}_${out}` : out;
}

export function tsToMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  return 0;
}

export function showToast(message, isError = false) {
  const root = document.getElementById("toast-root");
  if (!root) return;
  const item = el("div", { className: `toast${isError ? " error" : ""}` }, message);
  root.appendChild(item);
  setTimeout(() => {
    item.remove();
  }, isError ? 5200 : 3400);
}

export function openModal({ title, body, footerButtons = [], maxWidth = "720px" }) {
  const root = document.getElementById("modal-root");
  clearNode(root);
  const close = () => clearNode(root);

  const panel = el(
    "div",
    { className: "modal-panel", style: { maxWidth } },
    el(
      "div",
      { className: "modal-header" },
      el("h3", {}, title),
      el("button", { className: "btn btn-outline btn-sm", onClick: close, type: "button" }, "Close")
    ),
    el("div", { className: "modal-body" }, body),
    footerButtons.length
      ? el("div", { className: "modal-footer" }, ...footerButtons)
      : null
  );

  const backdrop = el(
    "div",
    {
      className: "modal-backdrop",
      onClick: (e) => {
        if (e.target === backdrop) close();
      },
    },
    panel
  );
  root.appendChild(backdrop);
  return { close };
}

export function confirmDialog({ title, message, confirmLabel = "Delete", danger = true }) {
  return new Promise((resolve) => {
    const modal = openModal({
      title,
      maxWidth: "460px",
      body: el("p", { style: { margin: 0, color: "var(--text-secondary)" } }, message),
      footerButtons: [
        el("button", {
          className: "btn btn-outline",
          type: "button",
          onClick: () => { modal.close(); resolve(false); },
        }, "Cancel"),
        el("button", {
          className: `btn ${danger ? "btn-danger" : "btn-primary"}`,
          type: "button",
          onClick: () => { modal.close(); resolve(true); },
        }, confirmLabel),
      ],
    });
  });
}

// ===== IMAGE COMPRESSION FOR ehsPhotos (STRICTLY <= 350,000 CHARS BASE64 JPEG) =====
export async function compressImageFileToJpeg(file, maxDimension = 1280, maxBase64Chars = MAX_PHOTO_BASE64_CHARS) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Invalid image file."));
    image.src = dataUrl;
  });

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDimension || height > maxDimension) {
    const scale = Math.min(maxDimension / width, maxDimension / height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  let quality = 0.8;
  for (let attempt = 0; attempt < 6; attempt++) {
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const out = canvas.toDataURL("image/jpeg", quality);
    const base64 = out.split(",")[1] || "";
    if (base64.length > 0 && base64.length <= maxBase64Chars) {
      return { base64, width, height, mimeType: "image/jpeg" };
    }
    quality = Math.max(0.35, quality - 0.14);
    width = Math.max(320, Math.round(width * 0.8));
    height = Math.max(320, Math.round(height * 0.8));
  }
  throw new Error("Image is too large even after compression. Please choose a smaller photo.");
}

// ===== ANDROID-COMPATIBLE 450KB CHUNKED BASE64 CODEC =====
export function uint8ToBase64(bytes) {
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

export function base64ToUint8(b64) {
  const binary = atob(b64.replace(/\s+/g, ""));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function splitBytesIntoBase64Chunks(bytes, chunkSize = CHUNK_BINARY_SIZE_BYTES) {
  if (!bytes || bytes.length === 0) throw new Error("Selected file is empty.");
  if (bytes.length > MAX_FILE_SIZE_BYTES) throw new Error("File exceeds the 8 MB maximum size limit.");
  const chunks = [];
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length));
    chunks.push(uint8ToBase64(slice));
  }
  return chunks;
}

export function reassembleBase64ChunksToBlob(base64Chunks, mimeType = "application/octet-stream") {
  const parts = base64Chunks.map((b64) => base64ToUint8(b64));
  return new Blob(parts, { type: mimeType || "application/octet-stream" });
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || "sentinel_download";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ===== EXCEL (.xlsx) & PDF EXPORTERS =====
export function exportToExcel(sheetName, headers, rows, fileName) {
  const safeSheet = String(sheetName || "Report").replace(/[\\/?*[\]:]/g, "").slice(0, 31) || "Report";
  const finalName = fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`;
  if (window.XLSX) {
    const wb = window.XLSX.utils.book_new();
    const ws = window.XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws["!cols"] = headers.map((h, idx) => {
      let maxLen = String(h).length;
      for (const r of rows) maxLen = Math.max(maxLen, String(r[idx] ?? "").length);
      return { wch: Math.min(46, Math.max(12, maxLen + 3)) };
    });
    window.XLSX.utils.book_append_sheet(wb, ws, safeSheet);
    window.XLSX.writeFile(wb, finalName);
    showToast(`Downloaded ${finalName}`);
    return;
  }
  // CSV fallback if SheetJS CDN unavailable
  const csv = [headers, ...rows]
    .map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  triggerBlobDownload(new Blob([csv], { type: "text/csv;charset=utf-8;" }), finalName.replace(/\.xlsx$/, ".csv"));
  showToast("Downloaded CSV report.");
}

export function exportToPdf(title, subtitle, headers, rows, fileName, landscape = true) {
  const finalName = fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;
  if (!window.jspdf || !window.jspdf.jsPDF) {
    showToast("PDF engine is still loading. Please try again in a second.", true);
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, pageWidth, 64, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(String(title || "Sentinel Safe Report"), 28, 28);
  doc.setFontSize(9.5);
  doc.text(String(subtitle || `Generated on ${todayIso()}`), 28, 46);

  if (typeof doc.autoTable === "function") {
    doc.autoTable({
      startY: 78,
      head: [headers],
      body: rows.map((r) => r.map((c) => String(c ?? ""))),
      styles: { fontSize: 8, cellPadding: 4, overflow: "linebreak" },
      headStyles: { fillColor: [6, 78, 59], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [244, 248, 246] },
      margin: { left: 24, right: 24 },
    });
  }
  doc.save(finalName);
  showToast(`Downloaded ${finalName}`);
}

export async function decodeQrFromImageFile(file) {
  if (typeof window.jsQR !== "function") {
    throw new Error("QR image decoder is still loading. Please try again.");
  }
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Invalid image file."));
    image.src = dataUrl;
  });
  const maxDim = 1024;
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  if (w > maxDim || h > maxDim) {
    const s = Math.min(maxDim / w, maxDim / h);
    w = Math.round(w * s);
    h = Math.round(h * s);
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const decoded = window.jsQR(imageData.data, w, h);
  const compressed = await compressImageFileToJpeg(file, 512, 180_000);
  return {
    decodedText: decoded?.data ? String(decoded.data).trim() : "",
    thumbnailBase64: compressed.base64,
  };
}

export function renderQrCanvas(canvas, text, size = 240) {
  if (!window.QRCode || typeof window.QRCode.toCanvas !== "function") return;
  window.QRCode.toCanvas(canvas, text, {
    width: size,
    margin: 2,
    color: { dark: "#043927", light: "#ffffff" },
  });
}

export function copyText(text, label = "Copied to clipboard.") {
  if (!navigator.clipboard) {
    showToast("Clipboard unavailable in this browser context.", true);
    return;
  }
  navigator.clipboard.writeText(text).then(
    () => showToast(label),
    () => showToast("Could not copy to clipboard.", true)
  );
}
