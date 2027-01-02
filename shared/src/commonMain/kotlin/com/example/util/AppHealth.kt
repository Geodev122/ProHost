package com.example.util

import com.example.analytics.AnalyticsTracker
import com.example.data.auth.AccountSuspendedException
import com.example.data.auth.AuthError
import com.example.data.auth.CallableFailures
import com.example.data.gateway.FirestoreBridgeException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.datetime.LocalDate

/** The functions that are watched. The ids are the contract with the server (`healthRules.ts` OPS, `tests/vectors/app-health.json`). */
enum class HealthOp(val id: String) {
    SIGN_IN("sign_in"), SIGN_UP("sign_up"), PASSWORD_RESET("password_reset"), SESSION_RESTORE("session_restore"),
    EXPLORE_LOAD("explore_load"), EXPLORE_CHECK("explore_check"),
    LISTING_DRAFT("listing_draft"), LISTING_PUBLISH("listing_publish"), LISTING_EDIT("listing_edit"), LISTING_STATUS("listing_status"),
    LISTING_DELETE("listing_delete"), PHOTO_UPLOAD("photo_upload"), PRICE_CHANGE("price_change"), BLACKOUT("blackout"),
    VERIFICATION_REQUEST("verification_request"),
    BOOKING_REQUEST("booking_request"), BOOKING_ACCEPT("booking_accept"), BOOKING_DECLINE("booking_decline"), BOOKING_CANCEL("booking_cancel"),
    MARK_RECEIVED("mark_received"), MARK_PAID("mark_paid"), UNDO_RECEIVED("undo_received"), UNDO_PAID("undo_paid"),
    PAYMENT_REMINDER("payment_reminder"),
    PLANS_LOAD("plans_load"), PURCHASE("purchase"), PLAN_ACTIVATION("plan_activation"), RESTORE_PURCHASE("restore_purchase"),
    PROFILE_SAVE("profile_save"), PUSH_REGISTER("push_register"), OFFLINE_SEND("offline_send"), UPDATE_CHECK("update_check"),
    SERVER_CALL("server_call"), REPORT_BLOCK("report_block"), ACCOUNT_DELETE("account_delete"), DATA_EXPORT("data_export"),
    OTHER("other"), CRASH("crash")
}

/** USER: the person stopped it or has to change something (wrong password, purchase closed, no internet). QUEUED: kept here until there is internet. */
enum class HealthOutcome(val id: String) { STARTED("started"), OK("ok"), FAILED("failed"), USER("user"), QUEUED("queued") }

/** The phone as the record names it: a model and versions, never who holds it. [build] is "release" or "debug". */
class HealthPhone(val platform: String, val build: String, val os: String, val device: String, val language: () -> String)

/**
 * The app's own record of whether its functions work (owner, 2 Jan 2027): how often each one started, succeeded or failed, and for each
 * failure a short machine code, the page's fixed name and the time. Kept on the phone, sent in small batches to `recordAppHealth`, read in
 * the console under App health (docs/claude/app-health.md).
 *
 * Never recorded: what people write, names, emails, numbers, places, ids, tokens, prices. Every value passes [cleanCode] or [cleanName] here and
 * again on the server. No account is attached; a random number of this installation only tells one phone from many.
 * It must never slow or stop the app: recording touches memory only, everything else runs behind, and nothing here throws.
 */
object AppHealth {
    const val MAX_FAILURES = 50
    private const val MAX_COUNTS = 300
    const val SEND_AFTER_MS = 60_000L
    private const val FIRST_SEND_MS = 15_000L
    private const val SAVE_AFTER_MS = 1_500L
    private const val SEND_LIMIT_MS = 30_000L
    private const val LONGEST_WAIT_MS = 60 * 60_000L
    /** [other] says nothing this soon after a failure that was already recorded by its own name. */
    private const val SAME_FAILURE_MS = 3_000L

    private const val STORE = "app_health"
    private const val OPEN = "open"
    private const val WAITING = "waiting"
    private const val BATCH = "batch"
    private const val INSTALL = "install"

    private class Failure(val op: String, val code: String, val detail: String, val screen: String, var at: Long, var n: Int)
    private class Record(val counts: LinkedHashMap<String, Int> = LinkedHashMap(), val failures: MutableList<Failure> = mutableListOf()) {
        val empty get() = counts.isEmpty() && failures.isEmpty()
    }

    private val lock = AppLock()
    private var open = Record()
    private var waiting: Record? = null
    private var waitingBatch = ""
    private var install = ""
    private var phone: HealthPhone? = null
    private var send: (suspend (Map<String, Any?>) -> Result<Unit>)? = null
    private var now: () -> Long = ::nowMillis
    private var scope: CoroutineScope? = null
    private var saving: Job? = null
    private var sending: Job? = null
    private var failedSends = 0
    private var lastFailureAt = 0L

    /** Once at the app's start. Until then, and in the web console and unit tests, nothing is recorded. */
    fun install(
        phone: HealthPhone,
        send: suspend (Map<String, Any?>) -> Result<Unit>,
        now: () -> Long = ::nowMillis,
        scope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    ) = quietly {
        val store = KeyValueStores.open(STORE)
        lock.withLock {
            this.phone = phone; this.send = send; this.now = now; this.scope = scope
            saving = null; sending = null; failedSends = 0; lastFailureAt = 0L
            open = decode(store.getString(OPEN))
            waiting = decode(store.getString(WAITING)).takeUnless { it.empty }
            waitingBatch = store.getString(BATCH).orEmpty()
            install = store.getString(INSTALL).orEmpty().ifBlank { randomId().also { store.put(strings = mapOf(INSTALL to it)) } }
        }
        if (hasSomething()) sendLater(FIRST_SEND_MS)
        scope.launch { Connectivity.offline.drop(1).collect { offline -> if (!offline && hasSomething()) sendLater(FIRST_SEND_MS) } }
    }

    /** Stops recording (tests). */
    fun uninstall() = lock.withLock {
        phone = null; send = null; scope = null; saving = null; sending = null; open = Record(); waiting = null; waitingBatch = ""; install = ""
    }

    // ---- what the app calls ----------------------------------------------------------------------------------------

    fun started(op: HealthOp) = count(op, HealthOutcome.STARTED)
    fun ok(op: HealthOp) = count(op, HealthOutcome.OK)
    fun user(op: HealthOp) = count(op, HealthOutcome.USER)
    fun queued(op: HealthOp) = count(op, HealthOutcome.QUEUED)

    /** [detail]: a fixed name of the app's own (a server function, a step). Without internet it isn't the app's failure. */
    fun failed(op: HealthOp, code: String, detail: String = "") = quietly {
        if (phone == null) return@quietly
        val clean = cleanCode(code)
        if (Connectivity.offline.value && (op == HealthOp.OTHER || isNetwork(clean))) return@quietly user(op)
        note(op, clean, detail, now())
        changed()
    }

    fun failed(op: HealthOp, error: Throwable, detail: String = "") =
        if (error is AccountSuspendedException) user(op) else failed(op, codeOf(error), detail)

    /** A failure the app caught somewhere without a name of its own; left out when the same one was just recorded by name. */
    fun other(where: String, code: String) = quietly {
        if (now() - lastFailureAt >= SAME_FAILURE_MS) failed(HealthOp.OTHER, code, where)
    }

    /** Runs a save whose `false` means "failed". When its caller stops waiting, the save stays on the phone and goes out later. */
    suspend fun watch(op: HealthOp, save: suspend () -> Boolean): Boolean {
        if (phone == null) return save()
        started(op)
        val noted = SaveFailures.count
        return ending(op, save) { saved, waited ->
            // Android's saves answer `false` when their caller stopped waiting; that save is still on its way.
            if (saved) ok(op) else if (!waited) queued(op) else failed(op, if (SaveFailures.count != noted) SaveFailures.last else "UNKNOWN")
        }
    }

    /**
     * Runs a server call. The server saying no for a reason of the person's own ("already sent", "limit reached") is not a failure,
     * unless [everyNo]: a paid plan that doesn't start always matters.
     */
    suspend fun <T> watchCall(op: HealthOp, detail: String = "", everyNo: Boolean = false, call: suspend () -> Result<T>): Result<T> {
        if (phone == null) return call()
        started(op)
        return ending(op, call, detail, queues = false) { reply, waited ->
            if (reply.isFailure && !waited) user(op) else reply.fold({ ok(op) }, { e -> if (!everyNo && codeOf(e) in REFUSALS) user(op) else failed(op, e, detail) })
        }
    }

    /** Runs an upload whose null means "failed". */
    suspend fun watchUpload(detail: String, upload: suspend () -> String?): String? {
        if (phone == null) return upload()
        started(HealthOp.PHOTO_UPLOAD)
        return ending(HealthOp.PHOTO_UPLOAD, upload, detail, queues = false) { url, waited ->
            if (url != null) ok(HealthOp.PHOTO_UPLOAD) else if (!waited) failed(HealthOp.PHOTO_UPLOAD, "TIMEOUT", detail) else failed(HealthOp.PHOTO_UPLOAD, "NO_FILE", detail)
        }
    }

    private suspend fun <T> ending(op: HealthOp, work: suspend () -> T, detail: String = "", queues: Boolean = true, end: (T, waited: Boolean) -> Unit): T {
        val result = try {
            work()
        } catch (e: CancellationException) {
            if (queues) queued(op) else user(op)
            throw e
        } catch (e: Throwable) {
            failed(op, e, detail)
            throw e
        }
        val waited = currentCoroutineContext().isActive
        quietly { end(result, waited) }
        return result
    }

    // The sign-in and the stores report their ends with texts of their own (AnalyticsTracker passes them here, whatever the person chose for Analytics).

    fun authStarted(method: String) { if (method != "password_reset") started(HealthOp.SIGN_IN) }

    /** A wrong password or a closed sheet is the person's own; the password link is recorded with its server call. */
    fun authFailed(method: String, code: String?) {
        if (method == "password_reset") return
        val op = if (method == "registration") HealthOp.SIGN_UP else HealthOp.SIGN_IN
        val clean = cleanCode(code ?: "UNKNOWN")
        val known = AuthError.fromCode(clean).takeIf { it != AuthError.UNKNOWN }?.name ?: clean
        if (known in PERSONS_OWN || known in REFUSALS) user(op) else failed(op, known, method)
    }

    fun purchaseFailed(reason: String, responseCode: Int?) = when (reason) {
        "user_cancelled", "agent_code_offer" -> user(HealthOp.PURCHASE)
        "server_activation" -> Unit // recorded with its server call
        else -> if (responseCode == BILLING_UNAVAILABLE) user(HealthOp.PURCHASE) else failed(HealthOp.PURCHASE, storeCode(responseCode), reason)
    }

    /** [reason]: "response_3", or the products that Play didn't return. */
    fun plansFailed(reason: String) {
        val response = reason.removePrefix("response_").takeIf { it != reason }?.toIntOrNull()
        if (response == BILLING_UNAVAILABLE) user(HealthOp.PLANS_LOAD)
        else failed(HealthOp.PLANS_LOAD, if (response == null) "PLANS_NOT_RETURNED" else storeCode(response))
    }

    /** Google Play's own numbers; no store account on the phone (3) is the person's. */
    private const val BILLING_UNAVAILABLE = 3
    private fun storeCode(response: Int?): String = when (response) {
        null -> "STORE_ERROR"
        2, 12, -1 -> "NETWORK_STORE"
        -3 -> "TIMEOUT"
        else -> "STORE_${if (response < 0) "MINUS_" else ""}${kotlin.math.abs(response)}"
    }

    /** The server's answer to a save nobody waits for any more (it was kept on the phone): [error] is the SDK's text, null = it arrived. */
    fun lateAnswer(error: String?) = quietly {
        if (phone == null) return@quietly
        started(HealthOp.OFFLINE_SEND)
        if (error == null) ok(HealthOp.OFFLINE_SEND) else failed(HealthOp.OFFLINE_SEND, SaveFailures.codeOf(error))
    }

    /** The app is about to end ([at] now), or ended before this start. Written at once: there is no later. The details are in Crashlytics. */
    fun crash(code: String, at: Long? = null) = quietly {
        if (phone == null) return@quietly
        note(HealthOp.CRASH, cleanCode(code), "", at ?: now())
        save(atOnce = true)
        if (at != null) changed()
    }

    fun codeOf(e: Throwable): String = when (e) {
        is FirestoreBridgeException -> SaveFailures.codeOf(e.message)
        else -> CallableFailures.describe(e)?.code ?: AnalyticsTracker.errorCode(e)
    }

    /** A short machine code; a sentence, an address or a number becomes UNKNOWN (the same rule as the server's). */
    fun cleanCode(code: String): String =
        code.trim().replace('-', '_').replace('.', '_').uppercase().let { if (CODE.matches(it)) it else "UNKNOWN" }

    fun cleanName(name: String): String = name.trim().let { if (NAME.matches(it)) it else "" }

    private val CODE = Regex("^[A-Z][A-Z0-9_$]{0,79}$")
    private val NAME = Regex("^[A-Za-z][A-Za-z0-9_]{0,59}$")
    private val REFUSALS = setOf("FAILED_PRECONDITION", "ALREADY_EXISTS", "RESOURCE_EXHAUSTED")
    private val PERSONS_OWN = setOf(
        "CANCELLED", "SUSPENDED", "INVALID_CREDENTIALS", "EMAIL_IN_USE", "WEAK_PASSWORD", "INVALID_EMAIL", "TOO_MANY_REQUESTS", "USER_DISABLED"
    )
    private fun isNetwork(code: String) =
        code == "UNAVAILABLE" || code == "DEADLINE_EXCEEDED" || code == "TIMEOUT" || code == "NO_FILE" || code == "INTERNAL" || code.contains("NETWORK")

    // ---- the record ------------------------------------------------------------------------------------------------

    private fun count(op: HealthOp, outcome: HealthOutcome) = quietly {
        if (phone == null) return@quietly
        lock.withLock { add(op, outcome, now()) }
        changed()
    }

    private fun add(op: HealthOp, outcome: HealthOutcome, at: Long) {
        val key = "${dayOf(at)}|${op.id}|${outcome.id}"
        if (key in open.counts || open.counts.size < MAX_COUNTS) open.counts[key] = (open.counts[key] ?: 0) + 1
    }

    private fun note(op: HealthOp, code: String, detail: String, at: Long) = lock.withLock {
        add(op, HealthOutcome.FAILED, at)
        lastFailureAt = now()
        val where = cleanName(detail)
        val screen = cleanName(AnalyticsTracker.shownScreen.orEmpty())
        val same = open.failures.firstOrNull { it.op == op.id && it.code == code && it.detail == where && it.screen == screen }
        if (same != null) { same.n++; same.at = maxOf(same.at, at) } else {
            if (open.failures.size >= MAX_FAILURES) open.failures.removeAt(0)
            open.failures += Failure(op.id, code, where, screen, at, 1)
        }
    }

    private fun hasSomething() = lock.withLock { waiting != null || !open.empty }

    private fun changed() {
        val behind = scope ?: return
        lock.withLock {
            if (saving?.isActive != true) saving = behind.launch { delay(SAVE_AFTER_MS); quietly { save() } }
        }
        sendLater(SEND_AFTER_MS)
    }

    private fun save(atOnce: Boolean = false) {
        val strings = lock.withLock {
            if (phone == null) return
            mapOf(OPEN to encode(open), WAITING to (waiting?.let(::encode) ?: ""), BATCH to waitingBatch)
        }
        KeyValueStores.open(STORE).let { if (atOnce) it.putNow(strings) else it.put(strings) }
    }

    // ---- sending ---------------------------------------------------------------------------------------------------

    private fun sendLater(afterMs: Long) {
        val behind = scope ?: return
        lock.withLock {
            if (sending?.isActive == true) return
            sending = behind.launch {
                var wait = afterMs
                while (true) {
                    delay(wait)
                    if (Connectivity.offline.value || !hasSomething()) break // being back online starts it again
                    wait = if (sendOne()) { if (hasSomething()) SEND_AFTER_MS else break } else waitAfter(failedSends)
                }
            }
        }
    }

    /** One minute, then twice as long after each failure, an hour at most. */
    fun waitAfter(failures: Int): Long = (SEND_AFTER_MS shl failures.coerceIn(0, 6)).coerceAtMost(LONGEST_WAIT_MS)

    /** Sends what is waiting, else what is open; the same batch keeps its number until the server has answered, so it is counted once. */
    private suspend fun sendOne(): Boolean {
        val out = send ?: return true
        val report = lock.withLock {
            if (waiting == null) { waiting = open; waitingBatch = randomId(); open = Record() }
            report(waiting ?: return true)
        }
        quietly { save() }
        val reply = try {
            withTimeoutOrNull(SEND_LIMIT_MS) { out(report) } ?: Result.failure(IllegalStateException("timeout"))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Throwable) {
            Result.failure(e)
        }
        // A batch the server can't read never gets better; kept, it would hold back every later one.
        val done = reply.isSuccess || reply.exceptionOrNull()?.let(::codeOf) == "INVALID_ARGUMENT"
        lock.withLock { if (done) { waiting = null; waitingBatch = ""; failedSends = 0 } else failedSends++ }
        quietly { save() }
        return done
    }

    private fun report(record: Record): Map<String, Any?> {
        val p = phone
        return mapOf(
            "batch" to waitingBatch,
            "phone" to mapOf(
                "platform" to p?.platform, "app" to AppInfo.versionName, "build" to p?.build, "os" to p?.os, "device" to p?.device?.take(49),
                "lang" to p?.language?.invoke(), "install" to install
            ),
            "counts" to record.counts.map { (key, n) ->
                val (day, op, outcome) = key.split('|')
                mapOf("day" to day, "op" to op, "outcome" to outcome, "n" to n)
            },
            "failures" to record.failures.map {
                mapOf("op" to it.op, "code" to it.code, "detail" to it.detail, "screen" to it.screen, "at" to it.at, "n" to it.n)
            }
        )
    }

    // One line for each: "c|day|op|outcome|n" and "f|op|code|detail|screen|at|n". No value can hold a bar: each was cleaned.
    private fun encode(r: Record): String =
        (r.counts.map { (key, n) -> "c|$key|$n" } + r.failures.map { "f|${it.op}|${it.code}|${it.detail}|${it.screen}|${it.at}|${it.n}" }).joinToString("\n")

    private fun decode(text: String?): Record = Record().apply {
        text.orEmpty().lineSequence().map { it.split('|') }.forEach { p ->
            if (p[0] == "c" && p.size == 5) p[4].toIntOrNull()?.let { counts["${p[1]}|${p[2]}|${p[3]}"] = it }
            if (p[0] == "f" && p.size == 7) p[5].toLongOrNull()?.let { at -> failures += Failure(p[1], p[2], p[3], p[4], at, p[6].toIntOrNull() ?: 1) }
        }
    }

    private fun dayOf(ms: Long) = LocalDate.fromEpochDays(ms.floorDiv(86_400_000L).toInt()).toString()
    private fun randomId() = Ids.uuid().replace("-", "")

    private inline fun quietly(block: () -> Unit) {
        try {
            block()
        } catch (e: CancellationException) {
            throw e
        } catch (_: Throwable) {
            // Recording is never the reason that something in the app stops.
        }
    }
}
