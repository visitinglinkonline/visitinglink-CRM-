import { randomBytes, randomUUID, createHash } from "node:crypto";
import { database } from "./db.js";
import { canAccessLead } from "./state.js";
import { recordCollections } from "../collections.js";
import { applyServices, serviceMap } from "../services.js";
import { phoneIdentityKey, received } from "../client/business.js";
import { indiaDate } from "../categories.js";
import { designers } from "./shared.js";

const fail = (error, status = 400) => ({ error, status });
const token = () => randomBytes(12).toString("base64url");
const allowed = (s, u, p) =>
  u &&
  (["admin", "subadmin"].includes(u.role) ||
    (u.role === "sales" &&
      u.memberId === p.host &&
      canAccessLead(s, u, p.leadId)));
const customer = (s, p, b) =>
  p &&
  p.token === b.token &&
  typeof b.phone === "string" &&
  phoneIdentityKey(b.phone) &&
  phoneIdentityKey(b.phone) ===
    phoneIdentityKey(s.leads.find((l) => l.id === p.leadId)?.phone);
export function summary(p) {
  const paid = p.receipts
    .filter((r) => r.status === "Verified")
    .reduce((v, r) => v + r.amount, 0);
  const milestones = p.plan ? [p.plan.first, p.plan.middle, p.plan.last] : [];
  let total = 0;
  const stage = milestones.findIndex((a) => (total += a) > paid);
  return {
    paid,
    stage,
    due: stage < 0 ? 0 : total - paid,
    ready: stage >= 0 && p.ready >= stage,
    milestones,
  };
}
export function newProject(s, u, b, host, expert) {
  const lead = s.leads.find((l) => l.id === b.leadId);
  if (!lead || !phoneIdentityKey(lead.phone) || !canAccessLead(s, u, lead.id))
    return fail("Select an accessible customer with a phone number.");
  const old = s.projects.find((p) => p.leadId === lead.id);
  if (old)
    return allowed(s, u, old)
      ? old
      : fail("Another salesperson owns this project.", 403);
  const p = {
    id: randomUUID(),
    leadId: lead.id,
    host,
    expert,
    discount: b.discount,
    only: b.only || "",
    token: token(),
    expires: Date.now() + 365 * 86400000,
    receipts: [],
    ready: -1,
  };
  s.projects.unshift(p);
  return p;
}
export async function projectAction(s, u, b, slots) {
  const ok = (payload) => ({ state: s, response: { payload } });
  const list = s.projects || [];
  if (b.action === "projects") {
    if (!u) return fail("Sign in required.", 401);
    return ok({
      list: list
        .filter((p) => allowed(s, u, p))
        .map((p) => ({
          ...p,
          ...summary(p),
          name: s.leads.find((l) => l.id === p.leadId)?.name || "Archived",
        })),
    });
  }
  const p = list.find(
    (p) => p.id === b.project || (p.token === b.token && b.token),
  );
  const staff = p && allowed(s, u, p);
  const visitor = customer(s, p, b) && p.expires > Date.now();
  if (!p || !(staff || visitor))
    return fail("Check the project and registered phone.", 403);
  const lead = s.leads.find((l) => l.id === p.leadId);
  if (!lead) return fail("Client unavailable.");
  const { stage, due, ready } = summary(p);
  if (b.action === "receiptImage") {
    const receipt = p.receipts.find(
      (r) => r.id === b.id && (staff || r.status === "Verified"),
    );
    if (!receipt) return fail("Receipt unavailable.", 403);
    const image = await (await database()).db
      .collection("vl_proofs")
      .findOne({ _id: receipt.id, project: p.id });
    return image ? ok({ src: image.src }) : fail("Proof unavailable.", 404);
  }
  const meetings = s.appointments.filter(
    (a) =>
      a.leadId === lead.id &&
      a.status !== "Cancelled" &&
      a.link &&
      a.status !== "Follow-up" &&
      /^https:\/\//.test(a.link) &&
      (a.host === p.host ||
        a.host === p.expert ||
        a.host === "admin" ||
        a.createdBy === p.host),
  );
  const open = (s.helpBookings || []).some(
    (a) => a.project === p.id && a.status === "Confirmed",
  );
  const url = (value) => {
    try {
      const v = new URL(value);
      return v.protocol === "https:" &&
        !v.username &&
        !v.password &&
        v.href.length <= 2000
        ? v.href
        : "";
    } catch {
      return "";
    }
  };
  if (b.action === "approve") {
    if (!visitor || stage !== 1 || !p.reviewUrl || ready)
      return fail("Design is not awaiting approval.");
    p.approvedAt = new Date().toISOString();
    p.ready = 1;
    return ok({ ok: true });
  }
  if (b.action === "history") {
    const days =
      p.designer && stage === 2 && !ready && p.plan
        ? Array.from({ length: 14 }, (_, i) =>
            indiaDate(Date.now() + i * 86400000),
          )
            .map((date) => ({ date, times: slots(s, p.designer, date) }))
            .filter((d) => d.times.length)
        : [];
    return ok({
      ...summary(p),
      days,
      plan: p.plan ? { ...p.plan, pay: undefined } : null,
      meetings: meetings.map(({ title, link, date, time, status }) => ({
        title,
        link: url(link),
        date,
        time,
        status,
      })),
      reviewUrl: p.reviewUrl,
      approvedAt: p.approvedAt,
      deliveryAt: p.deliveryAt,
      files: stage === -1 && p.plan ? p.files : undefined,
      pay:
        ready && !p.receipts.some((r) => r.status === "Pending")
          ? p.payments?.[stage]?.due === due
            ? p.payments[stage].url
            : stage === 0 && due === p.plan.first
              ? p.plan.pay
              : ""
          : "",
      pending: p.receipts.some((r) => r.status === "Pending"),
      receipts: p.receipts
        .filter((r) => r.status === "Verified")
        .map(({ id, ref, amount, at }) => ({ id, ref, amount, at })),
      bookings: (s.helpBookings || [])
        .filter((a) => a.project === p.id)
        .map(({ date, time, status }) => ({ date, time, status })),
    });
  }
  if (b.action === "correct") {
    if (
      !p.plan ||
      stage !== 2 ||
      ready ||
      !designers(s).some((m) => m.id === p.designer) ||
      !slots(s, p.designer, b.date).includes(b.time) ||
      !String(b.notes || "").trim()
    )
      return fail("Check your slot and requested changes.");
    s.helpBookings ||= [];
    if (
      s.helpBookings.some((a) => a.project === p.id && a.status === "Confirmed")
    )
      return fail("You already have an open correction.");
    s.helpBookings.unshift({
      id: randomUUID(),
      project: p.id,
      client: lead.name,
      phone: lead.phone,
      purpose: String(b.notes).slice(0, 800),
      date: b.date,
      time: b.time,
      duration: 30,
      host: p.designer,
      status: "Confirmed",
      createdAt: new Date().toISOString(),
      seen: [],
    });
    return ok({ ok: true });
  }
  if (!staff) return fail("Staff access required.", 403);
  if (b.action === "rotate") {
    p.token = token();
    p.expires = Date.now() + 365 * 86400000;
    return ok({ ok: true });
  }
  if (b.action === "designer") {
    if (!designers(s).some((m) => m.id === b.designer))
      return fail("Select an active designer.");
    p.designer = b.designer;
    return ok({ ok: true });
  }
  if (b.action === "meet" && stage === 0 && !ready) {
    const meeting = meetings.find((a) => a.status === "Completed");
    if (!meeting)
      return fail(
        "Add a meeting link to a linked appointment and mark it completed first.",
      );
    p.meeting = meeting.id;
    p.ready = 0;
  } else if (b.action === "draft" && stage === 1 && !ready) {
    if (!url(b.url))
      return fail("Add a secure design preview or review meeting link.");
    p.reviewUrl = url(b.url);
  } else if (b.action === "schedule" && stage === 2 && !ready) {
    if (open) return fail("Close all booked corrections with an OTP first.");
    if (
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(b.when) ||
      !(Date.parse(b.when + ":00+05:30") > Date.now())
    )
      return fail("Choose a future delivery time in India.");
    p.deliveryAt = b.when;
    p.ready = 2;
  } else if (
    b.action === "deliver" &&
    p.plan &&
    stage === -1 &&
    !open &&
    !p.files
  ) {
    if (!url(b.url)) return fail("Add a secure file link.");
    p.files = url(b.url);
    p.deliveredAt = new Date().toISOString();
  } else if (b.action === "paylink" && ready && u.role === "admin") {
    if (!url(b.url)) return fail("Use an HTTPS payment link.");
    p.payments ||= {};
    p.payments[stage] = { due, url: url(b.url) };
  } else if (!["proof", "verify"].includes(b.action))
    return fail("This milestone is locked.", 403);
  if (!["proof", "verify"].includes(b.action)) return ok({ ok: true });
  if (b.action === "proof") {
    const ref = String(b.ref || "")
        .trim()
        .toUpperCase(),
      amount = Number(b.amount);
    if (
      !ready ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      amount > due ||
      !/^[-A-Z0-9_./]{4,80}$/.test(ref)
    )
      return fail("Check the transaction ID, amount and milestone.");
    if (p.receipts.some((r) => r.status === "Pending"))
      return fail("An earlier payment awaits verification.");
    if (
      typeof b.src !== "string" ||
      b.src.length > 2600000 ||
      !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(b.src)
    )
      return fail("Choose an image under 1.9 MB after compression.");
    const hash = createHash("sha256").update(b.src).digest("hex");
    if (
      list.some((v) =>
        v.receipts.some(
          (r) => r.status !== "Rejected" && (r.ref === ref || r.hash === hash),
        ),
      )
    )
      return fail("Duplicate transaction or proof.");
    const id = randomUUID();
    await (await database()).db
      .collection("vl_proofs")
      .insertOne({ _id: id, project: p.id, src: b.src });
    p.receipts.push({
      id,
      ref,
      hash,
      amount,
      stage,
      at: new Date().toISOString(),
      by: u.name,
      status: "Pending",
    });
    return ok({ ok: true });
  }
  if (b.action === "verify" && u.role === "admin") {
    const r = p.receipts.find((x) => x.id === b.id && x.status === "Pending");
    if (!r || stage !== r.stage || r.amount > due)
      return fail("Refresh payment history.", 409);
    if (b.accept === false) {
      r.status = "Rejected";
      return ok({ ok: true });
    }
    if (b.accept !== true) return fail("Confirm bank receipt.");
    const before = structuredClone(s);
    r.status = "Verified";
    r.verifiedAt = new Date().toISOString();
    const paid = summary(p).paid;
    if (summary(p).stage !== 0) {
      lead.deal = Math.max(Number(lead.deal || 0), p.plan.total);

      applyServices(lead, { ...serviceMap(lead), [p.plan.category]: "bought" });
      lead.stage = "Converted / Payment Done";
    }
    lead.paid = Number(lead.paid || 0) + Math.max(0, paid - received(lead));
    recordCollections(before, s);
    return ok({ ok: true });
  }
  return fail("Not allowed.", 403);
}
