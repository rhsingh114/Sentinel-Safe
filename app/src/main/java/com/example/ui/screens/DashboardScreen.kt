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
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.HealthAndSafety
import androidx.compose.material.icons.filled.MedicalServices
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material.icons.filled.ReportProblem
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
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
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusPill
import com.example.ui.components.UserAvatar
import com.example.ui.components.WeeklySafetyTrendCard
import com.example.ui.shortcuts.AssistantActionRequest
import com.example.ui.theme.SentinelColors
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Locale

enum class SentinelRoute(val label: String) {
    DASHBOARD("Dashboard"),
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
    todayManpowerLogged: Boolean = false,
    assistantHubState: EhsDashboardHubState? = null,
    weeklyTrendData: WeeklyTrendSourceData = WeeklyTrendSourceData(),
    onAssistantAction: (AssistantActionRequest) -> Unit = {},
    onClearActivityFeed: () -> Unit = {},
    onNavigate: (SentinelRoute) -> Unit
) {
    val colors = SentinelColors.current
    val nf = remember { NumberFormat.getNumberInstance(Locale.US) }
    val timeFmt = remember { SimpleDateFormat("dd MMM, HH:mm", Locale.US) }

    val safeManHours = latestManpowerRow?.cumulativeManHours
        ?: workspaceContext.workspace.openingManHours

    val memberMap = remember(workspaceContext.teamMembers) {
        workspaceContext.teamMembers.associateBy { it.effectiveUid }
    }

    val moduleTiles = remember(
        openObservationsCount,
        totalObservationsCount,
        goodPracticesCount,
        permitsAndTbtsCount,
        kySheetsCount,
        dailyPermitsCount,
        openNearMissCount,
        openCapaCount,
        firstAidCount,
        certSummary,
        colors
    ) {
        listOf(
            ModuleTile(
                route = SentinelRoute.OBSERVATIONS,
                title = "Observations Register",
                subtitle = "Unsafe Acts & Conditions (6+6 photos)",
                badgeText = "$openObservationsCount Open / $totalObservationsCount",
                icon = Icons.Filled.ReportProblem,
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
            ),
            ModuleTile(
                route = SentinelRoute.PERMITS_TBT_CHECKLIST,
                title = "Permits, TBTs & Checklists",
                subtitle = "Registers & Multi-Record PDF Merger",
                badgeText = "$permitsAndTbtsCount Records",
                icon = Icons.Filled.AssignmentTurnedIn,
                accentBg = Color(0xFFE0F2FE),
                accentFg = Color(0xFF0369A1)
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
                subtitle = "Hot, Cold, Lifting & Height tallies",
                badgeText = "$dailyPermitsCount Days",
                icon = Icons.Filled.Security,
                accentBg = Color(0xFFE0E7FF),
                accentFg = Color(0xFF3730A3)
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
                route = SentinelRoute.CERTIFICATES,
                title = "TPI & PPE Certificates",
                subtitle = "16 TPI + 12 PPE compliance & expiry",
                badgeText = "${certSummary.progressPercent}% Valid",
                icon = Icons.Filled.Verified,
                accentBg = colors.closedGreenSoft,
                accentFg = colors.closedGreen
            ),
            ModuleTile(
                route = SentinelRoute.SAFETY_LIBRARY,
                title = "Safety Library & Handbook",
                subtitle = "EN/हिंदी Posters, TBTs & Handbook",
                badgeText = "20 Topics",
                icon = Icons.AutoMirrored.Filled.MenuBook,
                accentBg = Color(0xFFCFFAFE),
                accentFg = Color(0xFF0E7490)
            )
        )
    }

    val moduleTileRows = remember(moduleTiles) { moduleTiles.chunked(2) }
    val topRecentNotifications = remember(recentNotifications) { recentNotifications.take(3) }
    val bannerOverlayBrush = remember {
        Brush.horizontalGradient(
            colors = listOf(
                Color(0xEB043A2A),
                Color(0xBF044E39),
                Color(0x73044E39)
            )
        )
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .testTag("dashboard_list"),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // 1. Compact Site Hero Banner
        item(key = "hero_banner", contentType = "hero_banner") {
            Card(
                shape = MaterialTheme.shapes.large,
                elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(118.dp)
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
                                size = 40.dp
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = workspaceContext.workspace.companyName.ifBlank { "Sentinel Safe Site" },
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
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
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Surface(
                                shape = RoundedCornerShape(20.dp),
                                color = Color.White.copy(alpha = 0.18f)
                            ) {
                                Text(
                                    text = "${workspaceContext.currentRole.displayLabel.uppercase()} · LIVE SITE SYNC",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                )
                            }
                            if (workspaceContext.isManager && pendingTeamCount > 0) {
                                Surface(
                                    shape = RoundedCornerShape(20.dp),
                                    color = colors.wipAmber,
                                    modifier = Modifier.clickable { onNavigate(SentinelRoute.TEAM_CONSOLE) }
                                ) {
                                    Text(
                                        text = "$pendingTeamCount Pending Approval",
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // 2. Interactive All-Modules iCLEAN Green-Helmet EHS Assistant
        if (assistantHubState != null) {
            item(key = "assistant_hub", contentType = "assistant_hub") {
                EhsAssistantHubCard(
                    hubState = assistantHubState,
                    onAction = onAssistantAction
                )
            }
        }

        // 3. 2x2 Live Site Pulse KPI Grid
        item(key = "kpi_grid", contentType = "kpi_grid") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SectionHeader("Live Site Pulse")
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    DashboardKpiCard(
                        title = "Open Observations",
                        value = openObservationsCount.toString(),
                        subtitle = "$totalObservationsCount total logged",
                        accent = if (openObservationsCount > 0) colors.openRed else colors.closedGreen,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("kpi_open_observations"),
                        onClick = { onNavigate(SentinelRoute.OBSERVATIONS) }
                    )
                    DashboardKpiCard(
                        title = "Safe Man-Hours",
                        value = nf.format(safeManHours),
                        subtitle = "${latestManpowerRow?.cumulativeWorkingDays ?: workspaceContext.workspace.openingWorkingDays} working days",
                        accent = colors.emeraldHeader,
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
                        value = "${certSummary.progressPercent}%",
                        subtitle = if (certSummary.expiredDocuments > 0) "${certSummary.expiredDocuments} expired · ${certSummary.expiringSoonDocuments} soon" else "${certSummary.uploadedCategories}/${certSummary.totalCategories} categories",
                        accent = if (certSummary.expiredDocuments > 0) colors.openRed else colors.closedGreen,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("kpi_cert_compliance"),
                        onClick = { onNavigate(SentinelRoute.CERTIFICATES) }
                    )
                    DashboardKpiCard(
                        title = "Incidents & CAPA",
                        value = (openNearMissCount + openCapaCount).toString(),
                        subtitle = "$firstAidCount First Aid cases",
                        accent = if (openNearMissCount + openCapaCount > 0) colors.wipAmber else colors.closedGreen,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("kpi_incidents"),
                        onClick = { onNavigate(SentinelRoute.NEAR_MISS_CAPA) }
                    )
                }
            }
        }

        // 3b. Historical Weekly Safety KPI Trend Chart
        item(key = "weekly_trend_chart", contentType = "weekly_trend_chart") {
            WeeklySafetyTrendCard(sourceData = weeklyTrendData)
        }

        // 4. EHS Operational Modules (Clean 2-column grid)
        item(key = "modules_header", contentType = "section_header") {
            SectionHeader("EHS Operational Modules")
        }
        items(
            items = moduleTileRows,
            key = { rowPair -> rowPair.first().route.name },
            contentType = { "module_tile_row" }
        ) { rowPair ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                rowPair.forEach { tile ->
                    ModuleNavigationCard(
                        tile = tile,
                        modifier = Modifier.weight(1f),
                        onClick = { onNavigate(tile.route) }
                    )
                }
                if (rowPair.size == 1) {
                    Spacer(Modifier.weight(1f))
                }
            }
        }

        // Reference PDFs & Site Tools
        item(key = "references_and_tools", contentType = "references_and_tools") {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                SectionHeader("Reference PDFs & Site Tools")

                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onNavigate(SentinelRoute.HIRA_JSA_WMS) }
                        .testTag("dashboard_hira_jsa_wms_card"),
                    shape = MaterialTheme.shapes.medium,
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, Color(0xFF4F46E5).copy(alpha = 0.35f))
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
                                .background(Color(0xFFEEF2FF)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                Icons.Filled.PictureAsPdf,
                                contentDescription = "HIRA, JSA and WMS Reference PDFs",
                                tint = Color(0xFF4338CA),
                                modifier = Modifier.size(22.dp)
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "HIRA, JSA & WMS Reference PDFs",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = if (siteReferenceCount > 0) {
                                    "$siteReferenceCount approved site PDF(s) · HD in-app reader"
                                } else {
                                    "Upload & view approved HIRA, JSA and WMS PDFs"
                                },
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Icon(
                            Icons.AutoMirrored.Filled.ArrowForward,
                            contentDescription = "Open HIRA, JSA and WMS",
                            tint = Color(0xFF4338CA)
                        )
                    }
                }

                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onNavigate(SentinelRoute.REPORTS) }
                        .testTag("dashboard_reports_card"),
                    shape = MaterialTheme.shapes.medium,
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, colors.emeraldHeader.copy(alpha = 0.3f))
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
                                .background(colors.closedGreenSoft),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                Icons.Filled.Assessment,
                                contentDescription = "Reports & Exports Hub",
                                tint = colors.emeraldHeader,
                                modifier = Modifier.size(22.dp)
                            )
                        }
                        Column(Modifier.weight(1f)) {
                            Text(
                                text = "Reports & Exports Hub",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1
                            )
                            Text(
                                text = "Export branded A4 PDFs with photos & Excel registers",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Icon(
                            Icons.AutoMirrored.Filled.ArrowForward,
                            contentDescription = "Open Reports Hub",
                            tint = colors.emeraldHeader
                        )
                    }
                }

                if (workspaceContext.isManager) {
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onNavigate(SentinelRoute.TEAM_CONSOLE) }
                            .testTag("dashboard_team_card"),
                        shape = MaterialTheme.shapes.medium,
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, colors.cardBorder)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(Icons.Filled.HealthAndSafety, contentDescription = null, tint = colors.emeraldHeader)
                            Column(Modifier.weight(1f)) {
                                Text("Team Console", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                Text(
                                    if (pendingTeamCount > 0) "$pendingTeamCount pending approval · ${workspaceContext.teamMembers.size} members"
                                    else "${workspaceContext.teamMembers.size} active site member(s)",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            Icon(
                                Icons.AutoMirrored.Filled.ArrowForward,
                                contentDescription = "Open Team Console",
                                tint = colors.emeraldHeader
                            )
                        }
                    }
                }
            }
        }

        // 5. Compact Live "What's Updated on Site" Feed (Max 3 live items + 1-tap Clear)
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
    }
}

@Composable
private fun DashboardKpiCard(
    title: String,
    value: String,
    subtitle: String,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val colors = SentinelColors.current
    Card(
        modifier = modifier.clickable(onClick = onClick),
        shape = MaterialTheme.shapes.medium,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, colors.cardBorder)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = value,
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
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
    NotificationModuleKey.WORKSPACE -> SentinelRoute.TEAM_CONSOLE
}
