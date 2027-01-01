package com.example.data.billing

import org.junit.Assert.assertEquals
import org.junit.Test

class StoreBrandTest {
    @Test
    fun manageRouteFollowsTheStoreThatBillsThePlan() {
        assertEquals(ManageRoute.STORE_SHEET, StoreBrand.manageRoute("google_play", AppStoreKind.GOOGLE_PLAY))
        assertEquals(ManageRoute.STORE_SHEET, StoreBrand.manageRoute("app_store", AppStoreKind.APP_STORE))
        assertEquals(ManageRoute.PLAY_WEB, StoreBrand.manageRoute("google_play", AppStoreKind.APP_STORE))
        assertEquals(ManageRoute.APP_STORE_WEB, StoreBrand.manageRoute("app_store", AppStoreKind.GOOGLE_PLAY))
        // Grants and members without a plan: the device's own store.
        assertEquals(ManageRoute.STORE_SHEET, StoreBrand.manageRoute("admin_forced", AppStoreKind.APP_STORE))
        assertEquals(ManageRoute.STORE_SHEET, StoreBrand.manageRoute(null, AppStoreKind.GOOGLE_PLAY))
        assertEquals(ManageRoute.NONE, StoreBrand.manageRoute(null, AppStoreKind.NONE))
    }

    @Test
    fun aLivePlanOfTheOtherStoreIsNeverSoldAgainHere() {
        val now = 1_800_000_000_000L
        val later = now + 86_400_000L
        fun elsewhere(plan: String?, source: String?, expiry: Long?, device: AppStoreKind) = StoreBrand.billedElsewhere(plan, source, expiry, now, device)
        assertEquals(true, elsewhere("prohost.single.monthly", "app_store", later, AppStoreKind.GOOGLE_PLAY))
        assertEquals(true, elsewhere("single-monthly", "google_play", later, AppStoreKind.APP_STORE))
        assertEquals(true, elsewhere("single-monthly", "google_play", null, AppStoreKind.APP_STORE))
        // The same store: a normal switch.
        assertEquals(false, elsewhere("single-monthly", "google_play", later, AppStoreKind.GOOGLE_PLAY))
        assertEquals(false, elsewhere("prohost.single.monthly", "app_store", later, AppStoreKind.APP_STORE))
        // Ended (the source stays on the profile), granted by ProHost, or never had one: free to buy.
        assertEquals(false, elsewhere(null, "app_store", null, AppStoreKind.GOOGLE_PLAY))
        assertEquals(false, elsewhere("prohost.single.monthly", "app_store", now - 1, AppStoreKind.GOOGLE_PLAY))
        assertEquals(false, elsewhere("admin_forced", "admin_forced", PlayCatalog.LIFETIME_EXPIRY_MILLIS, AppStoreKind.APP_STORE))
        assertEquals(false, elsewhere(null, null, null, AppStoreKind.APP_STORE))
    }

    /** Google keeps an unpaid plan for 30 days and a paused one for months: both are charged again when they come back. */
    @Test
    fun aPlanOnHoldOrPausedIsNotSoldNextTo() {
        assertEquals(true, StoreBrand.waitsInStore(null, "google_play", "ON_HOLD"))
        assertEquals(true, StoreBrand.waitsInStore(null, "app_store", "ON_HOLD"))
        assertEquals(true, StoreBrand.waitsInStore(null, "google_play", "PAUSED"))
        for (over in listOf("EXPIRED", "REVOKED", "REFUNDED", "CANCELED", null)) assertEquals(false, StoreBrand.waitsInStore(null, "google_play", over))
        // Given by ProHost meanwhile, or never bought.
        assertEquals(false, StoreBrand.waitsInStore("admin_forced", "admin_forced", "ON_HOLD"))
        assertEquals(false, StoreBrand.waitsInStore(null, null, "ON_HOLD"))
        // Deleting the account doesn't stop it either.
        assertEquals(AppStoreKind.APP_STORE, StoreBrand.storeToCancelIn("app_store", null, AppStoreKind.GOOGLE_PLAY, "ON_HOLD"))
        assertEquals(null, StoreBrand.storeToCancelIn("app_store", null, AppStoreKind.GOOGLE_PLAY, "EXPIRED"))
    }

    @Test
    fun androidTextsAreUntouched() {
        val s = "Cancel in Google Play before 3 May and you won't be charged."
        assertEquals(s, StoreBrand.text(s, AppStoreKind.GOOGLE_PLAY))
    }

    @Test
    fun iosTextsNameTheAppStore() {
        val ios = AppStoreKind.APP_STORE
        assertEquals("Cancel in the App Store before 3 May.", StoreBrand.text("Cancel in Google Play before 3 May.", ios))
        assertEquals("The App Store couldn't renew your subscription.", StoreBrand.text("Google Play couldn't renew your subscription.", ios))
        assertEquals("The App Store's checkout shows the offer.", StoreBrand.text("Google Play's checkout shows the offer.", ios))
        assertEquals("Payment is charged to your Apple Account.", StoreBrand.text("Payment is charged to your Google Play account.", ios))
        assertEquals("Cancel anytime in Settings › Apple Account › Subscriptions.", StoreBrand.text("Cancel anytime in Google Play › Payments & subscriptions.", ios))
        assertEquals("Renews automatically via the App Store", StoreBrand.text("Renews automatically via Google Play", ios))
        assertEquals("Manage subscription in the App Store", StoreBrand.text("Manage subscription in Google Play", ios))
        assertEquals("To switch plans, open the App Store with the Apple Account", StoreBrand.text("To switch plans, open the Play Store with the Google account", ios))
        assertEquals("ألغِ اشتراكك في App Store أولًا", StoreBrand.text("ألغِ اشتراكك في Google Play أولًا", ios))
    }

    @Test
    fun onlyAStorePlanIsCancelledBeforeDeletingTheAccount() {
        val play = AppStoreKind.GOOGLE_PLAY
        val apple = AppStoreKind.APP_STORE
        assertEquals(play, StoreBrand.storeToCancelIn("google_play", "pro-yearly", play))
        assertEquals(apple, StoreBrand.storeToCancelIn("app_store", "prohost.premium.yearly", play))
        assertEquals("an older plan has no source: the device's store", play, StoreBrand.storeToCancelIn(null, "pro-yearly", play))
        assertEquals(null, StoreBrand.storeToCancelIn("admin_forced", "admin_forced", play))
        assertEquals(null, StoreBrand.storeToCancelIn(null, "admin_forced_single", apple))
        assertEquals(null, StoreBrand.storeToCancelIn("google_play", null, play))
    }
}
