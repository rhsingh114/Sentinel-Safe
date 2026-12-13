package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.FactCheck
import androidx.compose.material.icons.automirrored.filled.MenuBook
import androidx.compose.material.icons.filled.Assessment
import androidx.compose.material.icons.filled.AssignmentTurnedIn
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Contacts
import androidx.compose.material.icons.filled.FolderShared
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.HealthAndSafety
import androidx.compose.material.icons.filled.MedicalServices
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material.icons.filled.ReportProblem
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRowDefaults
import androidx.compose.material3.TabRowDefaults.tabIndicatorOffset
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.R
import com.example.data.analytics.WeeklyTrendSourceData
import com.example.data.certificates.CertificateDashboardSummary
import com.example.data.dailyops.DailyManpowerRow
import com.example.data.notifications.NotificationModuleKey
import com.example.data.notifications.WorkspaceNotification
import com.example.data.workspace.WorkspaceContext
import com.example.ui.assistant.EhsAssistantHubCard
import com.example.ui.assistant.EhsDashboardHubState
import com.example.ui.components.CompanyLogoBadge
import com.example.ui.components.HseHeroGradients
import com.example.ui.components.PulsingRiskDot
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusPill
import com.example.ui.components.UserAvatar
import com.example.ui.components.WeeklySafetyTrendCard
import com.example.ui.screens.qrcodes.TataQrCodesTabContent
import com.example.ui.shortcuts.AssistantActionRequest
import com.example.ui.theme.SentinelColors
import com.example.ui.viewmodel.TataQrCodeViewModel
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Locale

enum class SentinelRoute(val label: String) {
    DASHBOARD("Dashboard"),
    ICLEAN_EHS_DOCUMENTS("ICLEAN EHS DOCUMENTS"),
    EHS_TEAM_CONTACTS("EHS Team Contacts"),
    OBSERVATIONS("Observations"),
    GOOD_PRACTICES("Good Practices"),
    PERMITS_TBT_CHECKLIST("Permits, TBTs & Checklists"),
    KY_SHEETS("K.Y. Hazard Sheets"),
    DAILY_MANPOWER("Daily Manpower & Hours"),
    DAILY_PERMITS("Daily Work Permits"),
    NEAR_MISS_CAPA("Near Miss & CAPA"),
    FIRST_AID("First Aid Cases"),
    CERTIFICATES("TPI & PPE Certificates"),
    SAFETY_LIBRARY("Safety Library & Handbook"),
    HIRA_JSA_WMS("HIRA, JSA & WMS"),
    REPORTS("Reports & Exports"),
    TEAM_CONSOLE("Team & Access"),
    SITE_PROFILE("Site Profile"),
    PLATFORM_ADMIN_CONSOLE("Platform Admin"),
    COMPANY_ADMIN_CONSOLE("Company Admin"),
    AUDIT_AND_RECOVERY("Audit & Recovery")
}

private enum class HomeCategoryTab(
    val title: String,
    val defaultSubline: String,
    val testTagName: String
) {
    OVERVIEW("Overview", "KPIs & Trends", "home_tab_overview"),
    TATA_QR_CODES("TATA QR CODES", "16+ Forms · Chrome", "home_tab_tata_qr"),
    DAILY_OPS("Daily Ops", "Manpower, Permits & KY", "home_tab_daily_ops"),
    PERMITS_SAFETY("Permits & Safety", "TBT, Audits & Certs", "home_tab_permits_safety"),
    DOCS_TEAM("Docs & Team", "iCLEAN, Contacts & PDF", "home_tab_docs_team")
}

private data class ModuleTile(
    val route: SentinelRoute,
    val title: String,
    val subtitle: String,
    val badgeText: String,
    val icon: ImageVector,
    val accentBg: Color,
    val accentFg: Color
)

@Composable
fun DashboardScreen(
    workspaceContext: WorkspaceContext,
    openObservationsCount: Int,
    totalObservationsCount: Int,
    goodPracticesCount: Int,
    permitsAndTbtsCount: Int,
    kySheetsCount: Int,
    latestManpowerRow: DailyManpowerRow?,
    dailyPermitsCount: Int,
    openNearMissCount: Int,
    openCapaCount: Int,
    firstAidCount: Int,
    certSummary: CertificateDashboardSummary,
    recentNotifications: List<WorkspaceNotification>,
    pendingTeamCount: Int,
    siteReferenceCount: Int = 0,
    icleanDocsCount: Int = 0,
    todayManpowerLogged: Boolean = false,
    ppeConfirmedToday: Boolean = false,
    assistantHubState: EhsDashboardHubState? = null,
    weeklyTrendData: WeeklyTrendSourceData = WeeklyTrendSourceData(),
    tataQrCodeViewModel: TataQrCodeViewModel? = null,
    onAssistantAction: (AssistantActionRequest) -> Unit = {},
    onOpenDailyPpeCheck: () -> Unit = {},
    onClearActivityFeed: () -> Unit = {},
    onNavigate: (SentinelRoute) -> Unit
) {
    val colors = SentinelColors.current
    val nf = remember { NumberFormat.getNumberInstance(Locale.US) }
    val timeFmt = remember { SimpleDateFormat("dd MMM, HH:mm", Locale.US) }
    var selectedTabIndex by rememberSaveable { mutableIntStateOf(0) }
    val activeTab = HomeCategoryTab.entries[selectedTabIndex.coerceIn(0, HomeCategoryTab.entries.lastIndex)]

    val qrItemsCount = if (tataQrCodeViewModel != null) {
        val items by tataQrCodeViewModel.items.collectAsStateWithLifecycle()
        items.size
    } else 16

    val safeManHours = latestManpowerRow?.cumulativeManHours
        ?: workspaceContext.workspace.openingManHours

    val memberMap = remember(workspaceContext.teamMembers) {
        workspaceContext.teamMembers.associateBy { it.effectiveUid }
    }

    val dailyOpsTiles = remember(
        openObservationsCount,
        totalObservationsCount,
        kySheetsCount,
        safeManHours,
        dailyPermitsCount,
        colors
    ) {
        listOf(
            ModuleTile(
                route = SentinelRoute.DAILY_MANPOWER,
                title = "Daily Manpower & Hours",
                subtitle = "Day/Night shifts & cumulative hours",
                badgeText = "${nf.format(safeManHours)} Hrs",
                icon = Icons.Filled.Groups,
                accentBg = colors.closedGreenSoft,
                accentFg = colors.emeraldHeader
            ),
            ModuleTile(
                route = SentinelRoute.DAILY_PERMITS,
                title = "Daily Permit Summary",
                subtitle = "Hot, Cold, Lifting, Height & custom",
                badgeText = "$dailyPermitsCount Days",
                icon = Icons.Filled.Security,
                accentBg = Color(0xFFE0E7FF),
                accentFg = Color(0xFF3730A3)
            ),
            ModuleTile(
                route = SentinelRoute.KY_SHEETS,
                title = "K.Y. Hazard Assessment",
                subtitle = "15-item readiness check & A4 PDF",
                badgeText = "$kySheetsCount Sheets",
                icon = Icons.AutoMirrored.Filled.FactCheck,
                accentBg = colors.wipAmberSoft,
                accentFg = colors.wipAmber
            ),
            ModuleTile(
                route = SentinelRoute.OBSERVATIONS,
                title = "Observations Register",
                subtitle = "Unsafe Acts & Conditions (6+6 photos)",
                badgeText = "$openObservationsCount Open / $totalObservationsCount",
                icon = Icons.Filled.ReportProblem,
                accentBg = colors.openRedSoft,
                accentFg = colors.openRed
            )
        )
    }

    val permitsAndSafetyTiles = remember(
        permitsAndTbtsCount,
        goodPracticesCount,
        openNearMissCount,
        openCapaCount,
        firstAidCount,
        certSummary,
        colors
    ) {
        listOf(
            ModuleTile(
                route = SentinelRoute.PERMITS_TBT_CHECKLIST,
                title = "Permits, TBTs & Checklists",
                subtitle = "Registers, Edit & PDF Merger",
                badgeText = "$permitsAndTbtsCount Records",
                icon = Icons.Filled.AssignmentTurnedIn,
                accentBg = Color(0xFFE0F2FE),
                accentFg = Color(0xFF0369A1)
            ),
            ModuleTile(
                route = SentinelRoute.CERTIFICATES,
                title = "TPI & PPE Certificates",
                subtitle = "16 TPI + 12 PPE compliance & expiry",
                badgeText = "${certSummary.progressPercent}% Valid",
                icon = Icons.Filled.Verified,
                accentBg = colors.closedGreenSoft,
                accentFg = colors.closedGreen
            ),
            ModuleTile(
                route = SentinelRoute.NEAR_MISS_CAPA,
                title = "Near Miss & CAPA",
                subtitle = "5-Why RCA & Hierarchy of Controls",
                badgeText = "${openNearMissCount + openCapaCount} Open",
                icon = Icons.Filled.Warning,
                accentBg = colors.wipAmberSoft,
                accentFg = colors.wipAmber
            ),
            ModuleTile(
                route = SentinelRoute.FIRST_AID,
                title = "First Aid Reporting",
                subtitle = "Injury log, treatment & photos",
                badgeText = "$firstAidCount Cases",
                icon = Icons.Filled.MedicalServices,
                accentBg = colors.openRedSoft,
                accentFg = colors.openRed
            ),
            ModuleTile(
                route = SentinelRoute.GOOD_PRACTICES,
                title = "Good Practices",
                subtitle = "Positive safety recognition & photos",
                badgeText = "$goodPracticesCount Logged",
                icon = Icons.Filled.ThumbUp,
                accentBg = colors.closedGreenSoft,
                accentFg = colors.closedGreen
            )
        )
    }

    val topRecentNotifications = remember(recentNotifications) { recentNotifications.take(3) }
    val bannerOverlayBrush = remember(colors.darkAmbientTop, colors.emeraldHeader, colors.emeraldAccent) {
        Brush.horizontalGradient(
            colors = listOf(
                colors.darkAmbientTop.copy(alpha = 0.94f),
                colors.emeraldHeader.copy(alpha = 0.86f),
                colors.emeraldAccent.copy(alpha = 0.65f)
            )
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        // Snappy 5-Category Tab Bar with 1-Line Sublines Underneath Each Tab
        ScrollableTabRow(
            selectedTabIndex = selectedTabIndex,
            edgePadding = 12.dp,
            containerColor = MaterialTheme.colorScheme.surface,
            contentColor = colors.emeraldHeader,
            indicator = { tabPositions ->
                if (selectedTabIndex in tabPositions.indices) {
                    TabRowDefaults.SecondaryIndicator(
                        modifier = Modifier.tabIndicatorOffset(tabPositions[selectedTabIndex]),
                        height = 3.dp,
                        color = colors.emeraldHeader
                    )
                }
            },
            divider = { HorizontalDivider(color = colors.cardBorder) },
            modifier = Modifier
                .fillMaxWidth()
                .testTag("home_category_tab_row")
        ) {
            HomeCategoryTab.entries.forEachIndexed { idx, tab ->
                val selected = idx == selectedTabIndex
                val dynamicSubline = if (tab == HomeCategoryTab.TATA_QR_CODES) {
                    "${qrItemsCount.coerceAtLeast(16)} Forms · Chrome"
                } else {
                    tab.defaultSubline
                }
                Tab(
                    selected = selected,
                    onClick = { selectedTabIndex = idx },
                    modifier = Modifier.testTag(tab.testTagName),
                    text = {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(1.dp),
                            modifier = Modifier.padding(vertical = 2.dp)
                        ) {
                            Text(
                                text = tab.title,
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = if (selected) FontWeight.ExtraBold else FontWeight.SemiBold,
                                color = if (selected) colors.emeraldHeader else MaterialTheme.colorScheme.onSurface,
                                maxLines = 1
                            )
                            Text(
                                text = dynamicSubline,
                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                color = if (selected) colors.emeraldAccent else MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                )
            }
        }

        // Focused Per-Tab Content (Zero Monolithic Scroll Bottleneck)
        when (activeTab) {
            HomeCategoryTab.TATA_QR_CODES -> {
                if (tataQrCodeViewModel != null) {
                    TataQrCodesTabContent(
                        viewModel = tataQrCodeViewModel,
                        modifier = Modifier.fillMaxSize()
                    )
                }
            }

            HomeCategoryTab.OVERVIEW -> {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .testTag("dashboard_list"),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    // 1. Compact Site Hero Banner + Interactive Daily PPE Check Chip
                    item(key = "hero_banner", contentType = "hero_banner") {
                        Card(
                            shape = RoundedCornerShape(20.dp),
                            elevation = CardDefaults.cardElevation(defaultElevation = 3.dp),
                            border = BorderStroke(1.dp, colors.emeraldAccent.copy(alpha = 0.35f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(126.dp)
                        ) {
                            Box(modifier = Modifier.fillMaxSize()) {
                                Image(
                                    painter = painterResource(id = R.drawable.img_cleanroom_banner_1796744134744),
                                    contentDescription = "Site operations banner",
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize()
                                )
                                Box(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .background(bannerOverlayBrush)
                                )
                                Column(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .padding(14.dp),
                                    verticalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        CompanyLogoBadge(
                                            companyName = workspaceContext.workspace.companyName,
                                            logoBase64 = workspaceContext.workspace.logoBase64,
                                            size = 42.dp
                                        )
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = workspaceContext.workspace.companyName.ifBlank { "Sentinel Safe Site" },
                                                style = MaterialTheme.typography.titleMedium,
                                                fontWeight = FontWeight.ExtraBold,
                                                color = Color.White,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                            Text(
                                                text = "${workspaceContext.workspace.siteName} · ${workspaceContext.workspace.siteLocation}",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = Color.White.copy(alpha = 0.88f),
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Surface(
                                            shape = RoundedCornerShape(20.dp),
                                            color = Color.White.copy(alpha = 0.16f),
                                            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.22f))
                                        ) {
                                            Text(
                                                text = "${workspaceContext.currentRole.displayLabel.uppercase()} · LIVE",
                                                style = MaterialTheme.typography.labelSmall,
                                                fontWeight = FontWeight.Bold,
                                                color = Color.White,
                                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                                            )
                                        }

                                        Surface(
                                            shape = RoundedCornerShape(20.dp),
                                            color = if (ppeConfirmedToday) Color(0xFF10B981).copy(alpha = 0.30f) else Color(0xFFF59E0B),
                                            border = BorderStroke(
                                                1.dp,
                                                if (ppeConfirmedToday) Color(0xFF6EE7B7) else Color.White.copy(alpha = 0.45f)
                                            ),
                                            modifier = Modifier
                                                .clickable { onOpenDailyPpeCheck() }
                                                .testTag("dashboard_daily_ppe_chip")
                                        ) {
                                            Row(
                                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                                            ) {
                                                Icon(
                                                    imageVector = if (ppeConfirmedToday) Icons.Filled.CheckCircle else Icons.Filled.Shield,
                                                    contentDescription = "Daily PPE Check",
                                                    tint = Color.White,
                                                    modifier = Modifier.size(13.dp)
                                                )
                                                Text(
                                                    text = if (ppeConfirmedToday) "PPE Ready" else "Daily PPE Check",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontWeight = FontWeight.ExtraBold,
                                                    color = Color.White
                                                )
                                            }
                                        }

                                        if (workspaceContext.isManager && pendingTeamCount > 0) {
                                            Surface(
                                                shape = RoundedCornerShape(20.dp),
                                                color = colors.openRed,
                                                modifier = Modifier.clickable { onNavigate(SentinelRoute.TEAM_CONSOLE) }
                                            ) {
                                                Row(
                                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                                ) {
                                                    PulsingRiskDot(color = Color.White, size = 6.dp)
                                                    Text(
                                                        text = "$pendingTeamCount Pending",
                                                        style = MaterialTheme.typography.labelSmall,
                                                        fontWeight = FontWeight.Bold,
                                                        color = Color.White
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // 2. 2x2 Live Site Pulse KPI Grid
                    item(key = "kpi_grid", contentType = "kpi_grid") {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            SectionHeader("Live Site Pulse")
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                DashboardKpiCard(
                                    title = "Open Observations",
                                    valueText = nf.format(openObservationsCount),
                                    subtitle = "$totalObservationsCount total logged",
                                    accent = if (openObservationsCount > 0) colors.openRed else colors.closedGreen,
                                    showRiskDot = openObservationsCount > 0,
                                    modifier = Modifier
                                        .weight(1f)
                                        .testTag("kpi_open_observations"),
                                    onClick = { onNavigate(SentinelRoute.OBSERVATIONS) }
                                )
                                DashboardKpiCard(
                                    title = "Safe Man-Hours",
                                    valueText = nf.format(safeManHours.toLong()),
                                    subtitle = "${latestManpowerRow?.cumulativeWorkingDays ?: workspaceContext.workspace.openingWorkingDays} working days",
                                    accent = colors.emeraldHeader,
                                    showRiskDot = false,
                                    modifier = Modifier
                                        .weight(1f)
                                        .testTag("kpi_safe_manhours"),
                                    onClick = { onNavigate(SentinelRoute.DAILY_MANPOWER) }
                                )
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                DashboardKpiCard(
                                    title = "Cert Compliance",
                                    valueText = "${certSummary.progressPercent}%",
                                    subtitle = if (certSummary.expiredDocuments > 0) "${certSummary.expiredDocuments} expired · ${certSummary.expiringSoonDocuments} soon" else "${certSummary.uploadedCategories}/${certSummary.totalCategories} categories",
                                    accent = if (certSummary.expiredDocuments > 0) colors.openRed else colors.closedGreen,
                                    showRiskDot = certSummary.expiredDocuments > 0 || certSummary.expiringSoonDocuments > 0,
                                    modifier = Modifier
                                        .weight(1f)
                                        .testTag("kpi_cert_compliance"),
                                    onClick = { onNavigate(SentinelRoute.CERTIFICATES) }
                                )
                                DashboardKpiCard(
                                    title = "Incidents & CAPA",
                                    valueText = (openNearMissCount + openCapaCount).toString(),
                                    subtitle = "$firstAidCount First Aid cases",
                                    accent = if (openNearMissCount + openCapaCount > 0) colors.wipAmber else colors.closedGreen,
                                    showRiskDot = (openNearMissCount + openCapaCount) > 0,
                                    modifier = Modifier
                                        .weight(1f)
                                        .testTag("kpi_incidents"),
                                    onClick = { onNavigate(SentinelRoute.NEAR_MISS_CAPA) }
                                )
                            }
                        }
                    }

                    // 3. Interactive All-Modules EHS Assistant
                    if (assistantHubState != null) {
                        item(key = "assistant_hub", contentType = "assistant_hub") {
                            EhsAssistantHubCard(
                                hubState = assistantHubState,
                                onAction = onAssistantAction
                            )
                        }
                    }

                    // 4. Historical Weekly Safety KPI Trend Chart
                    item(key = "weekly_trend_chart", contentType = "weekly_trend_chart") {
                        WeeklySafetyTrendCard(sourceData = weeklyTrendData)
                    }

                    // 5. Compact Live "What's Updated on Site" Feed
                    item(key = "activity_header", contentType = "section_header") {
                        SectionHeader(
                            title = "What's Updated on Site",
                            trailing = if (topRecentNotifications.isNotEmpty()) {
                                {
                                    TextButton(
                                        onClick = onClearActivityFeed,
                                        modifier = Modifier.testTag("clear_activity_feed_button")
                                    ) {
                                        Text(
                                            text = "Clear",
                                            style = MaterialTheme.typography.labelLarge,
                                            fontWeight = FontWeight.SemiBold,
                                            color = colors.openRed
                                        )
                                    }
                                }
                            } else null
                        )
                    }
                    if (topRecentNotifications.isEmpty()) {
                        item(key = "activity_empty", contentType = "activity_empty") {
                            Card(
                                shape = MaterialTheme.shapes.medium,
                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                border = BorderStroke(1.dp, colors.cardBorder),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = "All clear. New observations, permits, K.Y. sheets, and site uploads appear here in real time.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.padding(14.dp)
                                )
                            }
                        }
                    } else {
                        items(
                            items = topRecentNotifications,
                            key = { it.id },
                            contentType = { "activity_item" }
                        ) { notif ->
                            val actorMember = memberMap[notif.actorUid]
                            Card(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onNavigate(notif.moduleEnum.toSentinelRoute()) },
                                shape = MaterialTheme.shapes.medium,
                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                border = BorderStroke(1.dp, colors.cardBorder)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(12.dp),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    UserAvatar(
                                        displayName = notif.actorName.ifBlank { actorMember?.displayName ?: "Member" },
                                        photoBase64 = actorMember?.profilePhotoBase64,
                                        size = 36.dp
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                text = notif.actorName.ifBlank { "Team Member" },
                                                style = MaterialTheme.typography.labelLarge,
                                                fontWeight = FontWeight.Bold,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                modifier = Modifier.weight(1f)
                                            )
                                            Text(
                                                text = notif.createdAt?.toDate()?.let { timeFmt.format(it) } ?: "Just now",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                        Text(
                                            text = notif.summaryText.ifBlank { "${notif.actionEnum.verb} ${notif.recordTitle}" },
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    Icon(
                                        Icons.AutoMirrored.Filled.ArrowForward,
                                        contentDescription = "Open module",
                                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.size(16.dp)
                                    )
                                }
                            }
                        }
                    }

                    item { Spacer(Modifier.height(24.dp)) }
                }
            }

            HomeCategoryTab.DAILY_OPS -> {
                val rows = remember(dailyOpsTiles) { dailyOpsTiles.chunked(2) }
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    item {
                        SectionHeader(
                            title = "Daily Operations & Site Registers",
                            subtitle = "Manpower logs, daily work permit tallies, K.Y. sheets & observations."
                        )
                    }
                    items(rows, key = { it.first().route.name }) { pair ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            pair.forEach { tile ->
                                ModuleNavigationCard(
                                    tile = tile,
                                    modifier = Modifier.weight(1f),
                                    onClick = { onNavigate(tile.route) }
                                )
                            }
                            if (pair.size == 1) Spacer(Modifier.weight(1f))
                        }
                    }
                }
            }

            HomeCategoryTab.PERMITS_SAFETY -> {
                val rows = remember(permitsAndSafetyTiles) { permitsAndSafetyTiles.chunked(2) }
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    item {
                        SectionHeader(
                            title = "Permits, Compliance & Incidents",
                            subtitle = "TBTs, Work Permits, Checklists, TPI/PPE Certificates, Near Miss, CAPA & First Aid."
                        )
                    }
                    items(rows, key = { it.first().route.name }) { pair ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            pair.forEach { tile ->
                                ModuleNavigationCard(
                                    tile = tile,
                                    modifier = Modifier.weight(1f),
                                    onClick = { onNavigate(tile.route) }
                                )
                            }
                            if (pair.size == 1) Spacer(Modifier.weight(1f))
                        }
                    }
                }
            }

            HomeCategoryTab.DOCS_TEAM -> {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    // Highlighted ICLEAN EHS DOCUMENTS Team Hub Banner Card
                    item(key = "iclean_docs_spotlight") {
                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            shadowElevation = 3.dp,
                            border = BorderStroke(1.5.dp, Color(0xFFF59E0B).copy(alpha = 0.65f)),
                            color = Color.Transparent,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(18.dp))
                                .clickable { onNavigate(SentinelRoute.ICLEAN_EHS_DOCUMENTS) }
                                .testTag("dashboard_iclean_docs_card")
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(HseHeroGradients.sidebarHighlightCard)
                                    .padding(horizontal = 16.dp, vertical = 14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = Color.White.copy(alpha = 0.16f),
                                    modifier = Modifier.size(44.dp)
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(
                                            imageVector = Icons.Filled.FolderShared,
                                            contentDescription = "ICLEAN EHS DOCUMENTS",
                                            tint = Color(0xFFFBBF24),
                                            modifier = Modifier.size(24.dp)
                                        )
                                    }
                                }
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Text(
                                            text = "ICLEAN EHS DOCUMENTS",
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.ExtraBold,
                                            color = Color.White,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Surface(
                                            shape = RoundedCornerShape(6.dp),
                                            color = Color(0xFFF59E0B)
                                        ) {
                                            Text(
                                                text = if (icleanDocsCount > 0) "$icleanDocsCount LIVE" else "TEAM",
                                                style = MaterialTheme.typography.labelSmall,
                                                fontWeight = FontWeight.ExtraBold,
                                                color = Color(0xFF042F2E),
                                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 1.dp)
                                            )
                                        }
                                    }
                                    Text(
                                        text = "Share & view PDF, Excel, Images & DOCX live with your team",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color.White.copy(alpha = 0.88f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                                    contentDescription = "Open ICLEAN EHS DOCUMENTS",
                                    tint = Color(0xFFFBBF24)
                                )
                            }
                        }
                    }

                    item(key = "docs_cards") {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            SectionHeader("Documents, Contacts & Site Tools")

                            QuickDirectoryCard(
                                title = "EHS Team Contacts & WhatsApp",
                                subtitle = "${workspaceContext.teamMembers.size} synced teammates · WhatsApp templates, Call & Save",
                                icon = Icons.Filled.Contacts,
                                iconBg = colors.emeraldSoft,
                                iconTint = colors.emeraldHeader,
                                borderColor = colors.emeraldHeader.copy(alpha = 0.35f),
                                testTag = "dashboard_ehs_contacts_card",
                                onClick = { onNavigate(SentinelRoute.EHS_TEAM_CONTACTS) }
                            )

                            QuickDirectoryCard(
                                title = "HIRA, JSA & WMS Reference PDFs",
                                subtitle = if (siteReferenceCount > 0) {
                                    "$siteReferenceCount approved site PDF(s) · HD in-app reader"
                                } else {
                                    "Upload & view approved HIRA, JSA and WMS PDFs"
                                },
                                icon = Icons.Filled.PictureAsPdf,
                                iconBg = Color(0xFFEEF2FF),
                                iconTint = Color(0xFF4338CA),
                                borderColor = Color(0xFF4F46E5).copy(alpha = 0.35f),
                                testTag = "dashboard_hira_jsa_wms_card",
                                onClick = { onNavigate(SentinelRoute.HIRA_JSA_WMS) }
                            )

                            QuickDirectoryCard(
                                title = "Safety Library & Handbook",
                                subtitle = "EN / हिंदी Posters, TBTs & EHS Handbook (20 Topics)",
                                icon = Icons.AutoMirrored.Filled.MenuBook,
                                iconBg = Color(0xFFCFFAFE),
                                iconTint = Color(0xFF0E7490),
                                borderColor = Color(0xFF0E7490).copy(alpha = 0.3f),
                                testTag = "dashboard_safety_library_card",
                                onClick = { onNavigate(SentinelRoute.SAFETY_LIBRARY) }
                            )

                            QuickDirectoryCard(
                                title = "Reports & Exports Hub",
                                subtitle = "Export branded A4 PDFs with photos & Excel registers",
                                icon = Icons.Filled.Assessment,
                                iconBg = colors.closedGreenSoft,
                                iconTint = colors.emeraldHeader,
                                borderColor = colors.emeraldHeader.copy(alpha = 0.3f),
                                testTag = "dashboard_reports_card",
                                onClick = { onNavigate(SentinelRoute.REPORTS) }
                            )

                            if (workspaceContext.isManager) {
                                QuickDirectoryCard(
                                    title = "Team & Access Console",
                                    subtitle = if (pendingTeamCount > 0) {
                                        "$pendingTeamCount pending approval · ${workspaceContext.teamMembers.size} members"
                                    } else {
                                        "${workspaceContext.teamMembers.size} active site member(s)"
                                    },
                                    icon = Icons.Filled.HealthAndSafety,
                                    iconBg = colors.safetyOrangeSoft,
                                    iconTint = colors.safetyOrange,
                                    borderColor = colors.cardBorder,
                                    testTag = "dashboard_team_card",
                                    onClick = { onNavigate(SentinelRoute.TEAM_CONSOLE) }
                                )
                            }
                        }
                    }

                    item { Spacer(Modifier.height(24.dp)) }
                }
            }
        }
    }
}

@Composable
private fun QuickDirectoryCard(
    title: String,
    subtitle: String,
    icon: ImageVector,
    iconBg: Color,
    iconTint: Color,
    borderColor: Color,
    testTag: String,
    onClick: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .testTag(testTag),
        shape = MaterialTheme.shapes.medium,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, borderColor)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(42.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(iconBg),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = title,
                    tint = iconTint,
                    modifier = Modifier.size(22.dp)
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Icon(
                imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                contentDescription = "Open $title",
                tint = iconTint
            )
        }
    }
}

@Composable
private fun DashboardKpiCard(
    title: String,
    valueText: String,
    subtitle: String,
    accent: Color,
    showRiskDot: Boolean = false,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val colors = SentinelColors.current
    Card(
        modifier = modifier.clickable(onClick = onClick),
        shape = RoundedCornerShape(16.dp),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(
            width = if (showRiskDot) 1.3.dp else 1.dp,
            color = if (showRiskDot) accent.copy(alpha = 0.45f) else colors.cardBorder
        )
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                if (showRiskDot) {
                    PulsingRiskDot(color = accent, size = 7.dp)
                }
            }
            Text(
                text = valueText,
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.ExtraBold,
                color = accent,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun ModuleNavigationCard(
    tile: ModuleTile,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val colors = SentinelColors.current
    Card(
        modifier = modifier
            .clickable(onClick = onClick)
            .testTag("module_tile_${tile.route.name.lowercase()}"),
        shape = MaterialTheme.shapes.medium,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, colors.cardBorder)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(tile.accentBg),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = tile.icon,
                        contentDescription = tile.title,
                        tint = tile.accentFg,
                        modifier = Modifier.size(20.dp)
                    )
                }
                StatusPill(
                    label = tile.badgeText,
                    containerColor = tile.accentBg,
                    contentColor = tile.accentFg
                )
            }
            Text(
                text = tile.title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = tile.subtitle,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

fun NotificationModuleKey.toSentinelRoute(): SentinelRoute = when (this) {
    NotificationModuleKey.OBSERVATION -> SentinelRoute.OBSERVATIONS
    NotificationModuleKey.GOOD_PRACTICE -> SentinelRoute.GOOD_PRACTICES
    NotificationModuleKey.TBT,
    NotificationModuleKey.PERMIT,
    NotificationModuleKey.CHECKLIST -> SentinelRoute.PERMITS_TBT_CHECKLIST
    NotificationModuleKey.DAILY_MANPOWER -> SentinelRoute.DAILY_MANPOWER
    NotificationModuleKey.DAILY_PERMIT -> SentinelRoute.DAILY_PERMITS
    NotificationModuleKey.KY -> SentinelRoute.KY_SHEETS
    NotificationModuleKey.NEAR_MISS,
    NotificationModuleKey.CAPA -> SentinelRoute.NEAR_MISS_CAPA
    NotificationModuleKey.FIRST_AID -> SentinelRoute.FIRST_AID
    NotificationModuleKey.CERTIFICATE -> SentinelRoute.CERTIFICATES
    NotificationModuleKey.SAFETY_LIBRARY -> SentinelRoute.SAFETY_LIBRARY
    NotificationModuleKey.ORG_CHART -> SentinelRoute.DASHBOARD
    NotificationModuleKey.SITE_REFERENCE -> SentinelRoute.HIRA_JSA_WMS
    NotificationModuleKey.ICLEAN_DOCS -> SentinelRoute.ICLEAN_EHS_DOCUMENTS
    NotificationModuleKey.WORKSPACE -> SentinelRoute.TEAM_CONSOLE
}
