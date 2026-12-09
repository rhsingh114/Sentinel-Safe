package com.example.ui.screens.dailyops

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AssignmentTurnedIn
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material.icons.filled.TableView
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.dailyops.AuditEditEntry
import com.example.data.dailyops.DailyEditWindowState
import com.example.data.dailyops.DailyLockPolicy
import com.example.data.dailyops.DailyManpowerCalculator
import com.example.data.dailyops.DailyManpowerLog
import com.example.data.dailyops.DailyManpowerRow
import com.example.data.dailyops.DailyPermitCalculator
import com.example.data.dailyops.DailyPermitLog
import com.example.data.export.DocumentSaveHelper
import com.example.ui.components.EmptyModuleState
import com.example.ui.components.IsoDatePickerField
import com.example.ui.components.RenameDocumentDialog
import com.example.ui.components.StatusPill
import com.example.ui.components.todayIsoDate
import com.example.ui.theme.SentinelColors
import com.example.ui.viewmodel.DailyOperationsViewModel
import com.example.ui.shortcuts.AssistantActionRequest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DailyOperationsScreen(
    viewModel: DailyOperationsViewModel,
    currentUid: String,
    isManager: Boolean,
    initialTab: Int = 0,
    actionRequest: AssistantActionRequest? = null
) {
    val rows by viewModel.chronologicalManpowerRows.collectAsStateWithLifecycle()
    val permitLogs by viewModel.dailyPermitLogs.collectAsStateWithLifecycle()
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()
    val message by viewModel.message.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }
    val colors = SentinelColors.current

    var selectedTab by rememberSaveable { mutableIntStateOf(initialTab.coerceIn(0, 1)) }
    var editingManpower by remember { mutableStateOf<DailyManpowerLog?>(null) }
    var showManpowerForm by remember { mutableStateOf(false) }
    var editingPermit by remember { mutableStateOf<DailyPermitLog?>(null) }
    var showPermitForm by remember { mutableStateOf(false) }
    var auditHistoryToShow by remember { mutableStateOf<List<AuditEditEntry>?>(null) }
    var pendingExportKind by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(actionRequest?.id) {
        val req = actionRequest ?: return@LaunchedEffect
        val tab = req.targetTab?.coerceIn(0, 1) ?: initialTab.coerceIn(0, 1)
        selectedTab = tab
        if (req.openCreateDialog) {
            if (tab == 0) {
                editingManpower = null
                showManpowerForm = true
            } else {
                editingPermit = null
                showPermitForm = true
            }
        }
    }

    val manpowerXlsxLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument(DocumentSaveHelper.MIME_XLSX)
    ) { uri -> if (uri != null) viewModel.exportManpowerXlsx(uri) }
    val manpowerPdfLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument(DocumentSaveHelper.MIME_PDF)
    ) { uri -> if (uri != null) viewModel.exportManpowerPdf(uri) }
    val permitXlsxLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument(DocumentSaveHelper.MIME_XLSX)
    ) { uri -> if (uri != null) viewModel.exportDailyPermitsXlsx(uri) }
    val permitPdfLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument(DocumentSaveHelper.MIME_PDF)
    ) { uri -> if (uri != null) viewModel.exportDailyPermitsPdf(uri) }

    LaunchedEffect(message) {
        message?.let {
            snackbarHostState.showSnackbar(it)
            viewModel.clearMessage()
        }
    }

    if (showManpowerForm) {
        ManpowerEntryFormScreen(
            existing = editingManpower,
            currentUid = currentUid,
            isManager = isManager,
            isBusy = isBusy,
            onBack = { showManpowerForm = false; editingManpower = null },
            onSave = { dateIso, dStaff, dWorkers, dHrs, nStaff, nWorkers, nHrs, remarks, auditReason ->
                viewModel.saveManpower(dateIso, dStaff, dWorkers, dHrs, nStaff, nWorkers, nHrs, remarks, auditReason) {
                    showManpowerForm = false
                    editingManpower = null
                }
            }
        )
        return
    }

    if (showPermitForm) {
        DailyPermitEntryFormScreen(
            existing = editingPermit,
            currentUid = currentUid,
            isManager = isManager,
            isBusy = isBusy,
            onBack = { showPermitForm = false; editingPermit = null },
            onSave = { dateIso, customSerial, dHot, dGen, dLift, dHgt, dOth, nHot, nGen, nLift, nHgt, nOth, remarks, auditReason ->
                viewModel.saveDailyPermits(
                    dateIso, customSerial, dHot, dGen, dLift, dHgt, dOth,
                    nHot, nGen, nLift, nHgt, nOth, remarks, auditReason
                ) {
                    showPermitForm = false
                    editingPermit = null
                }
            }
        )
        return
    }

    Scaffold(
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(snackbarHostState) },
        floatingActionButton = {
            FloatingActionButton(
                onClick = {
                    if (selectedTab == 0) {
                        editingManpower = null
                        showManpowerForm = true
                    } else {
                        editingPermit = null
                        showPermitForm = true
                    }
                },
                containerColor = colors.emeraldHeader,
                contentColor = MaterialTheme.colorScheme.onPrimary,
                modifier = Modifier.testTag("add_daily_log_fab")
            ) {
                Icon(Icons.Filled.Add, contentDescription = "Log Daily Entry")
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            PrimaryTabRow(selectedTabIndex = selectedTab) {
                Tab(
                    selected = selectedTab == 0,
                    onClick = { selectedTab = 0 },
                    text = { Text("Daily Manpower (${rows.size})") },
                    modifier = Modifier.testTag("tab_daily_manpower")
                )
                Tab(
                    selected = selectedTab == 1,
                    onClick = { selectedTab = 1 },
                    text = { Text("Permit Summary (${permitLogs.size})") },
                    modifier = Modifier.testTag("tab_daily_permits")
                )
            }
            if (isBusy) LinearProgressIndicator(modifier = Modifier.fillMaxWidth())

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = { pendingExportKind = if (selectedTab == 0) "manpower_xlsx" else "permit_xlsx" },
                    modifier = Modifier.weight(1f).testTag("export_daily_xlsx_button")
                ) {
                    Icon(Icons.Filled.TableView, contentDescription = "Export Excel", modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Excel (.xlsx)")
                }
                OutlinedButton(
                    onClick = { pendingExportKind = if (selectedTab == 0) "manpower_pdf" else "permit_pdf" },
                    modifier = Modifier.weight(1f).testTag("export_daily_pdf_button")
                ) {
                    Icon(Icons.Filled.PictureAsPdf, contentDescription = "Export PDF", modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("PDF (Landscape)")
                }
            }

            if (selectedTab == 0) {
                ManpowerTabBody(
                    rows = rows.reversed(),
                    currentUid = currentUid,
                    isManager = isManager,
                    onEdit = { log -> editingManpower = log; showManpowerForm = true },
                    onViewHistory = { auditHistoryToShow = it },
                    onDelete = { viewModel.deleteManpower(it.id) }
                )
            } else {
                DailyPermitTabBody(
                    logs = permitLogs,
                    currentUid = currentUid,
                    isManager = isManager,
                    onEdit = { log -> editingPermit = log; showPermitForm = true },
                    onViewHistory = { auditHistoryToShow = it },
                    onDelete = { viewModel.deleteDailyPermit(it.id) }
                )
            }
        }
    }

    pendingExportKind?.let { kind ->
        val ctx = androidx.compose.ui.platform.LocalContext.current
        val isXlsx = kind.endsWith("xlsx")
        val defaultName = when (kind) {
            "manpower_xlsx" -> "Daily_Manpower_Register_${todayIsoDate()}"
            "manpower_pdf" -> "Daily_Manpower_Register_${todayIsoDate()}"
            "permit_xlsx" -> "Daily_Work_Permit_Summary_${todayIsoDate()}"
            else -> "Daily_Work_Permit_Summary_${todayIsoDate()}"
        }
        RenameDocumentDialog(
            title = if (isXlsx) "Export Excel Register" else "Export Landscape PDF",
            defaultFileName = defaultName,
            extension = if (isXlsx) "xlsx" else "pdf",
            onDismiss = { pendingExportKind = null },
            onShareNow = { fileName ->
                pendingExportKind = null
                when (kind) {
                    "manpower_xlsx" -> viewModel.shareManpowerXlsx(ctx, fileName)
                    "manpower_pdf" -> viewModel.shareManpowerPdf(ctx, fileName)
                    "permit_xlsx" -> viewModel.shareDailyPermitsXlsx(ctx, fileName)
                    "permit_pdf" -> viewModel.shareDailyPermitsPdf(ctx, fileName)
                }
            },
            onSaveToDevice = { fileName ->
                pendingExportKind = null
                when (kind) {
                    "manpower_xlsx" -> manpowerXlsxLauncher.launch(fileName)
                    "manpower_pdf" -> manpowerPdfLauncher.launch(fileName)
                    "permit_xlsx" -> permitXlsxLauncher.launch(fileName)
                    "permit_pdf" -> permitPdfLauncher.launch(fileName)
                }
            }
        )
    }

    auditHistoryToShow?.let { entries ->
        AlertDialog(
            onDismissRequest = { auditHistoryToShow = null },
            title = { Text("Manager Audit Override History") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    entries.reversed().forEach { e ->
                        val ts = remember(e.editedAtMillis) {
                            SimpleDateFormat("dd MMM yyyy, HH:mm", Locale.US).format(Date(e.editedAtMillis))
                        }
                        Surface(
                            shape = MaterialTheme.shapes.small,
                            color = colors.mutedSurface
                        ) {
                            Column(modifier = Modifier.fillMaxWidth().padding(10.dp)) {
                                Text("${e.editedByName} · $ts", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                                Text("Reason: ${e.reason}", style = MaterialTheme.typography.bodySmall)
                                if (e.summary.isNotBlank()) {
                                    Text(e.summary, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { auditHistoryToShow = null }) { Text("Close") }
            }
        )
    }
}

@Composable
private fun ManpowerTabBody(
    rows: List<DailyManpowerRow>,
    currentUid: String,
    isManager: Boolean,
    onEdit: (DailyManpowerLog) -> Unit,
    onViewHistory: (List<AuditEditEntry>) -> Unit,
    onDelete: (DailyManpowerLog) -> Unit
) {
    val colors = SentinelColors.current
    val latest = rows.firstOrNull()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 92.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (latest != null) {
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = colors.emeraldHeader),
                    shape = MaterialTheme.shapes.large
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            "Cumulative Safe Man-Hours",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.85f)
                        )
                        Text(
                            DailyManpowerCalculator.formatNumber(latest.cumulativeManHours),
                            style = MaterialTheme.typography.headlineMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = MaterialTheme.colorScheme.onPrimary
                        )
                        Spacer(Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                            Text(
                                "Man-Days: ${latest.cumulativeManDays}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onPrimary
                            )
                            Text(
                                "Working Days: ${latest.cumulativeWorkingDays}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onPrimary
                            )
                        }
                    }
                }
            }
        }

        if (rows.isEmpty()) {
            item {
                EmptyModuleState(
                    icon = Icons.Filled.Groups,
                    title = "No Daily Manpower Logs",
                    subtitle = "Tap + to record today's Day & Night shift personnel and safe man-hours."
                )
            }
        } else {
            items(rows, key = { it.log.id }) { row ->
                val log = row.log
                val lockState = remember(log.createdAtMillis, log.userId, currentUid, isManager) {
                    DailyLockPolicy.evaluate(log.createdAtMillis, log.userId, currentUid, isManager)
                }
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, colors.cardBorder),
                    shape = MaterialTheme.shapes.medium
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(log.displayDate, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                Text(
                                    "By ${log.submittedByName.ifBlank { "Officer" }}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            LockStatusBadge(lockState)
                        }
                        Spacer(Modifier.height(10.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            MetricMini("Day Shift", "${log.dayStaff}S + ${log.dayWorkers}W · ${DailyManpowerCalculator.formatPlainNumber(log.dayManHours)} mh")
                            MetricMini("Night Shift", "${log.nightStaff}S + ${log.nightWorkers}W · ${DailyManpowerCalculator.formatPlainNumber(log.nightManHours)} mh")
                        }
                        Spacer(Modifier.height(8.dp))
                        HorizontalDivider(color = colors.cardBorder)
                        Spacer(Modifier.height(8.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                "Total: ${log.manDaysPerDay} personnel · ${DailyManpowerCalculator.formatNumber(log.totalManHoursPerDay)} man-hrs",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = colors.emeraldHeader
                            )
                            Row {
                                if (log.editHistory.isNotEmpty()) {
                                    IconButton(onClick = { onViewHistory(log.editHistory) }) {
                                        Icon(Icons.Filled.History, contentDescription = "Audit history", tint = colors.amberAccent)
                                    }
                                }
                                if (lockState.canEdit) {
                                    IconButton(onClick = { onEdit(log) }) {
                                        Icon(Icons.Filled.Edit, contentDescription = "Edit manpower log")
                                    }
                                }
                                if (isManager) {
                                    IconButton(onClick = { onDelete(log) }) {
                                        Icon(Icons.Filled.Delete, contentDescription = "Delete manpower log", tint = colors.danger)
                                    }
                                }
                            }
                        }
                        if (log.remarks.isNotBlank()) {
                            Text(log.remarks, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DailyPermitTabBody(
    logs: List<DailyPermitLog>,
    currentUid: String,
    isManager: Boolean,
    onEdit: (DailyPermitLog) -> Unit,
    onViewHistory: (List<AuditEditEntry>) -> Unit,
    onDelete: (DailyPermitLog) -> Unit
) {
    val colors = SentinelColors.current
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 92.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (logs.isEmpty()) {
            item {
                EmptyModuleState(
                    icon = Icons.Filled.AssignmentTurnedIn,
                    title = "No Daily Permit Summaries",
                    subtitle = "Tap + to record Day & Night shift permit counts (Hot Work, Cold, Lifting, Height, Other)."
                )
            }
        } else {
            items(logs, key = { it.id }) { log ->
                val lockState = remember(log.createdAtMillis, log.userId, currentUid, isManager) {
                    DailyLockPolicy.evaluate(log.createdAtMillis, log.userId, currentUid, isManager)
                }
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, colors.cardBorder),
                    shape = MaterialTheme.shapes.medium
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text("${log.displayDate}  (#${log.formattedSerial})", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                Text(
                                    "By ${log.submittedByName.ifBlank { "Officer" }}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            LockStatusBadge(lockState)
                        }
                        Spacer(Modifier.height(8.dp))
                        Text(
                            "Day (${log.totalDayPermits}): Hot ${log.dayHotWork} · Cold ${log.dayGeneralCold} · Lift ${log.dayLifting} · Height ${log.dayHeight} · Other ${log.dayOtherPermits}",
                            style = MaterialTheme.typography.bodySmall
                        )
                        Text(
                            "Night (${log.totalNightPermits}): Hot ${log.nightHotWork} · Cold ${log.nightGeneralCold} · Lift ${log.nightLifting} · Height ${log.nightHeight} · Other ${log.nightOtherPermits}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(Modifier.height(8.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            StatusPill(
                                label = "Grand Total: ${log.grandTotal} Permits",
                                containerColor = colors.emeraldSoft,
                                contentColor = colors.emeraldHeader
                            )
                            Row {
                                if (log.editHistory.isNotEmpty()) {
                                    IconButton(onClick = { onViewHistory(log.editHistory) }) {
                                        Icon(Icons.Filled.History, contentDescription = "Audit history", tint = colors.amberAccent)
                                    }
                                }
                                if (lockState.canEdit) {
                                    IconButton(onClick = { onEdit(log) }) {
                                        Icon(Icons.Filled.Edit, contentDescription = "Edit permit log")
                                    }
                                }
                                if (isManager) {
                                    IconButton(onClick = { onDelete(log) }) {
                                        Icon(Icons.Filled.Delete, contentDescription = "Delete permit log", tint = colors.danger)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LockStatusBadge(state: DailyEditWindowState) {
    val colors = SentinelColors.current
    when (state) {
        is DailyEditWindowState.EditableWithinWindow -> StatusPill(
            label = DailyLockPolicy.formatRemaining(state.remainingMillis),
            containerColor = colors.emeraldSoft,
            contentColor = colors.emeraldHeader
        )
        DailyEditWindowState.ManagerAuditOverrideRequired -> StatusPill(
            label = "Audit Edit",
            containerColor = colors.amberSoft,
            contentColor = colors.amberAccent
        )
        DailyEditWindowState.LockedAfter24Hours -> Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Filled.Lock, contentDescription = "Locked", tint = colors.danger, modifier = Modifier.size(14.dp))
            Spacer(Modifier.width(4.dp))
            Text("Locked (24h)", style = MaterialTheme.typography.labelSmall, color = colors.danger, fontWeight = FontWeight.Bold)
        }
        DailyEditWindowState.ReadOnlyOtherMember -> StatusPill(
            label = "View Only",
            containerColor = colors.mutedSurface,
            contentColor = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
private fun MetricMini(label: String, value: String) {
    Column {
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold)
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ManpowerEntryFormScreen(
    existing: DailyManpowerLog?,
    currentUid: String,
    isManager: Boolean,
    isBusy: Boolean,
    onBack: () -> Unit,
    onSave: (String, Int, Int, Double, Int, Int, Double, String, String) -> Unit
) {
    BackHandler { onBack() }
    val colors = SentinelColors.current
    val lockState = remember(existing, currentUid, isManager) {
        if (existing == null) DailyEditWindowState.EditableWithinWindow(0L)
        else DailyLockPolicy.evaluate(existing.createdAtMillis, existing.userId, currentUid, isManager)
    }

    var dateIso by remember { mutableStateOf(existing?.dateIso ?: todayIsoDate()) }
    var dayStaff by remember { mutableStateOf((existing?.dayStaff ?: 0).toString()) }
    var dayWorkers by remember { mutableStateOf((existing?.dayWorkers ?: 0).toString()) }
    var dayHrs by remember { mutableStateOf(if (existing != null) DailyManpowerCalculator.formatPlainNumber(existing.dayWorkingHours) else "8") }
    var nightStaff by remember { mutableStateOf((existing?.nightStaff ?: 0).toString()) }
    var nightWorkers by remember { mutableStateOf((existing?.nightWorkers ?: 0).toString()) }
    var nightHrs by remember { mutableStateOf(if (existing != null) DailyManpowerCalculator.formatPlainNumber(existing.nightWorkingHours) else "0") }
    var remarks by remember { mutableStateOf(existing?.remarks.orEmpty()) }
    var auditReason by remember { mutableStateOf("") }

    val preview = DailyManpowerCalculator.calculate(
        dayStaff.toIntOrNull() ?: 0,
        dayWorkers.toIntOrNull() ?: 0,
        dayHrs.toDoubleOrNull() ?: 0.0,
        nightStaff.toIntOrNull() ?: 0,
        nightWorkers.toIntOrNull() ?: 0,
        nightHrs.toDoubleOrNull() ?: 0.0
    )

    Scaffold(
        contentWindowInsets = WindowInsets.systemBars,
        topBar = {
            TopAppBar(
                title = { Text(if (existing == null) "Log Daily Manpower" else "Edit Manpower · ${existing.displayDate}") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                }
            )
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            IsoDatePickerField(
                label = "Date",
                isoDate = dateIso,
                onDateSelected = { dateIso = it },
                enabled = existing == null
            )

            Text("Day Shift", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = colors.emeraldHeader)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumField("Staff (A)", dayStaff, { dayStaff = it }, Modifier.weight(1f))
                NumField("Workers (B)", dayWorkers, { dayWorkers = it }, Modifier.weight(1f))
                NumField("Hours (E)", dayHrs, { dayHrs = it }, Modifier.weight(1f), decimal = true)
            }

            Text("Night Shift", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = colors.emeraldHeader)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumField("Staff (C)", nightStaff, { nightStaff = it }, Modifier.weight(1f))
                NumField("Workers (D)", nightWorkers, { nightWorkers = it }, Modifier.weight(1f))
                NumField("Hours (G)", nightHrs, { nightHrs = it }, Modifier.weight(1f), decimal = true)
            }

            Card(
                colors = CardDefaults.cardColors(containerColor = colors.emeraldSoft),
                shape = MaterialTheme.shapes.medium
            ) {
                Column(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("Live Corporate Formula Preview", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold, color = colors.emeraldHeader)
                    Text("Day Man-Hours (F): ${DailyManpowerCalculator.formatNumber(preview.dayManHours)}", style = MaterialTheme.typography.bodySmall)
                    Text("Night Man-Hours (H): ${DailyManpowerCalculator.formatNumber(preview.nightManHours)}", style = MaterialTheme.typography.bodySmall)
                    Text("Man-Days / Day: ${preview.manDaysPerDay}   |   Working Hrs/Day: ${DailyManpowerCalculator.formatPlainNumber(preview.workingHoursPerDay)}", style = MaterialTheme.typography.bodySmall)
                    Text("Total Safe Man-Hours: ${DailyManpowerCalculator.formatNumber(preview.totalManHoursPerDay)}", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = colors.emeraldHeader)
                }
            }

            OutlinedTextField(
                value = remarks,
                onValueChange = { remarks = it },
                label = { Text("Remarks / Shift Notes") },
                minLines = 2,
                modifier = Modifier.fillMaxWidth()
            )

            if (lockState.requiresAuditReason) {
                OutlinedTextField(
                    value = auditReason,
                    onValueChange = { auditReason = it },
                    label = { Text("Manager Audit Override Reason (Required after 24h)") },
                    minLines = 2,
                    modifier = Modifier.fillMaxWidth().testTag("manpower_audit_reason_input")
                )
            }

            val canSubmit = !isBusy && (!lockState.requiresAuditReason || auditReason.trim().length >= 4)
            Button(
                onClick = {
                    onSave(
                        dateIso,
                        dayStaff.toIntOrNull() ?: 0,
                        dayWorkers.toIntOrNull() ?: 0,
                        dayHrs.toDoubleOrNull() ?: 0.0,
                        nightStaff.toIntOrNull() ?: 0,
                        nightWorkers.toIntOrNull() ?: 0,
                        nightHrs.toDoubleOrNull() ?: 0.0,
                        remarks,
                        auditReason
                    )
                },
                enabled = canSubmit,
                modifier = Modifier.fillMaxWidth().height(52.dp).testTag("save_manpower_button")
            ) {
                Text(if (existing == null) "Save Daily Manpower" else "Update Manpower Log")
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DailyPermitEntryFormScreen(
    existing: DailyPermitLog?,
    currentUid: String,
    isManager: Boolean,
    isBusy: Boolean,
    onBack: () -> Unit,
    onSave: (String, String, Int, Int, Int, Int, Int, Int, Int, Int, Int, Int, String, String) -> Unit
) {
    BackHandler { onBack() }
    val colors = SentinelColors.current
    val lockState = remember(existing, currentUid, isManager) {
        if (existing == null) DailyEditWindowState.EditableWithinWindow(0L)
        else DailyLockPolicy.evaluate(existing.createdAtMillis, existing.userId, currentUid, isManager)
    }

    var dateIso by remember { mutableStateOf(existing?.dateIso ?: todayIsoDate()) }
    var customSerial by remember { mutableStateOf(existing?.customSerial.orEmpty()) }
    var dHot by remember { mutableStateOf((existing?.dayHotWork ?: 0).toString()) }
    var dGen by remember { mutableStateOf((existing?.dayGeneralCold ?: 0).toString()) }
    var dLift by remember { mutableStateOf((existing?.dayLifting ?: 0).toString()) }
    var dHgt by remember { mutableStateOf((existing?.dayHeight ?: 0).toString()) }
    var dOth by remember { mutableStateOf((existing?.dayOtherPermits ?: 0).toString()) }
    var nHot by remember { mutableStateOf((existing?.nightHotWork ?: 0).toString()) }
    var nGen by remember { mutableStateOf((existing?.nightGeneralCold ?: 0).toString()) }
    var nLift by remember { mutableStateOf((existing?.nightLifting ?: 0).toString()) }
    var nHgt by remember { mutableStateOf((existing?.nightHeight ?: 0).toString()) }
    var nOth by remember { mutableStateOf((existing?.nightOtherPermits ?: 0).toString()) }
    var remarks by remember { mutableStateOf(existing?.remarks.orEmpty()) }
    var auditReason by remember { mutableStateOf("") }

    val (dayTotal, nightTotal, grandTotal) = DailyPermitCalculator.computeTotals(
        dHot.toIntOrNull() ?: 0, dGen.toIntOrNull() ?: 0, dLift.toIntOrNull() ?: 0,
        dHgt.toIntOrNull() ?: 0, dOth.toIntOrNull() ?: 0,
        nHot.toIntOrNull() ?: 0, nGen.toIntOrNull() ?: 0, nLift.toIntOrNull() ?: 0,
        nHgt.toIntOrNull() ?: 0, nOth.toIntOrNull() ?: 0
    )

    Scaffold(
        contentWindowInsets = WindowInsets.systemBars,
        topBar = {
            TopAppBar(
                title = { Text(if (existing == null) "Log Daily Work Permits" else "Edit Permits · ${existing.displayDate}") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                }
            )
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            IsoDatePickerField(label = "Date", isoDate = dateIso, onDateSelected = { dateIso = it }, enabled = existing == null)
            OutlinedTextField(
                value = customSerial,
                onValueChange = { customSerial = it },
                label = { Text("Custom Serial No. (optional)") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            Text("Day Shift Permits (Total: $dayTotal)", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = colors.emeraldHeader)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumField("Hot Work", dHot, { dHot = it }, Modifier.weight(1f))
                NumField("Gen/Cold", dGen, { dGen = it }, Modifier.weight(1f))
                NumField("Lifting", dLift, { dLift = it }, Modifier.weight(1f))
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumField("Height", dHgt, { dHgt = it }, Modifier.weight(1f))
                NumField("Other", dOth, { dOth = it }, Modifier.weight(1f))
            }

            Text("Night Shift Permits (Total: $nightTotal)", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = colors.emeraldHeader)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumField("Hot Work", nHot, { nHot = it }, Modifier.weight(1f))
                NumField("Gen/Cold", nGen, { nGen = it }, Modifier.weight(1f))
                NumField("Lifting", nLift, { nLift = it }, Modifier.weight(1f))
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NumField("Height", nHgt, { nHgt = it }, Modifier.weight(1f))
                NumField("Other", nOth, { nOth = it }, Modifier.weight(1f))
            }

            Surface(shape = MaterialTheme.shapes.medium, color = colors.emeraldSoft) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Grand Total Issued", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = colors.emeraldHeader)
                    Text("$grandTotal Permits", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold, color = colors.emeraldHeader)
                }
            }

            OutlinedTextField(
                value = remarks,
                onValueChange = { remarks = it },
                label = { Text("Remarks") },
                minLines = 2,
                modifier = Modifier.fillMaxWidth()
            )

            if (lockState.requiresAuditReason) {
                OutlinedTextField(
                    value = auditReason,
                    onValueChange = { auditReason = it },
                    label = { Text("Manager Audit Override Reason (Required after 24h)") },
                    minLines = 2,
                    modifier = Modifier.fillMaxWidth().testTag("permit_audit_reason_input")
                )
            }

            val canSubmit = !isBusy && (!lockState.requiresAuditReason || auditReason.trim().length >= 4)
            Button(
                onClick = {
                    onSave(
                        dateIso, customSerial,
                        dHot.toIntOrNull() ?: 0, dGen.toIntOrNull() ?: 0, dLift.toIntOrNull() ?: 0,
                        dHgt.toIntOrNull() ?: 0, dOth.toIntOrNull() ?: 0,
                        nHot.toIntOrNull() ?: 0, nGen.toIntOrNull() ?: 0, nLift.toIntOrNull() ?: 0,
                        nHgt.toIntOrNull() ?: 0, nOth.toIntOrNull() ?: 0,
                        remarks, auditReason
                    )
                },
                enabled = canSubmit,
                modifier = Modifier.fillMaxWidth().height(52.dp).testTag("save_daily_permits_button")
            ) {
                Text(if (existing == null) "Save Daily Permit Summary" else "Update Permit Summary")
            }
        }
    }
}

@Composable
private fun NumField(
    label: String,
    value: String,
    onChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    decimal: Boolean = false
) {
    OutlinedTextField(
        value = value,
        onValueChange = { raw ->
            val filtered = raw.filter { it.isDigit() || (decimal && it == '.') }
            onChange(filtered)
        },
        label = { Text(label, maxLines = 1) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = if (decimal) KeyboardType.Decimal else KeyboardType.Number),
        modifier = modifier
    )
}
