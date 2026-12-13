// Overview Dashboard — Live KPIs, Quick Module Launchers, and Real-Time Activity Feed.

import { el, formatNumber, tsToMillis } from "../utils.js";

export function renderOverview(container, state, { navigate }) {
  const d = state.data;
  const openObs = d.observations.filter((o) => o.status === "OPEN").length;
  const wipObs = d.observations.filter((o) => o.status === "WORK_IN_PROGRESS").length;
  const closedObs = d.observations.filter((o) => o.status === "CLOSED").length;

  const ws = state.workspace || {};
  const openingHours = Number(ws.openingManHours) || 0;
  const loggedHours = d.dailyManpowerLogs.reduce((acc, r) => acc + (Number(r.totalManHoursPerDay) || 0), 0);
  const totalSafeManHours = openingHours + loggedHours;

  const expiringCerts = d.certificateDocuments.filter((c) => {
    if (!c.expiryDateIso) return false;
    const diff = (new Date(c.expiryDateIso).getTime() - Date.now()) / 86400000;
    return diff <= 30;
  }).length;

  const hero = el(
    "div",
    { className: "card card-hero" },
    el(
      "div",
      { className: "card-header", style: { marginBottom: "8px" } },
      el(
        "div",
        {},
        el("div", { style: { fontSize: "12px", opacity: 0.8, fontWeight: "700", letterSpacing: "0.06em" } }, "REAL-TIME PC COMMAND CENTER"),
        el("h2", { style: { fontSize: "24px", marginTop: "4px" } }, `${ws.companyName || "Sentinel Safe"} — ${ws.siteName || "Site Workspace"}`),
        el("div", { style: { fontSize: "13px", opacity: 0.88, marginTop: "4px" } }, `${ws.siteLocation || ""} · Signed in as ${state.displayName} (${state.isSuperAdmin ? "Super Admin" : state.member?.designation || state.member?.role || "Team Member"})`)
      ),
      el(
        "div",
        { className: "toolbar-group" },
        el("button", { className: "btn btn-accent", type: "button", onClick: () => navigate("tata-qr") }, "Open TATA QR CODES"),
        el("button", { className: "btn btn-ghost", type: "button", onClick: () => navigate("observations") }, "+ Log Observation"),
        el("button", { className: "btn btn-ghost", type: "button", onClick: () => navigate("iclean-docs") }, "Upload Document")
      )
    )
  );

  const kpis = [
    { label: "Safe Man-Hours", value: formatNumber(totalSafeManHours), sub: `${d.dailyManpowerLogs.length} daily logs + opening`, route: "daily-ops" },
    { label: "TATA QR Registers", value: String(d.tataQrCodes.length), sub: "1-click Microsoft Forms links", route: "tata-qr" },
    { label: "Observations", value: String(d.observations.length), sub: `${openObs} Open · ${wipObs} WIP · ${closedObs} Closed`, route: "observations" },
    { label: "Permits / TBT / Checklists", value: String(d.tbtRecords.length + d.permitRecords.length + d.checklistRecords.length), sub: `${d.permitRecords.length} Permits · ${d.tbtRecords.length} TBTs · ${d.checklistRecords.length} Checklists`, route: "permits" },
    { label: "Near Miss / CAPA / First Aid", value: String(d.nearMissRecords.length + d.capaRecords.length + d.firstAidRecords.length), sub: `${d.nearMissRecords.length} Near Miss · ${d.capaRecords.length} CAPA · ${d.firstAidRecords.length} First Aid`, route: "incidents" },
    { label: "iCLEAN EHS Docs", value: String(d.icleanEhsDocuments.length), sub: "PDF, Excel, Word & Images", route: "iclean-docs" },
    { label: "TPI & PPE Certificates", value: String(d.certificateDocuments.length), sub: expiringCerts > 0 ? `${expiringCerts} expiring / expired` : "All valid", route: "certificates" },
    { label: "Active Site Team", value: String(state.teamMembers.filter((m) => m.status === "APPROVED").length), sub: `${state.teamMembers.filter((m) => m.status === "PENDING").length} pending approval`, route: "team" },
  ];

  const kpiGrid = el(
    "div",
    { className: "kpi-grid" },
    ...kpis.map((k) =>
      el(
        "div",
        { className: "kpi-card", onClick: () => navigate(k.route) },
        el("div", { className: "kpi-label" }, k.label),
        el("div", { className: "kpi-value tabular" }, k.value),
        el("div", { className: "kpi-sub" }, k.sub)
      )
    )
  );

  // Recent workspace notifications
  const sortedNotifs = [...d.workspaceNotifications]
    .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt))
    .slice(0, 15);

  const activityCard = el(
    "div",
    { className: "card" },
    el(
      "div",
      { className: "card-header" },
      el("div", {}, el("h3", {}, "Live Workspace Activity Feed"), el("div", { className: "muted" }, "Instant sync between Android phones and PC browsers"))
    ),
    sortedNotifs.length === 0
      ? el("div", { className: "empty-state" }, "No workspace activity logged yet.")
      : el(
          "div",
          { className: "table-wrap" },
          el(
            "table",
            { className: "data-table" },
            el("thead", {}, el("tr", {}, el("th", {}, "Module"), el("th", {}, "Record"), el("th", {}, "Summary"), el("th", {}, "By"), el("th", {}, "Time"))),
            el(
              "tbody",
              {},
              ...sortedNotifs.map((n) =>
                el(
                  "tr",
                  {},
                  el("td", {}, el("span", { className: "pill pill-green" }, n.moduleKey || "EHS")),
                  el("td", { style: { fontWeight: "600" } }, n.recordTitle || "—"),
                  el("td", {}, n.summaryText || "—"),
                  el("td", {}, n.actorName || "—"),
                  el("td", { className: "tabular muted" }, tsToMillis(n.createdAt) ? new Date(tsToMillis(n.createdAt)).toLocaleString() : "Just now")
                )
              )
            )
          )
        )
  );

  container.append(hero, kpiGrid, activityCard);
}
