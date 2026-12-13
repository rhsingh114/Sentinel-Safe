// Permits, TBTs, Checklists & K.Y. Hazard Assessment Sheets Module.

import { doc, setDoc, updateDoc, deleteDoc, serverTimestamp, broadcastWorkspaceNotification } from "../firebase.js";
import {
  el,
  todayIso,
  formatIsoDisplay,
  randomId,
  openModal,
  confirmDialog,
  exportToExcel,
  exportToPdf,
  showToast,
} from "../utils.js";
import { uploadEhsPhoto, openPhotoGalleryModal, buildPhotoPickerField, deleteEhsPhotoSafe } from "../media.js";

let activeTab = "permits";
let search = "";

export function renderPermitsAndKy(container, state, { db, rerender, initialTab }) {
  if (initialTab && activeTab !== initialTab && container.dataset.tabInit !== initialTab) {
    activeTab = initialTab;
    container.dataset.tabInit = initialTab;
  }

  const tabs = el(
    "div",
    { className: "tabs" },
    el("button", { className: `tab-btn${activeTab === "tbt" ? " active" : ""}`, type: "button", onClick: () => { activeTab = "tbt"; rerender(); } }, `TBT (${state.data.tbtRecords.length})`),
    el("button", { className: `tab-btn${activeTab === "permits" ? " active" : ""}`, type: "button", onClick: () => { activeTab = "permits"; rerender(); } }, `Work Permits (${state.data.permitRecords.length})`),
    el("button", { className: `tab-btn${activeTab === "checklists" ? " active" : ""}`, type: "button", onClick: () => { activeTab = "checklists"; rerender(); } }, `Checklists (${state.data.checklistRecords.length})`),
    el("button", { className: `tab-btn${activeTab === "ky" ? " active" : ""}`, type: "button", onClick: () => { activeTab = "ky"; rerender(); } }, `K.Y. Hazard Sheets (${state.data.kyRecords.length})`)
  );
  container.appendChild(tabs);

  if (activeTab === "ky") {
    renderKyTab(container, state, db, rerender);
  } else if (activeTab === "permits") {
    renderPermitRecordsTab(container, state, db, rerender);
  } else {
    renderTbtOrChecklistTab(container, state, db, activeTab === "tbt" ? "tbtRecords" : "checklistRecords", activeTab === "tbt" ? "TBT" : "Checklist", rerender);
  }
}

function canEdit(state, rec) {
  return state.isManager || state.isSuperAdmin || rec.userId === state.user.uid;
}

function renderPermitRecordsTab(container, state, db, rerender) {
  const list = [...state.data.permitRecords].sort((a, b) => (b.serialNumber || 0) - (a.serialNumber || 0));
  const filtered = list.filter((p) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return [p.customSerial, String(p.serialNumber), p.permitRequester, p.permitIssued, p.verifiedByEhs, p.location, p.date].some((v) => String(v || "").toLowerCase().includes(q));
  });

  container.appendChild(
    el(
      "div",
      { className: "toolbar" },
      el("input", { className: "input search-input", placeholder: "Search permit no., requester, issuer, location...", value: search, onInput: (e) => { search = e.target.value; rerender(); } }),
      el(
        "div",
        { className: "toolbar-group" },
        el("button", {
          className: "btn btn-outline",
          type: "button",
          onClick: () => exportToExcel(
            "WorkPermits",
            ["Permit No.", "Date", "Requester", "Issued By", "Verified By EHS", "Location", "Photos", "Logged By"],
            filtered.map((p) => [p.customSerial || p.serialNumber, p.date, p.permitRequester, p.permitIssued, p.verifiedByEhs, p.location, (p.photoIds || []).length, p.submittedByName]),
            `Sentinel_Work_Permits_${todayIso()}.xlsx`
          ),
        }, "Export Excel"),
        el("button", {
          className: "btn btn-outline",
          type: "button",
          onClick: () => exportToPdf(
            `Work Permits Register — ${state.workspace?.siteName || ""}`,
            `Exported ${todayIso()} · ${filtered.length} permits`,
            ["Permit No.", "Date", "Requester", "Issued By", "Verified EHS", "Location"],
            filtered.map((p) => [p.customSerial || p.serialNumber, formatIsoDisplay(p.date), p.permitRequester, p.permitIssued, p.verifiedByEhs, p.location]),
            `Sentinel_Work_Permits_${todayIso()}.pdf`
          ),
        }, "Export PDF"),
        el("button", { className: "btn btn-primary", type: "button", onClick: () => openPermitModal(db, state, null, (list[0]?.serialNumber || 0) + 1) }, "+ New Work Permit")
      )
    )
  );

  if (!filtered.length) {
    container.appendChild(el("div", { className: "empty-state" }, "No work permits logged yet."));
    return;
  }

  container.appendChild(
    el(
      "div",
      { className: "table-wrap" },
      el(
        "table",
        { className: "data-table" },
        el("thead", {}, el("tr", {}, el("th", {}, "Permit No."), el("th", {}, "Date"), el("th", {}, "Requester"), el("th", {}, "Issued By"), el("th", {}, "Verified by EHS"), el("th", {}, "Location"), el("th", {}, "Photos"), el("th", {}, "Actions"))),
        el(
          "tbody",
          {},
          ...filtered.map((p) => {
            const photos = p.photoIds || [];
            const editable = canEdit(state, p);
            return el(
              "tr",
              {},
              el("td", { className: "tabular", style: { fontWeight: "700" } }, p.customSerial || `#${p.serialNumber}`),
              el("td", { className: "tabular" }, formatIsoDisplay(p.date)),
              el("td", {}, p.permitRequester || "—"),
              el("td", {}, p.permitIssued || "—"),
              el("td", {}, p.verifiedByEhs || "—"),
              el("td", {}, p.location || "—"),
              el("td", {}, photos.length ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openPhotoGalleryModal(db, `Permit ${p.customSerial || p.serialNumber}`, photos) }, `View (${photos.length})`) : el("span", { className: "muted" }, "0")),
              el("td", {}, el("div", { className: "actions-cell" },
                editable ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openPermitModal(db, state, p, p.serialNumber) }, "Edit") : null,
                editable ? el("button", {
                  className: "btn btn-danger-outline btn-sm",
                  type: "button",
                  onClick: async () => {
                    const ok = await confirmDialog({ title: `Delete Permit ${p.customSerial || p.serialNumber}?`, message: "Permanently delete this work permit and its attached photos?" });
                    if (!ok) return;
                    try {
                      await Promise.all(photos.map((pid) => deleteEhsPhotoSafe(db, pid)));
                      await deleteDoc(doc(db, "permitRecords", p.id));
                      showToast("Permit deleted.");
                    } catch (err) { showToast(err.message || "Delete failed.", true); }
                  },
                }, "Delete") : null
              ))
            );
          })
        )
      )
    )
  );
}

function openPermitModal(db, state, existing, nextSerial) {
  const customIn = el("input", { className: "input", value: existing?.customSerial || "", placeholder: "e.g., 93466 or PTW-104" });
  const dateIn = el("input", { className: "input", type: "date", value: existing?.date || todayIso() });
  const reqIn = el("input", { className: "input", value: existing?.permitRequester || "", placeholder: "Permit requester name(s)" });
  const issIn = el("input", { className: "input", value: existing?.permitIssued || "", placeholder: "Permit issuer name" });
  const ehsIn = el("input", { className: "input", value: existing?.verifiedByEhs || state.displayName || "", placeholder: "Verified by EHS Officer" });
  const locIn = el("input", { className: "input", value: existing?.location || "", placeholder: "Zone / Area" });
  let photoState = { existingIds: [...(existing?.photoIds || [])], newFiles: [] };

  const body = el(
    "div",
    { className: "form-grid" },
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Permit Serial / Number"), customIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Date *"), dateIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Permit Requester *"), reqIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Permit Issued By *"), issIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Verified By EHS *"), ehsIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Location *"), locIn),
    buildPhotoPickerField(db, { label: "Permit Photos (max 10)", photoIds: photoState.existingIds, maxPhotos: 10, onChange: (s) => { photoState = s; } })
  );

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, existing ? "Save Changes" : "Save Work Permit");
  const modal = openModal({
    title: existing ? `Edit Work Permit ${existing.customSerial || existing.serialNumber}` : "New Work Permit",
    body,
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    const req = reqIn.value.trim().slice(0, 200);
    const iss = issIn.value.trim().slice(0, 200);
    const ehs = ehsIn.value.trim().slice(0, 200);
    const loc = locIn.value.trim().slice(0, 200);
    if (!req || !iss || !ehs || !loc) return showToast("Requester, Issuer, EHS Verifier, and Location are required.", true);
    saveBtn.disabled = true;
    try {
      const id = existing?.id || randomId("ptw", 14);
      const uploaded = [];
      for (const f of photoState.newFiles) {
        uploaded.push(await uploadEhsPhoto(db, state, { file: f, parentCollection: "permitRecords", parentId: id, kind: "PERMIT_PHOTO" }));
      }
      const photoIds = [...photoState.existingIds, ...uploaded].slice(0, 10);
      const payload = {
        customSerial: customIn.value.trim().slice(0, 80),
        permitRequester: req,
        permitIssued: iss,
        verifiedByEhs: ehs,
        location: loc,
        date: dateIn.value || todayIso(),
        photoIds,
        submittedByName: (state.displayName || "Team Member").slice(0, 150),
        updatedAt: serverTimestamp(),
      };
      if (existing) {
        await updateDoc(doc(db, "permitRecords", id), payload);
      } else {
        await setDoc(doc(db, "permitRecords", id), {
          workspaceId: state.workspaceId,
          userId: state.user.uid,
          serialNumber: nextSerial,
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      await broadcastWorkspaceNotification(db, state, {
        moduleKey: "PERMIT",
        actionType: existing ? "UPDATED" : "UPLOADED",
        recordId: id,
        recordTitle: `Permit ${payload.customSerial || existing?.serialNumber || nextSerial}`,
        summaryText: `${loc} · Req: ${req}`,
      });
      showToast(existing ? "Work permit updated." : "Work permit saved.");
      modal.close();
    } catch (err) {
      saveBtn.disabled = false;
      showToast(err.message || "Save failed.", true);
    }
  });
}

function renderTbtOrChecklistTab(container, state, db, colName, label, rerender) {
  const list = [...state.data[colName]].sort((a, b) => (b.serialNumber || 0) - (a.serialNumber || 0));
  const filtered = list.filter((r) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return [r.customSerial, String(r.serialNumber), r.description, r.location, r.date, r.submittedByName].some((v) => String(v || "").toLowerCase().includes(q));
  });

  container.appendChild(
    el(
      "div",
      { className: "toolbar" },
      el("input", { className: "input search-input", placeholder: `Search ${label.toLowerCase()} records...`, value: search, onInput: (e) => { search = e.target.value; rerender(); } }),
      el(
        "div",
        { className: "toolbar-group" },
        el("button", {
          className: "btn btn-outline",
          type: "button",
          onClick: () => exportToExcel(
            label,
            ["Serial", "Date", "Location", "Description", "Photos", "Logged By"],
            filtered.map((r) => [r.customSerial || r.serialNumber, r.date, r.location, r.description, (r.photoIds || []).length, r.submittedByName]),
            `Sentinel_${label}_${todayIso()}.xlsx`
          ),
        }, "Export Excel"),
        el("button", {
          className: "btn btn-outline",
          type: "button",
          onClick: () => exportToPdf(
            `${label} Register — ${state.workspace?.siteName || ""}`,
            `Exported ${todayIso()} · ${filtered.length} records`,
            ["Serial", "Date", "Location", "Description", "Logged By"],
            filtered.map((r) => [r.customSerial || r.serialNumber, formatIsoDisplay(r.date), r.location, r.description, r.submittedByName]),
            `Sentinel_${label}_${todayIso()}.pdf`
          ),
        }, "Export PDF"),
        el("button", { className: "btn btn-primary", type: "button", onClick: () => openTbtChecklistModal(db, state, colName, label, null, (list[0]?.serialNumber || 0) + 1) }, `+ New ${label}`)
      )
    )
  );

  if (!filtered.length) {
    container.appendChild(el("div", { className: "empty-state" }, `No ${label.toLowerCase()} records yet.`));
    return;
  }

  container.appendChild(
    el(
      "div",
      { className: "table-wrap" },
      el(
        "table",
        { className: "data-table" },
        el("thead", {}, el("tr", {}, el("th", {}, "Serial"), el("th", {}, "Date"), el("th", {}, "Location"), el("th", {}, "Topic / Description"), el("th", {}, "Logged By"), el("th", {}, "Photos"), el("th", {}, "Actions"))),
        el(
          "tbody",
          {},
          ...filtered.map((r) => {
            const photos = r.photoIds || [];
            const editable = canEdit(state, r);
            return el(
              "tr",
              {},
              el("td", { className: "tabular", style: { fontWeight: "700" } }, r.customSerial || `#${r.serialNumber}`),
              el("td", { className: "tabular" }, formatIsoDisplay(r.date)),
              el("td", {}, r.location || "—"),
              el("td", {}, r.description || "—"),
              el("td", {}, r.submittedByName || "—"),
              el("td", {}, photos.length ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openPhotoGalleryModal(db, `${label} ${r.customSerial || r.serialNumber}`, photos) }, `View (${photos.length})`) : el("span", { className: "muted" }, "0")),
              el("td", {}, el("div", { className: "actions-cell" },
                editable ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openTbtChecklistModal(db, state, colName, label, r, r.serialNumber) }, "Edit") : null,
                editable ? el("button", {
                  className: "btn btn-danger-outline btn-sm",
                  type: "button",
                  onClick: async () => {
                    const ok = await confirmDialog({ title: `Delete ${label} Record?`, message: "Permanently remove this record and its photos?" });
                    if (!ok) return;
                    try {
                      await Promise.all(photos.map((pid) => deleteEhsPhotoSafe(db, pid)));
                      await deleteDoc(doc(db, colName, r.id));
                      showToast(`${label} record deleted.`);
                    } catch (err) { showToast(err.message || "Delete failed.", true); }
                  },
                }, "Delete") : null
              ))
            );
          })
        )
      )
    )
  );
}

function openTbtChecklistModal(db, state, colName, label, existing, nextSerial) {
  const customIn = el("input", { className: "input", value: existing?.customSerial || "", placeholder: `Optional custom ${label} number` });
  const dateIn = el("input", { className: "input", type: "date", value: existing?.date || todayIso() });
  const locIn = el("input", { className: "input", value: existing?.location || "", placeholder: "Location / Zone" });
  const descIn = el("textarea", { className: "textarea", value: existing?.description || "", placeholder: `Enter ${label.toLowerCase()} topic, attendees, or checklist summary...` });
  let photoState = { existingIds: [...(existing?.photoIds || [])], newFiles: [] };

  const body = el(
    "div",
    { className: "form-grid" },
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Serial / Reference No."), customIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Date *"), dateIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Location *"), locIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Description *"), descIn),
    buildPhotoPickerField(db, { label: `${label} Photos (max 10)`, photoIds: photoState.existingIds, maxPhotos: 10, onChange: (s) => { photoState = s; } })
  );

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, existing ? "Save Changes" : `Save ${label}`);
  const modal = openModal({
    title: existing ? `Edit ${label} ${existing.customSerial || existing.serialNumber}` : `New ${label}`,
    body,
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    const loc = locIn.value.trim().slice(0, 200);
    const desc = descIn.value.trim().slice(0, 2000);
    if (!loc || !desc) return showToast("Location and description are required.", true);
    saveBtn.disabled = true;
    try {
      const id = existing?.id || randomId(colName === "tbtRecords" ? "tbt" : "chk", 14);
      const uploaded = [];
      for (const f of photoState.newFiles) {
        uploaded.push(await uploadEhsPhoto(db, state, { file: f, parentCollection: colName, parentId: id, kind: "PERMIT_PHOTO" }));
      }
      const photoIds = [...photoState.existingIds, ...uploaded].slice(0, 10);
      const payload = {
        customSerial: customIn.value.trim().slice(0, 80),
        date: dateIn.value || todayIso(),
        description: desc,
        location: loc,
        photoIds,
        submittedByName: (state.displayName || "Team Member").slice(0, 150),
        updatedAt: serverTimestamp(),
      };
      if (existing) {
        await updateDoc(doc(db, colName, id), payload);
      } else {
        await setDoc(doc(db, colName, id), {
          workspaceId: state.workspaceId,
          userId: state.user.uid,
          serialNumber: nextSerial,
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      showToast(existing ? `${label} updated.` : `${label} saved.`);
      modal.close();
    } catch (err) {
      saveBtn.disabled = false;
      showToast(err.message || "Save failed.", true);
    }
  });
}

function renderKyTab(container, state, db, rerender) {
  const list = [...state.data.kyRecords].sort((a, b) => (b.serialNumber || 0) - (a.serialNumber || 0));
  const filtered = list.filter((k) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return [k.customSerial, k.workActivity, k.location, k.project, k.supervisor, k.permitNo].some((v) => String(v || "").toLowerCase().includes(q));
  });

  container.appendChild(
    el(
      "div",
      { className: "toolbar" },
      el("input", { className: "input search-input", placeholder: "Search K.Y. sheets, activity, supervisor...", value: search, onInput: (e) => { search = e.target.value; rerender(); } }),
      el(
        "div",
        { className: "toolbar-group" },
        el("button", {
          className: "btn btn-outline",
          type: "button",
          onClick: () => exportToExcel(
            "KY_Sheets",
            ["Serial", "Date", "Project", "Work Activity", "Location", "Team", "Workers", "Supervisor", "Permit No."],
            filtered.map((k) => [k.customSerial || k.serialNumber, k.date, k.project, k.workActivity, k.location, k.companyTeam, k.workerCount, k.supervisor, k.permitNo]),
            `Sentinel_KY_Sheets_${todayIso()}.xlsx`
          ),
        }, "Export Excel"),
        el("button", {
          className: "btn btn-outline",
          type: "button",
          onClick: () => exportToPdf(
            `K.Y. Pre-Work Hazard Sheets — ${state.workspace?.siteName || ""}`,
            `Exported ${todayIso()} · ${filtered.length} sheets`,
            ["Serial", "Date", "Activity", "Location", "Team", "Workers", "Supervisor", "Permit"],
            filtered.map((k) => [k.customSerial || k.serialNumber, formatIsoDisplay(k.date), k.workActivity, k.location, k.companyTeam, k.workerCount, k.supervisor, k.permitNo]),
            `Sentinel_KY_Sheets_${todayIso()}.pdf`
          ),
        }, "Export PDF"),
        el("button", { className: "btn btn-primary", type: "button", onClick: () => openKyModal(db, state, null, (list[0]?.serialNumber || 0) + 1) }, "+ New K.Y. Sheet")
      )
    )
  );

  if (!filtered.length) {
    container.appendChild(el("div", { className: "empty-state" }, "No K.Y. hazard assessment sheets yet."));
    return;
  }

  container.appendChild(
    el(
      "div",
      { className: "table-wrap" },
      el(
        "table",
        { className: "data-table" },
        el("thead", {}, el("tr", {}, el("th", {}, "Serial"), el("th", {}, "Date"), el("th", {}, "Work Activity"), el("th", {}, "Location"), el("th", {}, "Team & Workers"), el("th", {}, "Supervisor / Permit"), el("th", {}, "Actions"))),
        el(
          "tbody",
          {},
          ...filtered.map((k) => {
            const editable = canEdit(state, k);
            return el(
              "tr",
              {},
              el("td", { className: "tabular", style: { fontWeight: "700" } }, k.customSerial || `#${k.serialNumber}`),
              el("td", { className: "tabular" }, formatIsoDisplay(k.date)),
              el("td", {}, el("div", { style: { fontWeight: "600" } }, k.workActivity || "—"), k.project ? el("div", { className: "muted" }, k.project) : null),
              el("td", {}, k.location || "—"),
              el("td", {}, `${k.companyTeam || "—"} (${k.workerCount || "0"} workers)`),
              el("td", {}, `${k.supervisor || "—"} · PTW: ${k.permitNo || "—"}`),
              el("td", {}, el("div", { className: "actions-cell" },
                editable ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openKyModal(db, state, k, k.serialNumber) }, "Edit") : null,
                editable ? el("button", {
                  className: "btn btn-danger-outline btn-sm",
                  type: "button",
                  onClick: async () => {
                    const ok = await confirmDialog({ title: "Delete K.Y. Sheet?", message: `Delete K.Y. Sheet for "${k.workActivity}"?` });
                    if (!ok) return;
                    try { await deleteDoc(doc(db, "kyRecords", k.id)); showToast("Deleted K.Y. sheet."); }
                    catch (err) { showToast(err.message || "Delete failed.", true); }
                  },
                }, "Delete") : null
              ))
            );
          })
        )
      )
    )
  );
}

function openKyModal(db, state, existing, nextSerial) {
  let parsedContent = { hazards: "", countermeasures: "", ppe: "", notes: "" };
  try {
    if (existing?.contentJson) {
      const obj = JSON.parse(existing.contentJson);
      parsedContent = {
        hazards: obj.hazards || obj.identifiedHazards || "",
        countermeasures: obj.countermeasures || obj.controlMeasures || "",
        ppe: obj.ppe || obj.requiredPpe || "",
        notes: obj.notes || "",
      };
    }
  } catch { /* keep default */ }

  const customIn = el("input", { className: "input", value: existing?.customSerial || "", placeholder: "KY-001" });
  const dateIn = el("input", { className: "input", type: "date", value: existing?.date || todayIso() });
  const projIn = el("input", { className: "input", value: existing?.project || state.workspace?.siteName || "" });
  const actIn = el("input", { className: "input", value: existing?.workActivity || "", placeholder: "e.g., AHU Duct Installation at Level 2" });
  const locIn = el("input", { className: "input", value: existing?.location || "", placeholder: "Zone / Floor" });
  const teamIn = el("input", { className: "input", value: existing?.companyTeam || "" });
  const workersIn = el("input", { className: "input", value: existing?.workerCount || "", placeholder: "e.g., 8" });
  const supIn = el("input", { className: "input", value: existing?.supervisor || "" });
  const permitIn = el("input", { className: "input", value: existing?.permitNo || "" });
  const hazIn = el("textarea", { className: "textarea", value: parsedContent.hazards, placeholder: "List key pre-work hazards..." });
  const ctrlIn = el("textarea", { className: "textarea", value: parsedContent.countermeasures, placeholder: "Countermeasures & team point-and-call..." });

  const body = el(
    "div",
    { className: "form-grid" },
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Serial"), customIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Date *"), dateIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Project"), projIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Permit No."), permitIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Work Activity *"), actIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Location *"), locIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Company / Team"), teamIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Worker Count"), workersIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Supervisor"), supIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Identified Hazards"), hazIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Countermeasures & PPE"), ctrlIn)
  );

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, existing ? "Save Changes" : "Save K.Y. Sheet");
  const modal = openModal({
    title: existing ? `Edit K.Y. Sheet #${existing.serialNumber}` : "New K.Y. Hazard Assessment Sheet",
    body,
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    const act = actIn.value.trim().slice(0, 300);
    const loc = locIn.value.trim().slice(0, 200);
    if (!act || !loc) return showToast("Work activity and location are required.", true);
    saveBtn.disabled = true;
    try {
      const id = existing?.id || randomId("ky", 14);
      let baseJson = {};
      try { if (existing?.contentJson) baseJson = JSON.parse(existing.contentJson); } catch { baseJson = {}; }
      const mergedJson = JSON.stringify({
        ...baseJson,
        hazards: hazIn.value.trim(),
        countermeasures: ctrlIn.value.trim(),
      }).slice(0, 60000);

      const payload = {
        customSerial: customIn.value.trim().slice(0, 80),
        date: dateIn.value || todayIso(),
        project: projIn.value.trim().slice(0, 200),
        workActivity: act,
        location: loc,
        companyTeam: teamIn.value.trim().slice(0, 200),
        workerCount: workersIn.value.trim().slice(0, 30),
        supervisor: supIn.value.trim().slice(0, 150),
        permitNo: permitIn.value.trim().slice(0, 100),
        contentJson: mergedJson,
        submittedByName: (state.displayName || "Team Member").slice(0, 150),
        updatedAt: serverTimestamp(),
      };
      if (existing) {
        await updateDoc(doc(db, "kyRecords", id), payload);
      } else {
        await setDoc(doc(db, "kyRecords", id), {
          workspaceId: state.workspaceId,
          userId: state.user.uid,
          serialNumber: nextSerial,
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      showToast(existing ? "K.Y. Sheet updated." : "K.Y. Sheet saved.");
      modal.close();
    } catch (err) {
      saveBtn.disabled = false;
      showToast(err.message || "Save failed.", true);
    }
  });
}
