// Document Vaults: ICLEAN EHS DOCUMENTS, TPI & PPE Certificates, HIRA/JSA/WMS PDFs, and Safety Library.
// 100% wire-compatible with Android's 450KB chunked Firestore storage (upload & download both ways).

import { doc, setDoc, updateDoc, deleteDoc, serverTimestamp, broadcastWorkspaceNotification } from "../firebase.js";
import {
  el,
  todayIso,
  formatIsoDisplay,
  formatFileSize,
  randomId,
  openModal,
  confirmDialog,
  showToast,
} from "../utils.js";
import { uploadChunkedFile, downloadChunkedFile, deleteChunkedFileChunks } from "../media.js";

const TPI_CATS = [
  ["tpi_webbing_sling", "Webbing Sling"], ["tpi_wire_rope_sling", "Wire Rope Sling"], ["tpi_d_shackle", "D-Shackle"],
  ["tpi_bow_shackle", "Bow Shackle"], ["tpi_chain_sling", "Chain Sling"], ["tpi_chain_pulley_block", "Chain Pulley Block"],
  ["tpi_lever_hoist", "Lever Hoist"], ["tpi_lifting_hook", "Lifting Hook"], ["tpi_forklift", "Forklift"],
  ["tpi_hydra_crane", "Hydra Crane"], ["tpi_mobile_crane", "Mobile Crane"], ["tpi_scissor_lift", "Scissor Lift"],
  ["tpi_boom_lift", "Boom Lift"], ["tpi_material_hoist", "Material Hoist"], ["tpi_air_compressor", "Air Compressor"],
  ["tpi_air_receiver_tank", "Air Receiver Tank"],
];

const PPE_CATS = [
  ["ppe_safety_shoes", "Safety Shoes"], ["ppe_safety_helmet", "Safety Helmet"], ["ppe_cut_resistant_gloves", "Cut-Resistant Gloves"],
  ["ppe_nitrile_gloves", "Nitrile Gloves"], ["ppe_chemical_resistant_gloves", "Chemical-Resistant Gloves"], ["ppe_safety_goggles", "Safety Goggles"],
  ["ppe_face_shield", "Face Shield"], ["ppe_ear_plugs", "Ear Plugs"], ["ppe_ear_muffs", "Ear Muffs"],
  ["ppe_respirator", "Respirator"], ["ppe_full_body_harness", "Full Body Harness"], ["ppe_double_lanyard", "Double Lanyard"],
];

const ICLEAN_DEFAULT_CATS = ["GENERAL_EHS", "SOP", "TRAINING", "AUDIT", "CHECKLISTS", "CLIENT_FORMS"];
const ICLEAN_EXT_MAP = {
  pdf: { fileType: "PDF", mimeType: "application/pdf" },
  xls: { fileType: "EXCEL", mimeType: "application/vnd.ms-excel" },
  xlsx: { fileType: "EXCEL", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  jpg: { fileType: "IMAGE", mimeType: "image/jpeg" },
  jpeg: { fileType: "IMAGE", mimeType: "image/jpeg" },
  png: { fileType: "IMAGE", mimeType: "image/png" },
  webp: { fileType: "IMAGE", mimeType: "image/webp" },
  docx: { fileType: "DOCX", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
};

let search = "";

// ===== 1. ICLEAN EHS DOCUMENTS =====
export function renderIcleanDocs(container, state, { db, rerender }) {
  const docs = [...state.data.icleanEhsDocuments];
  const customCats = state.data.icleanEhsCategories.map((c) => c.name).filter(Boolean);
  const allCats = Array.from(new Set([...ICLEAN_DEFAULT_CATS, ...customCats, ...docs.map((d) => d.category).filter(Boolean)]));

  const filtered = docs.filter((d) => !search.trim() || [d.title, d.fileName, d.category, d.notes, d.uploadedByName, ...(d.tags || [])].some((v) => String(v || "").toLowerCase().includes(search.trim().toLowerCase())));

  container.appendChild(
    el("div", { className: "toolbar" },
      el("input", { className: "input search-input", placeholder: "Search iCLEAN docs, filenames, tags...", value: search, onInput: (e) => { search = e.target.value; rerender(); } }),
      el("div", { className: "toolbar-group" },
        el("button", { className: "btn btn-outline", type: "button", onClick: () => openAddCategoryModal(db, state) }, "+ Category"),
        el("button", { className: "btn btn-primary", type: "button", onClick: () => openIcleanUploadModal(db, state, allCats) }, "Upload Document")
      )
    )
  );

  if (!filtered.length) return container.appendChild(el("div", { className: "empty-state" }, "No ICLEAN EHS Documents uploaded yet."));

  container.appendChild(
    el("div", { className: "table-wrap" },
      el("table", { className: "data-table" },
        el("thead", {}, el("tr", {}, el("th", {}, "Title & File"), el("th", {}, "Category"), el("th", {}, "Type / Size"), el("th", {}, "Uploaded By"), el("th", {}, "Actions"))),
        el("tbody", {}, ...filtered.map((d) => {
          const canEdit = state.isManager || state.isSuperAdmin || d.userId === state.user.uid;
          const canDelete = state.isManager || state.isSuperAdmin;
          return el("tr", {},
            el("td", {},
              el("div", { style: { fontWeight: "700" } }, d.title),
              el("div", { className: "muted" }, d.fileName),
              d.notes ? el("div", { className: "muted" }, d.notes) : null
            ),
            el("td", {}, el("span", { className: "pill pill-green" }, d.category || "GENERAL_EHS")),
            el("td", { className: "tabular" }, `${d.fileType || "FILE"} · ${formatFileSize(d.fileSizeBytes)}`),
            el("td", {}, d.uploadedByName || "—"),
            el("td", {}, el("div", { className: "actions-cell" },
              el("button", {
                className: "btn btn-primary btn-sm", type: "button",
                onClick: async (e) => {
                  const btn = e.currentTarget;
                  btn.disabled = true; btn.textContent = "Downloading...";
                  try {
                    await downloadChunkedFile(db, state.workspaceId, {
                      chunkCollection: "icleanEhsDocumentChunks",
                      parentField: "documentId",
                      parentId: d.id,
                      fileRevisionId: d.fileRevisionId,
                      fileName: d.fileName,
                      mimeType: d.mimeType,
                    });
                    showToast(`Downloaded ${d.fileName}`);
                  } catch (err) { showToast(err.message || "Download failed.", true); }
                  finally { btn.disabled = false; btn.textContent = "Download"; }
                },
              }, "Download"),
              canEdit ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openIcleanEditModal(db, d, allCats) }, "Edit") : null,
              canDelete ? el("button", {
                className: "btn btn-danger-outline btn-sm", type: "button",
                onClick: async () => {
                  if (!(await confirmDialog({ title: "Delete Document?", message: `Permanently delete "${d.title}" and all cloud file chunks?` }))) return;
                  try {
                    await deleteChunkedFileChunks(db, state.workspaceId, { chunkCollection: "icleanEhsDocumentChunks", parentField: "documentId", parentId: d.id });
                    await deleteDoc(doc(db, "icleanEhsDocuments", d.id));
                    showToast("Document deleted.");
                  } catch (err) { showToast(err.message || "Delete failed.", true); }
                },
              }, "Delete") : null
            ))
          );
        }))
      )
    )
  );
}

function openAddCategoryModal(db, state) {
  const nameIn = el("input", { className: "input", placeholder: "e.g., Cleanroom Audits" });
  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, "Create Category");
  const modal = openModal({
    title: "New iCLEAN Document Category",
    maxWidth: "460px",
    body: el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Category Name *"), nameIn),
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });
  saveBtn.addEventListener("click", async () => {
    const name = nameIn.value.trim().slice(0, 60);
    if (!name) return showToast("Enter a category name.", true);
    saveBtn.disabled = true;
    try {
      await setDoc(doc(db, "icleanEhsCategories", randomId("icat", 14)), {
        workspaceId: state.workspaceId,
        userId: state.user.uid,
        createdByName: (state.displayName || "Team Member").slice(0, 150),
        name,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Category "${name}" created.`);
      modal.close();
    } catch (err) { saveBtn.disabled = false; showToast(err.message || "Failed.", true); }
  });
}

function openIcleanEditModal(db, existing, allCats) {
  const titleIn = el("input", { className: "input", value: existing.title || "" });
  const catIn = el("input", { className: "input", value: existing.category || "GENERAL_EHS", list: "iclean-cats-dl" });
  const dl = el("datalist", { id: "iclean-cats-dl" }, ...allCats.map((c) => el("option", { value: c })));
  const notesIn = el("textarea", { className: "textarea", value: existing.notes || "" });
  const tagsIn = el("input", { className: "input", value: (existing.tags || []).join(", "), placeholder: "comma-separated tags" });
  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, "Save Changes");

  const modal = openModal({
    title: "Edit Document Metadata",
    body: el("div", { className: "form-grid" },
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Title *"), titleIn),
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Category"), catIn, dl),
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Tags"), tagsIn),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Notes"), notesIn)
    ),
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    const title = titleIn.value.trim().slice(0, 200);
    if (!title) return showToast("Title cannot be empty.", true);
    saveBtn.disabled = true;
    try {
      const tags = tagsIn.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10);
      await updateDoc(doc(db, "icleanEhsDocuments", existing.id), {
        title,
        category: (catIn.value.trim() || "GENERAL_EHS").slice(0, 60),
        notes: notesIn.value.trim().slice(0, 600),
        tags,
        updatedAt: serverTimestamp(),
      });
      showToast("Document updated.");
      modal.close();
    } catch (err) { saveBtn.disabled = false; showToast(err.message || "Update failed.", true); }
  });
}

function openIcleanUploadModal(db, state, allCats) {
  let selectedFile = null;
  const titleIn = el("input", { className: "input", placeholder: "Document title (defaults to filename)" });
  const catIn = el("input", { className: "input", value: allCats[0] || "GENERAL_EHS", list: "iclean-up-cats" });
  const dl = el("datalist", { id: "iclean-up-cats" }, ...allCats.map((c) => el("option", { value: c })));
  const tagsIn = el("input", { className: "input", placeholder: "e.g., Audit, Cleanroom, Rev01" });
  const notesIn = el("textarea", { className: "textarea", placeholder: "Optional notes" });
  const fileInfo = el("div", { className: "muted" }, "Allowed: PDF, XLS, XLSX, JPG, PNG, WEBP, DOCX (max 8 MB)");
  const progressFill = el("div", { className: "progress-fill" });
  const progressWrap = el("div", { className: "progress-bar", style: { display: "none" } }, progressFill);
  const fileInput = el("input", { type: "file", accept: ".pdf,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.docx", style: { display: "none" } });

  function pick(file) {
    if (!file) return;
    selectedFile = file;
    if (!titleIn.value.trim()) titleIn.value = file.name.replace(/\.[^.]+$/, "");
    fileInfo.textContent = `Selected: ${file.name} (${formatFileSize(file.size)})`;
  }
  fileInput.addEventListener("change", () => pick(fileInput.files?.[0]));

  const drop = el("div", {
    className: "dropzone",
    onClick: () => fileInput.click(),
    onDragover: (e) => { e.preventDefault(); drop.classList.add("dragover"); },
    onDragleave: () => drop.classList.remove("dragover"),
    onDrop: (e) => { e.preventDefault(); drop.classList.remove("dragover"); pick(e.dataTransfer?.files?.[0]); },
  }, el("div", { style: { fontWeight: "700", color: "var(--emerald-800)" } }, "Click or drag & drop file to upload"), fileInfo);

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, "Upload to Cloud");
  const modal = openModal({
    title: "Upload ICLEAN EHS Document",
    body: el("div", { className: "form-grid" },
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "File *"), fileInput, drop, progressWrap),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Title *"), titleIn),
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Category"), catIn, dl),
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Tags"), tagsIn),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Notes"), notesIn)
    ),
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    if (!selectedFile) return showToast("Please select a file.", true);
    const ext = (selectedFile.name.split(".").pop() || "").toLowerCase();
    const spec = ICLEAN_EXT_MAP[ext];
    if (!spec) return showToast("Unsupported extension. Use PDF, XLS, XLSX, JPG, PNG, WEBP, or DOCX.", true);
    saveBtn.disabled = true;
    progressWrap.style.display = "block";
    try {
      const docId = randomId("idoc", 14);
      const uploaded = await uploadChunkedFile(db, state, {
        file: selectedFile,
        chunkCollection: "icleanEhsDocumentChunks",
        parentField: "documentId",
        parentId: docId,
        maxChunks: 20,
        onProgress: (done, total) => { progressFill.style.width = `${Math.round((done / total) * 100)}%`; },
      });
      const title = (titleIn.value.trim() || selectedFile.name.replace(/\.[^.]+$/, "")).slice(0, 200);
      const tags = tagsIn.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10);
      await setDoc(doc(db, "icleanEhsDocuments", docId), {
        workspaceId: state.workspaceId,
        userId: state.user.uid,
        uploadedByName: (state.displayName || "Team Member").slice(0, 150),
        title,
        category: (catIn.value.trim() || "GENERAL_EHS").slice(0, 60),
        notes: notesIn.value.trim().slice(0, 600),
        tags,
        fileName: selectedFile.name.slice(0, 220),
        fileType: spec.fileType,
        fileExtension: ext,
        mimeType: spec.mimeType,
        fileSizeBytes: uploaded.fileSizeBytes,
        chunkCount: uploaded.chunkCount,
        fileRevisionId: uploaded.fileRevisionId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await broadcastWorkspaceNotification(db, state, {
        moduleKey: "ICLEAN_DOCS",
        actionType: "UPLOADED",
        recordId: docId,
        recordTitle: `${spec.fileType} · ${title}`,
        summaryText: `Uploaded on PC into ICLEAN EHS DOCUMENTS`,
      });
      showToast(`Uploaded ${selectedFile.name}`);
      modal.close();
    } catch (err) {
      saveBtn.disabled = false;
      showToast(err.message || "Upload failed.", true);
    }
  });
}

// ===== 2. TPI & PPE CERTIFICATES =====
export function renderCertificates(container, state, { db, rerender }) {
  const list = [...state.data.certificateDocuments].sort((a, b) => String(a.expiryDateIso || "9999").localeCompare(String(b.expiryDateIso || "9999")));
  const filtered = list.filter((c) => !search.trim() || [c.documentName, c.categoryName, c.contractorName, c.moduleType].some((v) => String(v || "").toLowerCase().includes(search.trim().toLowerCase())));

  container.appendChild(
    el("div", { className: "toolbar" },
      el("input", { className: "input search-input", placeholder: "Search TPI / PPE certificates, contractor...", value: search, onInput: (e) => { search = e.target.value; rerender(); } }),
      el("div", { className: "toolbar-group" },
        el("button", { className: "btn btn-primary", type: "button", onClick: () => openCertUploadModal(db, state) }, "Upload Certificate")
      )
    )
  );

  if (!filtered.length) return container.appendChild(el("div", { className: "empty-state" }, "No TPI or PPE certificates uploaded yet."));

  container.appendChild(
    el("div", { className: "table-wrap" },
      el("table", { className: "data-table" },
        el("thead", {}, el("tr", {}, el("th", {}, "Module / Category"), el("th", {}, "Document"), el("th", {}, "Contractor"), el("th", {}, "Expiry"), el("th", {}, "Status"), el("th", {}, "Actions"))),
        el("tbody", {}, ...filtered.map((c) => {
          const daysLeft = c.expiryDateIso ? Math.ceil((new Date(c.expiryDateIso).getTime() - Date.now()) / 86400000) : null;
          const stLabel = daysLeft === null ? "Uploaded" : daysLeft < 0 ? "Expired" : daysLeft <= 30 ? `Expiring (${daysLeft}d)` : "Valid";
          const stCls = daysLeft !== null && daysLeft < 0 ? "pill-red" : daysLeft !== null && daysLeft <= 30 ? "pill-amber" : "pill-green";
          const canMod = state.isManager || state.isSuperAdmin || c.userId === state.user.uid;
          return el("tr", {},
            el("td", {}, el("span", { className: "pill pill-blue" }, c.moduleType), " ", el("strong", {}, c.categoryName)),
            el("td", {}, el("div", { style: { fontWeight: "600" } }, c.documentName), el("div", { className: "muted" }, `${c.documentType} · ${formatFileSize(c.fileSizeBytes)}`)),
            el("td", {}, c.contractorName || "—"),
            el("td", { className: "tabular" }, c.expiryDateIso ? formatIsoDisplay(c.expiryDateIso) : "—"),
            el("td", {}, el("span", { className: `pill ${stCls}` }, stLabel)),
            el("td", {}, el("div", { className: "actions-cell" },
              el("button", {
                className: "btn btn-primary btn-sm", type: "button",
                onClick: async (e) => {
                  const btn = e.currentTarget;
                  btn.disabled = true;
                  try {
                    await downloadChunkedFile(db, state.workspaceId, {
                      chunkCollection: "certificateFileChunks",
                      parentField: "certificateId",
                      parentId: c.id,
                      fileRevisionId: c.fileRevisionId,
                      fileName: c.documentName,
                      mimeType: c.mimeType,
                    });
                    showToast(`Downloaded ${c.documentName}`);
                  } catch (err) { showToast(err.message || "Download failed.", true); }
                  finally { btn.disabled = false; }
                },
              }, "Download"),
              canMod ? el("button", {
                className: "btn btn-danger-outline btn-sm", type: "button",
                onClick: async () => {
                  if (!(await confirmDialog({ title: "Delete Certificate?", message: `Delete "${c.documentName}"?` }))) return;
                  try {
                    await deleteChunkedFileChunks(db, state.workspaceId, { chunkCollection: "certificateFileChunks", parentField: "certificateId", parentId: c.id });
                    await deleteDoc(doc(db, "certificateDocuments", c.id));
                    showToast("Certificate deleted.");
                  } catch (err) { showToast(err.message || "Delete failed.", true); }
                },
              }, "Delete") : null
            ))
          );
        }))
      )
    )
  );
}

function openCertUploadModal(db, state) {
  let selectedFile = null;
  const modIn = el("select", { className: "select" }, el("option", { value: "TPI" }, "TPI Certifications"), el("option", { value: "PPE" }, "PPE Test Certificates"));
  const catIn = el("select", { className: "select" });
  function syncCats() {
    while (catIn.firstChild) catIn.removeChild(catIn.firstChild);
    const list = modIn.value === "PPE" ? PPE_CATS : TPI_CATS;
    list.forEach(([id, name]) => catIn.appendChild(el("option", { value: id }, name)));
  }
  modIn.addEventListener("change", syncCats);
  syncCats();

  const nameIn = el("input", { className: "input", placeholder: "Certificate file / equipment title" });
  const contractorIn = el("input", { className: "input", placeholder: "Contractor / Agency" });
  const expIn = el("input", { className: "input", type: "date" });
  const fileInfo = el("div", { className: "muted" }, "Allowed: PDF, JPG, JPEG, PNG (max 8 MB)");
  const fileInput = el("input", { type: "file", accept: ".pdf,.jpg,.jpeg,.png", style: { display: "none" } });
  fileInput.addEventListener("change", () => {
    selectedFile = fileInput.files?.[0] || null;
    if (selectedFile) {
      if (!nameIn.value.trim()) nameIn.value = selectedFile.name;
      fileInfo.textContent = `${selectedFile.name} (${formatFileSize(selectedFile.size)})`;
    }
  });

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, "Upload Certificate");
  const modal = openModal({
    title: "Upload TPI / PPE Certificate",
    body: el("div", { className: "form-grid" },
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Module *"), modIn),
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Equipment / PPE Category *"), catIn),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "File *"), fileInput, el("div", { className: "dropzone", onClick: () => fileInput.click() }, el("strong", {}, "Click to select PDF or Image"), fileInfo)),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Document Name *"), nameIn),
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Contractor"), contractorIn),
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Expiry Date"), expIn)
    ),
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    if (!selectedFile) return showToast("Select a PDF or image file.", true);
    const ext = (selectedFile.name.split(".").pop() || "").toLowerCase();
    const mime = ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" : (ext === "jpg" || ext === "jpeg") ? "image/jpeg" : "";
    if (!mime) return showToast("Only PDF, JPG, JPEG, and PNG are allowed.", true);
    saveBtn.disabled = true;
    try {
      const certId = randomId("cert", 14);
      const uploaded = await uploadChunkedFile(db, state, {
        file: selectedFile,
        chunkCollection: "certificateFileChunks",
        parentField: "certificateId",
        parentId: certId,
        maxChunks: 18,
      });
      const catPair = (modIn.value === "PPE" ? PPE_CATS : TPI_CATS).find(([id]) => id === catIn.value) || [catIn.value, catIn.value];
      await setDoc(doc(db, "certificateDocuments", certId), {
        workspaceId: state.workspaceId,
        userId: state.user.uid,
        uploadedBy: (state.displayName || "Team Member").slice(0, 150),
        moduleType: modIn.value,
        categoryId: catPair[0],
        categoryName: catPair[1],
        documentName: (nameIn.value.trim() || selectedFile.name).slice(0, 200),
        contractorName: contractorIn.value.trim().slice(0, 150),
        documentType: ext === "pdf" ? "PDF" : "IMAGE",
        mimeType: mime,
        fileExtension: ext,
        fileSizeBytes: uploaded.fileSizeBytes,
        chunkCount: uploaded.chunkCount,
        fileRevisionId: uploaded.fileRevisionId,
        uploadDateIso: todayIso(),
        expiryDateIso: expIn.value || "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast("Certificate uploaded.");
      modal.close();
    } catch (err) { saveBtn.disabled = false; showToast(err.message || "Upload failed.", true); }
  });
}

// ===== 3. HIRA, JSA & WMS PDF REFERENCE DOCUMENTS =====
export function renderReferences(container, state, { db, rerender }) {
  const list = [...state.data.siteReferenceDocuments];
  const filtered = list.filter((r) => !search.trim() || [r.title, r.category, r.documentNumber, r.activityOrArea, r.fileName].some((v) => String(v || "").toLowerCase().includes(search.trim().toLowerCase())));
  const canManage = state.isManager || state.isSuperAdmin;

  container.appendChild(
    el("div", { className: "toolbar" },
      el("input", { className: "input search-input", placeholder: "Search HIRA, JSA, WMS PDFs...", value: search, onInput: (e) => { search = e.target.value; rerender(); } }),
      canManage ? el("button", { className: "btn btn-primary", type: "button", onClick: () => openRefUploadModal(db, state) }, "Upload HIRA / JSA / WMS PDF") : null
    )
  );

  if (!filtered.length) return container.appendChild(el("div", { className: "empty-state" }, "No HIRA, JSA, or WMS PDFs uploaded yet."));

  container.appendChild(
    el("div", { className: "table-wrap" },
      el("table", { className: "data-table" },
        el("thead", {}, el("tr", {}, el("th", {}, "Category"), el("th", {}, "Title & Doc No."), el("th", {}, "Revision / Effective"), el("th", {}, "Activity / Area"), el("th", {}, "Actions"))),
        el("tbody", {}, ...filtered.map((r) =>
          el("tr", {},
            el("td", {}, el("span", { className: "pill pill-green" }, r.category)),
            el("td", {}, el("div", { style: { fontWeight: "700" } }, r.title), el("div", { className: "muted" }, `${r.documentNumber || "—"} · ${r.fileName} (${formatFileSize(r.fileSizeBytes)})`)),
            el("td", { className: "tabular" }, `${r.revisionNumber || "Rev 00"} · ${r.effectiveDateIso || "—"}`),
            el("td", {}, r.activityOrArea || "—"),
            el("td", {}, el("div", { className: "actions-cell" },
              el("button", {
                className: "btn btn-primary btn-sm", type: "button",
                onClick: async (e) => {
                  const btn = e.currentTarget; btn.disabled = true;
                  try {
                    await downloadChunkedFile(db, state.workspaceId, {
                      chunkCollection: "siteReferenceFileChunks",
                      parentField: "documentId",
                      parentId: r.id,
                      fileRevisionId: r.fileRevisionId,
                      fileName: r.fileName,
                      mimeType: "application/pdf",
                    });
                    showToast(`Downloaded ${r.fileName}`);
                  } catch (err) { showToast(err.message || "Download failed.", true); }
                  finally { btn.disabled = false; }
                },
              }, "Download PDF"),
              canManage ? el("button", {
                className: "btn btn-danger-outline btn-sm", type: "button",
                onClick: async () => {
                  if (!(await confirmDialog({ title: "Delete Reference PDF?", message: `Delete "${r.title}"?` }))) return;
                  try {
                    await deleteChunkedFileChunks(db, state.workspaceId, { chunkCollection: "siteReferenceFileChunks", parentField: "documentId", parentId: r.id });
                    await deleteDoc(doc(db, "siteReferenceDocuments", r.id));
                    showToast("Reference PDF deleted.");
                  } catch (err) { showToast(err.message || "Delete failed.", true); }
                },
              }, "Delete") : null
            ))
          )
        ))
      )
    )
  );
}

function openRefUploadModal(db, state) {
  let selectedFile = null;
  const catIn = el("select", { className: "select" }, el("option", { value: "HIRA" }, "HIRA"), el("option", { value: "JSA" }, "JSA"), el("option", { value: "WMS" }, "WMS"));
  const titleIn = el("input", { className: "input", placeholder: "Document title" });
  const docNoIn = el("input", { className: "input", placeholder: "e.g., ICLEAN-HIRA-001" });
  const revIn = el("input", { className: "input", value: "Rev 00" });
  const areaIn = el("input", { className: "input", placeholder: "Activity or site zone" });
  const effIn = el("input", { className: "input", type: "date", value: todayIso() });
  const notesIn = el("textarea", { className: "textarea", placeholder: "Optional notes" });
  const fileInfo = el("div", { className: "muted" }, "PDF only (max 8 MB)");
  const fileInput = el("input", { type: "file", accept: ".pdf,application/pdf", style: { display: "none" } });
  fileInput.addEventListener("change", () => {
    selectedFile = fileInput.files?.[0] || null;
    if (selectedFile) {
      if (!titleIn.value.trim()) titleIn.value = selectedFile.name.replace(/\.pdf$/i, "");
      fileInfo.textContent = `${selectedFile.name} (${formatFileSize(selectedFile.size)})`;
    }
  });

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, "Upload PDF");
  const modal = openModal({
    title: "Upload HIRA / JSA / WMS PDF",
    body: el("div", { className: "form-grid" },
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Category *"), catIn),
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Effective Date"), effIn),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "PDF File *"), fileInput, el("div", { className: "dropzone", onClick: () => fileInput.click() }, el("strong", {}, "Click to select PDF"), fileInfo)),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Title *"), titleIn),
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Document No."), docNoIn),
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Revision"), revIn),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Activity / Area"), areaIn),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Notes"), notesIn)
    ),
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    if (!selectedFile || !selectedFile.name.toLowerCase().endsWith(".pdf")) return showToast("Please choose a valid .pdf file.", true);
    const title = titleIn.value.trim().slice(0, 200);
    if (!title) return showToast("Title is required.", true);
    saveBtn.disabled = true;
    try {
      const docId = randomId("ref", 14);
      const uploaded = await uploadChunkedFile(db, state, {
        file: selectedFile,
        chunkCollection: "siteReferenceFileChunks",
        parentField: "documentId",
        parentId: docId,
        maxChunks: 20,
      });
      await setDoc(doc(db, "siteReferenceDocuments", docId), {
        workspaceId: state.workspaceId,
        userId: state.user.uid,
        uploadedBy: (state.displayName || "Manager").slice(0, 150),
        category: catIn.value,
        title,
        documentNumber: docNoIn.value.trim().slice(0, 80),
        revisionNumber: revIn.value.trim().slice(0, 40),
        activityOrArea: areaIn.value.trim().slice(0, 160),
        effectiveDateIso: effIn.value || todayIso(),
        notes: notesIn.value.trim().slice(0, 600),
        fileName: selectedFile.name.slice(0, 220),
        mimeType: "application/pdf",
        fileSizeBytes: uploaded.fileSizeBytes,
        chunkCount: uploaded.chunkCount,
        fileRevisionId: uploaded.fileRevisionId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast("Reference PDF uploaded.");
      modal.close();
    } catch (err) { saveBtn.disabled = false; showToast(err.message || "Upload failed.", true); }
  });
}

// ===== 4. SAFETY AWARENESS LIBRARY =====
export function renderSafetyLibrary(container, state, { db, rerender }) {
  const list = state.data.safetyLibraryItems.filter((x) => !x.archived);
  const filtered = list.filter((i) => !search.trim() || [i.titleEn, i.titleHi, i.shortDescriptionEn, i.safetyMessageEn, i.workActivity].some((v) => String(v || "").toLowerCase().includes(search.trim().toLowerCase())));
  const canManage = state.isManager || state.isSuperAdmin;

  container.appendChild(
    el("div", { className: "toolbar" },
      el("input", { className: "input search-input", placeholder: "Search safety library (English / Hindi)...", value: search, onInput: (e) => { search = e.target.value; rerender(); } }),
      canManage ? el("button", { className: "btn btn-primary", type: "button", onClick: () => openLibraryItemModal(db, state, null) }, "+ Add Safety Guide") : null
    )
  );

  if (!filtered.length) return container.appendChild(el("div", { className: "empty-state" }, "No custom Safety Library items published yet."));

  container.appendChild(
    el("div", { className: "cards-grid" },
      ...filtered.map((item) =>
        el("div", { className: "qr-card" },
          el("div", { style: { display: "flex", justifyContent: "space-between", gap: "8px" } },
            el("span", { className: "pill pill-green" }, item.contentType || "POSTER"),
            el("span", { className: "muted" }, item.workActivity || item.categoryId || "")
          ),
          el("div", { style: { fontWeight: "700", fontSize: "15px", color: "var(--emerald-900)" } }, item.titleEn),
          item.titleHi ? el("div", { className: "muted" }, item.titleHi) : null,
          item.shortDescriptionEn ? el("div", {}, item.shortDescriptionEn) : null,
          item.safetyMessageEn ? el("div", { className: "banner banner-green", style: { marginBottom: "0", padding: "8px 10px" } }, item.safetyMessageEn) : null,
          el("div", { className: "actions-cell", style: { marginTop: "auto", paddingTop: "8px" } },
            item.attachmentChunkCount > 0 ? el("button", {
              className: "btn btn-primary btn-sm", type: "button",
              onClick: async () => {
                try {
                  await downloadChunkedFile(db, state.workspaceId, {
                    chunkCollection: "safetyLibraryFileChunks",
                    parentField: "libraryItemId",
                    parentId: item.id,
                    fileRevisionId: item.attachmentRevisionId,
                    fileName: item.attachmentFileName || `${item.titleEn}.pdf`,
                    mimeType: item.attachmentMimeType || "application/pdf",
                  });
                } catch (err) { showToast(err.message || "Download failed.", true); }
              },
            }, "Download File") : null,
            canManage ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openLibraryItemModal(db, state, item) }, "Edit") : null,
            canManage ? el("button", {
              className: "btn btn-danger-outline btn-sm", type: "button",
              onClick: async () => {
                if (!(await confirmDialog({ title: "Delete Library Item?", message: `Delete "${item.titleEn}"?` }))) return;
                try { await deleteDoc(doc(db, "safetyLibraryItems", item.id)); showToast("Deleted."); }
                catch (err) { showToast(err.message || "Delete failed.", true); }
              },
            }, "Delete") : null
          )
        )
      )
    )
  );
}

function openLibraryItemModal(db, state, existing) {
  const typeIn = el("select", { className: "select" }, ...["POSTER", "INFOGRAPHIC", "TBT", "CHECKLIST", "DEFINITION", "INSTRUCTION", "DOCUMENT_PDF"].map((t) => el("option", { value: t, selected: (existing?.contentType || "POSTER") === t }, t)));
  const actIn = el("input", { className: "input", value: existing?.workActivity || "General Safety" });
  const tEn = el("input", { className: "input", value: existing?.titleEn || "" });
  const tHi = el("input", { className: "input", value: existing?.titleHi || "" });
  const dEn = el("textarea", { className: "textarea", value: existing?.shortDescriptionEn || "" });
  const mEn = el("textarea", { className: "textarea", value: existing?.safetyMessageEn || "" });

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, existing ? "Save Changes" : "Publish Guide");
  const modal = openModal({
    title: existing ? "Edit Safety Library Guide" : "Add Safety Library Guide",
    body: el("div", { className: "form-grid" },
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Content Type"), typeIn),
      el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Work Activity"), actIn),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Title (English) *"), tEn),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Title (Hindi)"), tHi),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Description"), dEn),
      el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Key Safety Message"), mEn)
    ),
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    const titleEn = tEn.value.trim().slice(0, 240);
    if (!titleEn) return showToast("English title is required.", true);
    saveBtn.disabled = true;
    try {
      const id = existing?.id || randomId("lib", 14);
      const payload = {
        createdByName: (state.displayName || "Manager").slice(0, 150),
        overrideBundledId: existing?.overrideBundledId || "",
        categoryId: existing?.categoryId || "general_safety",
        contentType: typeIn.value,
        originType: existing?.originType || "ADMIN",
        languageSupport: tHi.value.trim() ? "BILINGUAL" : "EN",
        workActivity: actIn.value.trim().slice(0, 150),
        titleEn,
        titleHi: tHi.value.trim().slice(0, 280),
        shortDescriptionEn: dEn.value.trim().slice(0, 2000),
        shortDescriptionHi: existing?.shortDescriptionHi || "",
        safetyMessageEn: mEn.value.trim().slice(0, 1000),
        safetyMessageHi: existing?.safetyMessageHi || "",
        sourceDocument: existing?.sourceDocument || "Site EHS",
        sourcePages: existing?.sourcePages || "",
        verificationNote: existing?.verificationNote || "",
        detailsJson: existing?.detailsJson || "{}",
        attachmentType: existing?.attachmentType || "NONE",
        attachmentFileName: existing?.attachmentFileName || "",
        attachmentMimeType: existing?.attachmentMimeType || "",
        attachmentSizeBytes: existing?.attachmentSizeBytes || 0,
        attachmentChunkCount: existing?.attachmentChunkCount || 0,
        attachmentRevisionId: existing?.attachmentRevisionId || "",
        archived: false,
        updatedAt: serverTimestamp(),
      };
      if (existing) await updateDoc(doc(db, "safetyLibraryItems", id), payload);
      else await setDoc(doc(db, "safetyLibraryItems", id), { workspaceId: state.workspaceId, userId: state.user.uid, ...payload, createdAt: serverTimestamp() });
      showToast("Safety Library updated.");
      modal.close();
    } catch (err) { saveBtn.disabled = false; showToast(err.message || "Save failed.", true); }
  });
}
