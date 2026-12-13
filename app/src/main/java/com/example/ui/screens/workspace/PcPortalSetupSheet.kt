package com.example.ui.screens.workspace

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudUpload
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.FolderZip
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.OpenInNew
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.export.PcPortalZipExporter
import com.example.data.qrcodes.TataQrCodeHelper
import com.example.ui.theme.SentinelColors
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PcPortalSetupSheet(
    currentUrl: String,
    isBusy: Boolean,
    onSaveUrl: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val colors = SentinelColors.current
    val scope = rememberCoroutineScope()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var firebaseConfigInput by remember { mutableStateOf("") }
    var urlDraft by remember(currentUrl) { mutableStateOf(currentUrl) }
    var isExportingZip by remember { mutableStateOf(false) }
    var exportFeedback by remember { mutableStateOf<String?>(null) }
    var exportIsError by remember { mutableStateOf(false) }
    var showCustomDomainGuide by remember { mutableStateOf(false) }

    val parsedResult = remember(firebaseConfigInput) {
        if (firebaseConfigInput.isBlank()) null
        else PcPortalZipExporter.parseFirebaseWebConfig(firebaseConfigInput)
    }
    val parsedConfig = parsedResult?.getOrNull()

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Surface(
                    shape = MaterialTheme.shapes.medium,
                    color = colors.emeraldSoft,
                    modifier = Modifier.size(44.dp)
                ) {
                    Icon(
                        imageVector = Icons.Filled.CloudUpload,
                        contentDescription = "Launch PC Website",
                        tint = colors.emeraldHeader,
                        modifier = Modifier.padding(10.dp)
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Launch PC Website (No GitHub)",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = colors.emeraldHeader
                    )
                    Text(
                        text = "Get a free instant link on Netlify in 2 minutes. Connect a .com domain anytime later.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier.testTag("close_pc_setup_sheet_button")
                ) {
                    Icon(Icons.Filled.Close, contentDescription = "Close setup guide")
                }
            }

            // Step 1: Copy Firebase Web Config
            SetupStepCard(
                stepNumber = "1",
                title = "Connect Firebase Web Config (One-Time)",
                subtitle = "Open Firebase Console → Project Settings → Your apps → Web app (</>). If you do not have a Web app yet, tap Add app → Web → Register app. Copy the firebaseConfig block and paste it below."
            ) {
                OutlinedButton(
                    onClick = {
                        TataQrCodeHelper.openLinkInChrome(context, PcPortalZipExporter.FIREBASE_SETTINGS_URL)
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("pc_setup_open_firebase_button")
                ) {
                    Icon(Icons.Filled.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Open Firebase Project Settings")
                }

                OutlinedTextField(
                    value = firebaseConfigInput,
                    onValueChange = {
                        firebaseConfigInput = it
                        exportFeedback = null
                    },
                    label = { Text("Paste firebaseConfig snippet (Optional)") },
                    placeholder = {
                        Text("const firebaseConfig = {\n  apiKey: \"...\",\n  projectId: \"gen-lang-client-0924256818\",\n  ...\n};")
                    },
                    minLines = 3,
                    maxLines = 5,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("pc_setup_firebase_config_input")
                )

                if (parsedConfig != null) {
                    Surface(
                        shape = MaterialTheme.shapes.small,
                        color = colors.closedGreenSoft,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                Icons.Filled.CheckCircle,
                                contentDescription = null,
                                tint = colors.closedGreen,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = "Config verified for project ${parsedConfig.projectId}. Your exported ZIP will work immediately for all teammates.",
                                style = MaterialTheme.typography.labelSmall,
                                color = colors.closedGreen,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                } else if (parsedResult?.isFailure == true) {
                    Surface(
                        shape = MaterialTheme.shapes.small,
                        color = colors.openRedSoft,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                Icons.Filled.Warning,
                                contentDescription = null,
                                tint = colors.openRed,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = parsedResult.exceptionOrNull()?.message
                                    ?: "Could not read Firebase config snippet.",
                                style = MaterialTheme.typography.labelSmall,
                                color = colors.openRed
                            )
                        }
                    }
                }
            }

            // Step 2: Export Website ZIP
            SetupStepCard(
                stepNumber = "2",
                title = "Export Ready Website ZIP to Your PC",
                subtitle = "Tap below to bundle the entire real-time Sentinel Safe PC portal into one ZIP file and send it to your PC via WhatsApp, Gmail, or Google Drive."
            ) {
                Button(
                    onClick = {
                        scope.launch {
                            isExportingZip = true
                            exportFeedback = null
                            exportIsError = false
                            val result = PcPortalZipExporter.exportAndShareWebsiteZip(
                                context = context,
                                parsedConfig = parsedConfig
                            )
                            isExportingZip = false
                            result.fold(
                                onSuccess = { fileName ->
                                    exportIsError = false
                                    exportFeedback = if (parsedConfig != null) {
                                        "Ready: $fileName (pre-configured for your team)."
                                    } else {
                                        "Ready: $fileName (you can paste Firebase config in the browser on first open)."
                                    }
                                },
                                onFailure = { err ->
                                    exportIsError = true
                                    exportFeedback = err.message ?: "Unable to export website ZIP."
                                }
                            )
                        }
                    },
                    enabled = !isExportingZip && (firebaseConfigInput.isBlank() || parsedConfig != null),
                    colors = ButtonDefaults.buttonColors(containerColor = colors.emeraldHeader),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("pc_setup_export_zip_button")
                ) {
                    if (isExportingZip) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(16.dp),
                            strokeWidth = 2.dp,
                            color = Color.White
                        )
                        Spacer(Modifier.width(8.dp))
                        Text("Packaging Website ZIP...")
                    } else {
                        Icon(Icons.Filled.FolderZip, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            if (parsedConfig != null) "Export Pre-Configured Website ZIP"
                            else "Export Website ZIP (for Netlify)"
                        )
                    }
                }

                exportFeedback?.let { msg ->
                    Text(
                        text = msg,
                        style = MaterialTheme.typography.labelSmall,
                        color = if (exportIsError) colors.openRed else colors.closedGreen,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }

            // Step 3: Drag & Drop on Netlify Drop
            SetupStepCard(
                stepNumber = "3",
                title = "Drag & Drop ZIP onto Netlify (Free Live URL)",
                subtitle = "On your PC browser, open app.netlify.com/drop (or open your existing Netlify site → Deploys tab to update it) and drag SentinelSafe_PC_Website.zip onto the box. You immediately get a live https://...netlify.app URL, and you can rename it for free in Netlify Site Settings."
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Button(
                        onClick = {
                            TataQrCodeHelper.openLinkInChrome(context, PcPortalZipExporter.NETLIFY_DROP_URL)
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = colors.emeraldHeader),
                        modifier = Modifier
                            .weight(1f)
                            .testTag("pc_setup_open_netlify_button")
                    ) {
                        Icon(Icons.Filled.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Open Netlify Drop")
                    }
                    OutlinedButton(
                        onClick = {
                            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            cm.setPrimaryClip(
                                ClipData.newPlainText("Netlify Drop URL", PcPortalZipExporter.NETLIFY_DROP_URL)
                            )
                            exportIsError = false
                            exportFeedback = "Copied https://app.netlify.com/drop"
                        },
                        modifier = Modifier.testTag("pc_setup_copy_netlify_button")
                    ) {
                        Icon(Icons.Filled.ContentCopy, contentDescription = "Copy Netlify Drop URL", modifier = Modifier.size(16.dp))
                    }
                }
            }

            // Step 4: Authorize Domain & Save Shareable Link
            SetupStepCard(
                stepNumber = "4",
                title = "Authorize Domain & Save Your Live Link",
                subtitle = "Add your new .netlify.app (or custom .com) domain under Firebase Console → Authentication → Settings → Authorized domains so Google Sign-In works. Then paste your live link below to share with your team."
            ) {
                OutlinedButton(
                    onClick = {
                        TataQrCodeHelper.openLinkInChrome(context, PcPortalZipExporter.FIREBASE_AUTH_DOMAINS_URL)
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("pc_setup_open_auth_domains_button")
                ) {
                    Icon(Icons.Filled.VerifiedUser, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Authorize Domain in Firebase")
                }

                OutlinedTextField(
                    value = urlDraft,
                    onValueChange = { urlDraft = it },
                    label = { Text("Your Live PC Website URL") },
                    placeholder = { Text("https://sentinelsafe-ehs.netlify.app") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("pc_setup_save_url_input")
                )

                Button(
                    onClick = {
                        onSaveUrl(urlDraft)
                        onDismiss()
                    },
                    enabled = !isBusy && urlDraft.trim().startsWith("https://", ignoreCase = true),
                    colors = ButtonDefaults.buttonColors(containerColor = colors.safetyOrange),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("pc_setup_save_url_button")
                ) {
                    Icon(Icons.Filled.Save, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Save & Share Live URL With Team")
                }
            }

            // Expandable Custom .com Domain Guide
            Card(
                shape = MaterialTheme.shapes.medium,
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f)),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { showCustomDomainGuide = !showCustomDomainGuide }
                            .padding(vertical = 4.dp)
                            .testTag("pc_setup_custom_domain_toggle"),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Language,
                            contentDescription = null,
                            tint = colors.emeraldHeader,
                            modifier = Modifier.size(20.dp)
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Want a custom .com like www.sentinelsafe.com later?",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "Tap to view the 4-step custom domain upgrade guide",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Icon(
                            imageVector = if (showCustomDomainGuide) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                            contentDescription = "Toggle custom domain guide"
                        )
                    }

                    AnimatedVisibility(visible = showCustomDomainGuide) {
                        Column(
                            modifier = Modifier.padding(top = 10.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                text = "1. Buy an available .com domain (e.g., sentinelsafe-ehs.com or your company site domain) directly inside Netlify Domains, Cloudflare, or GoDaddy.",
                                style = MaterialTheme.typography.bodySmall
                            )
                            Text(
                                text = "2. Open your site in Netlify → Domain management → Add a domain and enter your .com address. Netlify sets up free HTTPS/SSL automatically.",
                                style = MaterialTheme.typography.bodySmall
                            )
                            Text(
                                text = "3. Tap \"Authorize Domain in Firebase\" above and add your new .com domain so Google Sign-In works smoothly.",
                                style = MaterialTheme.typography.bodySmall
                            )
                            Text(
                                text = "4. Paste https://www.yourdomain.com into Step 4 above and tap Save — every teammate's Android app updates automatically.",
                                style = MaterialTheme.typography.bodySmall
                            )
                        }
                    }
                }
            }

            Spacer(Modifier.height(4.dp))
        }
    }
}

@Composable
private fun SetupStepCard(
    stepNumber: String,
    title: String,
    subtitle: String,
    content: @Composable () -> Unit
) {
    val colors = SentinelColors.current
    Card(
        shape = MaterialTheme.shapes.medium,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, colors.emeraldHeader.copy(alpha = 0.22f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    shape = CircleShape,
                    color = colors.emeraldHeader,
                    modifier = Modifier.size(28.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            text = stepNumber,
                            style = MaterialTheme.typography.labelLarge,
                            color = Color.White,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
            }
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            content()
        }
    }
}
