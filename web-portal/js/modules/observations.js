// Observations & Good Practices Module — Full CRUD, JPEG photo upload/lightbox, Excel & PDF exports.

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

const OBS_CATEGORIES = [
  "Work at Height",
  "Electrical Safety",
  "Housekeeping",
  "PPE Compliance",
  "Scaffolding",
  "Lifting & Rigging",
  "Hot Work / Fire",
  "Chemical / Cleanroom",
  "Excavation / Civil",
  "Tools & Equipment",
  "Other",
];

let obsTab = "observations";
let searchQuery = "";
let statusFilter = "ALL";

export function renderObservations(container, state, { db, rerender }) {
  const obsList = [...state.data.observations].sort((a, b) => (b.serialNumber || 0) - (a.serialNumber || 0));
  const gpList = [...state.data.goodPractices].sort((a, b) => (b.serialNumber || 0) - (a.serialNumber || 0));

  const tabs = el(
    "div",
    { className: "tabs" },
    el("button", { className: `tab-btn${obsTab === "observations" ? " active" : ""}`, type: "button", onClick: () => { obsTab = "observations"; rerender(); } }, `Observations (${obsList.length})`),
    el("button", { className: `tab-btn${obsTab === "good_practices" ? " active" : ""}`, type: "button", onClick: () => { obsTab = "good_practices"; rerender(); } }, `Good Practices (${gpList.length})`)
  );

  container.appendChild(tabs);

  if (obsTab === "observations") {
    renderObservationsTab(container, state, db, obsList, rerender);
  } else {
    renderGoodPracticesTab(container, state, db, gpList, rerender);
  }
}

function canEditRecord(state, record) {
  return state.isManager || state.isSuperAdmin || record.userId === state.user.uid;
}

function renderObservationsTab(container, state, db, obsList, rerender) {
  const filtered = obsList.filter((o) => {
    if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        String(o.serialNumber || "").includes(q) ||
        (o.description || "").toLowerCase().includes(q) ||
        (o.areaLocation || "").toLowerCase().includes(q) ||
        (o.category || "").toLowerCase().includes(q) ||
        (o.subcontractorName || "").toLowerCase().includes(q) ||
        (o.reportedBy || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const toolbar = el(
    "div",
    { className: "toolbar" },
    el(
      "div",
      { className: "toolbar-group" },
      el("input", {
        className: "input search-input",
        placeholder: "Search observations, location, contractor...",
        value: searchQuery,
        onInput: (e) => { searchQuery = e.target.value; rerender(); },
      }),
      el(
        "select",
        {
          className: "select",
          style: { width: "auto" },
          onChange: (e) => { statusFilter = e.target.value; rerender(); },
        },
        el("option", { value: "ALL", selected: statusFilter === "ALL" }, "All Statuses"),
        el("option", { value: "OPEN", selected: statusFilter === "OPEN" }, "Open"),
        el("option", { value: "WORK_IN_PROGRESS", selected: statusFilter === "WORK_IN_PROGRESS" }, "Work In Progress"),
        el("option", { value: "CLOSED", selected: statusFilter === "CLOSED" }, "Closed")
      )
    ),
    el(
      "div",
      { className: "toolbar-group" },
      el("button", {
        className: "btn btn-outline",
        type: "button",
        onClick: () => exportToExcel(
          "Observations",
          ["Sr.", "Date", "Type", "Category", "Location", "Subcontractor", "Description", "Responsible", "Corrective Measure", "Status", "Compliance Date", "Reported By", "Remarks"],
          filtered.map((o) => [o.serialNumber, o.observationDate, o.observationType, o.category, o.areaLocation, o.subcontractorName, o.description, o.responsiblePerson, o.correctiveMeasure, o.status, o.complianceDate, o.reportedBy, o.remarks]),
          `Sentinel_Observations_${todayIso()}.xlsx`
        ),
      }, "Export Excel"),
      el("button", {
        className: "btn btn-outline",
        type: "button",
        onClick: () => exportToPdf(
          `Safety Observations Register — ${state.workspace?.siteName || ""}`,
          `Exported ${todayIso()} · ${filtered.length} records`,
          ["Sr.", "Date", "Category", "Location", "Description", "Action", "Status", "Reported By"],
          filtered.map((o) => [o.serialNumber, formatIsoDisplay(o.observationDate), o.category, o.areaLocation, o.description, o.correctiveMeasure, o.status, o.reportedBy]),
          `Sentinel_Observations_${todayIso()}.pdf`
        ),
      }, "Export PDF"),
      el("button", {
        className: "btn btn-primary",
        type: "button",
        onClick: () => openObservationModal(db, state, null, (obsList[0]?.serialNumber || 0) + 1),
      }, "+ New Observation")
    )
  );

  container.appendChild(toolbar);

  if (!filtered.length) {
    container.appendChild(el("div", { className: "empty-state" }, "No safety observations found."));
    return;
  }

  const table = el(
    "div",
    { className: "table-wrap" },
    el(
      "table",
      { className: "data-table" },
      el("thead", {}, el("tr", {},
        el("th", {}, "Sr."),
        el("th", {}, "Date"),
        el("th", {}, "Type / Category"),
        el("th", {}, "Location & Description"),
        el("th", {}, "Corrective Action"),
        el("th", {}, "Status"),
        el("th", {}, "Photos"),
        el("th", {}, "Actions")
      )),
      el(
        "tbody",
        {},
        ...filtered.map((o) => {
          const allPhotos = [...(o.openPhotoIds || []), ...(o.closingPhotoIds || [])];
          const pillClass = o.status === "CLOSED" ? "pill-green" : o.status === "WORK_IN_PROGRESS" ? "pill-amber" : "pill-red";
          const editable = canEditRecord(state, o);
          return el(
            "tr",
            {},
            el("td", { className: "tabular", style: { fontWeight: "700" } }, `#${o.serialNumber}`),
            el("td", { className: "tabular" }, formatIsoDisplay(o.observationDate)),
            el("td", {}, el("div", { style: { fontWeight: "600" } }, o.category || "—"), el("div", { className: "muted" }, o.observationType === "UNSAFE_ACT" ? "Unsafe Act" : "Unsafe Condition")),
            el("td", {}, el("div", { style: { fontWeight: "600" } }, o.areaLocation || "—"), el("div", {}, o.description || ""), el("div", { className: "muted" }, [o.subcontractorName, `By ${o.reportedBy}`].filter(Boolean).join(" · "))),
            el("td", {}, el("div", {}, o.correctiveMeasure || "—"), o.responsiblePerson ? el("div", { className: "muted" }, `Resp: ${o.responsiblePerson}`) : null),
            el("td", {}, el("span", { className: `pill ${pillClass}` }, o.status || "OPEN"), o.complianceDate ? el("div", { className: "muted tabular", style: { marginTop: "4px" } }, `Closed: ${formatIsoDisplay(o.complianceDate)}`) : null),
            el("td", {}, allPhotos.length
              ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openPhotoGalleryModal(db, `Observation #${o.serialNumber}`, allPhotos) }, `View (${allPhotos.length})`)
              : el("span", { className: "muted" }, "0")),
            el(
              "td",
              {},
              el(
                "div",
                { className: "actions-cell" },
                editable ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openObservationModal(db, state, o, o.serialNumber) }, "Edit") : null,
                editable ? el("button", {
                  className: "btn btn-danger-outline btn-sm",
                  type: "button",
                  onClick: async () => {
                    const ok = await confirmDialog({ title: `Delete Observation #${o.serialNumber}?`, message: "This permanently deletes the observation and its attached photos." });
                    if (!ok) return;
                    try {
                      await Promise.all(allPhotos.map((pid) => deleteEhsPhotoSafe(db, pid)));
                      await deleteDoc(doc(db, "observations", o.id));
                      showToast("Observation deleted.");
                    } catch (err) {
                      showToast(err.message || "Delete failed.", true);
                    }
                  },
                }, "Delete") : null
              )
            )
          );
        })
      )
    )
  );

  container.appendChild(table);
}

function openObservationModal(db, state, existing, nextSerial) {
  const isClosedLock = existing?.status === "CLOSED";
  const dateIn = el("input", { className: "input", type: "date", value: existing?.observationDate || todayIso(), disabled: isClosedLock });
  const typeIn = el("select", { className: "select", disabled: isClosedLock },
    el("option", { value: "UNSAFE_CONDITION", selected: (existing?.observationType || "UNSAFE_CONDITION") === "UNSAFE_CONDITION" }, "Unsafe Condition"),
    el("option", { value: "UNSAFE_ACT", selected: existing?.observationType === "UNSAFE_ACT" }, "Unsafe Act")
  );
  const catIn = el("select", { className: "select", disabled: isClosedLock },
    ...OBS_CATEGORIES.map((c) => el("option", { value: c, selected: (existing?.category || OBS_CATEGORIES[0]) === c }, c))
  );
  const locIn = el("input", { className: "input", value: existing?.areaLocation || "", placeholder: "Zone / Floor / Bay", disabled: isClosedLock });
  const subIn = el("input", { className: "input", value: existing?.subcontractorName || "", placeholder: "Subcontractor / Agency", disabled: isClosedLock });
  const respIn = el("input", { className: "input", value: existing?.responsiblePerson || "", placeholder: "Responsible Engineer / Foreman", disabled: isClosedLock });
  const descIn = el("textarea", { className: "textarea", value: existing?.description || "", placeholder: "Describe the observation clearly...", disabled: isClosedLock });
  const actionIn = el("textarea", { className: "textarea", value: existing?.correctiveMeasure || "", placeholder: "Immediate corrective / preventive measure...", disabled: isClosedLock });
  const statusIn = el("select", { className: "select", disabled: isClosedLock },
    el("option", { value: "OPEN", selected: (existing?.status || "OPEN") === "OPEN" }, "OPEN"),
    el("option", { value: "WORK_IN_PROGRESS", selected: existing?.status === "WORK_IN_PROGRESS" }, "WORK IN PROGRESS"),
    el("option", { value: "CLOSED", selected: existing?.status === "CLOSED" }, "CLOSED")
  );
  const compDateIn = el("input", { className: "input", type: "date", value: existing?.complianceDate || "" });
  const repIn = el("input", { className: "input", value: existing?.reportedBy || state.displayName || "", disabled: isClosedLock });
  const remarksIn = el("textarea", { className: "textarea", value: existing?.remarks || "", placeholder: "Remarks / closure notes" });

  let openPhotoState = { existingIds: [...(existing?.openPhotoIds || [])], newFiles: [] };
  let closePhotoState = { existingIds: [...(existing?.closingPhotoIds || [])], newFiles: [] };

  const body = el(
    "div",
    { className: "form-grid" },
    isClosedLock ? el("div", { className: "banner banner-amber form-field full" }, "This observation is CLOSED. You can still update closing photos, compliance date, and remarks.") : null,
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Observation Date *"), dateIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Type *"), typeIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Category *"), catIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Area / Location *"), locIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Subcontractor"), subIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Responsible Person"), respIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Observation Description *"), descIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Corrective Measure"), actionIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Status"), statusIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Compliance Date"), compDateIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Reported By *"), repIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Remarks"), remarksIn),
    !isClosedLock ? buildPhotoPickerField(db, { label: "Open / Issue Photos (max 6)", photoIds: openPhotoState.existingIds, maxPhotos: 6, onChange: (s) => { openPhotoState = s; } }) : null,
    buildPhotoPickerField(db, { label: "Closing / Compliance Photos (max 6)", photoIds: closePhotoState.existingIds, maxPhotos: 6, onChange: (s) => { closePhotoState = s; } })
  );

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, existing ? "Save Changes" : "Save Observation");
  const modal = openModal({
    title: existing ? `Edit Observation #${existing.serialNumber}` : `Log Safety Observation #${nextSerial}`,
    body,
    footerButtons: [
      el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"),
      saveBtn,
    ],
  });

  saveBtn.addEventListener("click", async () => {
    const desc = descIn.value.trim().slice(0, 2000);
    const loc = locIn.value.trim().slice(0, 200);
    const rep = repIn.value.trim().slice(0, 150) || state.displayName;
    if (!desc || !loc) return showToast("Location and description are required.", true);
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";
    try {
      const obsId = existing?.id || randomId("obs", 14);
      const uploadedOpen = [];
      for (const f of openPhotoState.newFiles) {
        uploadedOpen.push(await uploadEhsPhoto(db, state, { file: f, parentCollection: "observations", parentId: obsId, kind: "OPEN" }));
      }
      const uploadedClose = [];
      for (const f of closePhotoState.newFiles) {
        uploadedClose.push(await uploadEhsPhoto(db, state, { file: f, parentCollection: "observations", parentId: obsId, kind: "CLOSING" }));
      }
      const finalOpenIds = [...openPhotoState.existingIds, ...uploadedOpen].slice(0, 6);
      const finalCloseIds = [...closePhotoState.existingIds, ...uploadedClose].slice(0, 6);

      if (existing && isClosedLock) {
        await updateDoc(doc(db, "observations", obsId), {
          closingPhotoIds: finalCloseIds,
          complianceDate: compDateIn.value || "",
          remarks: remarksIn.value.trim().slice(0, 1500),
          updatedAt: serverTimestamp(),
        });
      } else if (existing) {
        await updateDoc(doc(db, "observations", obsId), {
          observationDate: dateIn.value || todayIso(),
          observationType: typeIn.value,
          openPhotoIds: finalOpenIds,
          description: desc,
          category: catIn.value,
          areaLocation: loc,
          subcontractorName: subIn.value.trim().slice(0, 200),
          responsiblePerson: respIn.value.trim().slice(0, 150),
          correctiveMeasure: actionIn.value.trim().slice(0, 2000),
          closingPhotoIds: finalCloseIds,
          complianceDate: statusIn.value === "CLOSED" ? (compDateIn.value || todayIso()) : (compDateIn.value || ""),
          status: statusIn.value,
          reportedBy: rep,
          remarks: remarksIn.value.trim().slice(0, 1500),
          submittedByName: (state.displayName || rep).slice(0, 150),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, "observations", obsId), {
          workspaceId: state.workspaceId,
          userId: state.user.uid,
          submittedByName: (state.displayName || rep).slice(0, 150),
          serialNumber: nextSerial,
          observationDate: dateIn.value || todayIso(),
          observationType: typeIn.value,
          openPhotoIds: finalOpenIds,
          description: desc,
          category: catIn.value,
          areaLocation: loc,
          subcontractorName: subIn.value.trim().slice(0, 200),
          responsiblePerson: respIn.value.trim().slice(0, 150),
          correctiveMeasure: actionIn.value.trim().slice(0, 2000),
          closingPhotoIds: finalCloseIds,
          complianceDate: statusIn.value === "CLOSED" ? (compDateIn.value || todayIso()) : (compDateIn.value || ""),
          status: statusIn.value,
          reportedBy: rep,
          remarks: remarksIn.value.trim().slice(0, 1500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await broadcastWorkspaceNotification(db, state, {
        moduleKey: "OBSERVATION",
        actionType: existing ? "UPDATED" : "UPLOADED",
        recordId: obsId,
        recordTitle: `Observation #${existing?.serialNumber || nextSerial}`,
        summaryText: `${loc}: ${desc.slice(0, 120)}`,
      });
      showToast(existing ? "Observation updated." : "Observation logged.");
      modal.close();
    } catch (err) {
      saveBtn.disabled = false;
      saveBtn.textContent = existing ? "Save Changes" : "Save Observation";
      showToast(err.message || "Failed to save observation.", true);
    }
  });
}

function renderGoodPracticesTab(container, state, db, gpList, rerender) {
  const filtered = gpList.filter((g) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (g.description || "").toLowerCase().includes(q) || (g.observedBy || "").toLowerCase().includes(q) || (g.remarks || "").toLowerCase().includes(q);
  });

  const toolbar = el(
    "div",
    { className: "toolbar" },
    el("input", {
      className: "input search-input",
      placeholder: "Search good practices...",
      value: searchQuery,
      onInput: (e) => { searchQuery = e.target.value; rerender(); },
    }),
    el(
      "div",
      { className: "toolbar-group" },
      el("button", {
        className: "btn btn-outline",
        type: "button",
        onClick: () => exportToExcel(
          "GoodPractices",
          ["Sr.", "Date", "Description", "Observed By", "Remarks"],
          filtered.map((g) => [g.serialNumber, g.practiceDate, g.description, g.observedBy, g.remarks]),
          `Sentinel_Good_Practices_${todayIso()}.xlsx`
        ),
      }, "Export Excel"),
      el("button", {
        className: "btn btn-outline",
        type: "button",
        onClick: () => exportToPdf(
          `Safety Good Practices — ${state.workspace?.siteName || ""}`,
          `Exported ${todayIso()} · ${filtered.length} records`,
          ["Sr.", "Date", "Description", "Observed By", "Remarks"],
          filtered.map((g) => [g.serialNumber, formatIsoDisplay(g.practiceDate), g.description, g.observedBy, g.remarks]),
          `Sentinel_Good_Practices_${todayIso()}.pdf`
        ),
      }, "Export PDF"),
      el("button", {
        className: "btn btn-primary",
        type: "button",
        onClick: () => openGoodPracticeModal(db, state, null, (gpList[0]?.serialNumber || 0) + 1),
      }, "+ Log Good Practice")
    )
  );
  container.appendChild(toolbar);

  if (!filtered.length) {
    container.appendChild(el("div", { className: "empty-state" }, "No good practices logged yet."));
    return;
  }

  container.appendChild(
    el(
      "div",
      { className: "table-wrap" },
      el(
        "table",
        { className: "data-table" },
        el("thead", {}, el("tr", {}, el("th", {}, "Sr."), el("th", {}, "Date"), el("th", {}, "Description"), el("th", {}, "Observed By"), el("th", {}, "Photos"), el("th", {}, "Actions"))),
        el(
          "tbody",
          {},
          ...filtered.map((g) => {
            const photos = g.photoIds || [];
            const editable = canEditRecord(state, g);
            return el(
              "tr",
              {},
              el("td", { className: "tabular", style: { fontWeight: "700" } }, `#${g.serialNumber}`),
              el("td", { className: "tabular" }, formatIsoDisplay(g.practiceDate)),
              el("td", {}, el("div", {}, g.description || ""), g.remarks ? el("div", { className: "muted" }, g.remarks) : null),
              el("td", {}, g.observedBy || "—"),
              el("td", {}, photos.length ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openPhotoGalleryModal(db, `Good Practice #${g.serialNumber}`, photos) }, `View (${photos.length})`) : el("span", { className: "muted" }, "0")),
              el("td", {}, el("div", { className: "actions-cell" },
                editable ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openGoodPracticeModal(db, state, g, g.serialNumber) }, "Edit") : null,
                editable ? el("button", {
                  className: "btn btn-danger-outline btn-sm",
                  type: "button",
                  onClick: async () => {
                    const ok = await confirmDialog({ title: `Delete Good Practice #${g.serialNumber}?`, message: "Delete this good practice entry permanently?" });
                    if (!ok) return;
                    try {
                      await Promise.all(photos.map((pid) => deleteEhsPhotoSafe(db, pid)));
                      await deleteDoc(doc(db, "goodPractices", g.id));
                      showToast("Deleted good practice.");
                    } catch (err) {
                      showToast(err.message || "Delete failed.", true);
                    }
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

function openGoodPracticeModal(db, state, existing, nextSerial) {
  const dateIn = el("input", { className: "input", type: "date", value: existing?.practiceDate || todayIso(), disabled: Boolean(existing) });
  const obsByIn = el("input", { className: "input", value: existing?.observedBy || state.displayName || "" });
  const descIn = el("textarea", { className: "textarea", value: existing?.description || "", placeholder: "Describe the positive safety practice observed..." });
  const remIn = el("textarea", { className: "textarea", value: existing?.remarks || "", placeholder: "Remarks / recognition" });
  let photoState = { existingIds: [...(existing?.photoIds || [])], newFiles: [] };

  const body = el(
    "div",
    { className: "form-grid" },
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Date *"), dateIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Observed By *"), obsByIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Good Practice Description *"), descIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Remarks"), remIn),
    buildPhotoPickerField(db, { label: "Photos (max 6)", photoIds: photoState.existingIds, maxPhotos: 6, onChange: (s) => { photoState = s; } })
  );

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, existing ? "Save Changes" : "Save Good Practice");
  const modal = openModal({
    title: existing ? `Edit Good Practice #${existing.serialNumber}` : `Log Good Practice #${nextSerial}`,
    body,
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    const desc = descIn.value.trim().slice(0, 2000);
    const by = obsByIn.value.trim().slice(0, 150) || state.displayName;
    if (!desc) return showToast("Description is required.", true);
    saveBtn.disabled = true;
    try {
      const id = existing?.id || randomId("gp", 14);
      const uploaded = [];
      for (const f of photoState.newFiles) {
        uploaded.push(await uploadEhsPhoto(db, state, { file: f, parentCollection: "goodPractices", parentId: id, kind: "GOOD_PRACTICE" }));
      }
      const photoIds = [...photoState.existingIds, ...uploaded].slice(0, 6);
      if (existing) {
        await updateDoc(doc(db, "goodPractices", id), {
          description: desc,
          observedBy: by,
          remarks: remIn.value.trim().slice(0, 1500),
          photoIds,
          submittedByName: (state.displayName || by).slice(0, 150),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, "goodPractices", id), {
          workspaceId: state.workspaceId,
          userId: state.user.uid,
          submittedByName: (state.displayName || by).slice(0, 150),
          serialNumber: nextSerial,
          practiceDate: dateIn.value || todayIso(),
          description: desc,
          photoIds,
          observedBy: by,
          remarks: remIn.value.trim().slice(0, 1500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      showToast(existing ? "Good practice updated." : "Good practice logged.");
      modal.close();
    } catch (err) {
      saveBtn.disabled = false;
      showToast(err.message || "Failed to save.", true);
    }
  });
}
