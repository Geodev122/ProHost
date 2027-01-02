package com.example.ui.components

import com.example.ui.theme.Elevation
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.data.model.LegalDocumentVersion
import com.example.legal.LegalDocument
import com.example.legal.toHtml
import com.example.ui.theme.Spacing
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import com.example.shared.resources.Res
import com.example.shared.resources.an_error_occurred_please_try_again
import com.example.shared.resources.close
import com.example.shared.resources.download_pdf_a5
import com.example.shared.resources.legal
import com.example.shared.resources.legal_privacy_about
import com.example.shared.resources.legal_rerental
import com.example.shared.resources.legal_revocation
import com.example.shared.resources.legal_revocation_about
import com.example.shared.resources.legal_terms_about
import com.example.shared.resources.privacy_policy
import com.example.shared.resources.terms_of_use
import com.example.shared.resources.no_internet_try_again
import com.example.shared.resources.retry
import com.example.shared.resources.this_document_hasn_t_been_published_yet_ch
import com.example.ui.util.appString

/** The document's name in the app's language (the texts inside come in both languages, [legalUrlInLanguage]). */
@Composable
private fun LegalDocument.titleInAppLanguage(): String = when (id) {
    "privacy_policy" -> appString(Res.string.privacy_policy)
    "terms_of_use" -> appString(Res.string.terms_of_use)
    "revocation_policy" -> appString(Res.string.legal_revocation)
    LegalDocumentVersion.RERENTAL_TEMPLATE_DOC_ID -> appString(Res.string.legal_rerental)
    else -> title
}

@Composable
private fun LegalDocument.aboutInAppLanguage(): String = when (id) {
    "privacy_policy" -> appString(Res.string.legal_privacy_about)
    "terms_of_use" -> appString(Res.string.legal_terms_about)
    "revocation_policy" -> appString(Res.string.legal_revocation_about)
    else -> shortDescription
}

/**
 * The uploaded page holds English and Arabic (docs/legal/, built by scripts/legal/privacy_release.py) and shows the one its address
 * ends in; a page uploaded in one language only ignores the ending.
 */
fun legalUrlInLanguage(url: String, languageTag: String): String =
    url.substringBefore('#') + if (languageTag.startsWith("ar", ignoreCase = true)) "#arabic" else "#english"

/**
 * Full-screen "HTML popup" for a legal document (Privacy Policy / Terms of Use /
 * Revocation Policy / the re-rental authorization template) — renders as real HTML
 * in a WebView (matching the Google Play submission expectation of an accessible,
 * readable in-app policy page, not just a plain-text dump).
 *
 * [document]'s id decides the content source: for the 3 admin-manageable documents
 * (LegalDocumentVersion.ADMIN_MANAGED_DOC_IDS — Privacy Policy/Terms of Use/
 * Revocation Policy), this fetches the currently-published admin-uploaded HTML
 * version and loads it directly by URL, showing a placeholder if nothing has been
 * uploaded yet rather than falling back to [document]'s own Kotlin-hardcoded
 * content — Admin Console's Legal Documents card is now the sole source of truth
 * for these 3. The 4th document (the re-rental authorization template) always
 * renders [document]'s own hardcoded content as its WebView body, but its
 * "Download PDF" button prefers a real admin-uploaded PDF
 * (LegalDocumentVersion.RERENTAL_TEMPLATE_DOC_ID) when Admin Console's Legal
 * Documents card has one published, opening it directly by URL instead of
 * generating one from the hardcoded template — falling back to generation only
 * when no admin PDF has been uploaded yet, since this is a load-bearing part
 * of the listing-ownership-verification flow that must never dead-end.
 */
@Composable
fun LegalDocumentDialog(
    document: LegalDocument,
    onDismiss: () -> Unit
) {
    com.example.ui.components.TrackScreen("legal_" + document.id.lowercase().replace(Regex("[^a-z0-9]+"), "_"), "Dialog")
    val coroutineScope = rememberCoroutineScope()
    var isGeneratingPdf by remember { mutableStateOf(false) }
    // The PDF couldn't be made or no app opens it: said on the page itself (the message bar is behind this window).
    var pdfFailed by remember { mutableStateOf(false) }

    val isAdminManaged = document.id in LegalDocumentVersion.ADMIN_MANAGED_DOC_IDS
    val isRerentalTemplate = document.id == LegalDocumentVersion.RERENTAL_TEMPLATE_DOC_ID
    // null = still loading (admin-managed only); Unit-like "checked, nothing published"
    // is represented by adminVersion staying null after hasCheckedAdminVersion flips true.
    var adminVersion by remember(document.id) { mutableStateOf<LegalDocumentVersion?>(null) }
    var hasCheckedAdminVersion by remember(document.id) { mutableStateOf(false) }
    // A failed read is not "nothing published": without internet the page says so and offers Retry.
    var loadFailed by remember(document.id) { mutableStateOf(false) }
    var attempt by remember(document.id) { mutableStateOf(0) }
    // The re-rental template's admin-uploaded PDF (if any) — separate from
    // adminVersion above since this document's WebView body always stays the
    // Kotlin-hardcoded content; only the download button's target changes.
    var rerentalPdfVersion by remember(document.id) { mutableStateOf<LegalDocumentVersion?>(null) }

    LaunchedEffect(document.id, attempt) {
        if (!isAdminManaged && !isRerentalTemplate) return@LaunchedEffect
        hasCheckedAdminVersion = false
        loadFailed = false
        try {
            val version = com.example.data.repository.ProHostRepository.getInstance()
                .getLatestLegalDocumentVersion(document.id)
            if (isAdminManaged) adminVersion = version else rerentalPdfVersion = version
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            loadFailed = true // the template's own button then generates the PDF on the phone
        }
        hasCheckedAdminVersion = true
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.surface) {
            Column(modifier = Modifier.fillMaxSize()) {
                Surface(color = MaterialTheme.colorScheme.surface, shadowElevation = Elevation.level2, modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(document.titleInAppLanguage(), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyLarge)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (!isAdminManaged) {
                                TextButton(
                                    shape = MaterialTheme.shapes.medium,
                                    enabled = !isGeneratingPdf,
                                    onClick = {
                                        pdfFailed = false
                                        val adminPdfUrl = rerentalPdfVersion?.url
                                        if (adminPdfUrl != null) {
                                            // A real admin-uploaded template exists — open it
                                            // directly by URL, same pattern MyBookingsScreen
                                            // already uses for a Storage-hosted PDF, instead
                                            // of generating one from the hardcoded content.
                                            runCatching {
                                                com.example.ui.util.PlatformActions.require().openUrl(adminPdfUrl)
                                            }.onFailure { pdfFailed = true }
                                        } else {
                                            isGeneratingPdf = true
                                            coroutineScope.launch {
                                                val file = withContext(com.example.util.ioDispatcher) {
                                                    com.example.legal.LegalPdfs.require().generate(document)
                                                }
                                                isGeneratingPdf = false
                                                pdfFailed = file == null || runCatching {
                                                    com.example.ui.util.PlatformActions.require().openFile(file, "application/pdf")
                                                }.isFailure
                                            }
                                        }
                                    }
                                ) {
                                    if (isGeneratingPdf) {
                                        CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                                    } else {
                                        Icon(Icons.Default.PictureAsPdf, contentDescription = null, modifier = Modifier.size(16.dp))
                                    }
                                    Spacer(modifier = Modifier.width(Spacing.sm))
                                    Text(appString(Res.string.download_pdf_a5), style = MaterialTheme.typography.labelMedium)
                                }
                            }
                            IconButton(onClick = onDismiss) {
                                Icon(Icons.Default.Close, contentDescription = appString(Res.string.close))
                            }
                        }
                    }
                }

                if (pdfFailed) ProHostAlertBanner(
                    message = appString(Res.string.an_error_occurred_please_try_again), severity = ProHostAlertSeverity.ERROR,
                    modifier = Modifier.padding(horizontal = Spacing.lg, vertical = Spacing.sm)
                )
                when {
                    !isAdminManaged -> {
                        HtmlDocumentView(html = document.toHtml(), url = null, modifier = Modifier.fillMaxSize().readingWidth().padding(top = 4.dp))
                    }
                    !hasCheckedAdminVersion -> {
                        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator()
                        }
                    }
                    loadFailed -> {
                        Column(
                            modifier = Modifier.fillMaxSize().padding(Spacing.lg),
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                appString(Res.string.no_internet_try_again),
                                textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            TextButton(onClick = { attempt++ }) { Text(appString(Res.string.retry)) }
                        }
                    }
                    adminVersion == null -> {
                        Box(modifier = Modifier.fillMaxSize().padding(Spacing.lg), contentAlignment = Alignment.Center) {
                            Text(
                                appString(Res.string.this_document_hasn_t_been_published_yet_ch),
                                textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                    else -> {
                        val version = adminVersion!!
                        HtmlDocumentView(html = null, url = legalUrlInLanguage(version.url, rememberAppLanguageTag()), modifier = Modifier.fillMaxSize().readingWidth().padding(top = 4.dp))
                    }
                }
            }
        }
    }
}

/** Lightweight entry point: three tappable rows opening [LegalDocumentDialog] on demand. */
@Composable
fun LegalDocumentsMenu(onDismiss: () -> Unit) {
    com.example.ui.components.TrackScreen("legal", "Dialog")
    var openDocument by remember { mutableStateOf<LegalDocument?>(null) }

    if (openDocument != null) {
        LegalDocumentDialog(document = openDocument!!, onDismiss = { openDocument = null })
        return
    }

    Dialog(onDismissRequest = onDismiss) {
        Surface(shape = MaterialTheme.shapes.extraLarge, color = MaterialTheme.colorScheme.surfaceContainerHigh) {
            Column {
                ProHostSheetHeader(title = appString(Res.string.legal), inDialog = true)
                Column(modifier = Modifier.padding(Spacing.lg), verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                    com.example.legal.LegalContent.all.forEach { doc ->
                        Card(
                            onClick = { openDocument = doc },
                            shape = MaterialTheme.shapes.medium,
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)),
                            elevation = CardDefaults.cardElevation(defaultElevation = Elevation.level2, pressedElevation = Elevation.level0),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(Spacing.md),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(doc.titleInAppLanguage(), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                                    Text(doc.aboutInAppLanguage(), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Icon(
                                    Icons.AutoMirrored.Filled.ArrowForward,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.padding(start = Spacing.sm)
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(Spacing.sm))
                    }
                    TextButton(shape = MaterialTheme.shapes.medium, onClick = onDismiss, modifier = Modifier.align(Alignment.End)) {
                        Text(appString(Res.string.close))
                    }
                }
            }
        }
    }
}
