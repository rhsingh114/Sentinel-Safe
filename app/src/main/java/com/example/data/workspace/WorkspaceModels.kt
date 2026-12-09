package com.example.data.workspace

import androidx.annotation.Keep
import com.example.data.model.SiteProfile
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.Exclude
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp
import java.security.SecureRandom

enum class WorkspaceRole(val storageValue: String, val displayLabel: String) {
    SUPERUSER("SUPERUSER", "Superuser"),
    MANAGER("MANAGER", "Manager"),
    OFFICER("OFFICER", "Safety Officer"),
    FIRST_AIDER("FIRST_AIDER", "First Aider");

    val isManager: Boolean
        get() = this == SUPERUSER || this == MANAGER

    companion object {
        fun fromStorage(raw: String?): WorkspaceRole =
            entries.firstOrNull { it.storageValue == raw } ?: OFFICER

        val assignableTeamRoles: List<WorkspaceRole> = listOf(OFFICER, FIRST_AIDER, MANAGER)
    }
}

enum class MemberStatus(val storageValue: String, val displayLabel: String) {
    PENDING("PENDING", "Pending Approval"),
    APPROVED("APPROVED", "Approved"),
    REVOKED("REVOKED", "Access Revoked");

    companion object {
        fun fromStorage(raw: String?): MemberStatus =
            entries.firstOrNull { it.storageValue == raw } ?: PENDING
    }
}

@Keep
@IgnoreExtraProperties
data class WorkspaceInfo(
    @DocumentId val id: String = "",
    val ownerUid: String = "",
    val companyName: String = "",
    val siteName: String = "",
    val siteLocation: String = "",
    val logoBase64: String? = null,
    val inviteCode: String = "",
    val openingManDays: Int = 0,
    val openingManHours: Long = 0L,
    val openingWorkingDays: Int = 0,
    val companyDisplayName: String = "",
    val autoApproveInviteJoins: Boolean = false,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    @get:Exclude
    val isComplete: Boolean
        get() = companyName.isNotBlank() && siteName.isNotBlank() && siteLocation.isNotBlank()

    @Exclude
    fun toSiteProfile(): SiteProfile = SiteProfile(
        id = id,
        userId = ownerUid,
        companyName = companyName,
        siteName = siteName,
        siteLocation = siteLocation,
        logoBase64 = logoBase64,
        createdAt = createdAt,
        updatedAt = updatedAt
    )
}

@Keep
@IgnoreExtraProperties
data class WorkspaceMember(
    @DocumentId val id: String = "",
    val uid: String = "",
    val workspaceId: String = "",
    val email: String = "",
    val displayName: String = "",
    val role: String = WorkspaceRole.OFFICER.storageValue,
    val status: String = MemberStatus.PENDING.storageValue,
    val approvedByUid: String = "",
    val profilePhotoBase64: String? = null,
    @ServerTimestamp val requestedAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    @get:Exclude
    val roleEnum: WorkspaceRole
        get() = WorkspaceRole.fromStorage(role)

    @get:Exclude
    val statusEnum: MemberStatus
        get() = MemberStatus.fromStorage(status)

    @get:Exclude
    val effectiveUid: String
        get() = uid.ifBlank { id }

    @get:Exclude
    val hasProfilePhoto: Boolean
        get() = !profilePhotoBase64.isNullOrBlank()
}

enum class ManagerRequestStatus(val storageValue: String, val displayLabel: String) {
    PENDING("PENDING", "Pending Review"),
    APPROVED("APPROVED", "Approved"),
    DECLINED("DECLINED", "Declined");

    companion object {
        fun fromStorage(raw: String?): ManagerRequestStatus =
            entries.firstOrNull { it.storageValue == raw } ?: PENDING
    }
}

@Keep
@IgnoreExtraProperties
data class ManagerAccessRequest(
    @DocumentId val id: String = "",
    val uid: String = "",
    val email: String = "",
    val displayName: String = "",
    val companyName: String = "",
    val siteName: String = "",
    val siteLocation: String = "",
    val reason: String = "",
    val status: String = ManagerRequestStatus.PENDING.storageValue,
    val reviewedByEmail: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    @get:Exclude
    val statusEnum: ManagerRequestStatus
        get() = ManagerRequestStatus.fromStorage(status)

    @get:Exclude
    val effectiveUid: String
        get() = uid.ifBlank { id }
}

object WorkspaceAccessPolicy {
    const val SUPER_ADMIN_EMAIL = "rhsingh411@gmail.com"

    fun isSuperAdmin(email: String?): Boolean =
        email?.trim()?.equals(SUPER_ADMIN_EMAIL, ignoreCase = true) == true
}

@Keep
@IgnoreExtraProperties
data class WorkspaceInvitePreview(
    @DocumentId val code: String = "",
    val workspaceId: String = "",
    val ownerUid: String = "",
    val companyName: String = "",
    val siteName: String = "",
    val active: Boolean = true,
    val autoApprove: Boolean = false,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class WorkspacePreApproval(
    @DocumentId val id: String = "",
    val workspaceId: String = "",
    val email: String = "",
    val displayName: String = "",
    val assignedRole: String = WorkspaceRole.OFFICER.storageValue,
    val active: Boolean = true,
    val createdByUid: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    @get:Exclude
    val roleEnum: WorkspaceRole
        get() = WorkspaceRole.fromStorage(assignedRole)

    @get:Exclude
    val emailKey: String
        get() = email.ifBlank { id }
}

object EmailKeyNormalizer {
    private val EMAIL_REGEX = Regex("^[a-z0-9._%+\\-]+@[a-z0-9.\\-]+\\.[a-z]{2,}$")

    fun normalize(raw: String): String = raw.trim().lowercase()

    fun isValid(raw: String): Boolean {
        val clean = normalize(raw)
        return clean.length in 3..200 && EMAIL_REGEX.matches(clean)
    }
}

@Keep
@IgnoreExtraProperties
data class UserMembershipPointer(
    @DocumentId val id: String = "",
    val uid: String = "",
    val workspaceId: String = "",
    val role: String = WorkspaceRole.OFFICER.storageValue,
    val status: String = MemberStatus.PENDING.storageValue,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    @get:Exclude
    val roleEnum: WorkspaceRole
        get() = WorkspaceRole.fromStorage(role)

    @get:Exclude
    val statusEnum: MemberStatus
        get() = MemberStatus.fromStorage(status)
}

data class WorkspaceContext(
    val workspace: WorkspaceInfo,
    val currentMember: WorkspaceMember,
    val teamMembers: List<WorkspaceMember> = emptyList()
) {
    val workspaceId: String get() = workspace.id
    val isManager: Boolean
        get() = currentMember.roleEnum.isManager && currentMember.statusEnum == MemberStatus.APPROVED
    val currentRole: WorkspaceRole get() = currentMember.roleEnum
    val submittedByName: String
        get() = currentMember.displayName.ifBlank { currentMember.email.ifBlank { "Safety Officer" } }

    val pendingMembers: List<WorkspaceMember>
        get() = teamMembers.filter { it.statusEnum == MemberStatus.PENDING }

    val approvedMembers: List<WorkspaceMember>
        get() = teamMembers.filter { it.statusEnum == MemberStatus.APPROVED }

    val revokedMembers: List<WorkspaceMember>
        get() = teamMembers.filter { it.statusEnum == MemberStatus.REVOKED }

    fun memberByUid(uid: String): WorkspaceMember? =
        teamMembers.firstOrNull { it.effectiveUid == uid }

    fun toSiteProfile(): SiteProfile = workspace.toSiteProfile()
}

object InviteCodeGenerator {
    private const val ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    private val random = SecureRandom()

    fun generate(length: Int = 6): String {
        val sb = StringBuilder(length)
        repeat(length) {
            sb.append(ALPHABET[random.nextInt(ALPHABET.length)])
        }
        return sb.toString()
    }

    fun normalize(raw: String): String =
        raw.trim().uppercase().replace(Regex("[^A-Z0-9-]"), "")

    fun isValidFormat(code: String): Boolean =
        code.length in 6..16 && code.matches(Regex("^[A-Z0-9-]+$"))
}
