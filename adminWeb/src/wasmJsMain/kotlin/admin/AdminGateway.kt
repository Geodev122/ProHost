package admin

import admin.firebase.Auth
import admin.firebase.FirebaseApp
import admin.firebase.Functions
import admin.firebase.Firestore
import admin.firebase.ListResult
import admin.firebase.Storage
import admin.firebase.StorageRef
import admin.firebase.collection
import admin.firebase.deleteObject
import admin.firebase.getDoc
import admin.firebase.getDocs
import admin.firebase.getDownloadURL
import admin.firebase.getStorage
import admin.firebase.uploadBytes
import admin.firebase.limit
import admin.firebase.orderBy
import admin.firebase.query2
import admin.firebase.listAll
import admin.firebase.query
import admin.firebase.ref
import admin.firebase.where
import admin.firebase.deleteDoc
import admin.firebase.doc
import admin.firebase.getAuth
import admin.firebase.getFirestore
import admin.firebase.setDoc
import admin.firebase.increment
import admin.firebase.getFunctions
import admin.firebase.httpsCallable
import admin.firebase.initializeApp
import admin.firebase.signInWithEmailAndPassword
import admin.firebase.signOut
import kotlinx.coroutines.await
import kotlin.js.Promise

/** Who is looking at the console. Only [Admin] gets past the shell; the real enforcement stays in firestore.rules `isAdmin()` and the callables. */
sealed interface AdminSession {
  data object Loading : AdminSession
  data object SignedOut : AdminSession
  data class NotAdmin(val email: String) : AdminSession
  data class Admin(val email: String) : AdminSession
}

/** What the console needs from Firebase, as an interface so screens never see JavaScript (same seam idea as AuthGateway / FunctionsClient on mobile). */
interface AdminGateway {
  /** Restores a previous sign-in (Firebase persists it in the browser) and classifies it. */
  suspend fun restore(): AdminSession
  /** Email + password sign-in, role assignment, forced token refresh, claim check. Throws [AdminAuthException] with a user-facing message. */
  suspend fun signIn(email: String, password: String): AdminSession
  suspend fun signOut()
  /** Calls a ProHost callable with a JSON object and returns the result's `data` as JSON text. */
  suspend fun call(name: String, jsonData: String = "{}"): String
  /** `setDoc(path, json, { merge: true })` as the signed-in admin (rules `isAdmin()` decides). */
  suspend fun mergeDoc(path: String, jsonData: String)
  /**
   * `setDoc(path, json, { mergeFields: <its top-level keys> })`: each sent field is replaced whole (a nested map is not
   * deep-merged, so keys the editor removed are deleted) and the document's other fields stay. Listing saves use it,
   * like the apps' `updateWorkspaceListingFields`.
   */
  suspend fun replaceFields(path: String, jsonData: String)
  suspend fun deleteDoc(path: String)
  /** One document as JSON (with its `id`), or null when it does not exist. */
  suspend fun readDoc(path: String): String?
  /** Listings waiting for verification review: `isVerified == false and verificationRequestedAt > 0`, newest 50, as a JSON array. */
  suspend fun reviewQueue(): String
  /** Top 50 hashtags by `count` from `hashtag_usage`, as a JSON array. */
  suspend fun hashtagUsage(): String
  /** Counts each hashtag of a published listing in `hashtag_usage` (+1 each), as the app's `recordHashtagUsage` does. */
  suspend fun recordHashtagUsage(tags: List<String>, governorate: String)
  /** The newest 500 `audit_security_logs` (timestamp descending) as a JSON array. */
  suspend fun auditLogs(): String
  /** The signed-in admin's uid (null when signed out); the owner of a listing the admin creates. */
  fun currentUid(): String?
  /** The signed-in admin's own in-app notifications (newest 50, `user_profiles/{uid}/notifications`), as a JSON array. */
  suspend fun myNotifications(): String
  /** Marks one of the admin's own notifications read (rules allow only `read` / `readAt`). */
  suspend fun markNotificationRead(id: String)
  /** The newest 300 `booking_requests` (createdAt descending) across every host, as a JSON array. */
  suspend fun recentBookings(): String
  /** Report/block review queue, newest first (JSON array; rules: admin read only). */
  suspend fun reports(): String
  /** Uploads a browser `File` (as a JS value) to a Storage path with the given content type and returns its download URL. */
  suspend fun uploadFile(path: String, file: JsAny, contentType: String): String
  /** Deletes every object under a Storage path (walks prefixes, like the Android purge). */
  suspend fun purgeStorage(path: String)
  /** Storage for shared screens (the listing wizard): the app's own upload paths over Firebase Storage JS. */
  fun storageBridge(): com.example.data.gateway.StorageBridge
}

class AdminAuthException(message: String) : Exception(message)

/** Public web-app config of project prohost-f766f (not secrets; the API key is referrer-restricted in Google Cloud). Analytics is deliberately NOT initialised (opt-in policy). */
private fun webConfig(): JsAny = js(
  "({ apiKey: 'AIzaSyAdA9X7BNgq2_f4cQ4SCUVuI4L-1aYeYe4', authDomain: 'prohost-f766f.firebaseapp.com', projectId: 'prohost-f766f', " +
    "storageBucket: 'prohost-f766f.firebasestorage.app', messagingSenderId: '646730915838', appId: '1:646730915838:web:f061104df7ca44d7c8eaaf' })"
)

private fun claimOf(result: JsAny, name: String): String = js("String(result.claims[name] === undefined ? '' : result.claims[name])")

private fun invoke(callable: JsAny, json: String): Promise<JsString> = js("callable(JSON.parse(json)).then(function (r) { return JSON.stringify(r.data === undefined ? null : r.data); })")

private fun parseObj(json: String): JsAny = js("JSON.parse(json)")
private fun contentTypeMeta(type: String): JsAny = js("({ contentType: type })")
private fun mergeOption(): JsAny = js("({ merge: true })")
private fun mergeFieldsOf(data: JsAny): JsAny = js("({ mergeFields: Object.keys(data) })")
private fun hashtagUse(tag: String, count: JsAny, at: Double, governorate: String): JsAny =
  js("({ tag: tag, count: count, lastUsedAtMillis: at, governorate: governorate })")

private fun docsJson(snap: JsAny): String = js("JSON.stringify(snap.docs.map(function (d) { var o = d.data(); o.id = d.id; return o; }))")
private fun docJson(snap: JsAny): String = js("(snap.exists() ? JSON.stringify(Object.assign({ id: snap.id }, snap.data())) : '')")

private fun errorCode(e: Throwable): String = (e.message ?: "").substringAfter("(", "").substringBefore(")")

/**
 * Parity item 5 (Android `toUserMessage`): what an admin reads when a call fails, instead of
 * "FirebaseError: … (functions/code)". Messages the server writes for people (invalid input, not found, already done,
 * admins only) are shown as written; transport and server faults become a plain sentence.
 */
fun friendlyError(e: Throwable): String {
  val raw = e.message.orEmpty()
  val code = errorCode(e).substringAfter("/")
  val text = raw.removePrefix("FirebaseError:").trim().let { if (it.endsWith(")") && "(" in it) it.substringBeforeLast("(").trim() else it }
  val serverWords = text.isNotBlank() && text != text.uppercase() // "INTERNAL", "NOT_FOUND" … are codes, not sentences
  return when (code) {
    "unauthenticated" -> "Your session has ended. Sign in again."
    "unavailable", "network-request-failed" -> "Can't reach the server. Check your connection and try again."
    "deadline-exceeded" -> "The server took too long to answer. Try again."
    "resource-exhausted" -> if (serverWords) text else "Too many requests right now. Wait a minute and try again."
    "internal", "unknown", "data-loss" -> "Something went wrong on the server. Try again; if it keeps happening, open Diagnostics."
    "permission-denied" -> if (serverWords) text else "This needs an admin account."
    else -> if (serverWords) text else "Something went wrong. Try again."
  }
}

class FirebaseWebGateway : AdminGateway {
  private val app: FirebaseApp = initializeApp(webConfig())
  private val auth: Auth = getAuth(app)
  private val firestore: Firestore = getFirestore(app)
  private val storage: Storage = getStorage(app)
  private val functions: Functions = getFunctions(app, "europe-west1") // region of every ProHost callable

  override suspend fun restore(): AdminSession {
    auth.authStateReady().await<JsAny?>()
    return classify()
  }

  override suspend fun signIn(email: String, password: String): AdminSession {
    try {
      signInWithEmailAndPassword(auth, email.trim(), password).await<JsAny>()
    } catch (e: Throwable) {
      // Same wording for a wrong email and a wrong password (email-enumeration protection stays on).
      throw AdminAuthException(
        when (errorCode(e).removePrefix("auth/")) {
          "too-many-requests" -> "Too many attempts. Wait a few minutes and try again."
          "network-request-failed" -> "Can't reach the server. Check your connection."
          "user-disabled" -> "This account has been suspended."
          else -> "Wrong email or password."
        }
      )
    }
    // Sets/repairs the role claim for this account (no Play Integrity token on the web; the field is optional), then re-reads the token.
    try { call("assignInitialRole", "{}") } catch (_: Throwable) { /* an existing admin keeps working; classify() decides */ }
    return classify(forceRefresh = true)
  }

  override suspend fun signOut() { signOut(auth).await<JsAny?>() }

  override suspend fun call(name: String, jsonData: String): String = invoke(httpsCallable(functions, name), jsonData).await<JsString>().toString()

  override suspend fun mergeDoc(path: String, jsonData: String) { setDoc(doc(firestore, path), parseObj(jsonData), mergeOption()).await<JsAny?>() }

  override suspend fun replaceFields(path: String, jsonData: String) {
    val data = parseObj(jsonData)
    setDoc(doc(firestore, path), data, mergeFieldsOf(data)).await<JsAny?>()
  }

  override suspend fun deleteDoc(path: String) { deleteDoc(doc(firestore, path)).await<JsAny?>() }

  override suspend fun readDoc(path: String): String? = docJson(getDoc(doc(firestore, path)).await<JsAny>()).ifEmpty { null }

  override suspend fun reviewQueue(): String = docsJson(
    getDocs(query(collection(firestore, "workspace_listings"), where("isVerified", "==", parseObj("false")), where("verificationRequestedAt", ">", parseObj("0")), limit(50))).await<JsAny>()
  )

  override suspend fun hashtagUsage(): String = docsJson(
    getDocs(query2(collection(firestore, "hashtag_usage"), orderBy("count", "desc"), limit(50))).await<JsAny>()
  )

  override fun currentUid(): String? = auth.currentUser?.uid

  override suspend fun recordHashtagUsage(tags: List<String>, governorate: String) {
    tags.map { it.trim().lowercase() }.filter { it.isNotBlank() }.distinct().forEach { tag ->
      setDoc(doc(firestore, "hashtag_usage/$tag"), hashtagUse(tag, increment(1), com.example.util.nowMillis().toDouble(), governorate), mergeOption())
        .await<JsAny?>()
    }
  }

  override suspend fun myNotifications(): String {
    val uid = auth.currentUser?.uid ?: return "[]"
    return docsJson(getDocs(query2(collection(firestore, "user_profiles/$uid/notifications"), orderBy("createdAt", "desc"), limit(50))).await<JsAny>())
  }

  override suspend fun markNotificationRead(id: String) {
    val uid = auth.currentUser?.uid ?: return
    setDoc(doc(firestore, "user_profiles/$uid/notifications/$id"), parseObj("{\"read\":true,\"readAt\":${nowMillis().toLong()}}"), mergeOption()).await<JsAny?>()
  }

  override suspend fun recentBookings(): String = docsJson(
    getDocs(query2(collection(firestore, "booking_requests"), orderBy("createdAt", "desc"), limit(300))).await<JsAny>()
  )

  override suspend fun reports(): String = docsJson(
    getDocs(query2(collection(firestore, "reports"), orderBy("createdAtMillis", "desc"), limit(200))).await<JsAny>()
  )

  override suspend fun auditLogs(): String = docsJson(
    getDocs(query2(collection(firestore, "audit_security_logs"), orderBy("timestamp", "desc"), limit(500))).await<JsAny>()
  )

  override suspend fun uploadFile(path: String, file: JsAny, contentType: String): String {
    val r = ref(storage, path)
    uploadBytes(r, file, contentTypeMeta(contentType)).await<JsAny>()
    return getDownloadURL(r).await<JsString>().toString()
  }

  override suspend fun purgeStorage(path: String) = purge(ref(storage, path))

  override fun storageBridge(): com.example.data.gateway.StorageBridge = WebStorageBridge(storage)

  private suspend fun purge(r: StorageRef) {
    val res = listAll(r).await<ListResult>()
    for (i in 0 until res.items.length) {
      val item = res.items[i] ?: continue
      try { deleteObject(item).await<JsAny?>() } catch (_: Throwable) { /* best effort, like Android */ }
    }
    for (i in 0 until res.prefixes.length) res.prefixes[i]?.let { purge(it) }
  }

  private suspend fun classify(forceRefresh: Boolean = false): AdminSession {
    val user = auth.currentUser ?: return AdminSession.SignedOut
    val role = claimOf(user.getIdTokenResult(forceRefresh).await<admin.firebase.IdTokenResult>(), "role")
    val email = user.email.orEmpty()
    return if (role == "ADMIN") AdminSession.Admin(email) else AdminSession.NotAdmin(email)
  }
}
