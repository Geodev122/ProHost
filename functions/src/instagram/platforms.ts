/**
 * The platforms the agent talks on, in one place (28 Nov 2026): every place that used to say "instagram or else whatsapp" reads this
 * list, so a third platform (LinkedIn) can never fall into the WhatsApp branch by accident.
 *
 * People are keyed per platform: Instagram-scoped ids as they are, `wa:<number>` on WhatsApp, `li:<member id>` on LinkedIn.
 */
export type Channel = "instagram" | "whatsapp" | "linkedin";
export const CHANNELS: readonly Channel[] = ["instagram", "whatsapp", "linkedin"];

export interface PlatformCaps {
  /** Direct messages can be received and answered. */
  dm: boolean;
  /** Public comments under the brand's posts can be read and answered. */
  comments: boolean;
  /** One private message may answer a comment (Instagram's "private reply"). */
  privateReply: boolean;
  /** Longest text one message / comment reply may carry. */
  maxText: number;
  /** Link buttons one message may carry (0 = links go in the text). */
  buttons: number;
  /** Free-form replies only within this long after the person's last message (0 = no window). */
  replyWindowMs: number;
}

export interface PlatformInfo { id: Channel; label: string; personPrefix: string; caps: PlatformCaps }

const DAY = 24 * 3_600_000;
export const PLATFORM_INFO: Record<Channel, PlatformInfo> = {
  instagram: { id: "instagram", label: "Instagram", personPrefix: "", caps: { dm: true, comments: true, privateReply: true, maxText: 1000, buttons: 3, replyWindowMs: DAY } },
  whatsapp: { id: "whatsapp", label: "WhatsApp", personPrefix: "wa:", caps: { dm: true, comments: false, privateReply: false, maxText: 4096, buttons: 1, replyWindowMs: DAY } },
  // LinkedIn: comments on the Company Page's posts (Community Management API). Member messaging is for approved LinkedIn partners
  // only, so DMs stay off until LinkedIn grants access (config.linkedin.dmEnabled); comment replies are public and shorter.
  linkedin: { id: "linkedin", label: "LinkedIn", personPrefix: "li:", caps: { dm: false, comments: true, privateReply: false, maxText: 1250, buttons: 0, replyWindowMs: 0 } },
};

export const isChannel = (v: unknown): v is Channel => typeof v === "string" && (CHANNELS as readonly string[]).includes(v);

/** The platform a stored person id belongs to. */
export function channelOfPerson(senderId: string): Channel {
  if (senderId.startsWith("wa:")) return "whatsapp";
  if (senderId.startsWith("li:")) return "linkedin";
  return "instagram";
}

/** The platform of an event (absent = Instagram, the original channel). */
export const channelOf = (e: { channel?: Channel }): Channel => e.channel ?? "instagram";

export const platformLabel = (c: Channel): string => PLATFORM_INFO[c].label;

/**
 * Whether a step can go out on this platform. Rules marked "all" were written for Instagram: on LinkedIn their private replies and
 * DMs are dropped (the public comment reply still goes), on WhatsApp their comment steps are dropped.
 */
export function supportsStep(channel: Channel, step: { type: string }, dmEnabled = false): boolean {
  const caps = PLATFORM_INFO[channel].caps;
  if (step.type === "comment_reply") return caps.comments;
  if (step.type === "private_reply") return caps.privateReply;
  if (step.type === "dm") return caps.dm || (channel === "linkedin" && dmEnabled);
  return false;
}
