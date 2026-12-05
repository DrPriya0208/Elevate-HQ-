"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { z } from "zod";
import { auth, signIn } from "@/auth";
import { prisma } from "@/lib/prisma";
import { internships, site } from "@/lib/content";
import { clientIp, passedHumanCheck, underLimit } from "@/lib/protection";
import { cleanHtml } from "@/lib/sanitize";
import { isFounderKey } from "@/lib/founders";
import { getActiveTeam } from "@/lib/team";
import { deletePhoto } from "@/lib/storage";
import { makeExcerpt, slugify, stripTags } from "@/lib/text";
import {
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN,
  RESET_MINUTES,
  TICKET_COOKIE,
  TICKET_MINUTES,
  adminRecoveryEmail,
  checkAdminPassword,
  createResetToken,
  createTicket,
  emailCodeAvailable,
  isAdminEmail,
  newEmailCode,
  resetTokenIsValid,
  saveAdminPassword,
  ticketIsValid,
  twoFactorEnabled,
  verifyAppCode,
} from "@/lib/twoFactor";
import type { ContactState, ForgotState, FormState, LoginState, ReviewState } from "@/lib/types";

/* ---------- helpers ---------- */

async function requireAdmin() {
  const session = await auth();
  if (!session?.user) redirect("/admin/login");
}

function revalidateBlog(slug?: string) {
  revalidatePath("/");
  revalidatePath("/blog");
  revalidatePath("/sitemap.xml");
  if (slug) revalidatePath(`/blog/${slug}`);
}

/** The src of every <img> in a post body (already sanitised HTML). */
function imageUrls(html: string): string[] {
  return [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)].map((m) => m[1]);
}

/** Prisma's error for a unique constraint (two posts saved with the same slug at the same moment). */
function isUniqueConflict(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && (err as { code?: string }).code === "P2002";
}

/**
 * Deletes photos from our bucket, but only ones nothing else still uses: another post, a team member or a
 * founder (the same link can be reused, and deleting is permanent). deletePhoto ignores links outside our bucket.
 */
async function deleteUnusedPhotos(urls: Array<string | null | undefined>, excludePostId: string) {
  const unique = [...new Set(urls.filter((u): u is string => Boolean(u)))];
  for (const url of unique) {
    const [post, member, founder] = await Promise.all([
      prisma.post.findFirst({
        where: { id: { not: excludePostId }, OR: [{ coverImage: url }, { content: { contains: url } }] },
        select: { id: true },
      }),
      prisma.teamMember.findFirst({ where: { photo: url }, select: { id: true } }),
      prisma.founderProfile.findFirst({ where: { photo: url }, select: { key: true } }),
    ]);
    if (!post && !member && !founder) await deletePhoto(url);
  }
}

/**
 * Optional web link field: empty, or a full http(s) link. z.url() alone also accepts schemes like
 * `javascript:`, which would run script when a visitor clicks a link built from it.
 */
const webLink = (message: string) =>
  z.union([
    z.literal(""),
    z.string().trim().url(message).refine((u) => /^https?:\/\//i.test(u), message),
  ]);

const HUMAN_CHECK_FAILED = "We could not confirm you are not a bot. Please wait for the security check to finish and try again.";

const SLUG_TAKEN = "Another post already uses that web address. Change the slug and save again.";

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  const root = slugify(base);
  let candidate = root;
  let n = 2;
  while (
    await prisma.post.findFirst({
      where: { slug: candidate, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
      select: { id: true },
    })
  ) {
    candidate = `${root}-${n++}`;
  }
  return candidate;
}

/* ---------- login ---------- */

const TOO_MANY_SIGN_INS = "Too many sign-in attempts. Please wait 15 minutes and try again.";
const SIGN_IN_TIMED_OUT = "Your sign-in timed out. Please enter your password again.";

async function setTicketCookie(ticket: string) {
  (await cookies()).set(TICKET_COOKIE, ticket, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: TICKET_MINUTES * 60,
  });
}

async function sendSignInCodeEmail(code: string): Promise<boolean> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM_EMAIL || "Elevate HQ <onboarding@resend.dev>",
        to: [adminRecoveryEmail()],
        subject: `Your Elevate HQ admin sign-in code: ${code}`,
        text:
          `Your sign-in code is ${code}\n\nIt works for ${TICKET_MINUTES} minutes, once.\n\n` +
          "If you did not just try to sign in to the Elevate HQ admin, someone knows your password: change it now.",
      }),
    });
    if (!res.ok) console.error("Resend responded with", res.status, await res.text());
    return res.ok;
  } catch (err) {
    console.error("Could not send sign-in code email", err);
    return false;
  }
}

/**
 * Admin sign-in, in up to two steps. The form's "intent" says which:
 * - "password" (default): email + password. With two-factor off this signs in; with it on, a correct
 *   password earns a 10-minute ticket cookie and the code screen.
 * - "code": the 6-digit code from the authenticator app or the email, checked with the ticket.
 * - "email-code": email a code to the admin address instead of using the app.
 * - "restart": back to the password screen.
 */
export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const intent = String(formData.get("intent") ?? "password");
  const jar = await cookies();
  const ticket = jar.get(TICKET_COOKIE)?.value;
  const ip = await clientIp();

  if (intent === "restart") {
    jar.delete({ name: TICKET_COOKIE, path: "/admin" });
    return { step: "password" };
  }

  if (intent === "email-code") {
    if (!ticketIsValid(ticket)) return { step: "password", error: SIGN_IN_TIMED_OUT };
    if (!emailCodeAvailable()) return { step: "code", error: "Email codes are not set up yet. Use the code from your authenticator app." };
    if (!(await underLimit("loginEmailCode", ip))) {
      return { step: "code", error: "Several codes have been emailed already. Check your inbox and spam folder, or wait 15 minutes." };
    }
    const code = newEmailCode();
    if (!(await sendSignInCodeEmail(code))) {
      return { step: "code", error: "We could not send the email. Use the code from your authenticator app, or try again shortly." };
    }
    await setTicketCookie(createTicket(code)); // the new code replaces any earlier emailed one
    return { step: "code", notice: `We emailed a code to the admin address. It works for ${TICKET_MINUTES} minutes.` };
  }

  if (intent === "code") {
    if (!ticketIsValid(ticket)) return { step: "password", error: SIGN_IN_TIMED_OUT };
    if (!(await underLimit("loginIp", ip))) return { step: "code", error: TOO_MANY_SIGN_INS };
    try {
      await signIn("credentials", { ticket, code: String(formData.get("code") ?? ""), redirect: false });
    } catch (error) {
      if (error instanceof AuthError) return { step: "code", error: "That code is not right, or it has expired. Try the latest one." };
      throw error;
    }
    jar.delete({ name: TICKET_COOKIE, path: "/admin" });
    redirect("/admin");
  }

  // Step 1: email and password
  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  const password = String(formData.get("password") ?? "");
  if (!(await underLimit("loginIp", ip)) || !(await underLimit("loginEmail", email || "blank"))) {
    return { step: "password", error: TOO_MANY_SIGN_INS };
  }
  if (!(await passedHumanCheck(formData, ip))) return { step: "password", error: HUMAN_CHECK_FAILED };

  if (twoFactorEnabled()) {
    if (!(await checkAdminPassword(email, password))) return { step: "password", error: "Email or password is incorrect." };
    await setTicketCookie(createTicket());
    return { step: "code" };
  }

  try {
    await signIn("credentials", { email, password, redirectTo: "/admin" });
  } catch (error) {
    if (error instanceof AuthError) return { step: "password", error: "Email or password is incorrect." };
    throw error; // lets the success redirect through
  }
}

/* ---------- forgotten password ---------- */

/**
 * Emails a reset link when the typed email is the admin login. The answer is the same either way,
 * so the form cannot be used to find out which email is the admin. The link goes to
 * ADMIN_RECOVERY_EMAIL and is built from the site's own address, never from the request.
 */
export async function forgotPasswordAction(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const ip = await clientIp();
  if (!(await underLimit("passwordReset", ip))) {
    return { error: "Several reset emails have been sent already. Check your inbox and spam folder, or wait 15 minutes." };
  }
  if (!(await passedHumanCheck(formData, ip))) return { error: HUMAN_CHECK_FAILED };
  if (!emailCodeAvailable()) return { error: "Email is not set up on this site yet, so a reset link cannot be sent." };

  if (isAdminEmail(formData.get("email"))) {
    const token = await createResetToken();
    if (token) {
      const link = `${site.url.replace(/\/$/, "")}/admin/reset?token=${encodeURIComponent(token)}`;
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: process.env.CONTACT_FROM_EMAIL || "Elevate HQ <onboarding@resend.dev>",
            to: [adminRecoveryEmail()],
            subject: "Reset your Elevate HQ admin password",
            text:
              `Someone asked to reset the Elevate HQ admin password.\n\nTo choose a new password, open this link within ${RESET_MINUTES} minutes:\n${link}\n\n` +
              (twoFactorEnabled() ? "You will also need the 6-digit code from your authenticator app.\n\n" : "") +
              "The link works once. If you did not ask for this, ignore this email: your password stays the same.",
          }),
        });
        if (!res.ok) console.error("Resend responded with", res.status, await res.text());
      } catch (err) {
        console.error("Could not send password reset email", err);
      }
    }
  }
  return { sent: true };
}

/** Sets a new admin password from a reset link (plus the authenticator code when two-factor is on). */
export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ip = await clientIp();
  if (!(await underLimit("loginIp", ip))) return { error: TOO_MANY_SIGN_INS };

  if (!(await resetTokenIsValid(formData.get("token")))) {
    return { error: "This reset link has expired or was already used. Ask for a new one from the sign-in page." };
  }

  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < PASSWORD_MIN) return { error: `Use at least ${PASSWORD_MIN} characters.` };
  if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) return { error: "Use a shorter password (up to about 70 characters)." };
  if (password !== confirm) return { error: "The two passwords do not match." };

  if (twoFactorEnabled() && !verifyAppCode(String(formData.get("code") ?? "").replace(/\s/g, ""))) {
    return { error: "That authenticator code is not right, or it has expired. Try the latest one." };
  }

  await saveAdminPassword(password);
  redirect("/admin/login?reset=1");
}

/* ---------- blog posts ---------- */

const postSchema = z.object({
  title: z.string().trim().min(3, "Add a title of at least 3 characters.").max(140, "Keep the title under 140 characters."),
  slug: z.string().trim().max(160),
  excerpt: z.string().trim().max(300, "Keep the summary under 300 characters."),
  coverImage: webLink("Cover image must be a full link starting with https://"),
  content: z.string(),
});

function readPost(formData: FormData) {
  const parsed = postSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    slug: String(formData.get("slug") ?? ""),
    excerpt: String(formData.get("excerpt") ?? ""),
    coverImage: String(formData.get("coverImage") ?? ""),
    content: String(formData.get("content") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };

  const content = cleanHtml(parsed.data.content);
  if (stripTags(content).length === 0) return { error: "Write some content before saving." };

  return { data: { ...parsed.data, content } };
}

export async function createPost(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const result = readPost(formData);
  if ("error" in result) return { error: result.error };

  const { data } = result;
  const published = formData.get("published") === "on";
  const slug = await uniqueSlug(data.slug || data.title);

  try {
    await prisma.post.create({
      data: {
        title: data.title,
        slug,
        excerpt: data.excerpt || makeExcerpt(data.content),
        content: data.content,
        coverImage: data.coverImage || null,
        published,
        publishedAt: published ? new Date() : null,
      },
    });
  } catch (err) {
    if (isUniqueConflict(err)) return { error: SLUG_TAKEN };
    throw err;
  }

  revalidateBlog(slug);
  redirect("/admin");
}

export async function updatePost(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const result = readPost(formData);
  if ("error" in result) return { error: result.error };

  const existing = await prisma.post.findUnique({ where: { id } });
  if (!existing) return { error: "This post no longer exists." };

  const { data } = result;
  const published = formData.get("published") === "on";
  const slug = await uniqueSlug(data.slug || data.title, id);

  try {
    await prisma.post.update({
      where: { id },
      data: {
        title: data.title,
        slug,
        excerpt: data.excerpt || makeExcerpt(data.content),
        content: data.content,
        coverImage: data.coverImage || null,
        published,
        publishedAt: published ? existing.publishedAt ?? new Date() : null,
      },
    });
  } catch (err) {
    if (isUniqueConflict(err)) return { error: SLUG_TAKEN };
    throw err;
  }

  // Only after the save succeeded: remove photos this edit stopped using (a replaced cover, images
  // taken out of the body). deletePhoto ignores anything outside our own bucket.
  const stillUsed = new Set([data.coverImage, ...imageUrls(data.content)].filter(Boolean));
  const dropped = [existing.coverImage, ...imageUrls(existing.content)].filter((u) => u && !stillUsed.has(u));
  await deleteUnusedPhotos(dropped, id);

  revalidateBlog(existing.slug);
  revalidateBlog(slug);
  redirect("/admin");
}

export async function deletePost(id: string): Promise<void> {
  await requireAdmin();
  const existing = await prisma.post.findUnique({ where: { id }, select: { slug: true, coverImage: true, content: true } });
  if (!existing) return;
  await prisma.post.delete({ where: { id } });
  // The cover and every image inside the post, unless another post uses the same photo
  await deleteUnusedPhotos([existing.coverImage, ...imageUrls(existing.content)], id);
  revalidateBlog(existing.slug);
  revalidatePath("/admin");
}

/* ---------- contact form ---------- */

const enquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100),
  email: z.string().trim().email("Please enter a valid email address.").max(200),
  phone: z.string().trim().max(30),
  interest: z.string().trim().max(80),
  organisation: z.string().trim().max(120, "Keep the organization name under 120 characters."),
  message: z.string().trim().min(10, "Please write a few words about how we can help.").max(3000, "Please keep the message under 3000 characters."),
});

async function sendEnquiryEmail(e: z.infer<typeof enquirySchema>, preferredMember: string | null) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!key || !to) return;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM_EMAIL || "Elevate HQ <onboarding@resend.dev>",
        to: [to],
        reply_to: e.email,
        subject: `${e.interest === internships.topic ? "New internship application" : "New enquiry"} from ${e.name}`,
        text: `Name: ${e.name}\nEmail: ${e.email}\nPhone: ${e.phone || "-"}\nOrganization: ${e.organisation || "-"}\nInterested in: ${e.interest}\nWould like to speak with: ${preferredMember ?? "No preference"}\n\n${e.message}`,
      }),
    });
    if (!res.ok) console.error("Resend responded with", res.status, await res.text());
  } catch (err) {
    console.error("Could not send enquiry email", err);
  }
}

export async function submitEnquiry(_prev: ContactState, formData: FormData): Promise<ContactState> {
  // Honeypot: real visitors never fill this hidden field.
  if (String(formData.get("website") ?? "") !== "") return { ok: true };

  const ip = await clientIp();
  if (!(await underLimit("enquiry", ip))) {
    return { error: "You have sent several messages in a short time. Please try again in an hour, or call or WhatsApp us." };
  }
  if (!(await passedHumanCheck(formData, ip))) return { error: HUMAN_CHECK_FAILED };

  const parsed = enquirySchema.safeParse({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    interest: String(formData.get("interest") ?? ""),
    organisation: String(formData.get("organisation") ?? ""),
    message: String(formData.get("message") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };

  const e = parsed.data;
  // Only accept a name that is on the current team (the field is a dropdown, but posts can be forged)
  const asked = String(formData.get("preferredMember") ?? "").trim();
  const preferredMember = asked && (await getActiveTeam()).some((m) => m.name === asked) ? asked : null;
  try {
    await prisma.enquiry.create({
      data: {
        name: e.name,
        email: e.email,
        phone: e.phone || null,
        interest: e.interest,
        organisation: e.organisation || null,
        message: e.message,
        preferredMember,
      },
    });
  } catch (err) {
    console.error("Could not save enquiry", err);
    return { error: "We could not send your message. Please call or WhatsApp us instead." };
  }

  await sendEnquiryEmail(e, preferredMember);
  revalidatePath("/admin");
  return { ok: true };
}

export async function deleteEnquiry(id: string): Promise<void> {
  await requireAdmin();
  await prisma.enquiry.deleteMany({ where: { id } }); // deleteMany: no error if it was already removed
  revalidatePath("/admin");
}

/* ---------- reviews ---------- */

function revalidateReviews() {
  revalidatePath("/");
  revalidatePath("/reviews");
  revalidatePath("/admin");
  revalidatePath("/admin/reviews");
}

const reviewSchema = z.object({
  name: z.string().trim().max(60, "Keep the name under 60 characters."),
  message: z
    .string()
    .trim()
    .min(20, "Please write at least 20 characters so we understand your feedback.")
    .max(800, "Keep your feedback under 800 characters."),
});

async function sendReviewEmail(name: string, rating: number, message: string) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!key || !to) return;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM_EMAIL || "Elevate HQ <onboarding@resend.dev>",
        to: [to],
        subject: "New review awaiting approval",
        text: `${name} left a ${rating}-star review:\n\n${message}`,
      }),
    });
    if (!res.ok) console.error("Resend responded with", res.status, await res.text());
  } catch (err) {
    console.error("Could not send review notification email", err);
  }
}

export async function submitReview(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  // Honeypot: real visitors never fill this hidden field.
  if (String(formData.get("website") ?? "") !== "") return { ok: true };

  // Reject submissions made less than 3 seconds after the form rendered.
  const renderedAt = Number(formData.get("renderedAt") ?? 0);
  if (!renderedAt || Date.now() - renderedAt < 3000) return { ok: true };

  const ip = await clientIp();
  if (!(await underLimit("review", ip))) {
    return { error: "You have sent several reviews in a short time. Please try again in an hour." };
  }
  if (!(await passedHumanCheck(formData, ip))) return { error: HUMAN_CHECK_FAILED };

  const rating = Number(formData.get("rating"));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: "Please choose a star rating." };
  }

  if (formData.get("consent") !== "on") {
    return { error: "Please agree to your feedback being shown before sending." };
  }

  const parsed = reviewSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    message: String(formData.get("message") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };

  const name = parsed.data.name || "Anonymous";

  try {
    await prisma.review.create({
      data: { name, rating, message: parsed.data.message, consent: true },
    });
  } catch (err) {
    console.error("Could not save review", err);
    return { error: "We could not save your feedback. Please try again shortly." };
  }

  await sendReviewEmail(name, rating, parsed.data.message);
  revalidatePath("/admin");
  revalidatePath("/admin/reviews");
  return { ok: true };
}

export async function approveReview(id: string): Promise<void> {
  await requireAdmin();
  await prisma.review.update({ where: { id }, data: { status: "APPROVED", approvedAt: new Date() } });
  revalidateReviews();
}

export async function hideReview(id: string): Promise<void> {
  await requireAdmin();
  await prisma.review.update({ where: { id }, data: { status: "HIDDEN", featured: false } });
  revalidateReviews();
}

export async function featureReview(id: string): Promise<void> {
  await requireAdmin();
  await prisma.review.update({ where: { id }, data: { featured: true } });
  revalidateReviews();
}

export async function unfeatureReview(id: string): Promise<void> {
  await requireAdmin();
  await prisma.review.update({ where: { id }, data: { featured: false } });
  revalidateReviews();
}

export async function deleteReview(id: string): Promise<void> {
  await requireAdmin();
  await prisma.review.delete({ where: { id } });
  revalidateReviews();
}

const reviewEditSchema = z.object({
  name: z.string().trim().max(60, "Keep the name under 60 characters."),
  message: z
    .string()
    .trim()
    .min(20, "Please write at least 20 characters.")
    .max(800, "Keep the message under 800 characters."),
});

export async function updateReview(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = reviewEditSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    message: String(formData.get("message") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };

  await prisma.review.update({
    where: { id },
    data: { name: parsed.data.name || "Anonymous", message: parsed.data.message },
  });

  revalidateReviews();
  redirect("/admin/reviews");
}

/* ---------- team members ---------- */

function revalidateTeam() {
  revalidatePath("/about");
  revalidatePath("/contact");
  revalidatePath("/admin/team");
}

const teamSchema = z.object({
  name: z.string().trim().min(2, "Add the person's name.").max(80, "Keep the name under 80 characters."),
  role: z.string().trim().min(2, "Add their role, for example Counselling Psychologist.").max(80, "Keep the role under 80 characters."),
  bio: z.string().trim().min(20, "Write a short bio of at least 20 characters.").max(1500, "Keep the bio under 1500 characters."),
  qualifications: z.string().max(2000, "Keep the qualifications under 2000 characters."),
  languages: z.string().trim().max(120, "Keep the languages under 120 characters."),
  linkedin: webLink("LinkedIn must be a full link starting with https://"),
  photo: webLink("Photo must be a full link starting with https://"),
  sortOrder: z.coerce.number().int("Display order must be a whole number.").min(0).max(999),
});

function readTeamMember(formData: FormData) {
  const parsed = teamSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    role: String(formData.get("role") ?? ""),
    bio: String(formData.get("bio") ?? ""),
    qualifications: String(formData.get("qualifications") ?? ""),
    languages: String(formData.get("languages") ?? ""),
    linkedin: String(formData.get("linkedin") ?? "").trim(),
    photo: String(formData.get("photo") ?? "").trim(),
    sortOrder: String(formData.get("sortOrder") ?? "0") || "0",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  const d = parsed.data;
  return {
    data: {
      name: d.name,
      role: d.role,
      bio: d.bio,
      // One per line, tidied
      qualifications: d.qualifications.split("\n").map((q) => q.trim()).filter(Boolean).join("\n"),
      languages: d.languages || null,
      linkedin: d.linkedin || null,
      photo: d.photo || null,
      sortOrder: d.sortOrder,
      active: formData.get("active") === "on",
    },
  };
}

/** Deletes a person's photo from our bucket unless another member, a founder or a post still uses it. */
async function deleteUnusedPersonPhoto(url: string | null | undefined, exclude: { memberId?: string; founderKey?: string }) {
  if (!url) return;
  const [member, founder, post] = await Promise.all([
    prisma.teamMember.findFirst({ where: { id: { not: exclude.memberId ?? "" }, photo: url }, select: { id: true } }),
    prisma.founderProfile.findFirst({ where: { key: { not: exclude.founderKey ?? "" }, photo: url }, select: { key: true } }),
    prisma.post.findFirst({ where: { OR: [{ coverImage: url }, { content: { contains: url } }] }, select: { id: true } }),
  ]);
  if (!member && !founder && !post) await deletePhoto(url);
}

export async function createTeamMember(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const result = readTeamMember(formData);
  if ("error" in result) return { error: result.error };
  await prisma.teamMember.create({ data: result.data });
  revalidateTeam();
  redirect("/admin/team");
}

export async function updateTeamMember(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const result = readTeamMember(formData);
  if ("error" in result) return { error: result.error };

  const existing = await prisma.teamMember.findUnique({ where: { id }, select: { photo: true } });
  if (!existing) return { error: "This team member no longer exists. It may have been deleted." };
  await prisma.teamMember.update({ where: { id }, data: result.data });
  // Only after a successful save: remove the old photo if it was replaced or removed
  if (existing.photo && existing.photo !== result.data.photo) await deleteUnusedPersonPhoto(existing.photo, { memberId: id });

  revalidateTeam();
  redirect("/admin/team");
}

export async function setTeamMemberActive(id: string, active: boolean): Promise<void> {
  await requireAdmin();
  await prisma.teamMember.updateMany({ where: { id }, data: { active } });
  revalidateTeam();
}

export async function deleteTeamMember(id: string): Promise<void> {
  await requireAdmin();
  const member = await prisma.teamMember.findUnique({ where: { id }, select: { photo: true } });
  if (!member) return;
  await prisma.teamMember.delete({ where: { id } });
  await deleteUnusedPersonPhoto(member.photo, { memberId: id });
  revalidateTeam();
}

/* ---------- founder profiles ---------- */

const founderSchema = z.object({
  role: z.string().trim().min(2, "Add the role, for example Founder.").max(80, "Keep the role under 80 characters."),
  photo: webLink("Photo must be a full link starting with https://"),
  headline: z.string().trim().max(160, "Keep the headline under 160 characters."),
  bio: z.string().max(3000, "Keep the about text under 3000 characters."),
  tags: z.string().max(1500, "Keep this list under 1500 characters."),
  qualifications: z.string().max(2000, "Keep the qualifications under 2000 characters."),
  alsoOffered: z.string().trim().max(600, "Keep the also-offered note under 600 characters."),
  linkedin: webLink("LinkedIn must be a full link starting with https://"),
});

/** Saves the founder's or co-founder's card on /about. Names are fixed (see lib/founders.ts). */
export async function updateFounderProfile(key: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  if (!isFounderKey(key)) return { error: "Unknown profile." };
  const field = (n: string) => String(formData.get(n) ?? "");
  const parsed = founderSchema.safeParse({
    role: field("role"),
    photo: field("photo").trim(),
    headline: field("headline"),
    bio: field("bio").replace(/\r\n/g, "\n"),
    tags: field("tags").replace(/\r\n/g, "\n"),
    qualifications: field("qualifications").replace(/\r\n/g, "\n"),
    alsoOffered: field("alsoOffered"),
    linkedin: field("linkedin").trim(),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  const d = parsed.data;
  const tidyLines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
  const data = {
    role: d.role,
    photo: d.photo || null,
    headline: d.headline || null,
    bio: d.bio.trim(),
    tags: tidyLines(d.tags),
    qualifications: tidyLines(d.qualifications),
    alsoOffered: d.alsoOffered || null,
    linkedin: d.linkedin || null,
  };

  const existing = await prisma.founderProfile.findUnique({ where: { key }, select: { photo: true } });
  await prisma.founderProfile.upsert({ where: { key }, create: { key, ...data }, update: data });
  // Only after a successful save: remove the old photo if it was replaced or removed
  if (existing?.photo && existing.photo !== data.photo) await deleteUnusedPersonPhoto(existing.photo, { founderKey: key });

  revalidatePath("/about");
  revalidatePath("/"); // the home page's search data names the founder's role and LinkedIn
  revalidatePath("/admin/team");
  redirect("/admin/team");
}
