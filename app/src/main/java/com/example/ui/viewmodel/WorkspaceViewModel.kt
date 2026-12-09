package com.example.ui.viewmodel

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.example.data.media.PhotoProcessor
import com.example.data.notifications.NotificationActionType
import com.example.data.notifications.NotificationModuleKey
import com.example.data.notifications.WorkspaceNotificationRepository
import com.example.data.workspace.ManagerAccessRequest
import com.example.data.workspace.ManagerRequestStatus
import com.example.data.workspace.MemberStatus
import com.example.data.workspace.UserMembershipPointer
import com.example.data.workspace.WorkspaceAccessPolicy
import com.example.data.workspace.WorkspaceContext
import com.example.data.workspace.WorkspaceInfo
import com.example.data.workspace.WorkspaceInvitePreview
import com.example.data.workspace.WorkspaceMember
import com.example.data.workspace.WorkspacePreApproval
import com.example.data.workspace.WorkspaceRepository
import com.example.data.workspace.WorkspaceRole
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

sealed interface WorkspaceGateState {
    data object Loading : WorkspaceGateState
    data class NoWorkspace(
        val canCreateWorkspaceDirectly: Boolean,
        val ownManagerRequest: ManagerAccessRequest?
    ) : WorkspaceGateState

    data class PendingApproval(
        val workspace: WorkspaceInfo?,
        val member: WorkspaceMember?,
        val pointer: UserMembershipPointer
    ) : WorkspaceGateState

    data class Revoked(val workspaceName: String) : WorkspaceGateState
    data class NeedsProfilePhoto(val context: WorkspaceContext) : WorkspaceGateState
    data class Ready(val context: WorkspaceContext) : WorkspaceGateState
}

@OptIn(ExperimentalCoroutinesApi::class)
class WorkspaceViewModel(
    application: Application,
    val currentUid: String,
    val currentEmail: String,
    val currentDisplayName: String
) : AndroidViewModel(application) {

    private val repository = WorkspaceRepository(application)
    private val notificationRepo = WorkspaceNotificationRepository(application)

    val isSuperAdmin: Boolean = WorkspaceAccessPolicy.isSuperAdmin(currentEmail)

    private val _isBusy = MutableStateFlow(false)
    val isBusy: StateFlow<Boolean> = _isBusy.asStateFlow()

    private val _statusMessage = MutableStateFlow<String?>(null)
    val statusMessage: StateFlow<String?> = _statusMessage.asStateFlow()

    private val _errorMessage = MutableStateFlow<String?>(null)
    val errorMessage: StateFlow<String?> = _errorMessage.asStateFlow()

    private val _invitePreview = MutableStateFlow<WorkspaceInvitePreview?>(null)
    val invitePreview: StateFlow<WorkspaceInvitePreview?> = _invitePreview.asStateFlow()

    private var preApprovalAttempted = false

    val ownManagerRequest: StateFlow<ManagerAccessRequest?> =
        repository.observeOwnManagerRequest(currentUid)
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    val allManagerRequests: StateFlow<List<ManagerAccessRequest>> =
        repository.observeAllManagerRequests(isSuperAdmin)
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val gateState: StateFlow<WorkspaceGateState> =
        repository.observeUserMembership(currentUid)
            .flatMapLatest { pointer ->
                if (pointer == null || pointer.workspaceId.isBlank()) {
                    triggerAutoPreApprovalIfNeeded()
                    ownManagerRequest.flatMapLatest { req ->
                        val canCreate = isSuperAdmin || req?.statusEnum == ManagerRequestStatus.APPROVED
                        flowOf<WorkspaceGateState>(
                            WorkspaceGateState.NoWorkspace(
                                canCreateWorkspaceDirectly = canCreate,
                                ownManagerRequest = req
                            )
                        )
                    }
                } else {
                    combine(
                        repository.observeWorkspace(pointer.workspaceId),
                        repository.observeMember(pointer.workspaceId, currentUid),
                        repository.observeTeamMembers(pointer.workspaceId)
                    ) { workspace, member, members ->
                        val effectiveStatus = member?.statusEnum ?: pointer.statusEnum
                        when {
                            effectiveStatus == MemberStatus.REVOKED -> {
                                WorkspaceGateState.Revoked(workspace?.companyName ?: "your site workspace")
                            }
                            effectiveStatus == MemberStatus.PENDING -> {
                                WorkspaceGateState.PendingApproval(workspace, member, pointer)
                            }
                            workspace == null || member == null -> {
                                WorkspaceGateState.Loading
                            }
                            !member.hasProfilePhoto -> {
                                WorkspaceGateState.NeedsProfilePhoto(
                                    WorkspaceContext(
                                        workspace = workspace,
                                        currentMember = member,
                                        teamMembers = members
                                    )
                                )
                            }
                            else -> {
                                WorkspaceGateState.Ready(
                                    WorkspaceContext(
                                        workspace = workspace,
                                        currentMember = member,
                                        teamMembers = members
                                    )
                                )
                            }
                        }
                    }
                }
            }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), WorkspaceGateState.Loading)

    val preApprovals: StateFlow<List<WorkspacePreApproval>> =
        gateState.flatMapLatest { state ->
            val ctx = when (state) {
                is WorkspaceGateState.Ready -> state.context
                is WorkspaceGateState.NeedsProfilePhoto -> state.context
                else -> null
            }
            if (ctx != null && ctx.isManager) {
                repository.observeWorkspacePreApprovals(ctx.workspaceId)
            } else {
                flowOf(emptyList())
            }
        }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    private fun triggerAutoPreApprovalIfNeeded() {
        if (preApprovalAttempted || currentEmail.isBlank()) return
        preApprovalAttempted = true
        viewModelScope.launch {
            val res = repository.checkAndApplyPreApproval(
                uid = currentUid,
                email = currentEmail,
                displayName = currentDisplayName
            )
            res.onSuccess { matched ->
                if (matched != null) {
                    _statusMessage.value = "Auto-approved as ${matched.roleEnum.displayLabel} via workspace roster."
                }
            }
        }
    }

    fun clearMessages() {
        _statusMessage.value = null
        _errorMessage.value = null
    }

    fun clearInvitePreview() {
        _invitePreview.value = null
    }

    fun lookupInvite(code: String) {
        viewModelScope.launch {
            _isBusy.value = true
            _errorMessage.value = null
            val result = repository.lookupInviteCode(code)
            _isBusy.value = false
            result.onSuccess { preview ->
                _invitePreview.value = preview
            }.onFailure { err ->
                _invitePreview.value = null
                _errorMessage.value = err.message ?: "Invalid Site Invite Code."
            }
        }
    }

    fun confirmJoinWorkspace(invite: WorkspaceInvitePreview) {
        viewModelScope.launch {
            _isBusy.value = true
            _errorMessage.value = null
            val result = repository.requestJoinWorkspace(
                invite = invite,
                uid = currentUid,
                email = currentEmail,
                displayName = currentDisplayName
            )
            _isBusy.value = false
            result.onSuccess { autoApproved ->
                _invitePreview.value = null
                _statusMessage.value = if (autoApproved) {
                    "Welcome! Auto-approved into ${invite.companyName}."
                } else {
                    "Join request sent to ${invite.companyName}."
                }
            }.onFailure { err ->
                _errorMessage.value = err.message ?: "Could not submit join request."
            }
        }
    }

    fun toggleAutoApproveInvites(workspace: WorkspaceInfo, enabled: Boolean) {
        viewModelScope.launch {
            _isBusy.value = true
            _errorMessage.value = null
            val res = repository.setAutoApproveInviteJoins(workspace, enabled)
            _isBusy.value = false
            res.onSuccess {
                _statusMessage.value = if (enabled) {
                    "Auto-approve ON: staff joining with code ${workspace.inviteCode} enter immediately as Safety Officer."
                } else {
                    "Auto-approve OFF: new invite-code joins will wait for Manager approval."
                }
            }.onFailure { err ->
                _errorMessage.value = err.message ?: "Could not update auto-approve setting."
            }
        }
    }

    fun addPreApprovedEmail(
        workspaceId: String,
        email: String,
        displayName: String,
        assignedRole: WorkspaceRole
    ) {
        viewModelScope.launch {
            _isBusy.value = true
            _errorMessage.value = null
            val res = repository.upsertPreApproval(
                workspaceId = workspaceId,
                rawEmail = email,
                displayName = displayName,
                assignedRole = assignedRole,
                creatorUid = currentUid
            )
            _isBusy.value = false
            res.onSuccess {
                _statusMessage.value = "Added ${email.trim().lowercase()} for instant auto-approval (${assignedRole.displayLabel})."
            }.onFailure { err ->
                _errorMessage.value = err.message ?: "Could not save pre-approved email."
            }
        }
    }

    fun removePreApprovedEmail(email: String) {
        viewModelScope.launch {
            _isBusy.value = true
            _errorMessage.value = null
            val res = repository.deletePreApproval(email)
            _isBusy.value = false
            res.onSuccess {
                _statusMessage.value = "Removed $email from pre-approved roster."
            }.onFailure { err ->
                _errorMessage.value = err.message ?: "Could not remove pre-approved email."
            }
        }
    }

    fun cancelPendingRequest(workspaceId: String) {
        viewModelScope.launch {
            _isBusy.value = true
            val result = repository.cancelPendingJoin(workspaceId, currentUid)
            _isBusy.value = false
            result.onSuccess {
                _statusMessage.value = "Join request withdrawn."
            }.onFailure { err ->
                _errorMessage.value = err.message ?: "Failed to withdraw request."
            }
        }
    }

    fun leaveRevokedWorkspace() {
        viewModelScope.launch {
            _isBusy.value = true
            val result = repository.clearRevokedPointer(currentUid)
            _isBusy.value = false
            result.onFailure { err ->
                _errorMessage.value = err.message ?: "Could not clear access status."
            }
        }
    }

    fun createManagerWorkspace(
        companyName: String,
        siteName: String,
        siteLocation: String,
        logoUri: Uri?
    ) {
        if (companyName.isBlank() || siteName.isBlank() || siteLocation.isBlank()) {
            _errorMessage.value = "Company Name, Site Name, and Site Location are required."
            return
        }
        viewModelScope.launch {
            _isBusy.value = true
            _errorMessage.value = null
            val logoB64 = if (logoUri != null) {
                PhotoProcessor.compressUriToBase64(
                    context = getApplication(),
                    uri = logoUri,
                    maxDimension = 512,
                    maxBase64Chars = 170_000
                ).getOrNull()?.base64
            } else {
                null
            }
            val res = repository.createWorkspace(
                ownerUid = currentUid,
                ownerEmail = currentEmail,
                ownerDisplayName = currentDisplayName,
                companyName = companyName,
                siteName = siteName,
                siteLocation = siteLocation,
                logoBase64 = logoB64
            )
            _isBusy.value = false
            res.onSuccess { ws ->
                _statusMessage.value = "Workspace created for ${ws.companyName}. Invite Code: ${ws.inviteCode}"
            }.onFailure { err ->
                _errorMessage.value = err.message ?: "Failed to create workspace."
            }
        }
    }

    fun submitManagerAccessRequest(
        companyName: String,
        siteName: String,
        siteLocation: String,
        reason: String
    ) {
        if (companyName.isBlank() || siteName.isBlank() || siteLocation.isBlank()) {
            _errorMessage.value = "Enter company, site name, and location."
            return
        }
        val existing = ownManagerRequest.value
        val isResubmit = existing != null && existing.statusEnum == ManagerRequestStatus.DECLINED
        viewModelScope.launch {
            _isBusy.value = true
            _errorMessage.value = null
            val res = repository.submitManagerAccessRequest(
                uid = currentUid,
                email = currentEmail,
                displayName = currentDisplayName,
                companyName = companyName,
                siteName = siteName,
                siteLocation = siteLocation,
                reason = reason,
                isResubmission = isResubmit
            )
            _isBusy.value = false
            res.onSuccess {
                _statusMessage.value = "Manager workspace request submitted for Super-Admin review."
            }.onFailure { err ->
                _errorMessage.value = err.message ?: "Could not submit request."
            }
        }
    }

    fun reviewManagerAccessRequest(targetUid: String, approve: Boolean) {
        if (!isSuperAdmin) return
        viewModelScope.launch {
            _isBusy.value = true
            val res = repository.reviewManagerAccessRequest(targetUid, approve, currentEmail)
            _isBusy.value = false
            res.onSuccess {
                _statusMessage.value = if (approve) "Manager access approved." else "Request declined."
            }.onFailure { err ->
                _errorMessage.value = err.message ?: "Failed to update request."
            }
        }
    }

    fun uploadOwnProfilePhoto(workspaceId: String, photoUri: Uri, updatedDisplayName: String? = null) {
        viewModelScope.launch {
            _isBusy.value = true
            _errorMessage.value = null
            val encoded = PhotoProcessor.compressUriToBase64(
                context = getApplication(),
                uri = photoUri,
                maxDimension = 480,
                maxBase64Chars = 155_000
            )
            encoded.onFailure { err ->
                _isBusy.value = false
                _errorMessage.value = err.message ?: "Failed to process profile photo."
                return@launch
            }
            val b64 = encoded.getOrThrow().base64
            val res = repository.updateOwnProfilePhoto(workspaceId, currentUid, b64, updatedDisplayName)
            _isBusy.value = false
            res.onSuccess {
                _statusMessage.value = "Profile photo updated."
            }.onFailure { err ->
                _errorMessage.value = err.message ?: "Failed to save profile photo."
            }
        }
    }

    fun updateMemberRoleOrStatus(
        workspaceId: String,
        targetMember: WorkspaceMember,
        newRole: WorkspaceRole,
        newStatus: MemberStatus
    ) {
        viewModelScope.launch {
            _isBusy.value = true
            val res = repository.updateMemberAccess(
                workspaceId = workspaceId,
                targetUid = targetMember.effectiveUid,
                role = newRole,
                status = newStatus,
                approverUid = currentUid
            )
            _isBusy.value = false
            res.onSuccess {
                _statusMessage.value = "Updated ${targetMember.displayName} (${newRole.displayLabel} · ${newStatus.displayLabel})."
                notificationRepo.broadcast(
                    workspaceId = workspaceId,
                    actorUid = currentUid,
                    actorName = currentDisplayName.ifBlank { currentEmail },
                    moduleKey = NotificationModuleKey.WORKSPACE,
                    actionType = NotificationActionType.STATUS_CHANGED,
                    recordId = targetMember.effectiveUid,
                    recordTitle = targetMember.displayName,
                    summaryText = "Set role to ${newRole.displayLabel} (${newStatus.displayLabel})"
                )
            }.onFailure { err ->
                _errorMessage.value = err.message ?: "Failed to update team member."
            }
        }
    }

    fun rotateSiteInviteCode(workspace: WorkspaceInfo) {
        viewModelScope.launch {
            _isBusy.value = true
            val res = repository.rotateInviteCode(workspace, currentUid)
            _isBusy.value = false
            res.onSuccess { newCode ->
                _statusMessage.value = "New Site Invite Code: $newCode"
            }.onFailure { err ->
                _errorMessage.value = err.message ?: "Failed to rotate invite code."
            }
        }
    }

    fun updateSiteProfile(
        workspace: WorkspaceInfo,
        companyName: String,
        siteName: String,
        siteLocation: String,
        newLogoUri: Uri?,
        removeLogo: Boolean,
        openingManDays: Int = workspace.openingManDays,
        openingManHours: Long = workspace.openingManHours,
        openingWorkingDays: Int = workspace.openingWorkingDays,
        companyDisplayName: String = companyName
    ) {
        if (companyName.isBlank() || siteName.isBlank() || siteLocation.isBlank()) {
            _errorMessage.value = "Company Name, Site Name, and Site Location are required."
            return
        }
        viewModelScope.launch {
            _isBusy.value = true
            _errorMessage.value = null
            val finalLogo = when {
                removeLogo -> null
                newLogoUri != null -> {
                    val enc = PhotoProcessor.compressUriToBase64(
                        context = getApplication(),
                        uri = newLogoUri,
                        maxDimension = 512,
                        maxBase64Chars = 170_000
                    )
                    if (enc.isFailure) {
                        _isBusy.value = false
                        _errorMessage.value = enc.exceptionOrNull()?.message ?: "Could not process logo."
                        return@launch
                    }
                    enc.getOrThrow().base64
                }
                else -> workspace.logoBase64
            }
            val res = repository.updateWorkspaceProfile(
                workspace = workspace,
                companyName = companyName,
                siteName = siteName,
                siteLocation = siteLocation,
                logoBase64 = finalLogo,
                openingManDays = openingManDays,
                openingManHours = openingManHours,
                openingWorkingDays = openingWorkingDays,
                companyDisplayName = companyDisplayName
            )
            _isBusy.value = false
            res.onSuccess {
                _statusMessage.value = "Site profile updated."
            }.onFailure { err ->
                _errorMessage.value = err.message ?: "Could not save site profile."
            }
        }
    }

    class Factory(
        private val application: Application,
        private val uid: String,
        private val email: String,
        private val displayName: String
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return WorkspaceViewModel(application, uid, email, displayName) as T
        }
    }
}
