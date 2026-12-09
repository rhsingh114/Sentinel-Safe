const { test, describe, before, after } = require("node:test");
const fs = require("node:fs");
const {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} = require("@firebase/rules-unit-testing");

const PROJECT_ID = "demo-no-project";
const DATABASE_ID = "ai-studio-android-sentinel-76a4ef80-0fa8-4433-97e0-ec3ebb7ac5d9";
const SUPER_ADMIN_UID = "super_admin_uid";
const SUPER_ADMIN_EMAIL = "rhsingh411@gmail.com";
const OFFICER_UID = "officer_uid";
const OTHER_OFFICER_UID = "officer_two_uid";
const OUTSIDER_UID = "outsider_uid";
const MANAGER_REQ_UID = "manager_req_uid";
const WS_ID = "ws_plant_alpha";

function recentTimestamp(offsetMs = 1500) {
  return new Date(Date.now() - offsetMs);
}

describe("Sentinel Safe Firestore Security Rules", () => {
  let testEnv;

  before(async () => {
    const rules = fs.readFileSync("firestore.rules", "utf8");
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        host: "127.0.0.1",
        port: 8085,
        rules,
      },
    });
  });

  after(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  function dbFor(uid, email = null) {
    if (!uid) {
      return testEnv.unauthenticatedContext().firestore(DATABASE_ID);
    }
    const tokenOptions = email ? { email } : {};
    return testEnv.authenticatedContext(uid, tokenOptions).firestore(DATABASE_ID);
  }

  async function seedWorkspace() {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore(DATABASE_ID);
      const now = recentTimestamp(2000);
      await db.collection("workspaces").doc(WS_ID).set({
        ownerUid: SUPER_ADMIN_UID,
        companyName: "Apex Cleanroom Systems",
        siteName: "Plant Alpha",
        siteLocation: "Pune, India",
        logoBase64: null,
        inviteCode: "ALPHA9",
        openingManDays: 100,
        openingManHours: 800,
        openingWorkingDays: 10,
        companyDisplayName: "Apex Cleanroom Systems",
        createdAt: now,
        updatedAt: now,
      });
      await db.collection("workspaces").doc(WS_ID).collection("members").doc(SUPER_ADMIN_UID).set({
        uid: SUPER_ADMIN_UID,
        workspaceId: WS_ID,
        email: SUPER_ADMIN_EMAIL,
        displayName: "Rajesh Singh",
        role: "SUPERUSER",
        status: "APPROVED",
        approvedByUid: SUPER_ADMIN_UID,
        profilePhotoBase64: "abc123",
        requestedAt: now,
        updatedAt: now,
      });
      await db.collection("workspaces").doc(WS_ID).collection("members").doc(OFFICER_UID).set({
        uid: OFFICER_UID,
        workspaceId: WS_ID,
        email: "officer1@site.com",
        displayName: "Officer One",
        role: "OFFICER",
        status: "APPROVED",
        approvedByUid: SUPER_ADMIN_UID,
        profilePhotoBase64: "abc123",
        requestedAt: now,
        updatedAt: now,
      });
      await db.collection("workspaces").doc(WS_ID).collection("members").doc(OTHER_OFFICER_UID).set({
        uid: OTHER_OFFICER_UID,
        workspaceId: WS_ID,
        email: "officer2@site.com",
        displayName: "Officer Two",
        role: "OFFICER",
        status: "APPROVED",
        approvedByUid: SUPER_ADMIN_UID,
        profilePhotoBase64: "abc123",
        requestedAt: now,
        updatedAt: now,
      });
    });
  }

  test("unauthenticated users are denied everywhere", async () => {
    await testEnv.clearFirestore();
    await seedWorkspace();
    const anonDb = dbFor(null);
    await assertFails(anonDb.collection("workspaces").doc(WS_ID).get());
    await assertFails(anonDb.collection("observations").where("workspaceId", "==", WS_ID).get());
    await assertFails(anonDb.collection("workspaceNotifications").where("workspaceId", "==", WS_ID).get());
  });

  test("Super-Admin can create workspace; regular user cannot without approval", async () => {
    await testEnv.clearFirestore();
    const now = recentTimestamp();
    const superDb = dbFor(SUPER_ADMIN_UID, SUPER_ADMIN_EMAIL);
    const outsiderDb = dbFor(OUTSIDER_UID, "regular@example.com");

    await assertFails(
      outsiderDb.collection("workspaces").doc("ws_unauthorized").set({
        ownerUid: OUTSIDER_UID,
        companyName: "Rogue Co",
        siteName: "Site X",
        siteLocation: "Nowhere",
        inviteCode: "ROGUE1",
        createdAt: now,
        updatedAt: now,
      })
    );

    await assertSucceeds(
      superDb.collection("workspaces").doc("ws_super_created").set({
        ownerUid: SUPER_ADMIN_UID,
        companyName: "Sentinel Projects",
        siteName: "Cleanroom Block B",
        siteLocation: "Bengaluru",
        inviteCode: "SAFE26",
        createdAt: now,
        updatedAt: now,
      })
    );
  });

  test("Manager access request workflow enforces Super-Admin approval before workspace creation", async () => {
    await testEnv.clearFirestore();
    const now = recentTimestamp();
    const reqDb = dbFor(MANAGER_REQ_UID, "lead@contractor.com");
    const superDb = dbFor(SUPER_ADMIN_UID, SUPER_ADMIN_EMAIL);

    // User submits PENDING request
    await assertSucceeds(
      reqDb.collection("managerAccessRequests").doc(MANAGER_REQ_UID).set({
        uid: MANAGER_REQ_UID,
        email: "lead@contractor.com",
        displayName: "Site Lead",
        companyName: "Metro Engineering",
        siteName: "Fab Phase 2",
        siteLocation: "Hyderabad",
        reason: "Leading EHS for Phase 2",
        status: "PENDING",
        reviewedByEmail: "",
        createdAt: now,
        updatedAt: now,
      })
    );

    // User cannot self-approve
    await assertFails(
      reqDb.collection("managerAccessRequests").doc(MANAGER_REQ_UID).update({
        status: "APPROVED",
        reviewedByEmail: "lead@contractor.com",
        updatedAt: recentTimestamp(500),
      })
    );

    // Super-Admin approves request
    await assertSucceeds(
      superDb.collection("managerAccessRequests").doc(MANAGER_REQ_UID).update({
        status: "APPROVED",
        reviewedByEmail: SUPER_ADMIN_EMAIL,
        updatedAt: recentTimestamp(500),
      })
    );

    // Now approved manager can create workspace
    await assertSucceeds(
      reqDb.collection("workspaces").doc("ws_approved_mgr").set({
        ownerUid: MANAGER_REQ_UID,
        companyName: "Metro Engineering",
        siteName: "Fab Phase 2",
        siteLocation: "Hyderabad",
        inviteCode: "FAB202",
        createdAt: recentTimestamp(200),
        updatedAt: recentTimestamp(200),
      })
    );
  });

  test("Observations allow workspace-wide read, creator/manager edit, and deny outsider", async () => {
    await testEnv.clearFirestore();
    await seedWorkspace();
    const now = recentTimestamp();
    const officer1Db = dbFor(OFFICER_UID, "officer1@site.com");
    const officer2Db = dbFor(OTHER_OFFICER_UID, "officer2@site.com");
    const superDb = dbFor(SUPER_ADMIN_UID, SUPER_ADMIN_EMAIL);
    const outsiderDb = dbFor(OUTSIDER_UID, "outsider@other.com");

    const obsPayload = {
      workspaceId: WS_ID,
      userId: OFFICER_UID,
      submittedByName: "Officer One",
      serialNumber: 1,
      observationDate: "2026-12-08",
      observationType: "UNSAFE_CONDITION",
      openPhotoIds: [],
      description: "Missing mid-rail on scaffold bay 4",
      category: "Work at Height",
      areaLocation: "Bay 4",
      subcontractorName: "BuildWell",
      responsiblePerson: "Site Foreman",
      correctiveMeasure: "Install mid-rail immediately",
      closingPhotoIds: [],
      complianceDate: "",
      status: "OPEN",
      reportedBy: "Officer One",
      remarks: "",
      createdAt: now,
      updatedAt: now,
    };

    await assertSucceeds(officer1Db.collection("observations").doc("obs_1").set(obsPayload));

    // Teammate in same workspace CAN read/list
    await assertSucceeds(officer2Db.collection("observations").where("workspaceId", "==", WS_ID).get());

    // Teammate CANNOT modify another officer's observation
    await assertFails(
      officer2Db.collection("observations").doc("obs_1").update({
        status: "CLOSED",
        updatedAt: recentTimestamp(500),
      })
    );

    // Manager CAN update observation status
    await assertSucceeds(
      superDb.collection("observations").doc("obs_1").update({
        status: "WORK_IN_PROGRESS",
        updatedAt: recentTimestamp(500),
      })
    );

    // Outsider CANNOT read
    await assertFails(outsiderDb.collection("observations").doc("obs_1").get());
  });

  test("Daily Manpower 24-hour lock denies officer after 24h and allows manager override with reason", async () => {
    await testEnv.clearFirestore();
    await seedWorkspace();
    const oldTime = new Date(Date.now() - 25 * 60 * 60 * 1000);
    const docId = `${WS_ID}_2026-12-07`;

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore(DATABASE_ID);
      await db.collection("dailyManpowerLogs").doc(docId).set({
        workspaceId: WS_ID,
        userId: OFFICER_UID,
        submittedByName: "Officer One",
        dateIso: "2026-12-07",
        dayStaff: 10,
        dayWorkers: 40,
        dayWorkingHours: 8,
        dayManHours: 400,
        nightStaff: 2,
        nightWorkers: 8,
        nightWorkingHours: 8,
        nightManHours: 80,
        manDaysPerDay: 60,
        workingHoursPerDay: 8,
        totalManHoursPerDay: 480,
        remarks: "",
        createdAt: oldTime,
        updatedAt: oldTime,
        lastEditedByUid: "",
        lastEditedByName: "",
        lastEditReason: "",
        editHistoryJson: "[]",
      });
    });

    const officerDb = dbFor(OFFICER_UID, "officer1@site.com");
    const superDb = dbFor(SUPER_ADMIN_UID, SUPER_ADMIN_EMAIL);

    // Officer cannot edit after 24h
    await assertFails(
      officerDb.collection("dailyManpowerLogs").doc(docId).update({
        dayWorkers: 45,
        updatedAt: recentTimestamp(500),
      })
    );

    // Manager cannot override after 24h without reason
    await assertFails(
      superDb.collection("dailyManpowerLogs").doc(docId).update({
        dayWorkers: 45,
        lastEditedByUid: SUPER_ADMIN_UID,
        lastEditedByName: "Rajesh Singh",
        lastEditReason: "",
        updatedAt: recentTimestamp(500),
      })
    );

    // Manager CAN override after 24h with valid reason (>= 3 chars)
    await assertSucceeds(
      superDb.collection("dailyManpowerLogs").doc(docId).update({
        dayWorkers: 45,
        lastEditedByUid: SUPER_ADMIN_UID,
        lastEditedByName: "Rajesh Singh",
        lastEditReason: "Corrected night contractor headcount sheet",
        updatedAt: recentTimestamp(500),
      })
    );
  });

  test("Certificates, Safety Library admin gating, and Workspace Notifications work as designed", async () => {
    await testEnv.clearFirestore();
    await seedWorkspace();
    const now = recentTimestamp();
    const officerDb = dbFor(OFFICER_UID, "officer1@site.com");
    const superDb = dbFor(SUPER_ADMIN_UID, SUPER_ADMIN_EMAIL);

    // Officer can upload certificate metadata + chunk
    await assertSucceeds(
      officerDb.collection("certificateDocuments").doc("cert_1").set({
        workspaceId: WS_ID,
        userId: OFFICER_UID,
        uploadedBy: "Officer One",
        moduleType: "TPI",
        categoryId: "tpi_crane",
        categoryName: "Mobile Crane",
        documentName: "Crane-01 TPI.pdf",
        contractorName: "LiftCorp",
        documentType: "PDF",
        mimeType: "application/pdf",
        fileExtension: "pdf",
        fileSizeBytes: 12000,
        chunkCount: 1,
        fileRevisionId: "rev_1",
        uploadDateIso: "2026-12-08",
        expiryDateIso: "2027-06-08",
        createdAt: now,
        updatedAt: now,
      })
    );

    // Officer CANNOT write Safety Library custom items (Manager/Owner only)
    const libItem = {
      workspaceId: WS_ID,
      userId: OFFICER_UID,
      createdByName: "Officer One",
      overrideBundledId: "",
      categoryId: "electrical_safety",
      contentType: "POSTER",
      originType: "ADMIN",
      languageSupport: "BILINGUAL",
      workActivity: "Electrical",
      titleEn: "LOTO Poster",
      titleHi: "लोटो पोस्टर",
      shortDescriptionEn: "Lock out before servicing",
      shortDescriptionHi: "काम से पहले लॉक आउट करें",
      safetyMessageEn: "Zero energy verification mandatory",
      safetyMessageHi: "शून्य ऊर्जा जांच अनिवार्य",
      sourceDocument: "Site EHS",
      sourcePages: "1",
      verificationNote: "",
      detailsJson: "{}",
      attachmentType: "NONE",
      attachmentFileName: "",
      attachmentMimeType: "",
      attachmentSizeBytes: 0,
      attachmentChunkCount: 0,
      attachmentRevisionId: "",
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    await assertFails(officerDb.collection("safetyLibraryItems").doc("lib_1").set(libItem));

    // Manager CAN write Safety Library items
    await assertSucceeds(
      superDb.collection("safetyLibraryItems").doc("lib_1").set({
        ...libItem,
        userId: SUPER_ADMIN_UID,
        createdByName: "Rajesh Singh",
      })
    );

    // Officer CAN read Safety Library items
    await assertSucceeds(officerDb.collection("safetyLibraryItems").where("workspaceId", "==", WS_ID).get());

    // Officer CAN broadcast workspace notification and read workspace notifications
    await assertSucceeds(
      officerDb.collection("workspaceNotifications").doc("notif_1").set({
        workspaceId: WS_ID,
        actorUid: OFFICER_UID,
        actorName: "Officer One",
        moduleKey: "CERTIFICATE",
        actionType: "UPLOADED",
        recordId: "cert_1",
        recordTitle: "Crane-01 TPI.pdf",
        summaryText: "Uploaded TPI certificate for Mobile Crane",
        createdAt: now,
      })
    );
    await assertSucceeds(superDb.collection("workspaceNotifications").where("workspaceId", "==", WS_ID).get());
  });

  test("Zoho-style email pre-approval and invite auto-approval enforce zero-trust server checks", async () => {
    await testEnv.clearFirestore();
    await seedWorkspace();
    const now = recentTimestamp();
    const superDb = dbFor(SUPER_ADMIN_UID, SUPER_ADMIN_EMAIL);
    const officerDb = dbFor(OFFICER_UID, "officer1@site.com");
    const preApprovedUid = "preapproved_ehs_uid";
    const preApprovedEmail = "gopi.ehs@gmail.com";
    const preApprovedDb = dbFor(preApprovedUid, preApprovedEmail);
    const randomUid = "random_joiner_uid";
    const randomDb = dbFor(randomUid, "random.user@gmail.com");

    // Regular officer CANNOT create pre-approval entries
    await assertFails(
      officerDb.collection("workspacePreApprovals").doc(preApprovedEmail).set({
        workspaceId: WS_ID,
        email: preApprovedEmail,
        displayName: "Gopi",
        assignedRole: "OFFICER",
        active: true,
        createdByUid: OFFICER_UID,
        createdAt: now,
        updatedAt: now,
      })
    );

    // Manager creates pre-approval entry for Gopi as FIRST_AIDER
    await assertSucceeds(
      superDb.collection("workspacePreApprovals").doc(preApprovedEmail).set({
        workspaceId: WS_ID,
        email: preApprovedEmail,
        displayName: "Gopi",
        assignedRole: "FIRST_AIDER",
        active: true,
        createdByUid: SUPER_ADMIN_UID,
        createdAt: now,
        updatedAt: now,
      })
    );

    // Pre-approved user can read their own pre-approval doc; another user cannot
    await assertSucceeds(preApprovedDb.collection("workspacePreApprovals").doc(preApprovedEmail).get());
    await assertFails(randomDb.collection("workspacePreApprovals").doc(preApprovedEmail).get());

    // Pre-approved user CANNOT escalate role to MANAGER
    await assertFails(
      preApprovedDb.collection("workspaces").doc(WS_ID).collection("members").doc(preApprovedUid).set({
        uid: preApprovedUid,
        workspaceId: WS_ID,
        email: preApprovedEmail,
        displayName: "Gopi",
        role: "MANAGER",
        status: "APPROVED",
        approvedByUid: SUPER_ADMIN_UID,
        profilePhotoBase64: null,
        requestedAt: now,
        updatedAt: now,
      })
    );

    // Pre-approved user CAN self-enroll as APPROVED with exact assignedRole FIRST_AIDER
    await assertSucceeds(
      preApprovedDb.collection("workspaces").doc(WS_ID).collection("members").doc(preApprovedUid).set({
        uid: preApprovedUid,
        workspaceId: WS_ID,
        email: preApprovedEmail,
        displayName: "Gopi",
        role: "FIRST_AIDER",
        status: "APPROVED",
        approvedByUid: SUPER_ADMIN_UID,
        profilePhotoBase64: null,
        requestedAt: now,
        updatedAt: now,
      })
    );

    // Non-pre-approved user CANNOT self-approve while autoApproveInviteJoins is false
    await assertFails(
      randomDb.collection("workspaces").doc(WS_ID).collection("members").doc(randomUid).set({
        uid: randomUid,
        workspaceId: WS_ID,
        email: "random.user@gmail.com",
        displayName: "Random User",
        role: "OFFICER",
        status: "APPROVED",
        approvedByUid: "AUTO_INVITE",
        profilePhotoBase64: null,
        requestedAt: now,
        updatedAt: now,
      })
    );

    // Manager toggles autoApproveInviteJoins = true on workspace
    await assertSucceeds(
      superDb.collection("workspaces").doc(WS_ID).update({
        autoApproveInviteJoins: true,
        updatedAt: recentTimestamp(400),
      })
    );

    // Still CANNOT self-elevate to MANAGER via invite auto-approve
    await assertFails(
      randomDb.collection("workspaces").doc(WS_ID).collection("members").doc(randomUid).set({
        uid: randomUid,
        workspaceId: WS_ID,
        email: "random.user@gmail.com",
        displayName: "Random User",
        role: "MANAGER",
        status: "APPROVED",
        approvedByUid: "AUTO_INVITE",
        profilePhotoBase64: null,
        requestedAt: now,
        updatedAt: now,
      })
    );

    // CAN auto-approve strictly as OFFICER with AUTO_INVITE
    await assertSucceeds(
      randomDb.collection("workspaces").doc(WS_ID).collection("members").doc(randomUid).set({
        uid: randomUid,
        workspaceId: WS_ID,
        email: "random.user@gmail.com",
        displayName: "Random User",
        role: "OFFICER",
        status: "APPROVED",
        approvedByUid: "AUTO_INVITE",
        profilePhotoBase64: null,
        requestedAt: now,
        updatedAt: now,
      })
    );
  });

  test("Org Chart nodes allow Manager edits, all approved member reads, and deny officers/outsiders", async () => {
    await testEnv.clearFirestore();
    await seedWorkspace();
    const now = recentTimestamp();
    const superDb = dbFor(SUPER_ADMIN_UID, SUPER_ADMIN_EMAIL);
    const officerDb = dbFor(OFFICER_UID, "officer1@site.com");
    const outsiderDb = dbFor(OUTSIDER_UID, "outsider@other.com");

    const nodePayload = {
      workspaceId: WS_ID,
      userId: SUPER_ADMIN_UID,
      fullName: "Binu T Mathew",
      designation: "General Manager",
      department: "Management",
      parentNodeId: "",
      tierLevel: 0,
      sortOrder: 1,
      phoneNumber: "+919876543210",
      whatsappNumber: "+919876543210",
      email: "binu.mathew@gmail.com",
      siteZone: "Site Head Office",
      isEmergencyResponder: true,
      autoApproveLogin: false,
      autoApproveRole: "MANAGER",
      notes: "Site Head",
      createdAt: now,
      updatedAt: now,
    };

    // Officer CANNOT create org chart node
    await assertFails(
      officerDb.collection("orgChartNodes").doc("node_gm").set({
        ...nodePayload,
        userId: OFFICER_UID,
      })
    );

    // Manager CAN create org chart node
    await assertSucceeds(superDb.collection("orgChartNodes").doc("node_gm").set(nodePayload));

    // All approved members CAN list and read org chart nodes
    await assertSucceeds(officerDb.collection("orgChartNodes").where("workspaceId", "==", WS_ID).get());
    await assertSucceeds(officerDb.collection("orgChartNodes").doc("node_gm").get());

    // Officer CANNOT edit or delete org chart node
    await assertFails(
      officerDb.collection("orgChartNodes").doc("node_gm").update({
        phoneNumber: "+910000000000",
        updatedAt: recentTimestamp(300),
      })
    );
    await assertFails(officerDb.collection("orgChartNodes").doc("node_gm").delete());

    // Outsider CANNOT read org chart node
    await assertFails(outsiderDb.collection("orgChartNodes").doc("node_gm").get());
  });

  test("HIRA, JSA & WMS PDF reference docs allow Manager writes, approved staff reads, and enforce PDF-only + RBAC", async () => {
    await testEnv.clearFirestore();
    await seedWorkspace();
    const now = recentTimestamp();
    const superDb = dbFor(SUPER_ADMIN_UID, SUPER_ADMIN_EMAIL);
    const officerDb = dbFor(OFFICER_UID, "officer1@site.com");
    const outsiderDb = dbFor(OUTSIDER_UID, "outsider@other.com");

    const refDoc = {
      workspaceId: WS_ID,
      userId: SUPER_ADMIN_UID,
      uploadedBy: "R H Singh Kshatri",
      category: "HIRA",
      title: "Cleanroom AHU Erection HIRA",
      documentNumber: "ICLEAN-HIRA-001",
      revisionNumber: "Rev 02",
      activityOrArea: "Cleanroom Level 2",
      effectiveDateIso: "2026-12-08",
      notes: "Approved by EHS Lead",
      fileName: "cleanroom_ahu_hira.pdf",
      mimeType: "application/pdf",
      fileSizeBytes: 120400,
      chunkCount: 1,
      fileRevisionId: "rev1234567890",
      createdAt: now,
      updatedAt: now,
    };

    const refChunk = {
      workspaceId: WS_ID,
      userId: SUPER_ADMIN_UID,
      documentId: "ref_hira_001",
      fileRevisionId: "rev1234567890",
      chunkIndex: 0,
      totalChunks: 1,
      dataBase64: "JVBERi0xLjQK",
      createdAt: now,
    };

    // Officer CANNOT upload HIRA/JSA/WMS reference document or chunk
    await assertFails(
      officerDb.collection("siteReferenceDocuments").doc("ref_hira_001").set({
        ...refDoc,
        userId: OFFICER_UID,
      })
    );
    await assertFails(
      officerDb.collection("siteReferenceFileChunks").doc("ref_hira_001_rev1234567890_0").set({
        ...refChunk,
        userId: OFFICER_UID,
      })
    );

    // Non-PDF mimeType is REJECTED even for Manager
    await assertFails(
      superDb.collection("siteReferenceDocuments").doc("ref_hira_001").set({
        ...refDoc,
        mimeType: "image/png",
      })
    );

    // Manager CAN upload PDF chunk and metadata
    await assertSucceeds(
      superDb.collection("siteReferenceFileChunks").doc("ref_hira_001_rev1234567890_0").set(refChunk)
    );
    await assertSucceeds(
      superDb.collection("siteReferenceDocuments").doc("ref_hira_001").set(refDoc)
    );

    // Approved Officer CAN list & read both document metadata and PDF chunk
    await assertSucceeds(
      officerDb.collection("siteReferenceDocuments").where("workspaceId", "==", WS_ID).get()
    );
    await assertSucceeds(
      officerDb.collection("siteReferenceFileChunks")
        .where("workspaceId", "==", WS_ID)
        .where("documentId", "==", "ref_hira_001")
        .get()
    );

    // Officer CANNOT update or delete
    await assertFails(
      officerDb.collection("siteReferenceDocuments").doc("ref_hira_001").update({
        revisionNumber: "Rev 03",
        updatedAt: recentTimestamp(300),
      })
    );
    await assertFails(officerDb.collection("siteReferenceDocuments").doc("ref_hira_001").delete());

    // Manager CAN update metadata and delete
    await assertSucceeds(
      superDb.collection("siteReferenceDocuments").doc("ref_hira_001").update({
        revisionNumber: "Rev 03",
        updatedAt: recentTimestamp(300),
      })
    );

    // Outsider CANNOT read
    await assertFails(outsiderDb.collection("siteReferenceDocuments").doc("ref_hira_001").get());
    await assertFails(
      outsiderDb.collection("siteReferenceFileChunks").doc("ref_hira_001_rev1234567890_0").get()
    );
  });

  test("appReleases/current: Super-Admin-only broadcast writes, HTTPS URL validation, signed-in reads", async () => {
    const adminCtx = testEnv.authenticatedContext("platform_admin_uid", {
      email: "rhsingh411@gmail.com",
    });
    const officerCtx = testEnv.authenticatedContext(OFFICER_UID, {
      email: "officer@site.com",
    });
    const unauthCtx = testEnv.unauthenticatedContext();

    const adminDb = adminCtx.firestore();
    const officerDb = officerCtx.firestore();
    const unauthDb = unauthCtx.firestore();

    const validRelease = {
      latestVersionCode: 2,
      latestVersionName: "1.1.0",
      minSupportedVersionCode: 1,
      releaseTitle: "Sentinel Safe v1.1.0 Available",
      releaseNotes: "Fixed Excel/PDF sharing, added photo preview sharing, and parallel updates.",
      updateUrl: "https://play.google.com/store/apps/details?id=com.aistudio.sentinelsafe.qvrmzk",
      forceUpdate: false,
      publishedByEmail: "rhsingh411@gmail.com",
      updatedAt: recentTimestamp(1000),
    };

    // Officer CANNOT write app release broadcast
    await assertFails(officerDb.collection("appReleases").doc("current").set(validRelease));

    // Super-Admin CANNOT write non-HTTPS update URL (security validation)
    await assertFails(
      adminDb.collection("appReleases").doc("current").set({
        ...validRelease,
        updateUrl: "http://insecure.example.com/app.apk",
      })
    );

    // Super-Admin CANNOT write minSupportedVersionCode > latestVersionCode
    await assertFails(
      adminDb.collection("appReleases").doc("current").set({
        ...validRelease,
        minSupportedVersionCode: 5,
      })
    );

    // Super-Admin CAN publish valid release broadcast
    await assertSucceeds(adminDb.collection("appReleases").doc("current").set(validRelease));

    // Any signed-in user CAN get appReleases/current
    await assertSucceeds(officerDb.collection("appReleases").doc("current").get());

    // Unauthenticated user CANNOT get appReleases/current
    await assertFails(unauthDb.collection("appReleases").doc("current").get());

    // Listing or deleting appReleases is DENIED
    await assertFails(officerDb.collection("appReleases").get());
    await assertFails(adminDb.collection("appReleases").doc("current").delete());
  });

  test("workspaceNotifications allow author self-cleanup and manager delete, while denying non-author officer delete", async () => {
    await testEnv.clearFirestore();
    await seedWorkspace();
    const now = recentTimestamp();
    const superDb = dbFor(SUPER_ADMIN_UID, SUPER_ADMIN_EMAIL);
    const officerDb = dbFor(OFFICER_UID, "officer1@site.com");

    // Officer creates own notification
    await assertSucceeds(
      officerDb.collection("workspaceNotifications").doc("ntf_officer_1").set({
        workspaceId: WS_ID,
        actorUid: OFFICER_UID,
        actorName: "Officer One",
        moduleKey: "OBSERVATION",
        actionType: "UPLOADED",
        recordId: "obs_123",
        recordTitle: "Cable hazard",
        summaryText: "Logged unsafe condition",
        createdAt: now,
      })
    );

    // Manager creates manager notification
    await assertSucceeds(
      superDb.collection("workspaceNotifications").doc("ntf_manager_1").set({
        workspaceId: WS_ID,
        actorUid: SUPER_ADMIN_UID,
        actorName: "R H Singh Kshatri",
        moduleKey: "SITE_REFERENCE",
        actionType: "UPLOADED",
        recordId: "ref_hira_001",
        recordTitle: "HIRA PDF",
        summaryText: "Uploaded HIRA PDF (Rev 00)",
        createdAt: now,
      })
    );

    // Officer CANNOT delete Manager's notification
    await assertFails(officerDb.collection("workspaceNotifications").doc("ntf_manager_1").delete());

    // Officer CAN delete own notification when deleting own record
    await assertSucceeds(officerDb.collection("workspaceNotifications").doc("ntf_officer_1").delete());

    // Manager CAN delete any workspace notification
    await assertSucceeds(superDb.collection("workspaceNotifications").doc("ntf_manager_1").delete());
  });
});
