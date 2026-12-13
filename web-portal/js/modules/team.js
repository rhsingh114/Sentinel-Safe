// EHS Team Contacts (WhatsApp Web + CSV/vCard export) & Team & Access Console
// (Invite Code, Pre-Approvals, Pending Approvals, Manager Requests Approve/Decline/Remove, Shareable PC URL).

import { doc, setDoc, updateDoc, deleteDoc, serverTimestamp } from "../firebase.js";
import {
  el,
  safeHttpsUrl,
  openSafeExternalUrl,
  copyText,
  confirmDialog,
  exportToExcel,
  triggerBlobDownload,
  showToast,
  todayIso,
  safeImageDataUrl,
} from "../utils.js";

let contactsSearch = "";

export function renderContacts(container, state, { rerender }) {
  const members = state.teamMembers.filter((m) => m.status === "APPROVED");
  const filtered = members.filter((m) => !contactsSearch.trim() || [m.displayName, m.email, m.phoneNumber, m.designation, m.department, m.employeeId].some((v) => String(v || "").toLowerCase().includes(contactsSearch.trim().toLowerCase())));

  container.appendChild(
    el("div", { className: "toolbar" },
      el("input", { className: "input search-input", placeholder: "Search teammate name, phone, designation...", value: contactsSearch, onInput: (e) => { contactsSearch = e.target.value; rerender(); } }),
      el("div", { className: "toolbar-group" },
        el("button", {
          className: "btn btn-outline", type: "button",
          onClick: () => exportToExcel(
            "EHS_Team_Contacts",
            ["Name", "Designation", "Department", "Employee ID", "Phone", "Email", "Role"],
            filtered.map((m) => [m.displayName, m.designation, m.department, m.employeeId, m.phoneNumber, m.email, m.role]),
            `Sentinel_Team_Contacts_${todayIso()}.xlsx`
          ),
        }, "Export Excel"),
        el("button", {
          className: "btn btn-outline", type: "button",
          onClick: () => {
            const vcf = filtered.map((m) => [
              "BEGIN:VCARD",
              "VERSION:3.0",
              `FN:${m.displayName || m.email}`,
              `TITLE:${m.designation || m.role}`,
              `ORG:${m.department || state.workspace?.companyName || ""}`,
              m.phoneNumber ? `TEL;TYPE=CELL:${m.phoneNumber}` : "",
              m.email ? `EMAIL:${m.email}` : "",
              "END:VCARD",
            ].filter(Boolean).join("\n")).join("\n");
            triggerBlobDownload(new Blob([vcf], { type: "text/vcard" }), `Sentinel_Team_${todayIso()}.vcf`);
            showToast("Downloaded vCard (.vcf) contacts.");
          },
        }, "Download vCard")
      )
    )
  );

  if (!filtered.length) return container.appendChild(el("div", { className: "empty-state" }, "No active team contacts found."));

  container.appendChild(
    el("div", { className: "cards-grid" },
      ...filtered.map((m) => {
        const digits = String(m.phoneNumber || "").replace(/[^0-9]/g, "");
        const waPhone = digits.length === 10 ? `91${digits}` : digits;
        const avatarSrc = safeImageDataUrl(m.profilePhotoBase64, "image/jpeg");
        return el("div", { className: "qr-card" },
          el("div", { style: { display: "flex", alignItems: "center", gap: "12px" } },
            el("div", { className: "avatar", style: { width: "44px", height: "44px" } },
              avatarSrc ? el("img", { src: avatarSrc, alt: m.displayName }) : (m.displayName || "U").slice(0, 2).toUpperCase()
            ),
            el("div", { style: { minWidth: 0, flex: 1 } },
              el("div", { style: { fontWeight: "700", fontSize: "15px" } }, m.displayName || "Team Member"),
              el("div", { className: "muted" }, [m.designation || m.role, m.department, m.employeeId ? `ID: ${m.employeeId}` : ""].filter(Boolean).join(" · "))
            )
          ),
          el("div", { className: "muted" }, [m.phoneNumber, m.email].filter(Boolean).join(" · ")),
          el("div", { className: "actions-cell", style: { marginTop: "auto" } },
            waPhone ? el("button", { className: "btn btn-primary btn-sm", type: "button", onClick: () => openSafeExternalUrl(`https://wa.me/${waPhone}`) }, "WhatsApp Web") : null,
            m.phoneNumber ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => copyText(m.phoneNumber, "Phone copied.") }, "Copy Phone") : null,
            m.email ? el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => copyText(m.email, "Email copied.") }, "Copy Email") : null
          )
        );
      })
    )
  );
}

export function renderTeamAccess(container, state, { db }) {
  const ws = state.workspace || {};
  const canManage = state.isManager || state.isSuperAdmin;
  const currentPortalUrl = window.location.href.split("#")[0];

  // 1. Shareable PC Portal Link Card (synced with Android Team & Access)
  const urlInput = el("input", {
    className: "input",
    value: ws.pcPortalUrl || (currentPortalUrl.startsWith("https://") ? currentPortalUrl : ""),
    placeholder: "https://username.github.io/repo/",
  });

  const pcPortalCard = el("div", { className: "card" },
    el("div", { className: "card-header" },
      el("div", {},
        el("h3", {}, "Shareable PC Web Portal Link (Synced with Android)"),
        el("div", { className: "muted" }, "Save this live HTTPS URL so every approved teammate can open or share the PC Portal directly from Android Team & Access.")
      ),
      el("span", { className: "pill pill-green" }, "Real-Time Sync")
    ),
    state.isSuperAdmin
      ? el("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
          el("div", { style: { flex: "1", minWidth: "260px" } }, urlInput),
          el("button", {
            className: "btn btn-primary", type: "button",
            onClick: async () => {
              const trimmed = urlInput.value.trim();
              if (trimmed && !safeHttpsUrl(trimmed)) return showToast("URL must start with https://", true);
              try {
                await updateDoc(doc(db, "workspaces", state.workspaceId), { pcPortalUrl: trimmed, updatedAt: serverTimestamp() });
                showToast("Saved Shareable PC Portal URL to workspace.");
              } catch (err) { showToast(err.message || "Could not save URL.", true); }
            },
          }, "Save URL to Android & PC"),
          el("button", { className: "btn btn-outline", type: "button", onClick: () => copyText(urlInput.value.trim() || currentPortalUrl, "PC Portal link copied!") }, "Copy Shareable Link")
        )
      : el("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" } },
          el("code", {}, ws.pcPortalUrl || currentPortalUrl),
          el("button", { className: "btn btn-outline btn-sm", type: "button", onClick: () => copyText(ws.pcPortalUrl || currentPortalUrl, "PC Portal link copied!") }, "Copy Link")
        )
  );
  container.appendChild(pcPortalCard);

  // 2. Site Invite Code Card
  const inviteCard = el("div", { className: "card card-hero" },
    el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "14px" } },
      el("div", {},
        el("div", { style: { fontSize: "11px", fontWeight: "700", opacity: 0.8 } }, "SITE INVITE CODE"),
        el("div", { style: { fontSize: "30px", fontWeight: "800", letterSpacing: "0.08em" }, className: "tabular" }, ws.inviteCode || "—"),
        el("div", { style: { fontSize: "13px", opacity: 0.88 } }, `Auto-Approve Invite Joins: ${ws.autoApproveInviteJoins ? "ON" : "OFF"}`)
      ),
      el("div", { className: "toolbar-group" },
        el("button", { className: "btn btn-accent", type: "button", onClick: () => copyText(ws.inviteCode || "", "Invite code copied!") }, "Copy Code"),
        canManage ? el("button", {
          className: "btn btn-ghost", type: "button",
          onClick: async () => {
            try {
              await updateDoc(doc(db, "workspaces", state.workspaceId), {
                autoApproveInviteJoins: !ws.autoApproveInviteJoins,
                updatedAt: serverTimestamp(),
              });
              showToast(`Auto-approve turned ${!ws.autoApproveInviteJoins ? "ON" : "OFF"}.`);
            } catch (err) { showToast(err.message || "Update failed.", true); }
          },
        }, ws.autoApproveInviteJoins ? "Turn Auto-Approve OFF" : "Turn Auto-Approve ON") : null
      )
    )
  );
  container.appendChild(inviteCard);

  // 3. Pre-Approved Email Roster (Managers)
  if (canManage) {
    const emailIn = el("input", { className: "input", type: "email", placeholder: "teammate@gmail.com" });
    const nameIn = el("input", { className: "input", placeholder: "Full Name (optional)" });
    const preList = state.data.workspacePreApprovals || [];
    container.appendChild(
      el("div", { className: "card" },
        el("div", { className: "card-header" }, el("h3", {}, `Pre-Approved Email Roster (${preList.length})`)),
        el("div", { style: { display: "grid", gridTemplateColumns: "2fr 1.5fr auto", gap: "8px", marginBottom: "12px" } },
          emailIn,
          nameIn,
          el("button", {
            className: "btn btn-primary", type: "button",
            onClick: async () => {
              const clean = emailIn.value.trim().toLowerCase();
              if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(clean)) return showToast("Enter a valid email address.", true);
              try {
                await setDoc(doc(db, "workspacePreApprovals", clean), {
                  workspaceId: state.workspaceId,
                  email: clean,
                  displayName: nameIn.value.trim().slice(0, 150),
                  assignedRole: "OFFICER",
                  active: true,
                  createdByUid: state.user.uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                emailIn.value = ""; nameIn.value = "";
                showToast(`Pre-approved ${clean}`);
              } catch (err) { showToast(err.message || "Failed.", true); }
            },
          }, "Pre-Approve")
        ),
        preList.length
          ? el("div", { className: "table-wrap" },
              el("table", { className: "data-table" },
                el("thead", {}, el("tr", {}, el("th", {}, "Email"), el("th", {}, "Name"), el("th", {}, "Role"), el("th", {}, "Action"))),
                el("tbody", {}, ...preList.map((p) =>
                  el("tr", {},
                    el("td", {}, p.email || p.id),
                    el("td", {}, p.displayName || "—"),
                    el("td", {}, el("span", { className: "pill pill-green" }, p.assignedRole || "OFFICER")),
                    el("td", {}, el("button", {
                      className: "btn btn-danger-outline btn-sm", type: "button",
                      onClick: async () => {
                        try { await deleteDoc(doc(db, "workspacePreApprovals", p.id)); showToast("Removed pre-approval."); }
                        catch (err) { showToast(err.message || "Remove failed.", true); }
                      },
                    }, "Remove"))
                  )
                ))
              )
            )
          : el("div", { className: "muted" }, "No pre-approved emails added yet.")
      )
    );
  }

  // 4. Pending Join Requests
  const pending = state.teamMembers.filter((m) => m.status === "PENDING");
  if (canManage && pending.length) {
    container.appendChild(
      el("div", { className: "card" },
        el("div", { className: "card-header" }, el("h3", {}, `Pending Join Requests (${pending.length})`)),
        el("div", { className: "table-wrap" },
          el("table", { className: "data-table" },
            el("thead", {}, el("tr", {}, el("th", {}, "Name"), el("th", {}, "Email / Phone"), el("th", {}, "Details"), el("th", {}, "Actions"))),
            el("tbody", {}, ...pending.map((m) =>
              el("tr", {},
                el("td", { style: { fontWeight: "700" } }, m.displayName),
                el("td", {}, [m.email, m.phoneNumber].filter(Boolean).join(" · ")),
                el("td", {}, [m.designation, m.department, m.employeeId].filter(Boolean).join(" · ") || "—"),
                el("td", {}, el("div", { className: "actions-cell" },
                  el("button", { className: "btn btn-primary btn-sm", type: "button", onClick: () => updateMemberStatus(db, state, m, "APPROVED") }, "Approve"),
                  el("button", { className: "btn btn-danger-outline btn-sm", type: "button", onClick: () => updateMemberStatus(db, state, m, "REVOKED") }, "Decline")
                ))
              )
            ))
          )
        )
      )
    );
  }

  // 5. Super-Admin Manager Workspace Requests (Approve / Decline / Remove)
  if (state.isSuperAdmin) {
    const reqs = state.data.managerAccessRequests || [];
    container.appendChild(
      el("div", { className: "card" },
        el("div", { className: "card-header" }, el("h3", {}, `Super-Admin · Manager Workspace Requests (${reqs.length})`)),
        reqs.length === 0
          ? el("div", { className: "muted" }, "No external Manager Workspace requests right now.")
          : el("div", { className: "table-wrap" },
              el("table", { className: "data-table" },
                el("thead", {}, el("tr", {}, el("th", {}, "Requester"), el("th", {}, "Company & Site"), el("th", {}, "Reason"), el("th", {}, "Status"), el("th", {}, "Actions"))),
                el("tbody", {}, ...reqs.map((r) =>
                  el("tr", {},
                    el("td", {}, el("div", { style: { fontWeight: "700" } }, r.displayName), el("div", { className: "muted" }, [r.email, r.phoneNumber].filter(Boolean).join(" · "))),
                    el("td", {}, `${r.companyName} · ${r.siteName} (${r.siteLocation})`),
                    el("td", {}, r.reason || "—"),
                    el("td", {}, el("span", { className: `pill ${r.status === "APPROVED" ? "pill-green" : r.status === "PENDING" ? "pill-amber" : "pill-red"}` }, r.status)),
                    el("td", {}, el("div", { className: "actions-cell" },
                      r.status === "PENDING" ? el("button", {
                        className: "btn btn-primary btn-sm", type: "button",
                        onClick: async () => {
                          try {
                            await updateDoc(doc(db, "managerAccessRequests", r.id), { status: "APPROVED", reviewedByEmail: state.user.email || "", updatedAt: serverTimestamp() });
                            showToast(`Approved ${r.displayName}.`);
                          } catch (err) { showToast(err.message || "Approve failed (may be >24h expired).", true); }
                        },
                      }, "Approve") : null,
                      r.status === "PENDING" ? el("button", {
                        className: "btn btn-outline btn-sm", type: "button",
                        onClick: async () => {
                          try {
                            await updateDoc(doc(db, "managerAccessRequests", r.id), { status: "DECLINED", reviewedByEmail: state.user.email || "", updatedAt: serverTimestamp() });
                            showToast("Request declined.");
                          } catch (err) { showToast(err.message || "Decline failed.", true); }
                        },
                      }, "Decline") : null,
                      el("button", {
                        className: "btn btn-danger-outline btn-sm", type: "button",
                        onClick: async () => {
                          if (!(await confirmDialog({ title: "Remove Manager Request?", message: `Permanently remove request from ${r.displayName}?` }))) return;
                          try { await deleteDoc(doc(db, "managerAccessRequests", r.id)); showToast("Removed manager request."); }
                          catch (err) { showToast(err.message || "Remove failed.", true); }
                        },
                      }, "Remove")
                    ))
                  )
                ))
              )
            )
      )
    );
  }
}

async function updateMemberStatus(db, state, member, status) {
  const uid = member.uid || member.id;
  const role = member.role || "OFFICER";
  try {
    await updateDoc(doc(db, "workspaces", state.workspaceId, "members", uid), {
      role,
      status,
      approvedByUid: state.user.uid,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, "userMemberships", uid), {
      uid,
      workspaceId: state.workspaceId,
      role,
      status,
      updatedAt: serverTimestamp(),
    });
    showToast(`${member.displayName} marked ${status}.`);
  } catch (err) {
    showToast(err.message || "Member update failed.", true);
  }
}
