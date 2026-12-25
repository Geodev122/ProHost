package com.example.sales

import android.content.Intent
import android.net.Uri
import androidx.lifecycle.viewModelScope
import androidx.test.core.app.ApplicationProvider
import com.example.FakeFunctionsClient
import com.example.data.firestore.FirestoreService
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import com.example.data.repository.RepositoryDefaults
import com.example.data.sales.AgentCodeReply
import com.example.data.sales.AgentCodeState
import com.example.data.sales.AgentCodes
import com.example.data.sales.PendingAgentCode
import com.example.ui.viewmodel.ProHostViewModel
import com.example.util.DeepLinkRouter
import com.example.util.InMemoryKeyValueStore
import com.example.util.KeyValueStores
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.cancel
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * From a sales agent's link to the account's code, on the app's side, for each way in: the link itself, the link page's button (inside
 * Instagram, Facebook or TikTok), a new install from Google Play, and a paste. The server's side is functions' agent-code tests.
 */
@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class AgentCodePathTest {
    private val openBefore = KeyValueStores.open
    private val store = InMemoryKeyValueStore()
    private val functions = FakeFunctionsClient()
    private lateinit var repository: ProHostRepository
    private lateinit var vm: ProHostViewModel
    private val functionsBefore = RepositoryDefaults.functions

    @Before fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
        KeyValueStores.open = { store }
        PendingAgentCode.clear()
        functions.agentCodeReply = AgentCodeReply("linked", AgentCodeState("MAYA27", "Maya", eligible = true, locked = true))
        RepositoryDefaults.functions = { functions }
        repository = ProHostRepository(FirestoreService.localOnly(), functions)
        vm = ProHostViewModel(repository)
    }

    @After fun tearDown() {
        // PendingAgentCode is one per process: a view model left running from here would take the next test's code.
        vm.viewModelScope.cancel()
        PendingAgentCode.clear()
        KeyValueStores.open = openBefore
        RepositoryDefaults.functions = functionsBefore
        Dispatchers.resetMain()
    }

    private fun signIn() = runBlocking { repository.login(uid = "uid-host", email = "host@example.com", verifiedRole = UserRole.ADMIN) }

    /** Opens [url] as Android would: only if the app's manifest takes it. */
    private fun open(url: String): String? {
        val app = ApplicationProvider.getApplicationContext<android.content.Context>()
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE)
        assertTrue("$url opens the app", app.packageManager.queryIntentActivities(intent, 0).any { it.activityInfo.packageName == app.packageName })
        val uri = Uri.parse(url)
        val route = DeepLinkRouter.route(DeepLinkRouter.Link(uri.scheme, uri.host, uri.path, null, null))
        PendingAgentCode.offer(route.agentCode, com.example.util.nowMillis())
        return route.tab
    }

    private fun assertOnAccountAndLocked() {
        assertEquals(listOf<Pair<String?, String>>("MAYA27" to "link"), functions.agentCodeClaims)
        assertEquals("MAYA27", vm.agentCode.value.code)
        assertTrue(vm.agentCode.value.locked)
        assertNull("forgotten on the device once the account has it", PendingAgentCode.code.value)
    }

    @Test fun `the link opened by a signed-in person puts the code on the account and opens Premium`() {
        signIn()
        assertEquals("owner_subscriptions", open("https://pro-host.tech/c/MAYA27"))
        assertOnAccountAndLocked()
    }

    @Test fun `the link page's button does the same`() {
        signIn()
        assertEquals("owner_subscriptions", open("prohost://c/MAYA27"))
        assertOnAccountAndLocked()
    }

    @Test fun `a new install waits for the sign-in, then the account gets the code`() {
        PendingAgentCode.offer(AgentCodes.fromInstallReferrer("utm_source=agent&utm_medium=referral&utm_campaign=MAYA27"), com.example.util.nowMillis())
        assertTrue("nobody is signed in yet", functions.agentCodeClaims.isEmpty())
        signIn()
        assertOnAccountAndLocked()
    }

    @Test fun `a pasted link goes to the server as typed`() {
        signIn()
        var outcome: String? = null
        vm.claimAgentCode(AgentCodes.normalize("https://pro-host.tech/c/MAYA27")!!) { outcome = it }
        assertEquals("linked", outcome)
        assertEquals(listOf<Pair<String?, String>>("MAYA27" to "typed"), functions.agentCodeClaims)
        assertTrue(vm.agentCode.value.locked)
    }
}
