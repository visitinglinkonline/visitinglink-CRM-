import { newProject, projectAction } from "../projects.js";
import { randomBytes, randomUUID } from "node:crypto";
import { json, bodyOf } from "../http.js";
import { readSession } from "../auth.js";
import { readState, mutateState } from "../db.js";
import { memberRole } from "../state.js";
import { slots } from "./corrections.js";
import { indiaDate } from "../../categories.js";
import { phoneIdentityKey } from "../../client/business.js";
const uid = () => randomBytes(12).toString("base64url");
const text = (x, n = 120) =>
  typeof x === "string" ? x.trim().slice(0, n) : "";
const leads = ["admin", "subadmin", "sales"],
  managers = ["admin", "subadmin", "teamlead"];
const bad = (error, status = 400) => ({ error, status });
export const templates = [
  [
    "Website",
    "Website Essentials",
    15000,
    "5 responsive pages\nContact form and WhatsApp\nBasic search setup",
  ],
  [
    "Company Profile",
    "Company Profile",
    7500,
    "6 custom pages\nTwo revision rounds\nPrint and digital PDF",
  ],
  [
    "Custom Software",
    "Custom Workspace",
    45000,
    "Discovery workshop\nDashboard and access roles\nOne workflow and handover",
  ],
].map(([category, name, price, details], i) => ({
  id: "base" + i,
  category,
  name,
  price,
  details,
  advance: 60,
  links: {},
  published: false,
}));
const active = (s, id) =>
  id === "admin" ||
  s.team.some(
    (m) => m.active !== false && m.id === id && memberRole(m) === "sales",
  );
function findLink(s, token) {
  return [...(s.shopLinks || []), ...(s.projects || [])].find(
    (l) =>
      l.token === token &&
      l.expires > Date.now() &&
      active(s, l.host) &&
      active(s, l.expert),
  );
}
function offers(s, l) {
  return (s.catalog || [])
    .filter((p) => p.published && (!l.only || l.only === p.id))
    .map((p) => {
      const total = Math.round((p.price * (100 - l.discount)) / 100),
        first = Math.round((total * p.advance) / 100),
        last = Math.round(total * 0.1);
      return {
        id: p.id,
        name: p.name,
        details: p.details,
        category: p.category,
        price: p.price,
        total,
        first,
        last,
        middle: total - first - last,
        advance: p.advance,
        pay: p.links[l.discount] || "",
        version: p.version,
      };
    });
}
async function view(token, kind) {
  if (!token) return json({ error: "Link required" }, 400);
  const { payload: s } = await readState();
  const r = s.reviews?.find((v) => v.token === token);
  if (r) return json({ member: r.name, project: r.project, done: !!r.scores });
  const link = findLink(s, token);
  if (!link)
    return json({ error: "This link is unavailable. Request a new one." }, 410);
  const host = kind === "expert" ? link.expert : link.host;
  const days = Array.from({ length: 14 }, (_, i) =>
    indiaDate(Date.now() + 86400000 * i),
  )
    .map((date) => ({ date, times: slots(s, host, date) }))
    .filter((d) => d.times.length);
  return json({
    private: !!link.leadId,
    ordered: !!link.plan,
    items: link.plan
      ? []
      : offers(s, link).map((item) =>
          link.leadId ? { ...item, pay: "" } : item,
        ),
    discount: link.discount,
    days,
    host: s.team.find((m) => m.id === host)?.name || "Super Admin",
  });
}
export function change(s, u, b) {
  const respond = (payload) => ({ state: s, response: { payload } });
  const actor = u?.memberId || "admin";
  if (b.action === "review") {
    const r = s.reviews?.find((v) => v.token === b.token);
    if (!r || r.scores)
      return bad("Feedback already submitted or link expired.", 409);
    if (
      !Array.isArray(b.scores) ||
      b.scores.length !== 5 ||
      b.scores.some((x) => !Number.isInteger(x) || x < 1 || x > 5)
    )
      return bad("Please rate all five areas.");
    Object.assign(r, {
      scores: b.scores,
      comment: text(b.comment, 800),
      at: new Date().toISOString(),
    });
    return respond({ ok: true });
  }
  if (b.action === "invite") {
    if (!managers.includes(u?.role))
      return bad("Manager access required.", 403);
    const task = s.tasks.find(
      (t) => t.id === b.task && t.status === "Completed",
    );
    const m = s.team.find((m) => m.id === b.member && m.active !== false);
    if (
      !m ||
      !task ||
      !(task.assignees?.includes(m.id) || task.assignee === m.id)
    )
      return bad("Choose a completed task and its assignee.");
    s.reviews ||= [];
    let r = s.reviews.find((r) => r.task === task.id && r.member === m.id);
    if (r?.scores) return bad("Feedback already received.");
    if (!r) {
      r = {
        task: task.id,
        project: task.name,
        member: m.id,
        name: m.name,
        token: uid(),
      };
      s.reviews.push(r);
    }
    return respond({ token: r.token });
  }
  if (b.action === "request") {
    const l = findLink(s, b.token);
    if (!l) return bad("Request a new link.", 410);
    if (l.plan)
      return bad("This package has been selected. Open payment history.");
    const p = offers(s, l).find((p) => p.id === b.id);
    if (!p || p.version !== b.version)
      return bad("This offer changed. Refresh the page.", 409);
    const name = text(b.name),
      phone = text(b.phone, 30).replace(/[ ()-]/g, ""),
      notes = text(b.notes, 800),
      city = text(b.city);
    if (!name || !/^\+?\d{7,15}$/.test(phone) || !notes)
      return bad("Add your name, phone and requirements.");
    const host = b.kind === "expert" ? l.expert : l.host;
    if (b.date && !slots(s, host, b.date).includes(b.time))
      return bad("Slot unavailable. Refresh and choose another.", 409);
    const now = new Date().toISOString();
    const rows = s.leads.filter(
      (x) => phoneIdentityKey(x.phone) === phoneIdentityKey(phone),
    );
    if (rows.length > 1)
      return bad(
        "Please contact your salesperson to confirm the phone number.",
      );
    let lead = rows[0];
    if (l.leadId) {
      if (!lead || lead.id !== l.leadId)
        return bad("Enter your registered phone number.");
      l.plan = p;
    }
    if (!lead) {
      lead = {
        id: randomUUID(),
        name,
        phone,
        city,
        createdAt: now,
        stage: "New Lead",
        service: p.category,
        services: { [p.category]: "interested" },
        source: "Customer shop",
        callStatus: "not_called",
      };
      s.leads.unshift(lead);
      const m = s.team.find((m) => m.id === l.host);
      if (m) (m.assignedLeadIds ||= []).push(lead.id);
    }
    const orders = (lead.shopRequests ||= []);
    if (
      orders.some(
        (o) =>
          o.offer === l.token.slice(-12) &&
          Date.now() - Date.parse(o.at) < 60000,
      )
    )
      return bad("Request already received. Please wait a minute.");
    orders.unshift({
      offer: l.token.slice(-12),
      at: now,
      package: p.name,
      total: p.total,
      first: p.first,
      notes,
      city,
      host: l.host,
      name,
    });
    if (b.date)
      s.appointments.push({
        id: randomUUID(),
        title: p.name + " · " + (b.kind === "expert" ? "Expert" : "Sales"),
        client: name,
        leadId: lead.id,
        host,
        createdBy: l.host,
        version: 1,
        duration: 30,
        date: b.date,
        time: b.time,
        status: "Confirmed",
        source: "shop",
        place: "Phone",
        link: "",
      });
    return respond({ ok: true, pay: l.leadId ? "" : p.pay });
  }
  if (!leads.includes(u?.role)) return bad("Access denied", 403);
  s.catalog ||= structuredClone(templates);
  if (b.action === "catalog")
    return respond({
      items:
        u.role === "admin"
          ? s.catalog
          : s.catalog.filter((p) => p.published).map(({ links, ...p }) => p),
      hosts: [
        { id: "admin", name: "Super Admin" },
        ...s.team
          .filter((m) => active(s, m.id))
          .map(({ id, name }) => ({ id, name })),
      ],
    });
  if (b.action === "save") {
    if (u.role !== "admin") return bad("Super Admin only.", 403);
    const item = b.item || {},
      name = text(item.name),
      price = Number(item.price),
      details = text(item.details, 1400),
      links = {};
    if (
      !name ||
      !details ||
      !Number.isSafeInteger(price) ||
      price < 10 ||
      price > 100000000 ||
      ![50, 60].includes(item.advance) ||
      !templates.some((t) => t.category === item.category)
    )
      return bad("Check package details.");
    for (const discount of [0, 10, 15]) {
      const url = text(item.links?.[discount], 1500);
      if (url) {
        try {
          const v = new URL(url);
          if (v.protocol !== "https:" || v.username || v.password)
            throw Error();
          links[discount] = v.href;
        } catch {
          return bad("Use HTTPS payment links.");
        }
      }
    }
    const old = s.catalog.find((t) => t.id === item.id);
    const saved = {
      id: old?.id || randomUUID(),
      version: randomUUID(),
      category: item.category,
      name,
      price,
      details,
      advance: item.advance,
      links,
      published: item.published === true,
    };
    if (old) Object.assign(old, saved);
    else s.catalog.unshift(saved);
    return respond({ ok: true });
  }
  if (b.action === "share") {
    const host = u.role === "sales" ? actor : b.host,
      expert = b.expert || host;
    if (
      ![0, 10, 15].includes(b.discount) ||
      !active(s, host) ||
      !active(s, expert)
    )
      return bad("Select a valid host and discount.");
    const l = {
      token: uid(),
      host,
      expert,
      discount: b.discount,
      only: text(b.only),
      expires: Date.now() + 30 * 86400000,
    };
    if (!offers(s, l).length) return bad("Publish at least one package first.");
    if (b.leadId) {
      s.projects ||= [];
      const project = newProject(s, u, b, host, expert);
      return project.error ? project : respond({ token: project.token });
    }
    s.shopLinks = (s.shopLinks || []).filter((v) => v.expires > Date.now());
    s.shopLinks.push(l);
    return respond({ token: l.token });
  }
  return bad("Unknown action.");
}
export async function POST(req) {
  const b = await bodyOf(req);
  if (b.action === "view") return view(b.token, b.kind);
  const u = ["request", "review", "history", "correct", "approve"].includes(
    b.action,
  )
    ? null
    : await readSession(req);
  if (["projects", "history", "receiptImage"].includes(b.action)) {
    const result = await projectAction(
      (await readState()).payload,
      u,
      b,
      slots,
    );
    return result.error
      ? json({ error: result.error }, result.status)
      : json(result.response.payload);
  }
  if (b.action === "catalog") {
    const r = change((await readState()).payload, u, b);
    return r.error
      ? json({ error: r.error }, r.status)
      : json(r.response.payload);
  }
  const r = await mutateState(u?.name || "Customer", (s) =>
    [
      "proof",
      "rotate",
      "verify",
      "correct",
      "designer",
      "meet",
      "draft",
      "approve",
      "deliver",
      "schedule",
      "paylink",
    ].includes(b.action)
      ? projectAction(s, u, b, slots)
      : change(s, u, b),
  );
  return r.error ? json({ error: r.error }, r.status) : json(r.payload);
}
