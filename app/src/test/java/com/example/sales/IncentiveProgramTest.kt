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

    @Test fun `a professional and a host get the page with their details, and then see where the request stands`() {
        for (role in listOf(UserRole.SPECIALIST, UserRole.PRO_HOST)) {
            functions.incentiveReply = functions.incentiveReply!!.copy(status = IncentiveStatus.NONE)
            signIn("uid-$role", role)
            assertNull("no card before the server answered", vm.incentiveProgram.value)
            vm.refreshIncentiveProgram()
            assertEquals(IncentiveStatus.NONE, vm.incentiveProgram.value?.status)
            var page: String? = null
            vm.startIncentiveRequest { page = it }
            assertEquals(functions.INCENTIVE_PAGE, page)
            assertNull("the address isn't kept", vm.incentiveProgram.value?.url)
            functions.incentiveReply = functions.incentiveReply!!.copy(status = IncentiveStatus.PENDING) // signed on the page
            vm.refreshIncentiveProgram()
            assertEquals(IncentiveStatus.PENDING, vm.incentiveProgram.value?.status)
        }
        assertEquals(listOf(false, true, false, false, true, false), functions.incentiveCalls)
    }

    @Test fun `without an answer nothing opens, and a request that is already there shows itself instead`() {
        signIn("uid-1", UserRole.SPECIALIST)
        vm.refreshIncentiveProgram()
        val open = functions.incentiveReply
        functions.incentiveReply = null
        var page: String? = "x"
        vm.startIncentiveRequest { page = it }
        assertNull(page)
        assertEquals(IncentiveStatus.NONE, vm.incentiveProgram.value?.status)
        functions.incentiveReply = open!!.copy(status = IncentiveStatus.ACCEPTED)
        vm.startIncentiveRequest { page = it }
        assertNull(page)
        assertEquals(IncentiveStatus.ACCEPTED, vm.incentiveProgram.value?.status)
    }
}
