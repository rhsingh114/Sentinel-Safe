// Sentinel Safe Real-Time PC Web Portal — Main Entry, Auth/Workspace Gate, Live Subscriptions & Router.

import {
  initFirebase,
  signInWithGoogle,
  signOutUser,
  saveLocalFirebaseConfig,
  clearLocalFirebaseConfig,
  isSuperAdminEmail,
  onAuthStateChanged,
  collection,
  doc,
  query,
  where,
  onSnapshot,
} from "./firebase.js";
import { el, clearNode, safeImageDataUrl, showToast } from "./utils.js";
import { renderOverview } from "./modules/overview.js";
import { renderTataQr } from "./modules/tataQr.js";
import { renderObservations } from "./modules/observations.js";
import { renderPermitsAndKy } from "./modules/permits.js";
import { renderDailyOps } from "./modules/dailyOps.js";
import { renderIncidents } from "./modules/incidents.js";
import { renderIcleanDocs, renderCertificates, renderReferences, renderSafetyLibrary } from "./modules/documents.js";
import { renderContacts, renderTeamAccess } from "./modules/team.js";

const NAV_GROUPS = [
  {
    label: "Command Center",
    items: [
      { id: "overview", label: "Overview Dashboard", sub: "Live KPIs & workspace activity feed" },
      { id: "tata-qr", label: "TATA QR CODES", sub: "16 Microsoft Forms links & QR manager", countKey: "tataQrCodes" },
    ],
  },
  {
    label: "Daily Operations",
    items: [
      { id: "daily-ops", label: "Daily Manpower & Permits", sub: "Safe man-hours & daily permit summary", countKey: "dailyManpowerLogs" },
      { id: "observations", label: "Observations & Practices", sub: "Unsafe acts, conditions & good practices", countKey: "observations" },
    ],
  },
  {
    label: "Permits & Incidents",
    items: [
      { id: "permits", label: "Permits, TBT, Checklists & K.Y.", sub: "Work permits, TBT, checklists & K.Y. sheets", countKey: "permitRecords" },
      { id: "incidents", label: "Near Miss, CAPA & First Aid", sub: "Incidents, root cause CAPA & medical log", countKey: "nearMissRecords" },
    ],
  },
  {
    label: "Documents & Compliance",
    items: [
      { id: "iclean-docs", label: "iCLEAN EHS Documents", sub: "Upload & download PDF, Excel, Word, Images", countKey: "icleanEhsDocuments" },
      { id: "certificates", label: "TPI & PPE Certificates", sub: "Expiry alerts & certificate vault", countKey: "certificateDocuments" },
      { id: "references", label: "HIRA, JSA & WMS PDFs", sub: "Controlled site reference PDF library", countKey: "siteReferenceDocuments" },
      { id: "library", label: "Safety Library", sub: "Bilingual posters, TBTs & instructions", countKey: "safetyLibraryItems" },
    ],
  },
  {
    label: "Team & Governance",
    items: [
      { id: "contacts", label: "EHS Team Contacts", sub: "Active roster, WhatsApp Web & vCard" },
      { id: "team", label: "Team & Access", sub: "Invite code, approvals & PC Portal link" },
    ],
  },
];

const state = {
  fb: null,
  user: null,
  membership: null,
  workspace: null,
  member: null,
  teamMembers: [],
  workspaceId: "",
  isSuperAdmin: false,
  isManager: false,
  displayName: "",
  activeRoute: window.location.hash.replace("#", "") || "overview",
  navSearch: "",
  sidebarOpen: false,
  status: "boot", // boot | needs_config | signed_out | loading_workspace | no_workspace | pending | revoked | ready
  data: {
    observations: [],
    goodPractices: [],
    tbtRecords: [],
    permitRecords: [],
    checklistRecords: [],
    kyRecords: [],
    dailyManpowerLogs: [],
    dailyPermitLogs: [],
    nearMissRecords: [],
    capaRecords: [],
    firstAidRecords: [],
    tataQrCodes: [],
    certificateDocuments: [],
    siteReferenceDocuments: [],
    icleanEhsDocuments: [],
    icleanEhsCategories: [],
    safetyLibraryItems: [],
    workspaceNotifications: [],
    workspacePreApprovals: [],
    managerAccessRequests: [],
  },
};

let workspaceUnsubs = [];
let membershipUnsub = null;
let renderTimer = null;

function scheduleRender() {
  if (renderTimer) return;
  renderTimer = requestAnimationFrame(() => {
    renderTimer = null;
    renderApp();
  });
}

function clearWorkspaceListeners() {
  workspaceUnsubs.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
  workspaceUnsubs = [];
}

function startWorkspaceSubscriptions(db, workspaceId) {
  clearWorkspaceListeners();
  state.workspaceId = workspaceId;

  const listenCol = (colName, targetKey = colName) => {
    const q = query(collection(db, colName), where("workspaceId", "==", workspaceId));
    const unsub = onSnapshot(
      q,
      (snap) => {
        state.data[targetKey] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        scheduleRender();
      },
      () => {
        // Silently ignore permission errors on role-restricted collections
      }
    );
    workspaceUnsubs.push(unsub);
  };

  workspaceUnsubs.push(
    onSnapshot(doc(db, "workspaces", workspaceId), (snap) => {
      state.workspace = snap.exists() ? { id: snap.id, ...snap.data() } : null;
      scheduleRender();
    })
  );

  workspaceUnsubs.push(
    onSnapshot(collection(db, "workspaces", workspaceId, "members"), (snap) => {
      state.teamMembers = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      state.member = state.teamMembers.find((m) => (m.uid || m.id) === state.user?.uid) || null;
      const role = state.member?.role || state.membership?.role || "OFFICER";
      const status = state.member?.status || state.membership?.status || "PENDING";
      state.isSuperAdmin = isSuperAdminEmail(state.user?.email);
      state.isManager = (role === "SUPERUSER" || role === "MANAGER") && status === "APPROVED";
      state.displayName = state.member?.displayName || state.user?.displayName || state.user?.email || "Team Member";
      if (status === "REVOKED") state.status = "revoked";
      else if (status === "PENDING") state.status = "pending";
      else if (status === "APPROVED") state.status = "ready";
      scheduleRender();
    })
  );

  [
    "observations", "goodPractices", "tbtRecords", "permitRecords", "checklistRecords",
    "kyRecords", "dailyManpowerLogs", "dailyPermitLogs", "nearMissRecords", "capaRecords",
    "firstAidRecords", "tataQrCodes", "certificateDocuments", "siteReferenceDocuments",
    "icleanEhsDocuments", "icleanEhsCategories", "safetyLibraryItems", "workspaceNotifications",
  ].forEach((c) => listenCol(c));

  listenCol("workspacePreApprovals");

  if (isSuperAdminEmail(state.user?.email)) {
    workspaceUnsubs.push(
      onSnapshot(collection(db, "managerAccessRequests"), (snap) => {
        state.data.managerAccessRequests = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        scheduleRender();
      }, () => {})
    );
  }
}

function bootstrap() {
  const fb = initFirebase();
  if (!fb) {
    state.status = "needs_config";
    renderApp();
    return;
  }
  state.fb = fb;
  onAuthStateChanged(fb.auth, (user) => {
    if (membershipUnsub) { membershipUnsub(); membershipUnsub = null; }
    clearWorkspaceListeners();
    state.user = user;
    if (!user) {
      state.status = "signed_out";
      renderApp();
      return;
    }
    state.isSuperAdmin = isSuperAdminEmail(user.email);
    state.displayName = user.displayName || user.email || "Team Member";
    state.status = "loading_workspace";
    renderApp();

    membershipUnsub = onSnapshot(doc(fb.db, "userMemberships", user.uid), (snap) => {
      if (!snap.exists() || !snap.data()?.workspaceId) {
        state.membership = null;
        state.status = "no_workspace";
        renderApp();
        return;
      }
      const m = snap.data();
      state.membership = m;
      if (m.status === "REVOKED") {
        state.status = "revoked";
        renderApp();
        return;
      }
      if (m.status === "PENDING") {
        state.status = "pending";
        renderApp();
        return;
      }
      if (state.workspaceId !== m.workspaceId) {
        startWorkspaceSubscriptions(fb.db, m.workspaceId);
      }
      state.status = "ready";
      scheduleRender();
    }, (err) => {
      showToast(err.message || "Could not load workspace membership.", true);
      state.status = "no_workspace";
      renderApp();
    });
  });
}

function renderApp() {
  const root = document.getElementById("app-root");
  clearNode(root);

  if (state.status === "needs_config") return renderSetupAssistant(root);
  if (state.status === "signed_out") return renderSignInScreen(root);
  if (state.status === "boot" || state.status === "loading_workspace") {
    root.appendChild(
      el("div", { className: "boot-screen" },
        el("div", { className: "boot-card" },
          el("div", { className: "boot-logo" }, "SS"),
          el("h1", {}, "Sentinel Safe"),
          el("p", {}, "Loading your real-time site workspace...")
        )
      )
    );
    return;
  }
  if (state.status === "no_workspace" || state.status === "pending" || state.status === "revoked") {
    return renderGateNotice(root);
  }
  renderWorkspaceShell(root);
}

function parseFlexibleFirebaseConfig(rawText) {
  const raw = String(rawText || "").trim();
  if (!raw) throw new Error("Please paste your Firebase Web App config first.");

  const allowedKeys = [
    "apiKey",
    "authDomain",
    "projectId",
    "storageBucket",
    "messagingSenderId",
    "appId",
    "measurementId",
  ];

  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Support raw Firebase Console snippet: const firebaseConfig = { apiKey: "...", ... };
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    const body = start >= 0 && end > start ? raw.slice(start + 1, end) : raw;
    const extracted = {};
    for (const key of allowedKeys) {
      const re = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
      const match = body.match(re);
      if (match && match[1]) extracted[key] = match[1].trim();
    }
    if (Object.keys(extracted).length > 0) parsed = extracted;
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Could not read Firebase config. Paste the full firebaseConfig block from Firebase Console.");
  }

  const clean = {};
  for (const key of allowedKeys) {
    if (typeof parsed[key] === "string" && parsed[key].trim()) {
      clean[key] = parsed[key].trim();
    }
  }
  if (!clean.apiKey || !clean.projectId) {
    throw new Error("Config must include at least apiKey and projectId.");
  }
  if (!clean.authDomain) clean.authDomain = `${clean.projectId}.firebaseapp.com`;
  return clean;
}

function downloadPreconfiguredConfigFile(cfg) {
  const content =
    "// Sentinel Safe PC Web Portal — Generated Firebase Web Config\n" +
    `window.SENTINEL_FIREBASE_CONFIG = ${JSON.stringify(cfg, null, 2)};\n`;
  const blob = new Blob([content], { type: "application/javascript;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "firebase-config.js";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function renderSetupAssistant(root) {
  const jsonIn = el("textarea", {
    className: "textarea",
    style: { minHeight: "148px", fontFamily: "monospace", fontSize: "12px" },
    placeholder:
      'Paste directly from Firebase Console (raw JS snippet or JSON):\nconst firebaseConfig = {\n  apiKey: "...",\n  authDomain: "gen-lang-client-0924256818.firebaseapp.com",\n  projectId: "gen-lang-client-0924256818",\n  appId: "..."\n};',
  });

  root.appendChild(
    el("div", { className: "auth-screen" },
      el("div", { className: "auth-card", style: { maxWidth: "640px", textAlign: "left" } },
        el("div", { style: { textAlign: "center", marginBottom: "14px" } },
          el("div", { className: "boot-logo" }, "SS"),
          el("h1", {}, "Sentinel Safe PC Portal Setup"),
          el("p", {}, "Zero-GitHub one-time setup. Connect your Firebase Web App once so your whole team can sign in from any PC browser.")
        ),
        el("div", { className: "setup-box" },
          el("strong", {}, "Step 1 · Paste Firebase Web App Config (JS Snippet or JSON):"),
          el("div", { className: "muted", style: { margin: "6px 0 8px" } }, "Open Firebase Console → Project Settings → General → Your apps → Web App (</>) and copy the firebaseConfig block as-is."),
          jsonIn,
          el("div", { style: { display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "10px" } },
            el("button", {
              className: "btn btn-primary", type: "button",
              onClick: () => {
                try {
                  const clean = parseFlexibleFirebaseConfig(jsonIn.value);
                  saveLocalFirebaseConfig(clean);
                  window.location.reload();
                } catch (err) {
                  showToast(err.message || "Invalid Firebase config.", true);
                }
              },
            }, "Connect & Launch This Browser"),
            el("button", {
              className: "btn btn-outline", type: "button",
              onClick: () => {
                try {
                  const clean = parseFlexibleFirebaseConfig(jsonIn.value);
                  downloadPreconfiguredConfigFile(clean);
                  showToast("Downloaded firebase-config.js — replace it in your website folder before uploading to Netlify.");
                } catch (err) {
                  showToast(err.message || "Invalid Firebase config.", true);
                }
              },
            }, "Download firebase-config.js")
          )
        ),
        el("div", { className: "setup-box" },
          el("strong", {}, "Zero-GitHub Website Launch (Netlify Drag & Drop):"),
          el("div", { className: "muted", style: { marginTop: "6px", lineHeight: "1.6" } },
            "1. In the Sentinel Safe Android app, open Team & Access → Launch PC Website (No GitHub) to export a pre-configured SentinelSafe_PC_Website.zip. ",
            "2. Drag and drop that ZIP onto app.netlify.com/drop for a free instant HTTPS link (and connect a custom .com domain like www.sentinelsafe.com anytime in Netlify → Domain Management). ",
            "3. Add your live domain under Firebase Console → Authentication → Settings → Authorized domains."
          )
        )
      )
    )
  );
}

function renderSignInScreen(root) {
  const errBox = el("div", { className: "banner banner-red", style: { display: "none", textAlign: "left" } });
  const signInBtn = el("button", {
    className: "btn btn-primary",
    style: { width: "100%", padding: "12px 18px", fontSize: "15px" },
    type: "button",
    onClick: async () => {
      signInBtn.disabled = true;
      errBox.style.display = "none";
      try {
        await signInWithGoogle();
      } catch (err) {
        signInBtn.disabled = false;
        errBox.textContent = err?.code === "auth/unauthorized-domain"
          ? `Domain not authorized yet. Add "${window.location.hostname}" in Firebase Console → Authentication → Settings → Authorized domains.`
          : (err?.message || "Google sign-in failed.");
        errBox.style.display = "block";
      }
    },
  }, "Sign in with Google");

  root.appendChild(
    el("div", { className: "auth-screen" },
      el("div", { className: "auth-card" },
        el("div", { className: "boot-logo" }, "SS"),
        el("h1", {}, "Sentinel Safe"),
        el("p", {}, "Real-Time PC Web Portal · Sign in with the exact same Google account you use in the Sentinel Safe Android app."),
        errBox,
        signInBtn,
        state.fb?.configSource === "local"
          ? el("button", {
              className: "btn btn-outline btn-sm",
              style: { marginTop: "14px" },
              type: "button",
              onClick: () => { clearLocalFirebaseConfig(); window.location.reload(); },
            }, "Reset Local Firebase Config")
          : null
      )
    )
  );
}

function renderGateNotice(root) {
  const titleMap = {
    no_workspace: "No Active Site Workspace Found",
    pending: "Access Pending Manager Approval",
    revoked: "Workspace Access Revoked",
  };
  const bodyMap = {
    no_workspace: "Please complete your initial profile and join your site workspace using your Site Invite Code in the Sentinel Safe Android app, then refresh this PC page.",
    pending: "Your join request is awaiting approval by your Site EHS Manager. This page unlocks automatically as soon as you are approved.",
    revoked: "Your access to this site workspace has been revoked. Contact your Site EHS Manager for assistance.",
  };

  root.appendChild(
    el("div", { className: "auth-screen" },
      el("div", { className: "auth-card" },
        el("div", { className: "boot-logo" }, "SS"),
        el("h1", {}, titleMap[state.status] || "Access Notice"),
        el("p", {}, bodyMap[state.status] || ""),
        el("div", { className: "muted", style: { marginBottom: "18px" } }, `Signed in as ${state.user?.email || ""}`),
        el("button", { className: "btn btn-outline", type: "button", onClick: () => signOutUser() }, "Sign Out")
      )
    )
  );
}

function navigate(routeId) {
  state.activeRoute = routeId;
  state.sidebarOpen = false;
  window.location.hash = routeId;
  renderApp();
}

function renderWorkspaceShell(root) {
  const ws = state.workspace || {};
  const logoSrc = safeImageDataUrl(ws.logoBase64, "image/jpeg");
  const avatarSrc = safeImageDataUrl(state.member?.profilePhotoBase64, "image/jpeg");

  const allNavItems = NAV_GROUPS.flatMap((g) => g.items);
  const currentMeta = allNavItems.find((x) => x.id === state.activeRoute) || allNavItems[0];

  const sidebar = el("aside", { className: `sidebar${state.sidebarOpen ? " open" : ""}` },
    el("div", { className: "sidebar-header" },
      el("div", { className: "brand-badge", style: { width: "40px", height: "40px", marginBottom: "0" } },
        logoSrc ? el("img", { src: logoSrc, alt: ws.companyName || "Logo" }) : "SS"
      ),
      el("div", { style: { minWidth: 0 } },
        el("div", { className: "sidebar-brand-title" }, "Sentinel Safe"),
        el("div", { className: "sidebar-brand-sub" }, ws.siteName || ws.companyName || "Site Workspace")
      )
    ),
    el("div", { className: "sidebar-search" },
      el("input", {
        type: "search",
        placeholder: "Filter modules...",
        value: state.navSearch,
        onInput: (e) => { state.navSearch = e.target.value; renderApp(); },
      })
    ),
    el("nav", { className: "sidebar-nav" },
      ...NAV_GROUPS.map((group) => {
        const items = group.items.filter((it) => !state.navSearch.trim() || it.label.toLowerCase().includes(state.navSearch.trim().toLowerCase()));
        if (!items.length) return null;
        return el("div", {},
          el("div", { className: "nav-group-label" }, group.label),
          ...items.map((it) => {
            const count = it.countKey ? (state.data[it.countKey]?.length ?? 0) : null;
            return el("button", {
              className: `nav-item${state.activeRoute === it.id ? " active" : ""}`,
              type: "button",
              onClick: () => navigate(it.id),
            },
              el("span", { className: "nav-item-left" }, el("span", { className: "nav-item-label" }, it.label)),
              count !== null ? el("span", { className: "nav-badge tabular" }, String(count)) : null
            );
          })
        );
      })
    ),
    el("div", { className: "sidebar-footer" },
      el("div", { className: "user-chip" },
        el("div", { className: "avatar" }, avatarSrc ? el("img", { src: avatarSrc, alt: state.displayName }) : (state.displayName || "U").slice(0, 2).toUpperCase()),
        el("div", {},
          el("div", { className: "user-chip-name" }, state.displayName),
          el("div", { className: "user-chip-role" }, state.isSuperAdmin ? "Super Admin" : (state.member?.designation || state.member?.role || "Team"))
        )
      ),
      el("button", { className: "btn btn-ghost btn-sm", type: "button", onClick: () => signOutUser() }, "Sign Out")
    )
  );

  const topbar = el("header", { className: "topbar" },
    el("div", { className: "topbar-left" },
      el("button", { className: "menu-toggle", type: "button", onClick: () => { state.sidebarOpen = !state.sidebarOpen; renderApp(); } }, "☰"),
      el("div", {},
        el("div", { className: "topbar-title" }, currentMeta.label),
        el("div", { className: "topbar-sub" }, currentMeta.sub)
      )
    ),
    el("div", { className: "topbar-right" },
      el("span", { className: "live-pill" }, el("span", { className: "live-dot" }), "Live Connected"),
      el("span", { className: "pill pill-gray" }, ws.companyName || "Sentinel Safe")
    )
  );

  const content = el("main", { className: "content-wrap" });
  const helpers = { db: state.fb.db, navigate, rerender: () => renderApp() };

  switch (state.activeRoute) {
    case "tata-qr": renderTataQr(content, state, helpers); break;
    case "observations": renderObservations(content, state, helpers); break;
    case "permits": renderPermitsAndKy(content, state, helpers); break;
    case "daily-ops": renderDailyOps(content, state, helpers); break;
    case "incidents": renderIncidents(content, state, helpers); break;
    case "iclean-docs": renderIcleanDocs(content, state, helpers); break;
    case "certificates": renderCertificates(content, state, helpers); break;
    case "references": renderReferences(content, state, helpers); break;
    case "library": renderSafetyLibrary(content, state, helpers); break;
    case "contacts": renderContacts(content, state, helpers); break;
    case "team": renderTeamAccess(content, state, helpers); break;
    default: renderOverview(content, state, helpers); break;
  }

  root.appendChild(
    el("div", { className: "shell" },
      sidebar,
      el("div", { className: "main-area" }, topbar, content)
    )
  );
}

window.addEventListener("hashchange", () => {
  const next = window.location.hash.replace("#", "") || "overview";
  if (next !== state.activeRoute) {
    state.activeRoute = next;
    renderApp();
  }
});

bootstrap();
