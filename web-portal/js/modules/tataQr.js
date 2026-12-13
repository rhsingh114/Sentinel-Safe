// TATA QR CODES Module — Pre-loaded 16 Microsoft Forms links, direct browser open,
// Add via Link or QR Image Decode, Edit, Delete, and Show/Download QR PNG.

import { doc, setDoc, updateDoc, deleteDoc, serverTimestamp } from "../firebase.js";
import {
  el,
  safeHttpUrl,
  openSafeExternalUrl,
  randomId,
  openModal,
  confirmDialog,
  decodeQrFromImageFile,
  renderQrCanvas,
  exportToExcel,
  exportToPdf,
  showToast,
  todayIso,
  safeImageDataUrl,
} from "../utils.js";

export const DEFAULT_TATA_QR_CATEGORIES = [
  "Lifting & Height",
  "Electrical & Tools",
  "Environment & PPE",
  "Fire & Plant",
  "Permits & Audits",
  "Custom",
];

export const DEFAULT_TATA_QR_SEEDS = [
  { srNo: 1, title: "Lifting Tools & Tackles Inspection Register", url: "https://forms.office.com/r/i5ikzxuUsN?origin=QRCode", category: "Lifting & Height" },
  { srNo: 2, title: "Floor-Wise Physical Fall Protection Compliance Tracker – Daily", url: "https://forms.office.com/r/PFqXEH89PZ?origin=QRCode", category: "Lifting & Height" },
  { srNo: 3, title: "Daily Scaffold Inspection", url: "https://forms.office.com/r/1PQu5KeVYk?origin=QRCode", category: "Lifting & Height" },
  { srNo: 4, title: "MEWP & Scissor Lift Inspection", url: "https://forms.office.com/r/yPHWAhHaiZ?origin=QRCode", category: "Lifting & Height" },
  { srNo: 5, title: "Safety Observation by Subcontractors", url: "https://forms.office.com/r/PUMtKKR95D?origin=QRCode", category: "Permits & Audits" },
  { srNo: 6, title: "ELCB / RCCB Inspection", url: "https://forms.office.com/r/aV9PfbcbXx?origin=QRCode", category: "Electrical & Tools" },
  { srNo: 7, title: "Power Tools Inspection Report", url: "https://forms.office.com/r/hCttQ19kHU?origin=QRCode", category: "Electrical & Tools" },
  { srNo: 8, title: "Gas Cutting Set Inspection", url: "https://forms.office.com/r/cG4K55btcN?origin=QRCode", category: "Electrical & Tools" },
  { srNo: 9, title: "Grinding & Welding Machines Inspection", url: "https://forms.office.com/r/XSG82RP97P?origin=QRCode", category: "Electrical & Tools" },
  { srNo: 10, title: "Lux and Noise Monitoring Register", url: "https://forms.office.com/r/FfHXhTy8en?origin=QRCode", category: "Environment & PPE" },
  { srNo: 11, title: "PPE Inspection", url: "https://forms.office.com/r/t9au6YBAqB?origin=QRCode", category: "Environment & PPE" },
  { srNo: 12, title: "Fire Extinguishers Inspection", url: "https://forms.office.com/r/jC3KtFhrYC?origin=QRCode", category: "Fire & Plant" },
  { srNo: 13, title: "Pump and Compressor Inspection", url: "https://forms.office.com/r/CY7rMMS7nG?origin=QRCode", category: "Fire & Plant" },
  { srNo: 14, title: "Ladder Inspection", url: "https://forms.office.com/r/SPGm2kSiCf?origin=QRCode", category: "Lifting & Height" },
  { srNo: 15, title: "Monthly Harness Inspection", url: "https://forms.office.com/r/tp7AANDtYH?origin=QRCode", category: "Environment & PPE" },
  { srNo: 16, title: "PTW Audit", url: "https://forms.office.com/Pages/ResponsePage.aspx?id=0VFMyVAyGkeb-XHl4WeiI3QVqvOdSwFMvv-vzN8eISJUMERNU1RBVENHNVU0QzhFWlBMSVNSMFhJMiQlQCN0PWcu&origin=QRCode", category: "Permits & Audits" },
];

let localSearch = "";
let localCategory = "All";

export function renderTataQr(container, state, { db, rerender }) {
  const items = [...state.data.tataQrCodes].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  const categories = ["All", ...Array.from(new Set([...DEFAULT_TATA_QR_CATEGORIES, ...items.map((i) => i.category).filter(Boolean)]))];

  const filtered = items.filter((item) => {
    if (localCategory !== "All" && (item.category || "") !== localCategory) return false;
    if (localSearch.trim()) {
      const q = localSearch.trim().toLowerCase();
      return (item.title || "").toLowerCase().includes(q) || (item.url || "").toLowerCase().includes(q) || (item.category || "").toLowerCase().includes(q);
    }
    return true;
  });

  const searchInput = el("input", {
    className: "input search-input",
    placeholder: "Search TATA QR registers or links...",
    value: localSearch,
    onInput: (e) => {
      localSearch = e.target.value;
      rerender();
    },
  });

  const catSelect = el(
    "select",
    {
      className: "select",
      style: { width: "auto", minWidth: "180px" },
      onChange: (e) => {
        localCategory = e.target.value;
        rerender();
      },
    },
    ...categories.map((c) => el("option", { value: c, selected: c === localCategory }, c))
  );

  const seedBtn = items.length === 0
    ? el("button", {
        className: "btn btn-accent",
        type: "button",
        onClick: async () => {
          try {
            await seedDefaultTataQrCodes(db, state);
            showToast("Pre-loaded all 16 TATA Microsoft Forms links.");
          } catch (err) {
            showToast(err.message || "Failed to load defaults.", true);
          }
        },
      }, "Load 16 Default TATA Links")
    : null;

  const toolbar = el(
    "div",
    { className: "toolbar" },
    el("div", { className: "toolbar-group" }, searchInput, catSelect),
    el(
      "div",
      { className: "toolbar-group" },
      seedBtn,
      el("button", { className: "btn btn-outline", type: "button", onClick: () => exportQrExcel(filtered) }, "Export Excel"),
      el("button", { className: "btn btn-outline", type: "button", onClick: () => exportQrPdf(filtered, state) }, "Export PDF"),
      el("button", { className: "btn btn-primary", type: "button", onClick: () => openQrEditorModal(db, state, null, items.length + 1) }, "+ Add QR / Link")
    )
  );

  const infoBanner = el(
    "div",
    { className: "banner banner-green" },
    el("span", {}, "Click any register title to open its Microsoft Forms link directly in a new browser tab. All approved teammates can add, upload QR images, rename, edit, or delete entries.")
  );

  const grid = filtered.length === 0
    ? el("div", { className: "empty-state" }, "No TATA QR Code entries match your filter.")
    : el(
        "div",
        { className: "cards-grid" },
        ...filtered.map((item, idx) => buildQrCard(db, state, item, idx + 1))
      );

  container.append(infoBanner, toolbar, grid);
}

function buildQrCard(db, state, item, displayIndex) {
  const safeHref = safeHttpUrl(item.url);
  const titleNode = safeHref
    ? el(
        "a",
        {
          className: "qr-title-link",
          href: safeHref,
          target: "_blank",
          rel: "noopener noreferrer",
        },
        `${String(item.sortOrder || displayIndex).padStart(2, "0")}. ${item.title}`
      )
    : el("div", { className: "qr-title-link" }, item.title || "Untitled");

  return el(
    "div",
    { className: "qr-card" },
    el(
      "div",
      { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" } },
      titleNode,
      el("span", { className: "pill pill-green" }, item.category || "General")
    ),
    el("div", { className: "muted", style: { wordBreak: "break-all" } }, item.url || ""),
    el(
      "div",
      { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginTop: "auto", paddingTop: "6px", borderTop: "1px solid #edf2ef" } },
      el("span", { className: "muted" }, `${item.sourceType || "LINK"} · ${item.submittedByName || "Team"}`),
      el(
        "div",
        { className: "actions-cell" },
        el("button", { className: "btn btn-primary btn-sm", type: "button", onClick: () => openSafeExternalUrl(item.url) }, "Open"),
        el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openQrPreviewModal(item) }, "QR"),
        el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openQrEditorModal(db, state, item, item.sortOrder || displayIndex) }, "Edit"),
        el("button", {
          className: "btn btn-danger-outline btn-sm",
          type: "button",
          onClick: async () => {
            const ok = await confirmDialog({
              title: "Delete TATA QR Entry?",
              message: `Remove "${item.title}" from TATA QR CODES for all site teammates?`,
            });
            if (!ok) return;
            try {
              await deleteDoc(doc(db, "tataQrCodes", item.id));
              showToast("Deleted TATA QR entry.");
            } catch (err) {
              showToast(err.message || "Delete failed.", true);
            }
          },
        }, "Delete")
      )
    )
  );
}

function openQrPreviewModal(item) {
  const canvas = el("canvas", { style: { borderRadius: "10px", border: "1px solid var(--border)" } });
  const uploadedThumb = item.qrImageBase64 ? safeImageDataUrl(item.qrImageBase64, "image/jpeg") : "";

  const body = el(
    "div",
    { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", textAlign: "center" } },
    el("div", { style: { fontWeight: "700", fontSize: "16px", color: "var(--emerald-900)" } }, item.title),
    canvas,
    uploadedThumb
      ? el(
          "div",
          {},
          el("div", { className: "muted", style: { marginBottom: "6px" } }, "Uploaded QR Image"),
          el("img", { src: uploadedThumb, alt: "Uploaded QR", style: { maxWidth: "180px", borderRadius: "8px", border: "1px solid var(--border)" } })
        )
      : null,
    el("div", { className: "muted", style: { wordBreak: "break-all" } }, item.url)
  );

  const modal = openModal({
    title: "TATA QR Code",
    maxWidth: "480px",
    body,
    footerButtons: [
      el("button", {
        className: "btn btn-outline",
        type: "button",
        onClick: () => {
          const link = document.createElement("a");
          link.href = canvas.toDataURL("image/png");
          link.download = `${(item.title || "tata_qr").replace(/[^a-zA-Z0-9_-]/g, "_")}.png`;
          link.click();
          showToast("Downloaded QR PNG.");
        },
      }, "Download QR PNG"),
      el("button", {
        className: "btn btn-primary",
        type: "button",
        onClick: () => { openSafeExternalUrl(item.url); modal.close(); },
      }, "Open Form Link"),
    ],
  });

  renderQrCanvas(canvas, item.url || "", 260);
}

function openQrEditorModal(db, state, existing, defaultSortOrder) {
  let titleVal = existing?.title || "";
  let urlVal = existing?.url || "";
  let categoryVal = existing?.category || DEFAULT_TATA_QR_CATEGORIES[0];
  let sourceTypeVal = existing?.sourceType || "LINK";
  let sortOrderVal = existing?.sortOrder ?? defaultSortOrder;
  let qrImageBase64 = existing?.qrImageBase64 || null;

  const titleInput = el("input", { className: "input", value: titleVal, placeholder: "e.g., Daily Scaffold Inspection" });
  const urlInput = el("input", { className: "input", value: urlVal, placeholder: "https://forms.office.com/r/..." });
  const catInput = el("input", { className: "input", value: categoryVal, list: "tata-qr-cat-list" });
  const datalist = el("datalist", { id: "tata-qr-cat-list" }, ...DEFAULT_TATA_QR_CATEGORIES.map((c) => el("option", { value: c })));
  const orderInput = el("input", { className: "input", type: "number", min: "0", max: "100000", value: String(sortOrderVal) });
  const qrStatus = el("div", { className: "muted" }, qrImageBase64 ? "QR image attached." : "Optional: upload a QR screenshot to auto-extract its URL.");

  const qrFileInput = el("input", { type: "file", accept: "image/*", style: { display: "none" } });
  qrFileInput.addEventListener("change", async () => {
    const file = qrFileInput.files?.[0];
    if (!file) return;
    qrStatus.textContent = "Decoding QR image...";
    try {
      const res = await decodeQrFromImageFile(file);
      qrImageBase64 = res.thumbnailBase64 || null;
      sourceTypeVal = "QR_IMAGE";
      if (res.decodedText) {
        urlInput.value = res.decodedText;
        qrStatus.textContent = `Decoded link from QR image: ${res.decodedText}`;
        showToast("Decoded QR link automatically!");
      } else {
        qrStatus.textContent = "QR image saved. No URL auto-detected — please paste the form URL above.";
      }
    } catch (err) {
      qrStatus.textContent = err.message || "Could not decode image.";
    }
  });

  const body = el(
    "div",
    { className: "form-grid" },
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Register Title *"), titleInput),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Microsoft Forms / Web Link (https://) *"), urlInput),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Category"), catInput, datalist),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Sr. No. / Order"), orderInput),
    el(
      "div",
      { className: "form-field full" },
      el("label", { className: "form-label" }, "Upload QR Code Image (Auto-Decodes Link)"),
      qrFileInput,
      el(
        "div",
        { className: "dropzone", onClick: () => qrFileInput.click() },
        el("div", { style: { fontWeight: "600", color: "var(--emerald-800)" } }, "Click to upload QR PNG / JPG"),
        qrStatus
      )
    )
  );

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, existing ? "Save Changes" : "Add TATA QR Entry");
  const modal = openModal({
    title: existing ? "Edit TATA QR Entry" : "Add TATA QR Code / Link",
    body,
    footerButtons: [
      el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"),
      saveBtn,
    ],
  });

  saveBtn.addEventListener("click", async () => {
    const cleanTitle = titleInput.value.trim().slice(0, 200);
    const normalizedUrl = safeHttpUrl(urlInput.value.trim());
    if (!cleanTitle) return showToast("Register title is required.", true);
    if (!normalizedUrl || normalizedUrl.length < 8) return showToast("Please enter a valid http:// or https:// URL.", true);
    saveBtn.disabled = true;
    try {
      const sortOrder = Math.max(0, parseInt(orderInput.value, 10) || 0);
      const category = (catInput.value.trim() || "Custom").slice(0, 80);
      if (existing) {
        await updateDoc(doc(db, "tataQrCodes", existing.id), {
          title: cleanTitle,
          url: normalizedUrl.slice(0, 2000),
          category,
          sortOrder,
          sourceType: sourceTypeVal,
          qrImageBase64,
          submittedByName: (state.displayName || "Team Member").slice(0, 150),
          updatedAt: serverTimestamp(),
        });
        showToast("Updated TATA QR entry.");
      } else {
        const id = randomId("tqr", 14);
        await setDoc(doc(db, "tataQrCodes", id), {
          workspaceId: state.workspaceId,
          userId: state.user.uid,
          submittedByName: (state.displayName || "Team Member").slice(0, 150),
          sortOrder,
          title: cleanTitle,
          url: normalizedUrl.slice(0, 2000),
          category,
          sourceType: sourceTypeVal,
          qrImageBase64,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast("Added TATA QR entry.");
      }
      modal.close();
    } catch (err) {
      saveBtn.disabled = false;
      showToast(err.message || "Could not save TATA QR entry.", true);
    }
  });
}

async function seedDefaultTataQrCodes(db, state) {
  for (const seed of DEFAULT_TATA_QR_SEEDS) {
    const id = `tqr_${state.workspaceId.slice(0, 12)}_${String(seed.srNo).padStart(2, "0")}`;
    await setDoc(doc(db, "tataQrCodes", id), {
      workspaceId: state.workspaceId,
      userId: state.user.uid,
      submittedByName: (state.displayName || "Team Member").slice(0, 150),
      sortOrder: seed.srNo,
      title: seed.title,
      url: seed.url,
      category: seed.category,
      sourceType: "LINK",
      qrImageBase64: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

function exportQrExcel(items) {
  exportToExcel(
    "TATA_QR_CODES",
    ["Sr. No.", "Register Title", "Category", "Microsoft Forms / Web Link", "Source", "Updated By"],
    items.map((i, idx) => [i.sortOrder || idx + 1, i.title, i.category, i.url, i.sourceType || "LINK", i.submittedByName || ""]),
    `Sentinel_TATA_QR_Codes_${todayIso()}.xlsx`
  );
}

function exportQrPdf(items, state) {
  exportToPdf(
    `TATA QR CODES — ${state.workspace?.siteName || "Site"}`,
    `Exported ${todayIso()} · ${items.length} registers`,
    ["Sr.", "Register Title", "Category", "Link"],
    items.map((i, idx) => [i.sortOrder || idx + 1, i.title, i.category, i.url]),
    `Sentinel_TATA_QR_Codes_${todayIso()}.pdf`
  );
}
