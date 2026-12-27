package com.example.ios

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.Modifier
import androidx.compose.ui.window.ComposeUIViewController
import com.example.data.gateway.CallableFunctionsGateway
import com.example.data.gateway.CallableTransport
import com.example.data.gateway.BridgedFirestoreGateway
import com.example.data.gateway.DocSnapshot
import com.example.data.gateway.FirestoreBridge
import com.example.data.gateway.ListenerHandle
import com.example.data.gateway.QueryFilter
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import com.example.data.repository.RepositoryDefaults
import com.example.ui.screens.OwnerSubscriptionsScreen
import com.example.ui.theme.ProHostThemeBase
import com.example.ui.viewmodel.ProHostViewModel
import kotlinx.coroutines.runBlocking
import platform.UIKit.UIViewController

/** Test branch only (never merged): the shared Premium page over [store], one made-up account in memory, and [transport] as the server. */
fun RehearsalViewController(transport: CallableTransport, store: StoreKitBridge): UIViewController {
    IosSeams.install()
    val functions = CallableFunctionsGateway(transport)
    val firestore = BridgedFirestoreGateway(MemoryFirestore)
    RepositoryDefaults.functions = { functions }
    RepositoryDefaults.firestore = { firestore }
    IosPlatform.installStoreKit(store)
    val repository = ProHostRepository(firestore, functions)
    runBlocking { repository.login(uid = "rehearsal-host", email = "host@example.com", verifiedRole = UserRole.SPECIALIST) }
    val viewModel = ProHostViewModel(repository)
    return ComposeUIViewController {
        ProHostThemeBase(darkTheme = false, typography = MaterialTheme.typography) {
            Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) { OwnerSubscriptionsScreen(viewModel) }
        }
    }
}

private object MemoryFirestore : FirestoreBridge {
    private val host = DocSnapshot("rehearsal-host", mapOf(
        "id" to "rehearsal-host", "email" to "host@example.com", "fullName" to "Test Host", "role" to "SPECIALIST", "specialty" to "Other", "phone" to "+96170000111",
        "profilePictureUrl" to "https://example.invalid/p.png", "country" to "Lebanon", "governorate" to "Beirut", "city" to "Beirut", "displayCode" to "U-TEST01"))
    private fun doc(path: String) = if (path == "user_profiles/rehearsal-host") host else null
    override fun listenQuery(collectionPath: String, filters: List<QueryFilter>, orderByField: String?, descending: Boolean, limit: Int,
        onSnapshot: (List<DocSnapshot>) -> Unit, onError: (String) -> Unit): ListenerHandle { onSnapshot(emptyList()); return ListenerHandle { } }
    override fun listenDocument(docPath: String, onSnapshot: (DocSnapshot?) -> Unit, onError: (String) -> Unit): ListenerHandle { onSnapshot(doc(docPath)); return ListenerHandle { } }
    override fun queryOnce(collectionPath: String, filters: List<QueryFilter>, orderByField: String?, descending: Boolean, limit: Int,
        completion: (List<DocSnapshot>?, String?) -> Unit) = completion(emptyList(), null)
    override fun getDocument(docPath: String, completion: (DocSnapshot?, String?) -> Unit) = completion(doc(docPath), null)
    override fun setDocument(docPath: String, data: Map<String, Any?>, merge: Boolean, completion: (String?) -> Unit) = completion(null)
    override fun setDocumentFields(docPath: String, data: Map<String, Any?>, completion: (String?) -> Unit) = completion(null)
    override fun updateDocument(docPath: String, data: Map<String, Any?>, completion: (String?) -> Unit) = completion(null)
    override fun deleteDocument(docPath: String, completion: (String?) -> Unit) = completion(null)
    override fun batchUpdate(docPaths: List<String>, data: Map<String, Any?>, completion: (String?) -> Unit) = completion(null)
}
