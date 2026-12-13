// Shared ehsPhotos + Android-compatible 450KB chunked file storage helpers.

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
} from "./firebase.js";
import {
  el,
  randomId,
  compressImageFileToJpeg,
  safeImageDataUrl,
  splitBytesIntoBase64Chunks,
  reassembleBase64ChunksToBlob,
  triggerBlobDownload,
  openModal,
  showToast,
} from "./utils.js";

const photoCache = new Map();

export async function uploadEhsPhoto(db, ctx, { file, parentCollection, parentId, kind }) {
  const compressed = await compressImageFileToJpeg(file);
  const photoId = randomId("ph", 14);
  await setDoc(doc(db, "ehsPhotos", photoId), {
    workspaceId: ctx.workspaceId,
    userId: ctx.user.uid,
    parentCollection,
    parentId,
    kind,
    mimeType: "image/jpeg",
    width: compressed.width,
    height: compressed.height,
    dataBase64: compressed.base64,
    createdAt: serverTimestamp(),
  });
  photoCache.set(photoId, compressed.base64);
  return photoId;
}

export async function loadEhsPhotoBase64(db, photoId) {
  if (!photoId) return "";
  if (photoCache.has(photoId)) return photoCache.get(photoId);
  try {
    const snap = await getDoc(doc(db, "ehsPhotos", photoId));
    if (snap.exists()) {
      const b64 = snap.data()?.dataBase64 || "";
      photoCache.set(photoId, b64);
      return b64;
    }
  } catch {
    return "";
  }
  return "";
}

export async function deleteEhsPhotoSafe(db, photoId) {
  if (!photoId) return;
  try {
    await deleteDoc(doc(db, "ehsPhotos", photoId));
    photoCache.delete(photoId);
  } catch {
    // Ignore if already deleted or non-owner cleanup
  }
}

export function openPhotoGalleryModal(db, title, photoIds) {
  const list = Array.isArray(photoIds) ? photoIds.filter(Boolean) : [];
  if (!list.length) {
    showToast("No photos attached to this record.");
    return;
  }
  const container = el("div", {
    style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "12px" },
  });
  openModal({ title: `${title} (${list.length})`, body: container, maxWidth: "820px" });

  list.forEach(async (pid, idx) => {
    const card = el(
      "div",
      { style: { border: "1px solid var(--border)", borderRadius: "10px", padding: "8px", textAlign: "center" } },
      el("div", { className: "muted" }, `Loading photo ${idx + 1}...`)
    );
    container.appendChild(card);
    const b64 = await loadEhsPhotoBase64(db, pid);
    while (card.firstChild) card.removeChild(card.firstChild);
    const src = safeImageDataUrl(b64, "image/jpeg");
    if (!src) {
      card.appendChild(el("div", { className: "muted" }, "Photo unavailable"));
      return;
    }
    const img = el("img", {
      src,
      alt: `${title} photo ${idx + 1}`,
      style: { width: "100%", height: "200px", objectFit: "cover", borderRadius: "8px", marginBottom: "8px" },
    });
    const dlBtn = el(
      "button",
      {
        className: "btn btn-outline btn-sm",
        type: "button",
        onClick: () => {
          const blob = reassembleBase64ChunksToBlob([b64], "image/jpeg");
          triggerBlobDownload(blob, `${title.replace(/[^a-zA-Z0-9_-]/g, "_")}_${idx + 1}.jpg`);
        },
      },
      "Download JPG"
    );
    card.append(img, dlBtn);
  });
}

export function buildPhotoPickerField(db, { label, photoIds, maxPhotos = 6, onChange }) {
  const current = [...(photoIds || [])];
  const pendingFiles = [];
  const strip = el("div", { className: "photo-strip" });
  const input = el("input", { type: "file", accept: "image/*", multiple: true, style: { display: "none" } });

  function renderStrip() {
    while (strip.firstChild) strip.removeChild(strip.firstChild);

    current.forEach((pid, idx) => {
      const thumb = el("div", { className: "photo-thumb" });
      const img = el("img", { alt: `Photo ${idx + 1}` });
      loadEhsPhotoBase64(db, pid).then((b64) => {
        const src = safeImageDataUrl(b64, "image/jpeg");
        if (src) img.src = src;
      });
      const removeBtn = el(
        "button",
        {
          type: "button",
          className: "photo-thumb-remove",
          title: "Remove photo",
          onClick: () => {
            current.splice(idx, 1);
            onChange({ existingIds: [...current], newFiles: [...pendingFiles] });
            renderStrip();
          },
        },
        "×"
      );
      thumb.append(img, removeBtn);
      strip.appendChild(thumb);
    });

    pendingFiles.forEach((file, idx) => {
      const thumb = el("div", { className: "photo-thumb" });
      const objUrl = URL.createObjectURL(file);
      const img = el("img", { src: objUrl, alt: file.name });
      const removeBtn = el(
        "button",
        {
          type: "button",
          className: "photo-thumb-remove",
          title: "Remove pending photo",
          onClick: () => {
            URL.revokeObjectURL(objUrl);
            pendingFiles.splice(idx, 1);
            onChange({ existingIds: [...current], newFiles: [...pendingFiles] });
            renderStrip();
          },
        },
        "×"
      );
      thumb.append(img, removeBtn);
      strip.appendChild(thumb);
    });
  }

  function addFiles(fileList) {
    const incoming = Array.from(fileList || []).filter((f) => f.type.startsWith("image/"));
    for (const f of incoming) {
      if (current.length + pendingFiles.length >= maxPhotos) {
        showToast(`Maximum ${maxPhotos} photos allowed.`, true);
        break;
      }
      pendingFiles.push(f);
    }
    onChange({ existingIds: [...current], newFiles: [...pendingFiles] });
    renderStrip();
  }

  input.addEventListener("change", () => {
    addFiles(input.files);
    input.value = "";
  });

  const drop = el(
    "div",
    {
      className: "dropzone",
      onClick: () => input.click(),
      onDragover: (e) => { e.preventDefault(); drop.classList.add("dragover"); },
      onDragleave: () => drop.classList.remove("dragover"),
      onDrop: (e) => {
        e.preventDefault();
        drop.classList.remove("dragover");
        addFiles(e.dataTransfer?.files);
      },
    },
    el("div", { style: { fontWeight: "600", color: "var(--emerald-800)" } }, "Click or drag & drop photos here"),
    el("div", { className: "muted" }, `Auto-compressed JPEG for Android & PC sync (max ${maxPhotos})`)
  );

  renderStrip();

  return el("div", { className: "form-field full" }, el("label", { className: "form-label" }, label), input, drop, strip);
}

// ===== CHUNKED BINARY DOCUMENT UPLOAD / DOWNLOAD =====
export async function uploadChunkedFile(
  db,
  ctx,
  { file, chunkCollection, parentField, parentId, maxChunks = 20, onProgress }
) {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const b64Chunks = splitBytesIntoBase64Chunks(bytes);
  if (b64Chunks.length > maxChunks) {
    throw new Error(`File exceeds maximum chunk limit (${maxChunks} chunks / 8 MB).`);
  }
  const revisionId = randomId("", 16);
  for (let idx = 0; idx < b64Chunks.length; idx++) {
    const chunkDocId = `${parentId}_${revisionId}_${idx}`;
    await setDoc(doc(db, chunkCollection, chunkDocId), {
      workspaceId: ctx.workspaceId,
      userId: ctx.user.uid,
      [parentField]: parentId,
      fileRevisionId: revisionId,
      chunkIndex: idx,
      totalChunks: b64Chunks.length,
      dataBase64: b64Chunks[idx],
      createdAt: serverTimestamp(),
    });
    if (onProgress) onProgress(idx + 1, b64Chunks.length);
  }
  return {
    fileRevisionId: revisionId,
    chunkCount: b64Chunks.length,
    fileSizeBytes: bytes.length,
  };
}

export async function downloadChunkedFile(
  db,
  workspaceId,
  { chunkCollection, parentField, parentId, fileRevisionId, fileName, mimeType }
) {
  const q = query(
    collection(db, chunkCollection),
    where("workspaceId", "==", workspaceId),
    where(parentField, "==", parentId)
  );
  const snap = await getDocs(q);
  const chunks = snap.docs
    .map((d) => d.data())
    .filter((d) => !fileRevisionId || d.fileRevisionId === fileRevisionId)
    .sort((a, b) => (a.chunkIndex || 0) - (b.chunkIndex || 0));

  if (!chunks.length) {
    throw new Error("File chunks could not be found in cloud storage.");
  }
  const blob = reassembleBase64ChunksToBlob(
    chunks.map((c) => c.dataBase64),
    mimeType || "application/octet-stream"
  );
  triggerBlobDownload(blob, fileName || "document");
}

export async function deleteChunkedFileChunks(db, workspaceId, { chunkCollection, parentField, parentId }) {
  try {
    const q = query(
      collection(db, chunkCollection),
      where("workspaceId", "==", workspaceId),
      where(parentField, "==", parentId)
    );
    const snap = await getDocs(q);
    await Promise.allSettled(snap.docs.map((d) => deleteDoc(d.ref)));
  } catch {
    // Best-effort cleanup
  }
}
