// Daily Manpower & Daily Work Permits Summary Module.
// Strictly Super-Admin-only Create/Edit/Delete (enforced by UI + firestore.rules).
// All approved teammates can View and Download Excel/PDF reports.

import { doc, setDoc, updateDoc, deleteDoc, serverTimestamp } from "../firebase.js";
import {
  el,
  todayIso,
  formatIsoDisplay,
  formatNumber,
  tsToMillis,
  openModal,
  confirmDialog,
  exportToExcel,
  exportToPdf,
  showToast,
} from "../utils.js";

let activeTab = "manpower";

function parseCustomConfig(raw) {
  const def = {
    hotWorkLabel: "Hot Work",
    generalColdLabel: "Gen/Cold",
    liftingLabel: "Lifting",
    heightLabel: "Height",
    otherLabel: "Other",
    extraCategories: [],
  };
  if (!raw) return def;
  try {
    const root = JSON.parse(raw);
    const labels = root.labels || {};
    const extras = Array.isArray(root.extras)
      ? root.extras
          .filter((x) => x && String(x.name || "").trim())
          .map((x, idx) => ({
            id: String(x.id || `custom_${idx}`),
            name: String(x.name).trim().slice(0, 40),
            dayCount: Math.max(0, parseInt(x.day, 10) || 0),
            nightCount: Math.max(0, parseInt(x.night, 10) || 0),
          }))
      : [];
    return {
      hotWorkLabel: String(labels.hotWork || "").trim() || "Hot Work",
      generalColdLabel: String(labels.generalCold || "").trim() || "Gen/Cold",
      liftingLabel: String(labels.lifting || "").trim() || "Lifting",
      heightLabel: String(labels.height || "").trim() || "Height",
      otherLabel: String(labels.other || "").trim() || "Other",
      extraCategories: extras,
    };
  } catch {
    return def;
  }
}

function encodeCustomConfig(cfg) {
  const hasCustom =
    cfg.hotWorkLabel !== "Hot Work" ||
    cfg.generalColdLabel !== "Gen/Cold" ||
    cfg.liftingLabel !== "Lifting" ||
    cfg.heightLabel !== "Height" ||
    cfg.otherLabel !== "Other" ||
    (cfg.extraCategories && cfg.extraCategories.length > 0);
  if (!hasCustom) return "";
  return JSON.stringify({
    labels: {
      hotWork: (cfg.hotWorkLabel || "Hot Work").trim().slice(0, 32),
      generalCold: (cfg.generalColdLabel || "Gen/Cold").trim().slice(0, 32),
      lifting: (cfg.liftingLabel || "Lifting").trim().slice(0, 32),
      height: (cfg.heightLabel || "Height").trim().slice(0, 32),
      other: (cfg.otherLabel || "Other").trim().slice(0, 32),
    },
    extras: (cfg.extraCategories || [])
      .filter((c) => c.name && c.name.trim())
      .slice(0, 20)
      .map((c, idx) => ({
        id: String(c.id || `custom_${idx}`).slice(0, 40),
        name: c.name.trim().slice(0, 40),
        day: Math.max(0, parseInt(c.dayCount, 10) || 0),
        night: Math.max(0, parseInt(c.nightCount, 10) || 0),
      })),
  });
}

function wireEnterAutoShift(inputs) {
  inputs.forEach((inp, idx) => {
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const next = inputs[idx + 1];
        if (next) {
          next.focus();
          if (typeof next.select === "function") next.select();
        }
      }
    });
    if (inp.type === "number") {
      inp.addEventListener("focus", () => {
        if (inp.value === "0") inp.select();
      });
    }
  });
}

export function renderDailyOps(container, state, { db, rerender }) {
  const canWrite = Boolean(state.isSuperAdmin);

  if (!canWrite) {
    container.appendChild(
      el(
        "div",
        { className: "banner banner-info" },
        el("span", {}, "View & Export Only · Daily Manpower and Daily Work Permit Summary logs can only be added or updated by the Super Admin.")
      )
    );
  }

  const tabs = el(
    "div",
    { className: "tabs" },
    el("button", { className: `tab-btn${activeTab === "manpower" ? " active" : ""}`, type: "button", onClick: () => { activeTab = "manpower"; rerender(); } }, `Daily Manpower (${state.data.dailyManpowerLogs.length})`),
    el("button", { className: `tab-btn${activeTab === "permits" ? " active" : ""}`, type: "button", onClick: () => { activeTab = "permits"; rerender(); } }, `Daily Work Permits (${state.data.dailyPermitLogs.length})`)
  );
  container.appendChild(tabs);

  if (activeTab === "manpower") {
    renderManpowerTab(container, state, db, canWrite);
  } else {
    renderDailyPermitsTab(container, state, db, canWrite);
  }
}

function renderManpowerTab(container, state, db, canWrite) {
  const ws = state.workspace || {};
  const sorted = [...state.data.dailyManpowerLogs].sort((a, b) => String(a.dateIso || "").localeCompare(String(b.dateIso || "")));
  let cumManDays = Math.max(0, parseInt(ws.openingManDays, 10) || 0);
  let cumManHours = Math.max(0, Number(ws.openingManHours) || 0);
  let cumWorkingDays = Math.max(0, parseInt(ws.openingWorkingDays, 10) || 0);

  const rows = sorted.map((log) => {
    cumManDays += Number(log.manDaysPerDay) || 0;
    cumManHours += Number(log.totalManHoursPerDay) || 0;
    cumWorkingDays += 1;
    return { log, cumManDays, cumManHours, cumWorkingDays };
  });
  const displayRows = [...rows].reverse();

  const summary = el(
    "div",
    { className: "kpi-grid" },
    el("div", { className: "kpi-card" }, el("div", { className: "kpi-label" }, "Cumulative Safe Man-Hours"), el("div", { className: "kpi-value tabular" }, formatNumber(cumManHours)), el("div", { className: "kpi-sub" }, `Opening: ${formatNumber(ws.openingManHours || 0)}`)),
    el("div", { className: "kpi-card" }, el("div", { className: "kpi-label" }, "Cumulative Man-Days"), el("div", { className: "kpi-value tabular" }, formatNumber(cumManDays)), el("div", { className: "kpi-sub" }, `Opening: ${formatNumber(ws.openingManDays || 0)}`)),
    el("div", { className: "kpi-card" }, el("div", { className: "kpi-label" }, "Working Days Logged"), el("div", { className: "kpi-value tabular" }, formatNumber(cumWorkingDays)), el("div", { className: "kpi-sub" }, `${sorted.length} daily sheets`))
  );

  const toolbar = el(
    "div",
    { className: "toolbar" },
    el("div", { className: "muted" }, "Press Enter while typing numbers to auto-shift across fields."),
    el(
      "div",
      { className: "toolbar-group" },
      el("button", {
        className: "btn btn-outline",
        type: "button",
        onClick: () => exportToExcel(
          "DailyManpower",
          ["Date", "Day Staff", "Day Workers", "Day Hrs", "Day Man-Hrs", "Night Staff", "Night Workers", "Night Hrs", "Night Man-Hrs", "Man-Days", "Total Man-Hrs", "Cum. Man-Days", "Cum. Man-Hrs", "Remarks"],
          rows.map((r) => [r.log.dateIso, r.log.dayStaff, r.log.dayWorkers, r.log.dayWorkingHours, r.log.dayManHours, r.log.nightStaff, r.log.nightWorkers, r.log.nightWorkingHours, r.log.nightManHours, r.log.manDaysPerDay, r.log.totalManHoursPerDay, r.cumManDays, r.cumManHours, r.log.remarks]),
          `Sentinel_Daily_Manpower_${todayIso()}.xlsx`
        ),
      }, "Export Excel"),
      el("button", {
        className: "btn btn-outline",
        type: "button",
        onClick: () => exportToPdf(
          `Daily Manpower & Safe Man-Hours — ${ws.siteName || ""}`,
          `Cumulative Safe Man-Hours: ${formatNumber(cumManHours)} · Exported ${todayIso()}`,
          ["Date", "Day S/W", "Day MH", "Night S/W", "Night MH", "Man-Days", "Daily MH", "Cum. MH"],
          rows.map((r) => [formatIsoDisplay(r.log.dateIso), `${r.log.dayStaff}/${r.log.dayWorkers}`, formatNumber(r.log.dayManHours), `${r.log.nightStaff}/${r.log.nightWorkers}`, formatNumber(r.log.nightManHours), r.log.manDaysPerDay, formatNumber(r.log.totalManHoursPerDay), formatNumber(r.cumManHours)]),
          `Sentinel_Daily_Manpower_${todayIso()}.pdf`
        ),
      }, "Export PDF"),
      canWrite ? el("button", { className: "btn btn-primary", type: "button", onClick: () => openManpowerModal(db, state, null) }, "+ Log Daily Manpower") : null
    )
  );

  container.append(summary, toolbar);

  if (!displayRows.length) {
    container.appendChild(el("div", { className: "empty-state" }, "No Daily Manpower entries logged yet."));
    return;
  }

  container.appendChild(
    el(
      "div",
      { className: "table-wrap" },
      el(
        "table",
        { className: "data-table" },
        el("thead", {}, el("tr", {},
          el("th", {}, "Date"),
          el("th", {}, "Day (Staff / Workers / Hrs)"),
          el("th", {}, "Night (Staff / Workers / Hrs)"),
          el("th", {}, "Daily Man-Days"),
          el("th", {}, "Daily Man-Hours"),
          el("th", {}, "Cum. Man-Hours"),
          el("th", {}, "Remarks"),
          canWrite ? el("th", {}, "Actions") : null
        )),
        el(
          "tbody",
          {},
          ...displayRows.map(({ log, cumManHours: cMH }) =>
            el(
              "tr",
              {},
              el("td", { className: "tabular", style: { fontWeight: "700" } }, formatIsoDisplay(log.dateIso)),
              el("td", { className: "tabular" }, `${log.dayStaff} / ${log.dayWorkers} · ${log.dayWorkingHours}h (${formatNumber(log.dayManHours)} MH)`),
              el("td", { className: "tabular" }, `${log.nightStaff} / ${log.nightWorkers} · ${log.nightWorkingHours}h (${formatNumber(log.nightManHours)} MH)`),
              el("td", { className: "tabular", style: { fontWeight: "700" } }, formatNumber(log.manDaysPerDay)),
              el("td", { className: "tabular", style: { fontWeight: "700", color: "var(--emerald-800)" } }, formatNumber(log.totalManHoursPerDay)),
              el("td", { className: "tabular" }, formatNumber(cMH)),
              el("td", {}, log.remarks || "—"),
              canWrite
                ? el("td", {}, el("div", { className: "actions-cell" },
                    el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openManpowerModal(db, state, log) }, "Edit"),
                    el("button", {
                      className: "btn btn-danger-outline btn-sm",
                      type: "button",
                      onClick: async () => {
                        const ok = await confirmDialog({ title: `Delete Manpower Log (${log.dateIso})?`, message: "Remove this daily manpower log permanently?" });
                        if (!ok) return;
                        try { await deleteDoc(doc(db, "dailyManpowerLogs", log.id)); showToast("Deleted daily manpower log."); }
                        catch (err) { showToast(err.message || "Delete failed.", true); }
                      },
                    }, "Delete")
                  ))
                : null
            )
          )
        )
      )
    )
  );
}

function openManpowerModal(db, state, existing) {
  const needsAuditReason = Boolean(existing && Date.now() - tsToMillis(existing.createdAt) >= 24 * 3600 * 1000);
  const dateIn = el("input", { className: "input", type: "date", value: existing?.dateIso || todayIso(), disabled: Boolean(existing) });
  const dayStaffIn = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.dayStaff ?? 0) });
  const dayWorkersIn = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.dayWorkers ?? 0) });
  const dayHrsIn = el("input", { className: "input tabular", type: "number", min: "0", max: "24", step: "0.5", value: String(existing?.dayWorkingHours ?? 8) });
  const nightStaffIn = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.nightStaff ?? 0) });
  const nightWorkersIn = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.nightWorkers ?? 0) });
  const nightHrsIn = el("input", { className: "input tabular", type: "number", min: "0", max: "24", step: "0.5", value: String(existing?.nightWorkingHours ?? 8) });
  const remarksIn = el("input", { className: "input", value: existing?.remarks || "", placeholder: "Optional remarks" });
  const reasonIn = el("input", { className: "input", value: "", placeholder: "Required for edits after 24 hours (min 3 chars)" });
  const preview = el("div", { className: "banner banner-green form-field full tabular" }, "");

  function updateCalc() {
    const ds = Math.max(0, parseInt(dayStaffIn.value, 10) || 0);
    const dw = Math.max(0, parseInt(dayWorkersIn.value, 10) || 0);
    const dh = Math.min(24, Math.max(0, parseFloat(dayHrsIn.value) || 0));
    const ns = Math.max(0, parseInt(nightStaffIn.value, 10) || 0);
    const nw = Math.max(0, parseInt(nightWorkersIn.value, 10) || 0);
    const nh = Math.min(24, Math.max(0, parseFloat(nightHrsIn.value) || 0));
    const dmh = (ds + dw) * dh;
    const nmh = (ns + nw) * nh;
    preview.textContent = `Man-Days: ${ds + dw + ns + nw} · Day MH: ${formatNumber(dmh)} · Night MH: ${formatNumber(nmh)} · Total Daily MH: ${formatNumber(dmh + nmh)}`;
  }
  const numInputs = [dayStaffIn, dayWorkersIn, dayHrsIn, nightStaffIn, nightWorkersIn, nightHrsIn, remarksIn];
  numInputs.forEach((i) => i.addEventListener("input", updateCalc));
  wireEnterAutoShift(numInputs);
  updateCalc();

  const body = el(
    "div",
    { className: "form-grid" },
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Date *"), dateIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Day Staff"), dayStaffIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Day Workers"), dayWorkersIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Day Working Hours"), dayHrsIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Night Staff"), nightStaffIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Night Workers"), nightWorkersIn),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Night Working Hours"), nightHrsIn),
    el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "Remarks"), remarksIn),
    needsAuditReason ? el("div", { className: "form-field full" }, el("label", { className: "form-label" }, "24h Audit Override Reason *"), reasonIn) : null,
    preview
  );

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, existing ? "Save Changes" : "Save Daily Manpower");
  const modal = openModal({
    title: existing ? `Edit Daily Manpower (${existing.dateIso})` : "Log Daily Manpower",
    body,
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    const dateIso = dateIn.value || todayIso();
    const reason = reasonIn.value.trim().slice(0, 500);
    if (needsAuditReason && reason.length < 3) return showToast("Enter an edit reason (at least 3 characters) for records older than 24h.", true);
    saveBtn.disabled = true;
    try {
      const ds = Math.max(0, parseInt(dayStaffIn.value, 10) || 0);
      const dw = Math.max(0, parseInt(dayWorkersIn.value, 10) || 0);
      const dh = Math.min(24, Math.max(0, parseFloat(dayHrsIn.value) || 0));
      const ns = Math.max(0, parseInt(nightStaffIn.value, 10) || 0);
      const nw = Math.max(0, parseInt(nightWorkersIn.value, 10) || 0);
      const nh = Math.min(24, Math.max(0, parseFloat(nightHrsIn.value) || 0));
      const dmh = (ds + dw) * dh;
      const nmh = (ns + nw) * nh;
      const docId = `${state.workspaceId}_${dateIso}`;
      const existingMatch = existing || state.data.dailyManpowerLogs.find((x) => x.id === docId);

      const core = {
        dayStaff: ds,
        dayWorkers: dw,
        dayWorkingHours: dh,
        dayManHours: dmh,
        nightStaff: ns,
        nightWorkers: nw,
        nightWorkingHours: nh,
        nightManHours: nmh,
        manDaysPerDay: ds + dw + ns + nw,
        workingHoursPerDay: Math.max(dh, nh),
        totalManHoursPerDay: dmh + nmh,
        remarks: remarksIn.value.trim().slice(0, 1000),
        updatedAt: serverTimestamp(),
      };

      if (existingMatch) {
        let hist = [];
        try { hist = JSON.parse(existingMatch.editHistoryJson || "[]"); } catch { hist = []; }
        if (reason) {
          hist.push({ editedByUid: state.user.uid, editedByName: state.displayName, editedAtMillis: Date.now(), reason, summary: `Updated daily manpower on PC` });
        }
        await updateDoc(doc(db, "dailyManpowerLogs", docId), {
          ...core,
          lastEditedByUid: state.user.uid,
          lastEditedByName: (state.displayName || "Super Admin").slice(0, 150),
          lastEditReason: reason || existingMatch.lastEditReason || "",
          editHistoryJson: JSON.stringify(hist.slice(-30)),
        });
      } else {
        await setDoc(doc(db, "dailyManpowerLogs", docId), {
          workspaceId: state.workspaceId,
          userId: state.user.uid,
          submittedByName: (state.displayName || "Super Admin").slice(0, 150),
          dateIso,
          ...core,
          lastEditedByUid: "",
          lastEditedByName: "",
          lastEditReason: "",
          editHistoryJson: "[]",
          createdAt: serverTimestamp(),
        });
      }
      showToast("Daily Manpower saved.");
      modal.close();
    } catch (err) {
      saveBtn.disabled = false;
      showToast(err.message || "Could not save Daily Manpower.", true);
    }
  });
}

function renderDailyPermitsTab(container, state, db, canWrite) {
  const sorted = [...state.data.dailyPermitLogs].sort((a, b) => String(b.dateIso || "").localeCompare(String(a.dateIso || "")));
  const latestCfg = parseCustomConfig(sorted[0]?.customCategoriesJson);

  const toolbar = el(
    "div",
    { className: "toolbar" },
    el("div", { className: "muted" }, "Supports renamed categories, + custom permit types, and Enter-key auto-shift across numeric inputs."),
    el(
      "div",
      { className: "toolbar-group" },
      el("button", {
        className: "btn btn-outline",
        type: "button",
        onClick: () => exportToExcel(
          "DailyPermits",
          ["Date", `Day ${latestCfg.hotWorkLabel}`, `Day ${latestCfg.generalColdLabel}`, `Day ${latestCfg.liftingLabel}`, `Day ${latestCfg.heightLabel}`, `Day ${latestCfg.otherLabel}`, "Total Day", `Night ${latestCfg.hotWorkLabel}`, `Night ${latestCfg.generalColdLabel}`, `Night ${latestCfg.liftingLabel}`, `Night ${latestCfg.heightLabel}`, `Night ${latestCfg.otherLabel}`, "Total Night", "Grand Total", "Custom Categories", "Remarks"],
          sorted.map((p) => {
            const c = parseCustomConfig(p.customCategoriesJson);
            const extraText = c.extraCategories.map((e) => `${e.name}: D${e.dayCount}/N${e.nightCount}`).join("; ");
            return [p.dateIso, p.dayHotWork, p.dayGeneralCold, p.dayLifting, p.dayHeight, p.dayOtherPermits, p.totalDayPermits, p.nightHotWork, p.nightGeneralCold, p.nightLifting, p.nightHeight, p.nightOtherPermits, p.totalNightPermits, p.grandTotal, extraText, p.remarks];
          }),
          `Sentinel_Daily_Permits_${todayIso()}.xlsx`
        ),
      }, "Export Excel"),
      el("button", {
        className: "btn btn-outline",
        type: "button",
        onClick: () => exportToPdf(
          `Daily Work Permit Summary — ${state.workspace?.siteName || ""}`,
          `Exported ${todayIso()} · ${sorted.length} days`,
          ["Date", "Day Total", "Night Total", "Grand Total", "Breakdown", "Remarks"],
          sorted.map((p) => {
            const c = parseCustomConfig(p.customCategoriesJson);
            const parts = [
              `${c.hotWorkLabel}:${p.dayHotWork + p.nightHotWork}`,
              `${c.generalColdLabel}:${p.dayGeneralCold + p.nightGeneralCold}`,
              `${c.liftingLabel}:${p.dayLifting + p.nightLifting}`,
              `${c.heightLabel}:${p.dayHeight + p.nightHeight}`,
              `${c.otherLabel}:${p.dayOtherPermits + p.nightOtherPermits}`,
              ...c.extraCategories.map((e) => `${e.name}:${e.dayCount + e.nightCount}`),
            ];
            return [formatIsoDisplay(p.dateIso), p.totalDayPermits, p.totalNightPermits, p.grandTotal, parts.join(", "), p.remarks];
          }),
          `Sentinel_Daily_Permits_${todayIso()}.pdf`
        ),
      }, "Export PDF"),
      canWrite ? el("button", { className: "btn btn-primary", type: "button", onClick: () => openDailyPermitModal(db, state, null, sorted.length + 1, latestCfg) }, "+ Log Daily Permits") : null
    )
  );
  container.appendChild(toolbar);

  if (!sorted.length) {
    container.appendChild(el("div", { className: "empty-state" }, "No Daily Work Permit summaries logged yet."));
    return;
  }

  container.appendChild(
    el(
      "div",
      { className: "table-wrap" },
      el(
        "table",
        { className: "data-table" },
        el("thead", {}, el("tr", {},
          el("th", {}, "Date"),
          el("th", {}, "Day Shift"),
          el("th", {}, "Night Shift"),
          el("th", {}, "Custom Categories"),
          el("th", {}, "Grand Total"),
          el("th", {}, "Remarks"),
          canWrite ? el("th", {}, "Actions") : null
        )),
        el(
          "tbody",
          {},
          ...sorted.map((p) => {
            const cfg = parseCustomConfig(p.customCategoriesJson);
            return el(
              "tr",
              {},
              el("td", { className: "tabular", style: { fontWeight: "700" } }, formatIsoDisplay(p.dateIso)),
              el("td", { className: "tabular" }, `Total ${p.totalDayPermits} (${cfg.hotWorkLabel}:${p.dayHotWork}, ${cfg.generalColdLabel}:${p.dayGeneralCold}, ${cfg.liftingLabel}:${p.dayLifting}, ${cfg.heightLabel}:${p.dayHeight}, ${cfg.otherLabel}:${p.dayOtherPermits})`),
              el("td", { className: "tabular" }, `Total ${p.totalNightPermits} (${cfg.hotWorkLabel}:${p.nightHotWork}, ${cfg.generalColdLabel}:${p.nightGeneralCold}, ${cfg.liftingLabel}:${p.nightLifting}, ${cfg.heightLabel}:${p.nightHeight}, ${cfg.otherLabel}:${p.nightOtherPermits})`),
              el("td", {}, cfg.extraCategories.length ? cfg.extraCategories.map((e) => `${e.name} (D:${e.dayCount}/N:${e.nightCount})`).join(", ") : "—"),
              el("td", { className: "tabular", style: { fontWeight: "800", color: "var(--emerald-800)" } }, String(p.grandTotal)),
              el("td", {}, p.remarks || "—"),
              canWrite
                ? el("td", {}, el("div", { className: "actions-cell" },
                    el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => openDailyPermitModal(db, state, p, p.serialNumber, cfg) }, "Edit"),
                    el("button", {
                      className: "btn btn-danger-outline btn-sm",
                      type: "button",
                      onClick: async () => {
                        const ok = await confirmDialog({ title: `Delete Daily Permit Summary (${p.dateIso})?`, message: "Remove this daily permit summary permanently?" });
                        if (!ok) return;
                        try { await deleteDoc(doc(db, "dailyPermitLogs", p.id)); showToast("Deleted daily permit summary."); }
                        catch (err) { showToast(err.message || "Delete failed.", true); }
                      },
                    }, "Delete")
                  ))
                : null
            );
          })
        )
      )
    )
  );
}

function openDailyPermitModal(db, state, existing, nextSerial, templateCfg) {
  const needsAuditReason = Boolean(existing && Date.now() - tsToMillis(existing.createdAt) >= 24 * 3600 * 1000);
  const cfg = existing ? parseCustomConfig(existing.customCategoriesJson) : {
    ...templateCfg,
    extraCategories: (templateCfg.extraCategories || []).map((c) => ({ ...c, dayCount: 0, nightCount: 0 })),
  };

  const dateIn = el("input", { className: "input", type: "date", value: existing?.dateIso || todayIso(), disabled: Boolean(existing) });
  const lblHot = el("input", { className: "input", value: cfg.hotWorkLabel, placeholder: "Hot Work" });
  const lblCold = el("input", { className: "input", value: cfg.generalColdLabel, placeholder: "Gen/Cold" });
  const lblLift = el("input", { className: "input", value: cfg.liftingLabel, placeholder: "Lifting" });
  const lblHeight = el("input", { className: "input", value: cfg.heightLabel, placeholder: "Height" });
  const lblOther = el("input", { className: "input", value: cfg.otherLabel, placeholder: "Other" });

  const dHot = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.dayHotWork ?? 0) });
  const nHot = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.nightHotWork ?? 0) });
  const dCold = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.dayGeneralCold ?? 0) });
  const nCold = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.nightGeneralCold ?? 0) });
  const dLift = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.dayLifting ?? 0) });
  const nLift = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.nightLifting ?? 0) });
  const dHeight = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.dayHeight ?? 0) });
  const nHeight = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.nightHeight ?? 0) });
  const dOther = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.dayOtherPermits ?? 0) });
  const nOther = el("input", { className: "input tabular", type: "number", min: "0", value: String(existing?.nightOtherPermits ?? 0) });
  const remarksIn = el("input", { className: "input", value: existing?.remarks || "", placeholder: "Remarks" });
  const reasonIn = el("input", { className: "input", value: "", placeholder: "Required for edits after 24h (min 3 chars)" });
  const preview = el("div", { className: "banner banner-green tabular" }, "");

  const extraState = [...(cfg.extraCategories || [])];
  const extrasContainer = el("div", { style: { display: "flex", flexDirection: "column", gap: "8px" } });

  function recalc() {
    const num = (i) => Math.max(0, parseInt(i.value, 10) || 0);
    const extraD = extraState.reduce((s, x) => s + (parseInt(x.dayCount, 10) || 0), 0);
    const extraN = extraState.reduce((s, x) => s + (parseInt(x.nightCount, 10) || 0), 0);
    const totD = num(dHot) + num(dCold) + num(dLift) + num(dHeight) + num(dOther) + extraD;
    const totN = num(nHot) + num(nCold) + num(nLift) + num(nHeight) + num(nOther) + extraN;
    preview.textContent = `Day Permits: ${totD} · Night Permits: ${totN} · Grand Total: ${totD + totN}`;
  }

  function renderExtras() {
    while (extrasContainer.firstChild) extrasContainer.removeChild(extrasContainer.firstChild);
    extraState.forEach((cat, idx) => {
      const nameI = el("input", { className: "input", value: cat.name, placeholder: "Custom category name", onInput: (e) => { cat.name = e.target.value; } });
      const dI = el("input", { className: "input tabular", type: "number", min: "0", value: String(cat.dayCount), onInput: (e) => { cat.dayCount = Math.max(0, parseInt(e.target.value, 10) || 0); recalc(); } });
      const nI = el("input", { className: "input tabular", type: "number", min: "0", value: String(cat.nightCount), onInput: (e) => { cat.nightCount = Math.max(0, parseInt(e.target.value, 10) || 0); recalc(); } });
      const rmBtn = el("button", { className: "btn btn-danger-outline btn-sm", type: "button", onClick: () => { extraState.splice(idx, 1); renderExtras(); recalc(); } }, "×");
      extrasContainer.appendChild(
        el("div", { style: { display: "grid", gridTemplateColumns: "2fr 1fr 1fr auto", gap: "8px", alignItems: "center" } }, nameI, dI, nI, rmBtn)
      );
    });
  }

  const baseNums = [dHot, nHot, dCold, nCold, dLift, nLift, dHeight, nHeight, dOther, nOther, remarksIn];
  baseNums.forEach((i) => i.addEventListener("input", recalc));
  wireEnterAutoShift(baseNums);
  renderExtras();
  recalc();

  const rowPair = (labelInput, dInput, nInput) =>
    el("div", { style: { display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "8px", alignItems: "center" } }, labelInput, dInput, nInput);

  const body = el(
    "div",
    { style: { display: "flex", flexDirection: "column", gap: "10px" } },
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Date *"), dateIn),
    el("div", { style: { display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "8px", fontWeight: "700", fontSize: "12px", color: "var(--text-secondary)" } }, el("span", {}, "Permit Category (Editable)"), el("span", {}, "Day Count"), el("span", {}, "Night Count")),
    rowPair(lblHot, dHot, nHot),
    rowPair(lblCold, dCold, nCold),
    rowPair(lblLift, dLift, nLift),
    rowPair(lblHeight, dHeight, nHeight),
    rowPair(lblOther, dOther, nOther),
    extrasContainer,
    el("button", {
      className: "btn btn-outline btn-sm",
      type: "button",
      style: { alignSelf: "flex-start" },
      onClick: () => {
        if (extraState.length >= 20) return showToast("Maximum 20 custom categories.", true);
        extraState.push({ id: `custom_${Date.now()}`, name: "Confined Space", dayCount: 0, nightCount: 0 });
        renderExtras();
        recalc();
      },
    }, "+ Add Custom Permit Category"),
    el("div", { className: "form-field" }, el("label", { className: "form-label" }, "Remarks"), remarksIn),
    needsAuditReason ? el("div", { className: "form-field" }, el("label", { className: "form-label" }, "24h Audit Override Reason *"), reasonIn) : null,
    preview
  );

  const saveBtn = el("button", { className: "btn btn-primary", type: "button" }, existing ? "Save Changes" : "Save Daily Permits");
  const modal = openModal({
    title: existing ? `Edit Daily Permits (${existing.dateIso})` : "Log Daily Work Permits Summary",
    body,
    footerButtons: [el("button", { className: "btn btn-outline", type: "button", onClick: () => modal.close() }, "Cancel"), saveBtn],
  });

  saveBtn.addEventListener("click", async () => {
    const dateIso = dateIn.value || todayIso();
    const reason = reasonIn.value.trim().slice(0, 500);
    if (needsAuditReason && reason.length < 3) return showToast("Enter an edit reason (at least 3 chars) for edits after 24 hours.", true);
    saveBtn.disabled = true;
    try {
      const n = (i) => Math.max(0, parseInt(i.value, 10) || 0);
      const customJson = encodeCustomConfig({
        hotWorkLabel: lblHot.value.trim() || "Hot Work",
        generalColdLabel: lblCold.value.trim() || "Gen/Cold",
        liftingLabel: lblLift.value.trim() || "Lifting",
        heightLabel: lblHeight.value.trim() || "Height",
        otherLabel: lblOther.value.trim() || "Other",
        extraCategories: extraState,
      });
      const extraD = extraState.reduce((s, x) => s + (parseInt(x.dayCount, 10) || 0), 0);
      const extraN = extraState.reduce((s, x) => s + (parseInt(x.nightCount, 10) || 0), 0);
      const dayHotWork = n(dHot), dayGeneralCold = n(dCold), dayLifting = n(dLift), dayHeight = n(dHeight), dayOtherPermits = n(dOther);
      const nightHotWork = n(nHot), nightGeneralCold = n(nCold), nightLifting = n(nLift), nightHeight = n(nHeight), nightOtherPermits = n(nOther);
      const totalDayPermits = dayHotWork + dayGeneralCold + dayLifting + dayHeight + dayOtherPermits + extraD;
      const totalNightPermits = nightHotWork + nightGeneralCold + nightLifting + nightHeight + nightOtherPermits + extraN;
      const docId = `${state.workspaceId}_${dateIso}`;
      const existingMatch = existing || state.data.dailyPermitLogs.find((x) => x.id === docId);

      const core = {
        dayHotWork, dayGeneralCold, dayLifting, dayHeight, dayOtherPermits, totalDayPermits,
        nightHotWork, nightGeneralCold, nightLifting, nightHeight, nightOtherPermits, totalNightPermits,
        grandTotal: totalDayPermits + totalNightPermits,
        remarks: remarksIn.value.trim().slice(0, 1000),
        customCategoriesJson: customJson,
        updatedAt: serverTimestamp(),
      };

      if (existingMatch) {
        let hist = [];
        try { hist = JSON.parse(existingMatch.editHistoryJson || "[]"); } catch { hist = []; }
        if (reason) hist.push({ editedByUid: state.user.uid, editedByName: state.displayName, editedAtMillis: Date.now(), reason, summary: "Updated daily permits on PC" });
        await updateDoc(doc(db, "dailyPermitLogs", docId), {
          ...core,
          lastEditedByUid: state.user.uid,
          lastEditedByName: (state.displayName || "Super Admin").slice(0, 150),
          lastEditReason: reason || existingMatch.lastEditReason || "",
          editHistoryJson: JSON.stringify(hist.slice(-30)),
        });
      } else {
        await setDoc(doc(db, "dailyPermitLogs", docId), {
          workspaceId: state.workspaceId,
          userId: state.user.uid,
          submittedByName: (state.displayName || "Super Admin").slice(0, 150),
          serialNumber: nextSerial,
          customSerial: "",
          dateIso,
          ...core,
          lastEditedByUid: "",
          lastEditedByName: "",
          lastEditReason: "",
          editHistoryJson: "[]",
          createdAt: serverTimestamp(),
        });
      }
      showToast("Daily Work Permits saved.");
      modal.close();
    } catch (err) {
      saveBtn.disabled = false;
      showToast(err.message || "Could not save Daily Work Permits.", true);
    }
  });
}
