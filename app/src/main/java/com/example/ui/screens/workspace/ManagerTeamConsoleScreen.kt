package com.example.ui.screens.workspace

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.workspace.ManagerRequestStatus
import com.example.data.workspace.MemberStatus
import com.example.data.workspace.WorkspaceContext
import com.example.data.workspace.WorkspaceMember
import com.example.data.workspace.WorkspaceRole
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusPill
import com.example.ui.components.UserAvatar
import com.example.ui.theme.SentinelColors
import com.example.ui.viewmodel.WorkspaceViewModel

@Composable
fun ManagerTeamConsoleScreen(
    workspaceContext: WorkspaceContext,
    viewModel: WorkspaceViewModel,
    onBack: () -> Unit
) {
    BackHandler { onBack() }

    val context = LocalContext.current
    val colors = SentinelColors.current
    val isBusy by viewModel.isBusy.collectAsStateWithLifecycle()
    val statusMsg by viewModel.statusMessage.collectAsStateWithLifecycle()
    val errorMsg by viewModel.errorMessage.collectAsStateWithLifecycle()
    val managerRequests by viewModel.allManagerRequests.collectAsStateWithLifecycle()
    val preApprovals by viewModel.preApprovals.collectAsStateWithLifecycle()

    var preApproveEmail by remember { mutableStateOf("") }
    var preApproveName by remember { mutableStateOf("") }
    var preApproveRole by remember { mutableStateOf(WorkspaceRole.OFFICER) }

    val workspace = workspaceContext.workspace

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item { Spacer(Modifier.height(4.dp)) }

        statusMsg?.takeIf { it.isNotBlank() }?.let { msg ->
            item {
                Surface(
                    shape = MaterialTheme.shapes.medium,
                    color = colors.closedGreenSoft,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(msg, color = colors.closedGreen, modifier = Modifier.padding(12.dp), style = MaterialTheme.typography.bodySmall)
                }
            }
        }
        errorMsg?.takeIf { it.isNotBlank() }?.let { msg ->
            item {
                Surface(
                    shape = MaterialTheme.shapes.medium,
                    color = colors.openRedSoft,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(msg, color = colors.openRed, modifier = Modifier.padding(12.dp), style = MaterialTheme.typography.bodySmall)
                }
            }
        }

        // Site Invite Code Card
        item {
            Card(
                shape = MaterialTheme.shapes.large,
                colors = CardDefaults.cardColors(containerColor = colors.emeraldHeader),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "SITE INVITE CODE",
                        style = MaterialTheme.typography.labelMedium,
                        color = Color.White.copy(alpha = 0.8f),
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = workspace.inviteCode,
                        style = MaterialTheme.typography.displaySmall,
                        color = Color.White,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Text(
                        text = "Share this code with Safety Officers and First Aiders for ${workspace.companyName} — ${workspace.siteName}.",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.White.copy(alpha = 0.88f)
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = {
                                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                cm.setPrimaryClip(ClipData.newPlainText("Site Invite Code", workspace.inviteCode))
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = colors.emeraldHeader),
                            modifier = Modifier.testTag("copy_invite_code_button")
                        ) {
                            Icon(Icons.Filled.ContentCopy, contentDescription = "Copy Code", modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Copy")
                        }
                        Button(
                            onClick = {
                                val share = Intent(Intent.ACTION_SEND).apply {
                                    type = "text/plain"
                                    putExtra(
                                        Intent.EXTRA_TEXT,
                                        "Join ${workspace.companyName} (${workspace.siteName}) on Sentinel Safe using Site Invite Code: ${workspace.inviteCode}"
                                    )
                                }
                                runCatching {
                                    context.startActivity(Intent.createChooser(share, "Share Site Invite Code"))
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = colors.safetyOrange, contentColor = Color.White)
                        ) {
                            Icon(Icons.Filled.Share, contentDescription = "Share Code", modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Share")
                        }
                        if (workspaceContext.isManager) {
                            IconButton(
                                onClick = { viewModel.rotateSiteInviteCode(workspace) },
                                enabled = !isBusy
                            ) {
                                Icon(Icons.Filled.Refresh, contentDescription = "Rotate Invite Code", tint = Color.White)
                            }
                        }
                    }

                    if (workspaceContext.isManager) {
                        HorizontalDivider(color = Color.White.copy(alpha = 0.2f))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        Icons.Filled.Bolt,
                                        contentDescription = null,
                                        tint = Color(0xFFFFD166),
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        text = "Auto-Approve Invite Code Joins",
                                        style = MaterialTheme.typography.titleSmall,
                                        color = Color.White,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                                Text(
                                    text = if (workspace.autoApproveInviteJoins) {
                                        "ON · Anyone entering code ${workspace.inviteCode} gets instant Safety Officer access."
                                    } else {
                                        "OFF · New joiners wait in Pending Requests for your approval."
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = Color.White.copy(alpha = 0.85f)
                                )
                            }
                            Switch(
                                checked = workspace.autoApproveInviteJoins,
                                onCheckedChange = { checked ->
                                    viewModel.toggleAutoApproveInvites(workspace, checked)
                                },
                                enabled = !isBusy,
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = colors.emeraldHeader,
                                    checkedTrackColor = Color(0xFFA7F3D0),
                                    uncheckedThumbColor = Color.White,
                                    uncheckedTrackColor = Color.White.copy(alpha = 0.3f)
                                ),
                                modifier = Modifier.testTag("auto_approve_invite_switch")
                            )
                        }
                    }
                }
            }
        }

        // Zoho-Style Pre-Approved Email Roster (Managers & Superuser)
        if (workspaceContext.isManager) {
            item {
                Card(
                    shape = MaterialTheme.shapes.large,
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, colors.cardBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                Icons.Filled.PersonAdd,
                                contentDescription = null,
                                tint = colors.emeraldHeader,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(Modifier.width(8.dp))
                            Column {
                                Text(
                                    text = "Pre-Approved Email Roster (${preApprovals.size})",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "Add a teammate's Google email here for instant zero-wait approval when they sign in.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }

                        OutlinedTextField(
                            value = preApproveEmail,
                            onValueChange = { preApproveEmail = it },
                            label = { Text("Google Email Address") },
                            placeholder = { Text("teammate@gmail.com") },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("preapprove_email_input")
                        )

                        OutlinedTextField(
                            value = preApproveName,
                            onValueChange = { preApproveName = it },
                            label = { Text("Full Name (Optional)") },
                            placeholder = { Text("e.g., Gopi - EHS Officer") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )

                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            WorkspaceRole.assignableTeamRoles.forEach { role ->
                                FilterChip(
                                    selected = preApproveRole == role,
                                    onClick = { preApproveRole = role },
                                    label = { Text(role.displayLabel) }
                                )
                            }
                        }

                        Button(
                            onClick = {
                                val cleanEmail = preApproveEmail.trim()
                                if (cleanEmail.isNotBlank()) {
                                    viewModel.addPreApprovedEmail(
                                        workspaceId = workspace.id,
                                        email = cleanEmail,
                                        displayName = preApproveName.trim(),
                                        assignedRole = preApproveRole
                                    )
                                    preApproveEmail = ""
                                    preApproveName = ""
                                }
                            },
                            enabled = !isBusy && preApproveEmail.isNotBlank(),
                            colors = ButtonDefaults.buttonColors(containerColor = colors.emeraldHeader),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("add_preapprove_email_button")
                        ) {
                            Icon(Icons.Filled.PersonAdd, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Pre-Approve Email for Auto Entry")
                        }

                        if (preApprovals.isNotEmpty()) {
                            HorizontalDivider(color = colors.cardBorder)
                            preApprovals.forEach { item ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = item.displayName.ifBlank { item.emailKey },
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                        Text(
                                            text = "${item.emailKey} · ${item.roleEnum.displayLabel}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    IconButton(
                                        onClick = { viewModel.removePreApprovedEmail(item.emailKey) },
                                        enabled = !isBusy
                                    ) {
                                        Icon(
                                            Icons.Filled.Delete,
                                            contentDescription = "Remove pre-approval",
                                            tint = colors.openRed
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Pending Join Requests
        if (workspaceContext.pendingMembers.isNotEmpty()) {
            item {
                SectionHeader(
                    title = "Pending Join Requests (${workspaceContext.pendingMembers.size})",
                    subtitle = "Assign a role and approve teammates to grant workspace access."
                )
            }
            items(workspaceContext.pendingMembers, key = { it.effectiveUid }) { member ->
                PendingMemberCard(
                    member = member,
                    isBusy = isBusy,
                    onApprove = { role ->
                        viewModel.updateMemberRoleOrStatus(
                            workspaceId = workspace.id,
                            targetMember = member,
                            newRole = role,
                            newStatus = MemberStatus.APPROVED
                        )
                    },
                    onDecline = {
                        viewModel.updateMemberRoleOrStatus(
                            workspaceId = workspace.id,
                            targetMember = member,
                            newRole = member.roleEnum,
                            newStatus = MemberStatus.REVOKED
                        )
                    }
                )
            }
        }

        // Approved Team Roster
        item {
            SectionHeader(
                title = "Active Site Team (${workspaceContext.approvedMembers.size})",
                subtitle = "All approved members can view site-wide records; managers govern roles."
            )
        }
        items(workspaceContext.approvedMembers, key = { it.effectiveUid }) { member ->
            ApprovedMemberCard(
                member = member,
                canManage = workspaceContext.isManager && member.roleEnum != WorkspaceRole.SUPERUSER,
                isBusy = isBusy,
                onChangeRole = { newRole ->
                    viewModel.updateMemberRoleOrStatus(
                        workspaceId = workspace.id,
                        targetMember = member,
                        newRole = newRole,
                        newStatus = MemberStatus.APPROVED
                    )
                },
                onRevoke = {
                    viewModel.updateMemberRoleOrStatus(
                        workspaceId = workspace.id,
                        targetMember = member,
                        newRole = member.roleEnum,
                        newStatus = MemberStatus.REVOKED
                    )
                }
            )
        }

        // Super-Admin Governance: Manager Access Requests
        if (viewModel.isSuperAdmin) {
            item {
                HorizontalDivider(color = colors.cardBorder)
                Spacer(Modifier.height(6.dp))
                SectionHeader(
                    title = "Super-Admin · Manager Workspace Requests (${managerRequests.size})",
                    subtitle = "Only ${com.example.data.workspace.WorkspaceAccessPolicy.SUPER_ADMIN_EMAIL} can authorize new site managers."
                )
            }
            if (managerRequests.isEmpty()) {
                item {
                    Surface(
                        shape = MaterialTheme.shapes.medium,
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, colors.cardBorder),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(modifier = Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.AdminPanelSettings, contentDescription = null, tint = colors.emeraldHeader)
                            Spacer(Modifier.width(12.dp))
                            Text(
                                text = "No external Manager Workspace requests right now.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            } else {
                items(managerRequests, key = { it.effectiveUid }) { req ->
                    Card(
                        shape = MaterialTheme.shapes.medium,
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, colors.cardBorder),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(req.displayName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                StatusPill(
                                    label = req.statusEnum.displayLabel,
                                    containerColor = when (req.statusEnum) {
                                        ManagerRequestStatus.PENDING -> colors.wipAmberSoft
                                        ManagerRequestStatus.APPROVED -> colors.closedGreenSoft
                                        ManagerRequestStatus.DECLINED -> colors.openRedSoft
                                    },
                                    contentColor = when (req.statusEnum) {
                                        ManagerRequestStatus.PENDING -> colors.wipAmber
                                        ManagerRequestStatus.APPROVED -> colors.closedGreen
                                        ManagerRequestStatus.DECLINED -> colors.openRed
                                    }
                                )
                            }
                            Text(req.email, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text("${req.companyName} · ${req.siteName} (${req.siteLocation})", style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
                            if (req.reason.isNotBlank()) {
                                Text("Reason: ${req.reason}", style = MaterialTheme.typography.bodySmall)
                            }
                            if (req.statusEnum == ManagerRequestStatus.PENDING) {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Button(
                                        onClick = { viewModel.reviewManagerAccessRequest(req.effectiveUid, true) },
                                        enabled = !isBusy,
                                        colors = ButtonDefaults.buttonColors(containerColor = colors.emeraldHeader)
                                    ) {
                                        Icon(Icons.Filled.Check, contentDescription = "Approve", modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text("Approve")
                                    }
                                    OutlinedButton(
                                        onClick = { viewModel.reviewManagerAccessRequest(req.effectiveUid, false) },
                                        enabled = !isBusy
                                    ) {
                                        Icon(Icons.Filled.Close, contentDescription = "Decline", modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text("Decline")
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        item { Spacer(Modifier.height(24.dp)) }
    }
}

@Composable
private fun PendingMemberCard(
    member: WorkspaceMember,
    isBusy: Boolean,
    onApprove: (WorkspaceRole) -> Unit,
    onDecline: () -> Unit
) {
    val colors = SentinelColors.current
    var chosenRole by remember { mutableStateOf(WorkspaceRole.OFFICER) }

    Card(
        shape = MaterialTheme.shapes.medium,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, colors.wipAmber.copy(alpha = 0.5f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                UserAvatar(member.displayName, member.profilePhotoBase64, size = 40.dp)
                Spacer(Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(member.displayName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    Text(member.email, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                StatusPill("Pending", colors.wipAmberSoft, colors.wipAmber)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                WorkspaceRole.assignableTeamRoles.forEach { role ->
                    FilterChip(
                        selected = chosenRole == role,
                        onClick = { chosenRole = role },
                        label = { Text(role.displayLabel) }
                    )
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(
                    onClick = { onApprove(chosenRole) },
                    enabled = !isBusy,
                    colors = ButtonDefaults.buttonColors(containerColor = colors.emeraldHeader),
                    modifier = Modifier.weight(1f)
                ) {
                    Text("Approve as ${chosenRole.displayLabel}")
                }
                OutlinedButton(onClick = onDecline, enabled = !isBusy) {
                    Text("Decline")
                }
            }
        }
    }
}

@Composable
private fun ApprovedMemberCard(
    member: WorkspaceMember,
    canManage: Boolean,
    isBusy: Boolean,
    onChangeRole: (WorkspaceRole) -> Unit,
    onRevoke: () -> Unit
) {
    val colors = SentinelColors.current
    Card(
        shape = MaterialTheme.shapes.medium,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, colors.cardBorder),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                UserAvatar(member.displayName, member.profilePhotoBase64, size = 42.dp)
                Spacer(Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(member.displayName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    Text(member.email, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                StatusPill(
                    label = member.roleEnum.displayLabel,
                    containerColor = if (member.roleEnum.isManager) colors.emeraldSoft else colors.infoBlueSoft,
                    contentColor = if (member.roleEnum.isManager) colors.emeraldHeader else colors.infoBlue
                )
            }
            if (canManage) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        WorkspaceRole.assignableTeamRoles.forEach { role ->
                            FilterChip(
                                selected = member.roleEnum == role,
                                onClick = { if (!isBusy && member.roleEnum != role) onChangeRole(role) },
                                label = { Text(role.displayLabel) }
                            )
                        }
                    }
                    IconButton(onClick = onRevoke, enabled = !isBusy) {
                        Icon(Icons.Filled.Close, contentDescription = "Revoke access", tint = colors.openRed)
                    }
                }
            }
        }
    }
}
