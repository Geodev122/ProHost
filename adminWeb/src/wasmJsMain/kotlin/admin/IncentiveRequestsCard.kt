package admin

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.ui.theme.Spacing
import com.example.ui.theme.StatusError
import com.example.ui.theme.StatusErrorContainer
import com.example.ui.theme.StatusSuccess
import com.example.ui.theme.StatusSuccessContainer
import kotlinx.coroutines.launch

/**
 * Requests to join the incentive program, sent from the app's Profile page (owner, 1 Jan 2027; functions/src/sales/incentiveProgram.ts).
 * The decision only marks the request: no contract, code, message or agent account comes from here.
 */
private class IncentiveDecision(val uid: String, val decision: String, val title: String, val text: String)

@Composable
fun IncentiveRequestsCard(gateway: AdminGateway) {
  var rows by remember { mutableStateOf<List<Json>?>(null) }
  var error by remember { mutableStateOf<String?>(null) }
  var notice by remember { mutableStateOf<String?>(null) }
  var reload by remember { mutableStateOf(0) }
  var busy by remember { mutableStateOf(false) }
  var pending by remember { mutableStateOf<IncentiveDecision?>(null) }
  val scope = rememberCoroutineScope()

  LaunchedEffect(reload) {
    error = null
    try { rows = Json.parse(gateway.call("adminIncentiveRequests"))["rows"].list() } catch (e: Throwable) { error = "Couldn't load the requests: ${friendlyError(e)}" }
  }

  val all = rows ?: emptyList()
  val waiting = all.count { it["status"].str() == "pending" }
  Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
    Column(Modifier.padding(Spacing.lg), verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
      Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
          Text("Incentive program requests", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
          Text("$waiting waiting for your decision", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        OutlinedButton(onClick = { reload++ }) { Text("Refresh") }
      }
      error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
      notice?.let { Text(it, color = MaterialTheme.colorScheme.primary) }
      if (rows != null && all.isEmpty()) Text("No requests yet.", color = MaterialTheme.colorScheme.onSurfaceVariant)
      all.forEach { r ->
        HorizontalDivider()
        IncentiveRequestRow(r, busy) { decision ->
          val name = r["name"].str()
          pending = when (decision) {
            "accept" -> IncentiveDecision(r["uid"].str(), decision, "Accept", "$name will see in the app that the request was accepted. No contract is sent and no account opens: add them in the agent console when you're ready.")
            "decline" -> IncentiveDecision(r["uid"].str(), decision, "Decline", "$name will see in the app that the request wasn't accepted. You can reopen it later.")
            else -> IncentiveDecision(r["uid"].str(), decision, "Reopen", "Put $name's request back in the waiting list?")
          }
        }
      }
    }
  }

  pending?.let { p ->
    AlertDialog(
      onDismissRequest = { pending = null }, title = { Text("${p.title} this request?") }, text = { Text(p.text) },
      confirmButton = {
        Button(onClick = {
          pending = null; busy = true; notice = null
          scope.launch {
            notice = try {
              gateway.call("resolveIncentiveRequest", """{"uid":${jsonQuote(p.uid)},"decision":${jsonQuote(p.decision)}}""")
              "Done: ${p.title}"
            } catch (e: Throwable) { "${p.title} failed: ${friendlyError(e)}" }
            busy = false; reload++
          }
        }) { Text(p.title) }
      },
      dismissButton = { OutlinedButton(onClick = { pending = null }) { Text("Cancel") } },
    )
  }
}

@Composable
private fun IncentiveRequestRow(r: Json, busy: Boolean, onDecide: (String) -> Unit) {
  val status = r["status"].str()
  Column(verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
      Text("${r["name"].str()} · ${if (r["role"].str() == "PRO_HOST") "Pro Host" else "Professional"}", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
      Surface(
        color = when (status) { "accepted" -> StatusSuccessContainer; "declined" -> StatusErrorContainer; else -> MaterialTheme.colorScheme.secondaryContainer },
        shape = MaterialTheme.shapes.extraSmall,
      ) {
        Text(
          when (status) { "accepted" -> "Accepted"; "declined" -> "Declined"; else -> "Waiting" },
          style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold,
          color = when (status) { "accepted" -> StatusSuccess; "declined" -> StatusError; else -> MaterialTheme.colorScheme.onSecondaryContainer },
          modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
        )
      }
    }
    Text(
      listOf(r["email"].str(), r["phone"].str(), r["city"].str(), r["userCode"].str(), if (r["lang"].str() == "ar") "Arabic" else "English").filter { it.isNotBlank() }.joinToString(" · "),
      style = MaterialTheme.typography.bodyMedium,
    )
    Text("Asked ${dateTimeLocal(r["createdAtMillis"].num() ?: 0.0)}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
      if (status == "pending") {
        Button(onClick = { onDecide("accept") }, enabled = !busy) { Text("Accept") }
        OutlinedButton(onClick = { onDecide("decline") }, enabled = !busy) { Text("Decline") }
      } else OutlinedButton(onClick = { onDecide("reopen") }, enabled = !busy) { Text("Reopen") }
    }
  }
}
