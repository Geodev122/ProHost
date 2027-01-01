package com.example.data.sales

/** Where an account's request to join the incentive program stands, as the server answers it (functions/src/sales/incentiveProgram.ts). */
enum class IncentiveStatus { NONE, PENDING, ACCEPTED, DECLINED }

/**
 * One answer of `incentiveProgram`. [open]: the program takes requests; when it doesn't, only a person who already asked sees the card.
 * [url]: the page that takes the request (pro-host.tech/refer), with a pass that fills in this account's details; only when it was asked for.
 */
data class IncentiveProgramState(val open: Boolean, val status: IncentiveStatus, val url: String? = null) {
    val isVisible: Boolean get() = open || status != IncentiveStatus.NONE

    companion object {
        fun from(data: Map<*, *>?): IncentiveProgramState = IncentiveProgramState(
            open = data?.get("open") == true,
            status = when (data?.get("status") as? String) {
                "pending" -> IncentiveStatus.PENDING
                "accepted" -> IncentiveStatus.ACCEPTED
                "declined" -> IncentiveStatus.DECLINED
                else -> IncentiveStatus.NONE
            },
            url = (data?.get("url") as? String)?.takeIf { it.startsWith("https://pro-host.tech/refer#") }
        )
    }
}
