package com.example.sales

import androidx.lifecycle.viewModelScope
import com.example.FakeFunctionsClient
import com.example.data.firestore.FirestoreService
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import com.example.data.repository.RepositoryDefaults
import com.example.data.sales.IncentiveStatus
import com.example.ui.viewmodel.ProHostViewModel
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
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** The incentive program card's state on the app's side: hidden until the server answers, one request, and nothing left for the next account. */
@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class IncentiveProgramTest {
    private val functions = FakeFunctionsClient()
    private val functionsBefore = RepositoryDefaults.functions
    private lateinit var repository: ProHostRepository
    private lateinit var vm: ProHostViewModel

    @Before fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
        RepositoryDefaults.functions = { functions }
        repository = ProHostRepository(FirestoreService.localOnly(), functions)
        vm = ProHostViewModel(repository)
    }

    @After fun tearDown() {
        vm.viewModelScope.cancel()
        RepositoryDefaults.functions = functionsBefore
        Dispatchers.resetMain()
    }

    private fun signIn(uid: String, role: UserRole) = runBlocking { repository.login(uid = uid, email = "$uid@example.com", verifiedRole = role) }

    @Test fun `a professional and a host can ask, and then see where the request stands`() {
        for (role in listOf(UserRole.SPECIALIST, UserRole.PRO_HOST)) {
            functions.incentiveReply = functions.incentiveReply!!.copy(status = IncentiveStatus.NONE)
            signIn("uid-$role", role)
            assertNull("no card before the server answered", vm.incentiveProgram.value)
            vm.refreshIncentiveProgram()
            assertEquals(IncentiveStatus.NONE, vm.incentiveProgram.value?.status)
            var sent: Boolean? = null
            vm.applyToIncentiveProgram { sent = it }
            assertEquals(true, sent)
            assertEquals(IncentiveStatus.PENDING, vm.incentiveProgram.value?.status)
        }
        assertEquals(listOf(false, true, false, true), functions.incentiveCalls)
    }

    @Test fun `a request that didn't reach ProHost says so and can be sent again`() {
        signIn("uid-1", UserRole.SPECIALIST)
        vm.refreshIncentiveProgram()
        val open = functions.incentiveReply
        functions.incentiveReply = null
        var sent: Boolean? = null
        vm.applyToIncentiveProgram { sent = it }
        assertEquals(false, sent)
        assertEquals(IncentiveStatus.NONE, vm.incentiveProgram.value?.status)
        functions.incentiveReply = open
        vm.applyToIncentiveProgram { sent = it }
        assertEquals(true, sent)
    }
}
