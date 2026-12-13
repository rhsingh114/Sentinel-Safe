// Near Miss, CAPA & First Aid (with Before/After Photos) Module.

import { doc, setDoc, updateDoc, deleteDoc, serverTimestamp } from "../firebase.js";
import {
  el,
  todayIso,
  nowTimeHm,
  formatIsoDisplay,
  randomId,
  openModal,
  confirmDialog,
  exportToExcel,
  exportToPdf,
  showToast,
} from "../utils.js";
import { uploadEhsPhoto, openPhotoGalleryModal, buildPhotoPickerField, deleteEhsPhotoSafe } from "../media.js";

let incTab = "nearmiss";
let incSearch = "";

export function renderIncidents(container, state, { db, rerender }) {
  const tabs = el(
    "div",
    { className: "tabs" },
    el("button", { className: `tab-btn${incTab === "nearmiss" ? " active" : ""}`, type: "button", onClick: () => { incTab = "nearmiss"; rerender(); } }, `Near Miss (${state.data.nearMissRecords.length})`),
    el("button", { className: `tab-btn${incTab === "capa" ? " active" : ""}`, type: "button", onClick: () => { incTab = "capa"; rerender(); } }, `CAPA Tracker (${state.data.capaRecords.length})`),
    el("button", { className: `tab-btn${incTab === "firstaid" ? " active" : ""}`, type: "button", onClick: () => { incTab = "firstaid"; rerender(); } }, `First Aid (${state.data.firstAidRecords.length})`)
  );
  container.appendChild(tabs);

  if (incTab === "nearmiss") renderNearMissTab(container, state, db, rerender);
  else if (incTab === "capa") renderCapaTab(container, state, db, rerender);
  else renderFirstAidTab(container, state, db, rerender);
}

function canEdit(state, rec) {
  return state.isManager || state.isSuperAdmin || rec.userId === state.user.uid;
}

function sevPill(sev) {
  const cls = sev === "critical" || sev === "high" ? "pill-red" : sev === "medium" ? "pill-amber" : "pill-green";
  return el("span", { className: `pill ${cls}` }, String(sev || "medium").toUpperCase());
}

function statusPill(st) {
  const cls = st === "closed" ? "pill-green" : st === "in_progress" ? "pill-amber" : "pill-red";
  return el("span", { className: `pill ${cls}` }, String(st || "open").replace("_", " ").toUpperCase());
}

function renderNearMissTab(container, state, db, rerender) {
  const list = [...state.data.nearMissRecords].sort((a, b) => (b.serialNumber || 0) - (a.serialNumber || 0));
  const filtered = list.filter((r) => !incSearch.trim() || [r.title, r.location, r.description, r.department, r.reportedBy].some((v) => String(v || "").toLowerCase().includes(incSearch.trim().toLowerCase())));

  container.appendChild(
    el(
      "div",
      { className: "toolbar" },
      el("input", { className: "input search-input", placeholder: "Search near miss reports...", value: incSearch, onInput: (e) => { incSearch = e.target.value; rerender(); } }),
      el("div", { className: "toolbar-group" },
        el("button", { className: "btn btn-outline", type: "button", onClick: () => exportToExcel("NearMiss", ["Serial", "Date", "Time", "Title", "Location", "Department", "Severity", "Status", "Reported By", "Description"], filtered.map((r) => [r.customSerial || r.serialNumber, r.date, r.time, r.title, r.location, r.department, r.severity, r.status, r.reportedBy, r.description]), `Sentinel_NearMiss_${todayIso()}.xlsx`) }, "Export Excel"),
        el("button", { className: "btn btn-outline", type: "button", onClick: () => exportToPdf(`Near Miss Register — ${state.workspace?.siteName || ""}`, `Exported ${todayIso()}`, ["Serial", "Date", "Title", "Location", "Severity", "Status", "Reported By"], filtered.map((r) => [r.customSerial || r.serialNumber, formatIsoDisplay(r.date), r.title, r.location, r.severity, r.status, r.reportedBy]), `Sentinel_NearMiss_${todayIso()}.pdf`) }, "Export PDF"),
        el("button", { className: "btn btn-primary", type: "button", onClick: () => openNearMissModal(db, state, null, (list[0]?.serialNumber || 0) + 1) }, "+ Report Near Miss")
      )
    )
  );

  if (!filtered.length) return container.appendChild(el("div", { className: "empty-state" }, "No Near Miss records yet."));

  container.appendChild(
    el("div", { className: "table-wrap" },
      el("table", { className: "data-table" },
        el("thead", {}, el("tr", {}, el("th", {}, "Serial"), el("th", {}, "Date/Time"), el("th", {}, "Title & Description"), el("th", {}, "Location"), el("th", {}, "Severity"), el("th", {}, "Status"), el("th", {}, "Actions"))),
        el("tbody", {}, ...filtered.map((r) => {
          const editable = canEdit(state, r);
          return el("tr", {},
            el("td", { className: "tabular", style: { fontWeight: "700" } }, r.customSerial || `#${r.serialNumber}`),
            el("td", { className: "tabular" }, `${formatIsoDisplay(r.date)} ${r.time || ""}`),
            el("td", {}, el("div", { style: { fontWeight: "600" } }, r.title), el("div", {}, r.description), el("div", { className: "muted" }, `By ${r.reportedBy || r.submittedByName}`)),
            el("td", {}, r.location || "—"),
            el("td", {}, sevPill(r.severity)),
            el("td", {}, statusPill(r.status)),
            el("td", {}, el("div", { className: "actions-cell" },
              editable ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openNearMissModal(db, state, r, r.serialNumber) }, "Edit") : null,
              editable ? el("button", {
                className: "btn btn-danger-outline btn-sm", type: "button", onClick: async () => {
                  if (!(await confirmDialog({ title: "Delete Near Miss?", message: `Delete "${r.title}"?` }))) return;
                  try { await deleteDoc(doc(db, "nearMissRecords", r.id)); showToast("Deleted Near Miss."); }
                  catch (err) { showToast(err.message || "Delete failed.", true); }
                },
              }, "Delete") : null
            ))
          );
        }))
      )
    )
  );
}

function openNearMissModal(db, state, existing, nextSerial) {
  const dateIn = el("input", { className: "input", type: "date", value: existing?.date || todayIso() });
  const timeIn = el("input", { className: "input", value: existing?.time || nowTimeHm() });
  const titleIn = el("input", { className: "input", value: existing?.title || "", placeholder: "Short incident title" });
  const locIn = el("input", { className: "input", value: existing?.location || "", placeholder: "Location / Zone" });
  const deptIn = el("input", { className: "input", value: existing?.department || "" });
  const repIn = el("input", { className: "input", value: existing?.reportedBy || state.displayName || "" });
  const sevIn = el("select", { className: "select" }, ...["low", "medium", "high", "critical"].map((s) => el("option", { value: s, selected: (existing?.severity || "medium") === s }, s.toUpperCase())));
  const stIn = el("select", { className: "select" }, ...["open", "in_progress", "closed"].map((s) => el("option", { value: s, selected: (existing?.status || "open") === s }, s.replace("_", " ").toUpperCase())));
  const descIn = el("textarea", { className: "textarea", value: existing?.description || "", placeholder: "Describe what happened and immediate actions..." });

  const body = el("div", { className: "form-grid" },
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Date *"), dateIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Time"), timeIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Title *"), titleIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Location *"), locIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Department"), deptIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Severity"), sevIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Status"), stIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Reported By"), repIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Description *"), descIn)
  );

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, existing ? "Save Changes" : "Save Near Miss");
  const modal = openModal({
    title: existing ? `Edit Near Miss #${existing.serialNumber}` : "Report Near Miss",
    body,
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    const title = titleIn.value.trim().slice(0, 300);
    const loc = locIn.value.trim().slice(0, 200);
    const desc = descIn.value.trim().slice(0, 4000);
    if (!title || !loc || !desc) return showToast("Title, location, and description are required.", true);
    saveBtn.disabled = true;
    try {
      const id = existing?.id || randomId("nm", 14);
      const payload = {
        customSerial: existing?.customSerial || "",
        date: dateIn.value || todayIso(),
        time: timeIn.value.trim().slice(0, 40),
        title,
        location: loc,
        department: deptIn.value.trim().slice(0, 150),
        reportedBy: repIn.value.trim().slice(0, 150),
        severity: sevIn.value,
        status: stIn.value,
        description: desc,
        detailsJson: existing?.detailsJson || "{}",
        submittedByName: (state.displayName || "Team Member").slice(0, 150),
        updatedAt: serverTimestamp(),
      };
      if (existing) await updateDoc(doc(db, "nearMissRecords", id), payload);
      else await setDoc(doc(db, "nearMissRecords", id), { workspaceId: state.workspaceId, userId: state.user.uid, serialNumber: nextSerial, ...payload, createdAt: serverTimestamp() });
      showToast("Near Miss saved.");
      modal.close();
    } catch (err) {
      saveBtn.disabled = false;
      showToast(err.message || "Save failed.", true);
    }
  });
}

function renderCapaTab(container, state, db, rerender) {
  const list = [...state.data.capaRecords].sort((a, b) => (b.serialNumber || 0) - (a.serialNumber || 0));
  const filtered = list.filter((r) => !incSearch.trim() || [r.title, r.location, r.problemStatement].some((v) => String(v || "").toLowerCase().includes(incSearch.trim().toLowerCase())));

  container.appendChild(
    el("div", { className: "toolbar" },
      el("input", { className: "input search-input", placeholder: "Search CAPA actions...", value: incSearch, onInput: (e) => { incSearch = e.target.value; rerender(); } }),
      el("div", { className: "toolbar-group" },
        el("button", { className: "btn btn-outline", type: "button", onClick: () => exportToExcel("CAPA", ["Serial", "Date Raised", "Title", "Location", "Severity", "Status", "Problem Statement"], filtered.map((r) => [r.customSerial || r.serialNumber, r.dateRaised, r.title, r.location, r.severity, r.status, r.problemStatement]), `Sentinel_CAPA_${todayIso()}.xlsx`) }, "Export Excel"),
        el("button", { className: "btn btn-outline", type: "button", onClick: () => exportToPdf(`CAPA Register — ${state.workspace?.siteName || ""}`, `Exported ${todayIso()}`, ["Serial", "Date", "Title", "Location", "Severity", "Status"], filtered.map((r) => [r.customSerial || r.serialNumber, formatIsoDisplay(r.dateRaised), r.title, r.location, r.severity, r.status]), `Sentinel_CAPA_${todayIso()}.pdf`) }, "Export PDF"),
        el("button", { className: "btn btn-primary", type: "button", onClick: () => openCapaModal(db, state, null, (list[0]?.serialNumber || 0) + 1) }, "+ New CAPA")
      )
    )
  );

  if (!filtered.length) return container.appendChild(el("div", { className: "empty-state" }, "No CAPA records yet."));

  container.appendChild(
    el("div", { className: "table-wrap" },
      el("table", { className: "data-table" },
        el("thead", {}, el("tr", {}, el("th", {}, "Serial"), el("th", {}, "Date Raised"), el("th", {}, "Title & Problem"), el("th", {}, "Location"), el("th", {}, "Severity"), el("th", {}, "Status"), el("th", {}, "Actions"))),
        el("tbody", {}, ...filtered.map((r) => {
          const editable = canEdit(state, r);
          return el("tr", {},
            el("td", { className: "tabular", style: { fontWeight: "700" } }, r.customSerial || `#${r.serialNumber}`),
            el("td", { className: "tabular" }, formatIsoDisplay(r.dateRaised)),
            el("td", {}, el("div", { style: { fontWeight: "600" } }, r.title), el("div", {}, r.problemStatement)),
            el("td", {}, r.location || "—"),
            el("td", {}, sevPill(r.severity)),
            el("td", {}, statusPill(r.status)),
            el("td", {}, el("div", { className: "actions-cell" },
              editable ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openCapaModal(db, state, r, r.serialNumber) }, "Edit") : null,
              editable ? el("button", {
                className: "btn btn-danger-outline btn-sm", type: "button", onClick: async () => {
                  if (!(await confirmDialog({ title: "Delete CAPA?", message: `Delete "${r.title}"?` }))) return;
                  try { await deleteDoc(doc(db, "capaRecords", r.id)); showToast("CAPA deleted."); }
                  catch (err) { showToast(err.message || "Delete failed.", true); }
                },
              }, "Delete") : null
            ))
          );
        }))
      )
    )
  );
}

function openCapaModal(db, state, existing, nextSerial) {
  let details = { rootCause: "", correctiveAction: "", preventiveAction: "", owner: "", targetDate: "" };
  try { if (existing?.detailsJson) details = { ...details, ...JSON.parse(existing.detailsJson) }; } catch { /* ignore */ }

  const dateIn = el("input", { className: "input", type: "date", value: existing?.dateRaised || todayIso() });
  const titleIn = el("input", { className: "input", value: existing?.title || "" });
  const locIn = el("input", { className: "input", value: existing?.location || "" });
  const sevIn = el("select", { className: "select" }, ...["low", "medium", "high", "critical"].map((s) => el("option", { value: s, selected: (existing?.severity || "medium") === s }, s.toUpperCase())));
  const stIn = el("select", { className: "select" }, ...["open", "in_progress", "closed"].map((s) => el("option", { value: s, selected: (existing?.status || "open") === s }, s.replace("_", " ").toUpperCase())));
  const probIn = el("textarea", { className: "textarea", value: existing?.problemStatement || "" });
  const rootIn = el("textarea", { className: "textarea", value: details.rootCause || "", placeholder: "Root cause analysis (5-Why)" });
  const caIn = el("textarea", { className: "textarea", value: details.correctiveAction || "", placeholder: "Corrective & preventive action plan" });

  const body = el("div", { className: "form-grid" },
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Date Raised *"), dateIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Location *"), locIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "CAPA Title *"), titleIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Severity"), sevIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Status"), stIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Problem Statement *"), probIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Root Cause"), rootIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Corrective / Preventive Action"), caIn)
  );

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, existing ? "Save Changes" : "Save CAPA");
  const modal = openModal({
    title: existing ? `Edit CAPA #${existing.serialNumber}` : "New CAPA Action",
    body,
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    const title = titleIn.value.trim().slice(0, 300);
    const loc = locIn.value.trim().slice(0, 200);
    const prob = probIn.value.trim().slice(0, 4000);
    if (!title || !loc || !prob) return showToast("Title, location, and problem statement are required.", true);
    saveBtn.disabled = true;
    try {
      const id = existing?.id || randomId("capa", 14);
      const mergedDetails = JSON.stringify({ ...details, rootCause: rootIn.value.trim(), correctiveAction: caIn.value.trim() }).slice(0, 60000);
      const payload = {
        customSerial: existing?.customSerial || "",
        linkedSourceType: existing?.linkedSourceType || "",
        linkedSourceId: existing?.linkedSourceId || "",
        linkedSourceSerial: existing?.linkedSourceSerial || "",
        title,
        dateRaised: dateIn.value || todayIso(),
        location: loc,
        severity: sevIn.value,
        status: stIn.value,
        problemStatement: prob,
        detailsJson: mergedDetails,
        submittedByName: (state.displayName || "Team Member").slice(0, 150),
        updatedAt: serverTimestamp(),
      };
      if (existing) await updateDoc(doc(db, "capaRecords", id), payload);
      else await setDoc(doc(db, "capaRecords", id), { workspaceId: state.workspaceId, userId: state.user.uid, serialNumber: nextSerial, ...payload, createdAt: serverTimestamp() });
      showToast("CAPA saved.");
      modal.close();
    } catch (err) {
      saveBtn.disabled = false;
      showToast(err.message || "Save failed.", true);
    }
  });
}

function renderFirstAidTab(container, state, db, rerender) {
  const list = [...state.data.firstAidRecords].sort((a, b) => (b.serialNumber || 0) - (a.serialNumber || 0));
  const filtered = list.filter((r) => !incSearch.trim() || [r.injuredPersonName, r.injuryType, r.location, r.treatmentGiven, r.companyTeam].some((v) => String(v || "").toLowerCase().includes(incSearch.trim().toLowerCase())));

  container.appendChild(
    el("div", { className: "toolbar" },
      el("input", { className: "input search-input", placeholder: "Search first aid cases...", value: incSearch, onInput: (e) => { incSearch = e.target.value; rerender(); } }),
      el("div", { className: "toolbar-group" },
        el("button", { className: "btn btn-outline", type: "button", onClick: () => exportToExcel("FirstAid", ["Serial", "Date", "Time", "Injured Person", "Company", "Location", "Injury Type", "Body Part", "Treatment", "First Aider", "Outcome", "RTW Status"], filtered.map((r) => [r.customSerial || r.serialNumber, r.date, r.time, r.injuredPersonName, r.companyTeam, r.location, r.injuryType, r.bodyPart, r.treatmentGiven, r.firstAiderName, r.referralOutcome, r.returnToWorkStatus]), `Sentinel_FirstAid_${todayIso()}.xlsx`) }, "Export Excel"),
        el("button", { className: "btn btn-outline", type: "button", onClick: () => exportToPdf(`First Aid Register — ${state.workspace?.siteName || ""}`, `Exported ${todayIso()}`, ["Serial", "Date", "Person", "Injury", "Treatment", "Outcome"], filtered.map((r) => [r.customSerial || r.serialNumber, formatIsoDisplay(r.date), r.injuredPersonName, r.injuryType, r.treatmentGiven, r.referralOutcome]), `Sentinel_FirstAid_${todayIso()}.pdf`) }, "Export PDF"),
        el("button", { className: "btn btn-primary", type: "button", onClick: () => openFirstAidModal(db, state, null, (list[0]?.serialNumber || 0) + 1) }, "+ Log First Aid")
      )
    )
  );

  if (!filtered.length) return container.appendChild(el("div", { className: "empty-state" }, "No First Aid records yet."));

  container.appendChild(
    el("div", { className: "table-wrap" },
      el("table", { className: "data-table" },
        el("thead", {}, el("tr", {}, el("th", {}, "Serial"), el("th", {}, "Date"), el("th", {}, "Injured Person"), el("th", {}, "Injury & Treatment"), el("th", {}, "Outcome"), el("th", {}, "Photos"), el("th", {}, "Actions"))),
        el("tbody", {}, ...filtered.map((r) => {
          const allPhotos = [...(r.beforePhotoIds || []), ...(r.afterPhotoIds || [])];
          const editable = canEdit(state, r);
          return el("tr", {},
            el("td", { className: "tabular", style: { fontWeight: "700" } }, r.customSerial || `#${r.serialNumber}`),
            el("td", { className: "tabular" }, `${formatIsoDisplay(r.date)} ${r.time || ""}`),
            el("td", {}, el("div", { style: { fontWeight: "600" } }, r.injuredPersonName), el("div", { className: "muted" }, [r.companyTeam, r.location].filter(Boolean).join(" · "))),
            el("td", {}, el("div", { style: { fontWeight: "600" } }, `${r.injuryType}${r.bodyPart ? ` (${r.bodyPart})` : ""}`), el("div", {}, r.treatmentGiven)),
            el("td", {}, el("span", { className: `pill ${r.referralOutcome === "hospital" ? "pill-red" : r.referralOutcome === "clinic" ? "pill-amber" : "pill-green"}` }, String(r.referralOutcome || "on_site").replace("_", " ").toUpperCase())),
            el("td", {}, allPhotos.length ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openPhotoGalleryModal(db, `First Aid #${r.serialNumber}`, allPhotos) }, `View (${allPhotos.length})`) : el("span", { className: "muted" }, "0")),
            el("td", {}, el("div", { className: "actions-cell" },
              editable ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openFirstAidModal(db, state, r, r.serialNumber) }, "Edit") : null,
              editable ? el("button", {
                className: "btn btn-danger-outline btn-sm", type: "button", onClick: async () => {
                  if (!(await confirmDialog({ title: "Delete First Aid Record?", message: `Delete case for ${r.injuredPersonName}?` }))) return;
                  try {
                    await Promise.all(allPhotos.map((pid) => deleteEhsPhotoSafe(db, pid)));
                    await deleteDoc(doc(db, "firstAidRecords", r.id));
                    showToast("First Aid record deleted.");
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

function openFirstAidModal(db, state, existing, nextSerial) {
  const dateIn = el("input", { className: "input", type: "date", value: existing?.date || todayIso() });
  const timeIn = el("input", { className: "input", value: existing?.time || nowTimeHm() });
  const locIn = el("input", { className: "input", value: existing?.location || "" });
  const personIn = el("input", { className: "input", value: existing?.injuredPersonName || "" });
  const compIn = el("input", { className: "input", value: existing?.companyTeam || "" });
  const roleIn = el("input", { className: "input", value: existing?.workerRole || "" });
  const injuryIn = el("input", { className: "input", value: existing?.injuryType || "", placeholder: "e.g., Minor Cut / Abrasion" });
  const bodyPartIn = el("input", { className: "input", value: existing?.bodyPart || "" });
  const descIn = el("textarea", { className: "textarea", value: existing?.incidentDescription || "" });
  const treatIn = el("textarea", { className: "textarea", value: existing?.treatmentGiven || "" });
  const faIn = el("input", { className: "input", value: existing?.firstAiderName || state.displayName || "" });
  const outIn = el("select", { className: "select" },
    el("option", { value: "on_site", selected: (existing?.referralOutcome || "on_site") === "on_site" }, "On-Site Treated"),
    el("option", { value: "clinic", selected: existing?.referralOutcome === "clinic" }, "Referred to Clinic"),
    el("option", { value: "hospital", selected: existing?.referralOutcome === "hospital" }, "Referred to Hospital")
  );
  const rtwIn = el("input", { className: "input", value: existing?.returnToWorkStatus || "Returned to duty" });
  const followIn = el("textarea", { className: "textarea", value: existing?.followUpNotes || "" });
  let beforeState = { existingIds: [...(existing?.beforePhotoIds || [])], newFiles: [] };
  let afterState = { existingIds: [...(existing?.afterPhotoIds || [])], newFiles: [] };

  const body = el("div", { className: "form-grid" },
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Date *"), dateIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Time"), timeIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Injured Person Name *"), personIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Location *"), locIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Company / Contractor"), compIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Worker Trade / Role"), roleIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Injury Type *"), injuryIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Body Part"), bodyPartIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Incident Description"), descIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Treatment Given *"), treatIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "First Aider Name"), faIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Referral Outcome"), outIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Return to Work Status"), rtwIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Follow-Up Notes"), followIn),
    buildPhotoPickerField(db, { label: "Before Treatment Photos (max 4)", photoIds: beforeState.existingIds, maxPhotos: 4, onChange: (s) => { beforeState = s; } }),
    buildPhotoPickerField(db, { label: "After Treatment Photos (max 4)", photoIds: afterState.existingIds, maxPhotos: 4, onChange: (s) => { afterState = s; } })
  );

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, existing ? "Save Changes" : "Save First Aid Record");
  const modal = openModal({
    title: existing ? `Edit First Aid #${existing.serialNumber}` : "Log First Aid Case",
    body,
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    const loc = locIn.value.trim().slice(0, 200);
    const person = personIn.value.trim().slice(0, 150);
    const injury = injuryIn.value.trim().slice(0, 150);
    const treat = treatIn.value.trim().slice(0, 3000);
    if (!loc || !person || !injury || !treat) return showToast("Person, location, injury type, and treatment are required.", true);
    saveBtn.disabled = true;
    try {
      const id = existing?.id || randomId("fa", 14);
      const upBefore = [];
      for (const f of beforeState.newFiles) upBefore.push(await uploadEhsPhoto(db, state, { file: f, parentCollection: "firstAidRecords", parentId: id, kind: "FIRST_AID_BEFORE" }));
      const upAfter = [];
      for (const f of afterState.newFiles) upAfter.push(await uploadEhsPhoto(db, state, { file: f, parentCollection: "firstAidRecords", parentId: id, kind: "FIRST_AID_AFTER" }));
      const payload = {
        customSerial: existing?.customSerial || "",
        date: dateIn.value || todayIso(),
        time: timeIn.value.trim().slice(0, 40),
        location: loc,
        injuredPersonName: person,
        companyTeam: compIn.value.trim().slice(0, 150),
        workerRole: roleIn.value.trim().slice(0, 150),
        injuryType: injury,
        bodyPart: bodyPartIn.value.trim().slice(0, 150),
        incidentDescription: descIn.value.trim().slice(0, 3000),
        treatmentGiven: treat,
        firstAiderName: faIn.value.trim().slice(0, 150),
        referralOutcome: outIn.value,
        returnToWorkStatus: rtwIn.value.trim().slice(0, 150),
        followUpNotes: followIn.value.trim().slice(0, 2000),
        beforePhotoIds: [...beforeState.existingIds, ...upBefore].slice(0, 4),
        afterPhotoIds: [...afterState.existingIds, ...upAfter].slice(0, 4),
        submittedByName: (state.displayName || "Team Member").slice(0, 150),
        updatedAt: serverTimestamp(),
      };
      if (existing) await updateDoc(doc(db, "firstAidRecords", id), payload);
      else await setDoc(doc(db, "firstAidRecords", id), { workspaceId: state.workspaceId, userId: state.user.uid, serialNumber: nextSerial, ...payload, createdAt: serverTimestamp() });
      showToast("First Aid record saved.");
      modal.close();
    } catch (err) {
      saveBtn.disabled = false;
      showToast(err.message || "Save failed.", true);
    }
  });
}
