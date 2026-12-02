import { setGlobalOptions } from "firebase-functions/v2";
import "./lib/admin";
import "./adapter/prohostAdapter"; // registers ProHost as the AI agent's host app (AppAdapter)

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

export { onBookingRequestCreated, onBookingRequestStatusChanged, onBookingPaymentAcknowledged } from "./notifications/bookingNotifications";
export { sendPaymentReminder } from "./notifications/sendPaymentReminder";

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
export { onOfficeLeadSaved } from "./website/officeLeadSync";
export { igWebhook } from "./instagram/webhook";
export { waWebhook } from "./instagram/whatsappWebhook";
export { liWebhook, liCommentPoll, liOauth } from "./instagram/linkedinFunctions";
export { liTokenCheck } from "./instagram/tokenRefresh";
export { igSheetSync } from "./instagram/sheetsBridge";
export { igFollowUps } from "./instagram/aiSweeper";
export { igCommentPoll } from "./instagram/commentPoller";
export { igDmPoll } from "./instagram/dmPoller";
export { igTokenRefresh } from "./instagram/tokenRefresh";
export { agentAdapter } from "./adapter/agentAdapter"; // the agent project's only way into ProHost (plan G1)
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
export { retryPendingPlayActivations } from "./billing/retryPendingPlayActivations";
export { billingSyncJob, runBillingSync } from "./billing/billingSyncJob";
export {
  onUserProfileCreatedAssignCode,
  onBookingCreatedAssignCode,
  onListingWrittenAssignCodes,
  backfillDisplayCodes,
} from "./ids/displayCodes";
