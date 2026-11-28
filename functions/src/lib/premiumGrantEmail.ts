/**
 * The congratulation email for a free ProHost Premium grant (Admin › Packages › Grant Premium for free, and Maintenance
 * `grantpremium`): sent from admin@pro-host.tech, English then Arabic. Pure (unit-tested in premiumGrantEmail.test.ts):
 * a short list of what the plan gives, how to publish a listing in the app's own words (Listings › Create listing → Space ·
 * Details · Divisions) and how availability and the pricing model are set. Never quotes a price.
 */
import { esc, layout, rtl } from "./emailTemplates";

export type GrantTier = "UNLIMITED" | "SINGLE";

/** Sender of admin grant emails (the domain is verified for the Trigger Email extension's SMTP provider). */
export const ADMIN_FROM = "ProHost <admin@pro-host.tech>";
export const ADMIN_REPLY_TO = "admin@pro-host.tech";
const GET_APP_URL = "https://pro-host.tech/get?utm_source=email&utm_medium=grant&utm_campaign=premium_grant";

/** First word of a profile name, or "" (the greeting then reads "Hi there"). */
export function firstName(fullName: string | null | undefined): string {
  return (fullName ?? "").trim().split(/\s+/)[0] ?? "";
}

export function premiumGrantedTemplate(fullName: string | null | undefined, tier: GrantTier): { subject: string; html: string } {
  const name = firstName(fullName);
  const unlimited = tier === "UNLIMITED";
  const plan = unlimited ? "ProHost Premium Unlimited" : "ProHost Premium · 1 listing";
  const planAr = unlimited ? "ProHost Premium غير المحدود" : "ProHost Premium · إعلان واحد";
  const subject = `Your ${plan} is on us · ${planAr} هدية منّا`;
  const html = layout(subject, `
    <h2>Congratulations${name ? `, ${esc(name)}` : ""}!</h2>
    <p>We've upgraded your account to <strong style="color:#1A1A1A">${plan}</strong>, free and for good:
       no store subscription, nothing to renew or cancel. It's already active in your app.</p>
    <div class="card">
      <p><strong>${unlimited ? "Unlimited listings" : "One published listing"}</strong> ${unlimited ? "— publish every space you host." : "— publish your space and keep it live."}</p>
      <p><strong>Booking requests</strong> — professionals request your slots; you get a notification and accept or decline in a tap.</p>
      <p><strong>Your pricing, your way</strong> — by the hour, shift, day, month or per person, with each room priced on its own.</p>
    </div>
    <h2 style="font-size:17px;margin-top:26px">List your space in 3 steps</h2>
    <p><strong>1. Space</strong> — open <strong>Listings</strong> and tap <strong>Create listing</strong>. Pick the category, name your space,
       add a cover photo and drop the pin on the map.<br/>
       <strong>2. Details</strong> — describe the place and set your opening days and hours. Add closed dates for holidays.<br/>
       <strong>3. Divisions</strong> — add one card per room (or the whole place). Choose its pricing model and set the price
       for each hour, shift or day you offer, then tap <strong>Publish listing</strong>.</p>
    <div class="notice"><p><strong>Availability:</strong> what you offer in each room is what professionals can book. You can switch slots
       off or close a date any time; slots someone has already booked or requested stay protected.</p></div>
    <div class="cta"><a class="btn" href="${GET_APP_URL}">Open ProHost</a></div>
    <p class="fine">Questions? Just reply to this email, we read every message.</p>
    ${rtl(`
      <h2>مبروك${name ? ` ${esc(name)}` : ""}!</h2>
      <p>رقّينا حسابك إلى <strong>${planAr}</strong> مجاناً وبشكل دائم: لا اشتراك في المتجر، ولا شيء لتجديده أو إلغائه. الخطة مفعّلة الآن في التطبيق.</p>
      <div class="card">
        <p><strong>${unlimited ? "إعلانات غير محدودة" : "إعلان منشور واحد"}</strong> — ${unlimited ? "انشر كل المساحات التي تستضيفها." : "انشر مساحتك وأبقِها ظاهرة."}</p>
        <p><strong>طلبات الحجز</strong> — يطلب المحترفون مواعيدك؛ يصلك إشعار فتقبل أو ترفض بلمسة.</p>
        <p><strong>تسعير على طريقتك</strong> — بالساعة أو الفترة أو اليوم أو الشهر أو لكل شخص، ولكل غرفة سعرها.</p>
      </div>
      <h2 style="font-size:17px;margin-top:26px">انشر مساحتك في 3 خطوات</h2>
      <p><strong>1. المساحة</strong> — افتح <strong>الإعلانات</strong> واضغط <strong>إنشاء إعلان</strong>. اختر الفئة، سمِّ مساحتك، أضف صورة الغلاف وحدّد الموقع على الخريطة.<br/>
         <strong>2. التفاصيل</strong> — صِف المكان وحدّد أيام وساعات العمل، وأضف أيام الإغلاق للعطل.<br/>
         <strong>3. الأقسام</strong> — أضف بطاقة لكل غرفة (أو للمكان كله)، اختر طريقة التسعير وحدّد السعر لكل ساعة أو فترة أو يوم تعرضه، ثم اضغط <strong>نشر الإعلان</strong>.</p>
      <div class="notice"><p><strong>التوفر:</strong> ما تعرضه في كل غرفة هو ما يستطيع المحترفون حجزه. يمكنك إيقاف أي موعد أو إغلاق أي يوم في أي وقت؛ المواعيد المحجوزة أو المطلوبة تبقى محمية.</p></div>
      <div class="cta"><a class="btn" href="${GET_APP_URL}">افتح ProHost</a></div>
      <p class="fine">لديك سؤال؟ ردّ على هذه الرسالة، نقرأ كل الرسائل.</p>
    `)}
  `, unlimited ? "Unlimited listings, free for good — here's how to publish your first one" : "Your listing is free for good — here's how to publish it");
  return { subject, html };
}
