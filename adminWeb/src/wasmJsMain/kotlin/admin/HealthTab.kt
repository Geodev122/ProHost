package admin

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.ui.theme.Spacing
import com.example.ui.theme.StatusError
import com.example.ui.theme.StatusSuccess
import com.example.ui.theme.StatusWarning

/**
 * App health (owner, 2 Jan 2027): what the phones and the server functions recorded about themselves (`adminAppHealth`, docs/claude/app-health.md).
 * How often each function worked, with every version beside it, the kinds of failure, and the newest failures. Technical values only; a crash's
 * own details are in Firebase Crashlytics. Read-only.
 */
private val PERIODS = listOf(1 to "Today", 3 to "3 days", 7 to "7 days", 30 to "30 days")
private val SYSTEMS = listOf("" to "All", "android" to "Android", "ios" to "iPhone", "server" to "Server")
private const val PAGE = 25

private fun systemName(id: String) = SYSTEMS.firstOrNull { it.first == id }?.second ?: id

private val OP_LABELS = mapOf(
  "sign_in" to "Sign in", "sign_up" to "New account", "password_reset" to "Password reset", "session_restore" to "Opening the app signed in",
  "explore_load" to "Explore loads", "explore_check" to "A live place shows in Explore", "listing_draft" to "Saving a place (draft)",
  "listing_publish" to "Publishing a place", "listing_edit" to "Editing a place", "listing_status" to "Pausing or resuming a place",
  "listing_delete" to "Deleting a place", "photo_upload" to "Photo upload", "price_change" to "Change price", "blackout" to "Closing a time",
  "verification_request" to "Verification request", "booking_request" to "Booking request", "booking_accept" to "Accepting a booking",
  "booking_decline" to "Declining a booking", "booking_cancel" to "Cancelling a booking", "mark_received" to "Mark as received",
  "mark_paid" to "Mark as paid", "undo_received" to "Undo received", "undo_paid" to "Undo paid", "payment_reminder" to "Payment reminder",
  "plans_load" to "Plans load", "purchase" to "Subscribing", "plan_activation" to "Plan activation", "restore_purchase" to "Restore purchase",
  "profile_save" to "Saving the profile", "push_register" to "Notification set-up", "offline_send" to "Sending what was saved offline",
  "update_check" to "Update check", "server_call" to "Server call", "report_block" to "Report or block", "account_delete" to "Account deletion",
  "data_export" to "Data export", "other" to "Something else", "crash" to "App crash"
)
private fun opLabel(id: String) = OP_LABELS[id] ?: id

private fun percent(v: Double?): String = v?.let { if (it == it.toInt().toDouble()) "${it.toInt()}%" else "$it%" } ?: "–"
private fun rateColor(v: Double?): Color? = v?.let { if (it >= 99) StatusSuccess else if (it >= 90) StatusWarning else StatusError }

@Composable
fun HealthTab(gateway: AdminGateway) {
  var days by remember { mutableStateOf(7) }
  var testBuilds by remember { mutableStateOf(false) }
  var system by remember { mutableStateOf("") }
  var op by remember { mutableStateOf<String?>(null) }
  var shown by remember { mutableStateOf(PAGE) }
  var run by remember { mutableStateOf(0) }
  var data by remember { mutableStateOf<Json?>(null) }
  var error by remember { mutableStateOf<String?>(null) }

  LaunchedEffect(days, testBuilds, run) {
    data = null; error = null; shown = PAGE
    try {
      data = Json.parse(gateway.call("adminAppHealth", toJsonText(buildMap<String, Any?> { put("days", days); if (testBuilds) put("build", "debug") })))
    } catch (e: Throwable) {
      error = friendlyError(e)
    }
  }

  Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
    val d = data
    val functions = d?.get("functions")?.list().orEmpty()
    val issues = d?.get("issues")?.list().orEmpty().filter { system == "" || it["platform"].str() == system }.filter { op == null || it["op"].str() == op }
    val failures = d?.get("failures")?.list().orEmpty().filter { system == "" || it["platform"].str() == system }.filter { op == null || it["op"].str() == op }

    Card(Modifier.fillMaxWidth()) {
      Column(Modifier.padding(Spacing.lg), verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
          Column(Modifier.weight(1f)) {
            Text("App health", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Text(
              when {
                error != null -> error!!
                d == null -> "Loading…"
                d["reports"].int() == 0 -> "No phone reported in this period. That doesn't mean that all is fine."
                else -> "${d["reports"].int()} reports from ${d["phones"].int()} phones · ${functions.sumOf { it["failed"].int() }} failures on phones"
              },
              color = if (error != null) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant
            )
          }
          TextButton(onClick = { run++ }) { Text("Refresh") }
        }
        FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
          PERIODS.forEach { (n, label) -> FilterChip(selected = days == n, onClick = { days = n }, label = { Text(label) }) }
          FilterChip(selected = testBuilds, onClick = { testBuilds = !testBuilds }, label = { Text("Test builds") })
        }
      }
    }

    if (functions.isNotEmpty()) Card(Modifier.fillMaxWidth()) {
      Column(Modifier.padding(Spacing.lg), verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
        Text("How often each function worked", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
        Row {
          Head("Function", Modifier.weight(1f)); listOf("Worked", "OK", "Failed", "Person", "Offline").forEach { Cell(it, head = true) }
        }
        functions.forEach { f ->
          HorizontalDivider()
          // A crash only ever counts as one: a share of crashes that "worked" would say nothing.
          val crash = f["op"].str() == "crash"
          Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
              Text(opLabel(f["op"].str()), fontWeight = FontWeight.SemiBold)
              Text(
                f["versions"].list().take(4).joinToString("   ") { v -> "${systemName(v["platform"].str())} ${v["app"].str()}: ${if (crash) "${v["failed"].int()}" else percent(v["rate"].num())}" },
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant
              )
            }
            if (crash) Cell("–") else Cell(percent(f["rate"].num()), color = rateColor(f["rate"].num()), bold = true)
            Cell(if (crash) "–" else "${f["ok"].int()}")
            Cell("${f["failed"].int()}", color = if (f["failed"].int() > 0) StatusError else null, bold = f["failed"].int() > 0)
            Cell("${f["user"].int()}"); Cell("${f["queued"].int()}")
          }
        }
        Text(
          "Person: stopped by the person, such as a wrong password or a closed purchase. Offline: kept on the phone and sent later.",
          style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant
        )
      }
    }

    if (d != null) Card(Modifier.fillMaxWidth()) {
      Column(Modifier.padding(Spacing.lg), verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
        Text("Failures", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
          SYSTEMS.forEach { (id, label) -> FilterChip(selected = system == id, onClick = { system = id }, label = { Text(label) }) }
        }
        val failing = (d["issues"].list() + d["failures"].list()).map { it["op"].str() }.distinct()
        if (failing.size > 1) FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
          FilterChip(selected = op == null, onClick = { op = null }, label = { Text("Every function") })
          failing.forEach { id -> FilterChip(selected = op == id, onClick = { op = if (op == id) null else id }, label = { Text(opLabel(id)) }) }
        }
        if (issues.isEmpty() && failures.isEmpty()) Text("No failure was recorded.", color = MaterialTheme.colorScheme.onSurfaceVariant)
        issues.forEach { i ->
          HorizontalDivider()
          Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
            val fresh = i["isNew"].bool()
            Surface(color = if (fresh) StatusError else StatusWarning, shape = MaterialTheme.shapes.small) {
              Text("${i["total"].int()}×", color = MaterialTheme.colorScheme.surface, style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp))
            }
            Column(Modifier.weight(1f)) {
              Text("${opLabel(i["op"].str())} · ${systemName(i["platform"].str())}${if (fresh) " · new" else ""}", fontWeight = FontWeight.SemiBold)
              Text(
                listOfNotNull(
                  i["code"].str(), i["detail"].str().ifBlank { null }, i["versions"].list().joinToString { it.str() }.ifBlank { null }?.let { "version $it" },
                  "first ${stampShort(i["firstAt"].num() ?: 0.0)}", "last ${stampShort(i["lastAt"].num() ?: 0.0)}"
                ).joinToString(" · "),
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant
              )
            }
          }
        }
      }
    }

    if (failures.isNotEmpty()) Card(Modifier.fillMaxWidth()) {
      Column(Modifier.padding(Spacing.lg), verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
        Text("Newest first", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
        failures.take(shown).forEach { f ->
          HorizontalDivider()
          Row(horizontalArrangement = Arrangement.spacedBy(Spacing.md)) {
            Text(stampShort(f["at"].num() ?: 0.0), modifier = Modifier.width(110.dp), style = MaterialTheme.typography.bodySmall)
            Column(Modifier.weight(1f)) {
              Text("${opLabel(f["op"].str())} · ${f["code"].str()}${f["n"].int(1).let { if (it > 1) " · $it times" else "" }}", fontWeight = FontWeight.SemiBold)
              Text(
                listOf(
                  f["detail"].str(), f["screen"].str().let { if (it.isBlank()) "" else "page $it" }, "${systemName(f["platform"].str())} ${f["app"].str()}",
                  f["device"].str(), f["os"].str().let { if (it.isBlank()) "" else "system $it" }, f["lang"].str()
                ).filter { it.isNotBlank() && it != "unknown" }.joinToString(" · "),
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant
              )
            }
          }
        }
        if (failures.size > shown) TextButton(onClick = { shown += PAGE }) { Text("Show more (${failures.size - shown})") }
      }
    }
  }
}

@Composable
private fun RowScope.Head(text: String, modifier: Modifier) =
  Text(text, modifier = modifier, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

@Composable
private fun Cell(text: String, head: Boolean = false, color: Color? = null, bold: Boolean = false) = Text(
  text, modifier = Modifier.width(68.dp), textAlign = TextAlign.End,
  style = if (head) MaterialTheme.typography.labelSmall else MaterialTheme.typography.bodyMedium,
  color = color ?: if (head) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface,
  fontWeight = if (bold) FontWeight.Bold else null
)
