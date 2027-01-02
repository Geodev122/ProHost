import { setGlobalOptions } from "firebase-functions/v2";
import "./lib/admin";

setGlobalOptions({ region: "europe-west1", maxInstances: 10 });

export { assignInitialRole } from "./roles/assignInitialRole";
export { grantAdminRole } from "./roles/grantAdminRole";
export { setAccountSuspended } from "./roles/setAccountSuspended";
export { reportContent, blockUser, unblockUser, adminResolveReport } from "./reports/reports";
export { suggestSchemaItem, adminSchemaSuggestions, resolveSchemaSuggestion } from "./admin/schemaSuggestions";
export { revokeProHostRole } from "./roles/revokeProHostRole";
export { deleteOwnAccount } from "./roles/deleteOwnAccount";
export { exportMyData } from "./roles/exportMyData";
export { onAuthUserDeleted } from "./auth/onAuthUserDeleted";

export { updatePricing } from "./admin/pricing";
export { forceProHostUpgrade } from "./admin/forceProHostUpgrade";
export { lookupUserForGrant } from "./admin/lookupUserForGrant";
export { getAdminAnalytics, backfillProHostUpgradeDates } from "./admin/adminAnalytics";
export { setListingVerification, setListingSubscriptionActive, requestListingVerification } from "./admin/listings";
export { adminVerificationDocUrl } from "./admin/verificationDocs";
export { configureGa4ApiSecret } from "./admin/ga4Config";
export { backfillEmailVerified } from "./admin/backfillEmailVerified";
export { migrateLegacyListingFields } from "./admin/migrateLegacyFields";
export { purgeDemoContent } from "./admin/purgeDemoContent";
export { billingHealthCheck, adminBillingPending, adminActivatePurchase, billingRtdnSelfTest } from "./billing/billingRescue";
export {
  adminCounts,
  adminSearch,
  adminUserDossier,
  adminExportUsers,
  backfillSearchNames,
  onUserProfileWrittenSearchName,
  onListingWrittenSearchName,
} from "./admin/adminDirectory";

export { recordClientAuditLog } from "./audit/recordClientAuditLog";
export { recordAppHealth, adminAppHealth, appHealthRound } from "./health/appHealth";

export { onBookingRequestCreated, onBookingRequestStatusChanged, onBookingPaymentAcknowledged } from "./notifications/bookingNotifications";
export { sendPaymentReminder } from "./notifications/sendPaymentReminder";
export { sendNotices } from "./notifications/notices";

export { onWorkspaceListingCreated, onWorkspaceListingDeleted, onWorkspaceListingStatusChanged } from "./listings/listingCountTracker";
export { onWorkspaceListingPublishValidation } from "./listings/publishValidation";
export { onWorkspaceListingDeletedCleanup } from "./listings/listingDeleteCleanup";
export { listingShareLanding } from "./listings/shareLanding";
export { siteSitemap } from "./website/sitemap";
export { onMaintenanceRequest } from "./admin/maintenanceRequests";
export { changeSlotPrice } from "./listings/changeSlotPrice";
export { legalDocumentPage } from "./legal/legalDocumentPage";
export { onBookingAcceptConflictGuard } from "./bookings/bookingConflictGuard";
export { onBookingOccupancySync } from "./bookings/occupancyProjection";
export { expireStaleBookingRequests } from "./bookings/expireStaleRequests";
export { onUserFavoritesChanged } from "./users/favoritesSync";

export { expirePackages } from "./packages/expirePackages";

export { verifyEmailLink } from "./auth/emailVerification";
export { sendEmailOtp, verifyEmailOtp, clickEmailOtpLink } from "./auth/emailOtp";
export { sendPasswordResetLink, passwordSetupLink } from "./auth/passwordReset";
export { websiteContact, websiteSubscribe, mailingUnsubscribe } from "./website/websiteForms";
export { websiteOfficeLead } from "./website/officeLeads";
// The social agent lives in its own project (Geodev122/social-agent); this is its only way into ProHost (plan G1, G4 10 Dec 2026).
export { agentAdapter } from "./adapter/agentAdapter";
export { salesAdapter } from "./sales/salesAdapter";
export { claimJoinLink } from "./sales/joinLink";
export { claimAgentCode } from "./sales/agentCodes";
export { incentiveProgram } from "./sales/incentiveProgram";
export { salesPaymentToConsole, salesLinkBackfill, salesPushRetry, salesVoidedSweep } from "./sales/salesPush";
export { salesInvitedToConsole, salesActivatedToConsole, salesListingToConsole } from "./sales/salesStatus";
export {
  mailingAdminLogin,
  mailingAdminData,
  mailingAdminSetSubscribed,
  mailingAdminPreview,
  mailingAdminSend,
  mailingAdminCampaign,
  mailingAdminRetry,
  mailingAdminWhatsApp,
} from "./website/mailingAdmin";
export { sendSignInEmailLink, sendVerificationEmailLink } from "./auth/emailLinkAuth";
export { playBillingRtdn } from "./billing/playBillingRtdn";
export { verifyAndRestorePurchase } from "./billing/verifyAndRestorePurchase";
export { verifyAppleTransaction, appStoreNotifications } from "./billing/appleEndpoints";
export { appleSyncJob } from "./billing/appleServerApi";
export { appleOfferEligibility } from "./billing/appleOfferEligibility";
export { retryPendingPlayActivations } from "./billing/retryPendingPlayActivations";
export { billingSyncJob, runBillingSync } from "./billing/billingSyncJob";
export {
  onUserProfileCreatedAssignCode,
  onBookingCreatedAssignCode,
  onListingWrittenAssignCodes,
  backfillDisplayCodes,
} from "./ids/displayCodes";
