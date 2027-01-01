package com.example

import com.example.data.auth.FirebaseFunctionsClient
import com.example.data.gateway.SlotPriceChangeResult
import com.example.data.firestore.FirestoreService
import com.example.data.model.*
import com.example.data.repository.ProHostRepository

/** Callables the repository tests reach, answered locally instead of by Cloud Functions. */
open class FakeFunctionsClient : FirebaseFunctionsClient() {
    override suspend fun setListingVerification(spaceId: String, verified: Boolean): Result<Unit> = Result.success(Unit)
    val joinClaims = mutableListOf<String>()
    override suspend fun claimJoinLink(token: String): Result<String> { joinClaims += token; return Result.success("linked") }
    val agentCodeClaims = mutableListOf<Pair<String?, String>>()
    var agentCodeReply = com.example.data.sales.AgentCodeReply(null, com.example.data.sales.AgentCodeState.NONE)
    override suspend fun claimAgentCode(code: String?, source: String): Result<com.example.data.sales.AgentCodeReply> {
        agentCodeClaims += code to source
        return Result.success(agentCodeReply)
    }
    val incentiveCalls = mutableListOf<Boolean>()
    var incentiveReply: com.example.data.sales.IncentiveProgramState? =
        com.example.data.sales.IncentiveProgramState(open = true, com.example.data.sales.IncentiveStatus.NONE)
    override suspend fun incentiveProgram(apply: Boolean): Result<com.example.data.sales.IncentiveProgramState> {
        incentiveCalls += apply
        val now = incentiveReply ?: return Result.failure(IllegalStateException("offline"))
        if (apply && now.status == com.example.data.sales.IncentiveStatus.NONE) {
            incentiveReply = now.copy(status = com.example.data.sales.IncentiveStatus.PENDING)
        }
        return Result.success(incentiveReply!!)
    }
    override suspend fun recordAuditLog(actionType: String, details: String, severity: String): Result<Unit> = Result.success(Unit)

    /** Last changeSlotPrice payload; set [changeSlotPriceError] to make the call fail. */
    var lastChangeSlotPrice: Map<String, Any?>? = null
    var changeSlotPriceError: Exception? = null
    override suspend fun changeSlotPrice(
        spaceId: String, scopeId: String, kind: String, key: String, newPrice: Double, decisions: Map<String, String>
    ): Result<SlotPriceChangeResult> {
        lastChangeSlotPrice = mapOf(
            "spaceId" to spaceId, "scopeId" to scopeId, "kind" to kind, "key" to key, "newPrice" to newPrice, "decisions" to decisions
        )
        changeSlotPriceError?.let { return Result.failure(it) }
        return Result.success(SlotPriceChangeResult(
            affected = decisions.size,
            now = decisions.values.count { it == "NOW" },
            nextTerm = decisions.values.count { it == "NEXT_TERM" },
            keep = decisions.values.count { it == "KEEP" }
        ))
    }
}

/** Repository that never touches Firebase: in-memory state only, writes succeed locally. */
fun hermeticRepository(): ProHostRepository = ProHostRepository(FirestoreService.localOnly(), FakeFunctionsClient())

/** Demo listing used by repository tests (production no longer seeds any). */
fun demoSpaces(): List<SpaceListing> = listOf(
            SpaceListing(
                id = "SP-001",
                title = "Achrafieh Executive Medical Suite",
                spaceType = SpaceType.POLYCLINIC,
                governorate = Governorate.BEIRUT,
                district = "Achrafieh",
                streetAddress = "Sursock Street, Beirut",
                floorInfo = "2nd Floor, Suite 204",
                lat = 33.8886,
                lng = 35.5142,
                isShared = true,
                complementarySpecialties = listOf("Cardiology", "Dermatology", "Pediatrics"),
                residentPractitioners = listOf("Dr. Sami Haddad"),
                essentialFacilities = listOf("High-Speed Wi-Fi", "Receptionist", "Sterilization Suite"),
                equipment = listOf(EquipmentItem("EQ-1", "Exam Table", EquipmentCategory.WORKSPACES, 1, "Hydraulic exam table")),
                pricing = RentalPricingConfig.fromLegacyFormula(TEST_FORMULA),
                rules = PremisesRules(),
                ownerId = "USR-OWNER-01",
                ownerName = "Achrafieh Commercial Properties",
                ownerPhone = "+961 3 123456",
                ownerEmail = "host.achrafieh@prohost.lb",
                baseMonthlyRateUsd = 450.0
            )
        )

/** The rental formula the fixture listing is priced from, and the one test bookings use. */
val TEST_FORMULA = RentalFormula(
    id = "F1",
    type = RentalFormulaType.SHIFT,
    rateUsd = 350.0,
    scheduleDescription = "Morning Shift (08:00 - 14:00)",
    daysOfWeek = listOf("Mon", "Wed", "Fri"),
    startHour = "08:00",
    endHour = "14:00",
    totalWeeklyHours = 18,
    shiftName = "Morning Shift"
)
