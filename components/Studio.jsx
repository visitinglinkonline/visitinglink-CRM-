"use client";
import { useState, useEffect } from "react";
import Wordmark from "./Wordmark";
import { api } from "@/lib/client/api";
import { products } from "@/lib/services";
import { money } from "@/lib/client/business";
const post = (body) =>
  api("/api/studio", { method: "POST", body: JSON.stringify(body) });
const labels = [
  "Overall service",
  "Work quality",
  "Communication",
  "On-time delivery",
  "Corrections handled",
];
export function Brand() {
  return (
    <div className="brand-live">
      <Wordmark />
    </div>
  );
}
function Copy({ url }) {
  const [ok, set] = useState(false);
  return url ? (
    <div className="vl-tools">
      <input
        aria-label="Shareable link"
        readOnly
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            set(true);
          } catch {
            alert("Select and copy the link.");
          }
        }}
      >
        {ok ? "Copied ✓" : "Copy link"}
      </button>
      <a
        href={"https://wa.me/?text=" + encodeURIComponent(url)}
        target="_blank"
        rel="noopener noreferrer"
      >
        WhatsApp ↗
      </a>
    </div>
  ) : null;
}
function Card({ p, children }) {
  return (
    <article>
      <div className={"art a" + products.indexOf(p.category)}>
        <small>{p.category}</small>
        <svg viewBox="0 0 150 95" aria-hidden="true">
          <g fill="none" stroke="white" strokeWidth="2" strokeLinejoin="round">
            {p.category === "Website" ? (
              <>
                <rect x="14" y="10" width="120" height="74" rx="7" />
                <path d="M14 26H134M24 18h4m4 0h4M26 42h40m-40 10h32m-32 12h16M80 40h40v30H80z" />
              </>
            ) : p.category === "Company Profile" ? (
              <>
                <path d="M40 16L22 20l14 66 52-11M49 8h61v77H49zM60 20h39v24H60zm0 35h37m-37 9h28m-28 9h18" />
              </>
            ) : (
              <>
                <path d="M56 29L31 48l25 18M94 29l25 19-25 18M84 16L66 80" />
                <rect x="8" y="6" width="134" height="82" rx="10" />
              </>
            )}
          </g>
        </svg>
      </div>
      <h3>{p.name}</h3>
      <strong>
        {p.total < p.price && <del>{money(p.price)} </del>}
        {money(p.total ?? p.price)}
      </strong>
      <p style={{ whiteSpace: "pre-line" }}>{p.details}</p>
      {children}
    </article>
  );
}
export function Packages({ user, workspace }) {
  const [leadId, I] = useState("");
  const [revision, revise] = useState(0);
  const admin = user.role === "admin",
    [data, D] = useState({ items: [], hosts: [] }),
    [draft, S] = useState(null),
    [discount, F] = useState(0),
    [url, U] = useState(""),
    [host, H] = useState(user.role === "sales" ? user.memberId : "admin"),
    [expert, E] = useState(""),
    [error, X] = useState("");
  async function load() {
    try {
      D(await post({ action: "catalog" }));
    } catch (e) {
      X(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function share(only = "") {
    try {
      X("");
      U("");
      const r = await post({
        action: "share",
        leadId,
        host,
        expert,
        discount,
        only,
      });
      U(location.origin + "/p#" + r.token);
      revise((v) => v + 1);
    } catch (e) {
      X(e.message);
    }
  }
  async function save(e) {
    e.preventDefault();
    try {
      await post({ action: "save", item: draft });
      S(null);
      X("");
      await load();
    } catch (e) {
      X(e.message);
    }
  }
  const pick = data.hosts.map((m) => (
    <option key={m.id} value={m.id}>
      {m.name}
    </option>
  ));
  return (
    <section className="page active suite">
      <header className="vl-tools">
        <h1>Packages</h1>
        {admin && (
          <button
            className="vio"
            onClick={() =>
              S({
                category: products[0],
                name: "",
                details: "",
                price: "",
                advance: 60,
                links: {},
                published: true,
              })
            }
          >
            + Package
          </button>
        )}
      </header>
      {draft ? (
        <form onSubmit={save} className="paper">
          <h2>{draft.id ? "Edit package" : "New package"}</h2>
          <label>
            Service
            <select
              value={draft.category}
              onChange={(e) => S({ ...draft, category: e.target.value })}
            >
              {products.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Package name
            <input
              required
              value={draft.name}
              onChange={(e) => S({ ...draft, name: e.target.value })}
            />
          </label>
          <label>
            Price in ₹
            <input
              required
              type="number"
              min="10"
              value={draft.price}
              onChange={(e) => S({ ...draft, price: +e.target.value })}
            />
          </label>
          <label>
            Inclusions
            <textarea
              required
              rows="4"
              value={draft.details}
              onChange={(e) => S({ ...draft, details: e.target.value })}
            />
          </label>
          <label>
            Advance / first design / before delivery
            <select
              value={draft.advance}
              onChange={(e) => S({ ...draft, advance: +e.target.value })}
            >
              <option value="60">60 / 30 / 10%</option>
              <option value="50">50 / 40 / 10%</option>
            </select>
          </label>
          {[0, 10, 15].map((d) => (
            <label key={d}>
              Advance link · {d}% off ·{" "}
              {money(
                Math.round(
                  (Math.round((draft.price * (100 - d)) / 100) *
                    draft.advance) /
                    100,
                ),
              )}
              <input
                type="url"
                placeholder="https://…"
                value={draft.links[d] || ""}
                onChange={(e) =>
                  S({
                    ...draft,
                    links: { ...draft.links, [d]: e.target.value },
                  })
                }
              />
            </label>
          ))}
          <small>
            Check payment amounts after price changes. Without a link, customers
            can still request a callback.
          </small>
          <div className="vl-tools">
            <label>
              <input
                type="checkbox"
                checked={draft.published}
                onChange={(e) => S({ ...draft, published: e.target.checked })}
              />{" "}
              Published
            </label>
            <button type="button" onClick={() => S(null)}>
              Cancel
            </button>
            <button className="vio">
              {draft.published ? "Save & publish" : "Save draft"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <Projects
            key={revision}
            admin={admin}
            team={workspace.designers || []}
          />
          <h2>Share packages</h2>
          <div className="vl-tools" onChange={() => U("")}>
            <label>
              Customer
              <select value={leadId} onChange={(e) => I(e.target.value)}>
                <option value="">Public catalogue only</option>
                {workspace.leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name || l.company} · {l.phone?.slice(-4)}
                  </option>
                ))}
              </select>
            </label>
            {user.role !== "sales" && (
              <label>
                Sales host
                <select value={host} onChange={(e) => H(e.target.value)}>
                  {pick}
                </select>
              </label>
            )}
            <label>
              Expert
              <select value={expert} onChange={(e) => E(e.target.value)}>
                <option value="">Same as sales</option>
                {pick}
              </select>
            </label>
            {[0, 10, 15].map((d) => (
              <button
                key={d}
                aria-pressed={discount === d}
                onClick={() => {
                  F(d);
                  U("");
                }}
              >
                {d ? d + "% off" : "List price"}
              </button>
            ))}
            <button className="vio" onClick={() => share()}>
              {leadId ? "Get private project link" : "Create shop link ↗"}
            </button>
          </div>
          <Copy key={url} url={url} />
          <p>
            Choose a customer for one private link per project (1 year). Reusing
            a link preserves the original offer. Public catalogues last 30 days.
          </p>
          <div className="tiles">
            {data.items.map((p) => (
              <Card
                key={p.id}
                p={{
                  ...p,
                  total: Math.round((p.price * (100 - discount)) / 100),
                }}
              >
                <div className="vl-tools">
                  {admin && <button onClick={() => S(p)}>Edit</button>}
                  {p.published ? (
                    <button onClick={() => share(p.id)}>
                      Share package ↗
                    </button>
                  ) : (
                    <small>Draft</small>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
      <p role="alert">{error}</p>
    </section>
  );
}
export function ReviewLinks({ data }) {
  const [choice, C] = useState(""),
    [url, U] = useState(""),
    [error, X] = useState("");
  const options = data.tasks
    .filter((t) => t.status === "Completed")
    .flatMap((t) =>
      (data.taskTeam || data.team)
        .filter((m) => t.assignee === m.id || t.assignees?.includes(m.id))
        .map((m) => ({
          task: t.id,
          member: m.id,
          label: m.name + " · " + t.name,
        })),
    );
  return (
    <details className="vl-fold">
      <summary>Customer feedback · Create link</summary>
      <div className="vl-tools">
        <select
          aria-label="Employee and completed task"
          value={choice}
          onChange={(e) => {
            C(e.target.value);
            U("");
            X("");
          }}
        >
          <option value="">Employee · Completed task</option>
          {options.map((o) => (
            <option key={o.task + o.member} value={JSON.stringify(o)}>
              {o.label}
            </option>
          ))}
        </select>
        <button
          disabled={!choice}
          onClick={async () => {
            try {
              const r = await post({ action: "invite", ...JSON.parse(choice) });
              U(location.origin + "/f#" + r.token);
            } catch (e) {
              X(e.message);
            }
          }}
        >
          Generate feedback link
        </button>
      </div>
      {error}
      <Copy key={url} url={url} />
    </details>
  );
}
export function Scores({ data }) {
  return (
    <section className="paper">
      <h2>Team performance</h2>
      <p>Average customer ratings out of 5 · Completed projects</p>
      {(data.taskTeam || data.team).map((m) => {
        const rows = (data.reviewsSummary || []).filter(
            (r) => r.member === m.id,
          ),
          closed = (data.corrections || []).filter(
            (b) => b.host === m.id && b.status === "Completed",
          ).length;
        const avg = (i) =>
          (rows.reduce((a, r) => a + r.scores[i], 0) / rows.length).toFixed(1);
        return (
          <details key={m.id} className="vl-fold">
            <summary>
              {m.name} ·{" "}
              {rows.length
                ? avg(0) + " ★ · " + rows.length + " reviews"
                : "Awaiting feedback"}{" "}
              · {closed} corrections closed
            </summary>
            {rows.length > 0 &&
              labels.map((l, i) => (
                <div className="score" key={l}>
                  {l}
                  <meter max="5" value={avg(i)} />
                  {avg(i)}
                </div>
              ))}
          </details>
        );
      })}
    </section>
  );
}
export function Portal({ review = false }) {
  const [r, R] = useState(null),
    [err, X] = useState(""),
    [kind, K] = useState("sales"),
    [selected, S] = useState(""),
    [scores, V] = useState([0, 0, 0, 0, 0]),
    [date, D] = useState(""),
    [done, B] = useState(null),
    [busy, W] = useState(false);
  const token = () =>
    new URLSearchParams(location.search).get("token") || location.hash.slice(1);
  useEffect(() => {
    let live = true;
    post({ action: "view", token: token(), kind })
      .then((v) => {
        if (live) {
          if (review !== !!v.member) return X("Invalid link.");
          R(v);
          X("");
        }
      })
      .catch((e) => {
        if (live) X(e.message);
      });
    return () => {
      live = false;
    };
  }, [kind, review]);
  const p = r?.items?.find((t) => t.id === selected);
  async function submit(e) {
    e.preventDefault();
    W(true);
    X("");
    try {
      B(
        await post({
          ...Object.fromEntries(new FormData(e.target)),
          action: review ? "review" : "request",
          id: p?.id,
          version: p?.version,
          token: token(),
          kind,
          date,
          scores,
        }),
      );
    } catch (e) {
      X(e.message);
    } finally {
      W(false);
    }
  }
  return (
    <main className="customer suite">
      <header>
        <Brand />
      </header>
      {r?.private && <History key={String(!!done)} token={token()} />}
      {done || r?.done ? (
        <section className="paper">
          <h1>Thank you!</h1>
          <p>
            {review
              ? "Your feedback has been recorded."
              : date
                ? "Your request and appointment are confirmed."
                : "We received your project brief."}
          </p>
          {done?.pay ? (
            <a className="vio" href={done.pay} rel="noreferrer">
              Pay advance · {money(p.first)} ↗
            </a>
          ) : (
            !review && (
              <p>
                {r.private
                  ? "After your introductory meeting, open My project to view the advance payment."
                  : "Our team will contact you for payment details."}
              </p>
            )
          )}
        </section>
      ) : !r || r.ordered ? null : review ? (
        <form className="paper" onSubmit={submit}>
          <h1>How did we do?</h1>
          <p>
            {r.project} · {r.member}
          </p>
          {labels.map((label, i) => (
            <div className="stars" key={label}>
              <strong>{label}</strong>
              <div>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-label={label + " " + n}
                    style={{ color: scores[i] >= n ? "#cc7800" : "#ccc" }}
                    onClick={() => V(scores.map((v, j) => (i === j ? n : v)))}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
          ))}
          <textarea
            name="comment"
            placeholder="Anything we could improve?"
            aria-label="Comments"
          />
          <button className="vio" disabled={busy}>
            Submit feedback
          </button>
        </form>
      ) : (
        <>
          <h1>Choose a package</h1>
          <div className="tiles">
            {r.items.map((t) => (
              <Card key={t.id} p={t}>
                <button
                  aria-pressed={t.id === selected}
                  onClick={() => {
                    S(t.id);
                    setTimeout(
                      () =>
                        document
                          .getElementById("brief")
                          ?.scrollIntoView({ behavior: "smooth" }),
                      50,
                    );
                  }}
                >
                  {t.id === selected ? "Selected ✓" : "Choose package"}
                </button>
              </Card>
            ))}
          </div>
          {!r.items.length && <p>No packages available right now.</p>}
          {p && (
            <form className="paper" id="brief" onSubmit={submit}>
              <h2>{p.name}</h2>
              <p>
                {p.advance}% to start · {money(p.first)}
                <br />
                {90 - p.advance}% after first design · {money(p.middle)}
                <br />
                10% before delivery · {money(p.last)}
              </p>
              <label>
                Your name
                <input name="name" required />
              </label>
              <label>
                Phone
                <input type="tel" name="phone" required />
              </label>
              <label>
                City
                <input name="city" />
              </label>
              <label>
                What do you need?
                <textarea required name="notes" />
              </label>
              <div className="vl-tools">
                {["sales", "expert"].map((k) => (
                  <button
                    type="button"
                    key={k}
                    aria-pressed={kind === k}
                    onClick={() => {
                      D("");
                      K(k);
                    }}
                  >
                    {k === "sales" ? "Salesperson" : "Expert"}
                  </button>
                ))}
              </div>
              <label>
                Book with {r.host} · 30 min IST
                <select value={date} onChange={(e) => D(e.target.value)}>
                  <option value="">No appointment</option>
                  {r.days.map((d) => (
                    <option key={d.date}>{d.date}</option>
                  ))}
                </select>
              </label>
              {date && (
                <select aria-label="Appointment time" required name="time">
                  <option value="">Select time</option>
                  {r.days
                    .find((d) => d.date === date)
                    ?.times.map((t) => (
                      <option key={t} value={t}>
                        {(+t.slice(0, 2) % 12 || 12) +
                          t.slice(2) +
                          (+t.slice(0, 2) >= 12 ? " PM" : " AM")}
                      </option>
                    ))}
                </select>
              )}
              <button className="vio" disabled={busy}>
                {p.pay ? "Submit & continue to payment" : "Send request"}
              </button>
            </form>
          )}
        </>
      )}
      <p role="alert">{err}</p>
    </main>
  );
}

const steps = ["Advance", "First design", "Before delivery"];
function Ledger({ p }) {
  return (
    <>
      <h3>{p.plan?.name || "Waiting for package selection"}</h3>
      {p.plan && (
        <>
          <p>
            Verified {money(p.paid)} of {money(p.plan.total)} · Balance{" "}
            {money(p.plan.total - p.paid)}
          </p>
          {p.milestones.map((amt, i) => (
            <div className="score" key={i}>
              <b>{steps[i]}</b>
              <span>{money(amt)}</span>
              <small>
                {p.stage < 0 || i < p.stage
                  ? "Paid ✓"
                  : p.stage === i && p.ready
                    ? "Due " + money(p.due)
                    : "Locked"}
              </small>
            </div>
          ))}
        </>
      )}
    </>
  );
}
function Proof({ p, phone, r }) {
  const [src, S] = useState("");
  return (
    <details
      onToggle={async (e) => {
        if (e.target.open && !src)
          try {
            S(
              (
                await post({
                  action: "receiptImage",
                  project: p.id,
                  token: p.token,
                  id: r.id,
                  phone,
                })
              ).src,
            );
          } catch (e) {
            alert(e.message);
          }
      }}
    >
      <summary>
        {r.ref} · {money(r.amount)} · {r.status || "Verified"} · View proof
      </summary>
      {src && (
        <img
          style={{ maxWidth: "100%", maxHeight: 500 }}
          alt="Payment proof"
          src={src}
        />
      )}
    </details>
  );
}
function UploadProof({ p, send }) {
  const [src, S] = useState(""),
    [amount, A] = useState(""),
    [ref, R] = useState(""),
    [hint, H] = useState("");
  async function file(e) {
    const f = e.target.files[0];
    S("");
    H("");
    R("");
    A("");
    if (!f) return;
    try {
      const image = await createImageBitmap(f),
        scale = Math.min(1, 1600 / Math.max(image.width, image.height)),
        c = document.createElement("canvas");
      c.width = image.width * scale;
      c.height = image.height * scale;
      c.getContext("2d").drawImage(image, 0, 0, c.width, c.height);
      image.close();
      S(c.toDataURL("image/jpeg", 0.86));
      if (!window.TextDetector) throw Error();
      const text = (await new window.TextDetector().detect(c))
        .map((x) => x.rawValue)
        .join(" ");
      R(
        text.match(
          /(?:UTR|Transaction ID|UPI Ref(?:erence)?)\s*[:#-]?\s*([a-z0-9-]{6,})/i,
        )?.[1] || "",
      );
      A(
        text.match(/(?:₹|INR|Rs\.?)\s*([0-9,]+)/i)?.[1].replaceAll(",", "") ||
          "",
      );
      H("Check the extracted fields against the screenshot.");
    } catch {
      H("Check the preview and enter both fields manually.");
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send({ action: "proof", amount, ref, src });
      }}
    >
      <label>
        Upload payment screenshot
        <input required type="file" accept="image/*" onChange={file} />
      </label>
      {src && (
        <img
          src={src}
          style={{ maxWidth: "100%", maxHeight: 320 }}
          alt="Proof preview"
        />
      )}
      <small>{hint}</small>
      <label>
        Transaction ID / UTR
        <input required value={ref} onChange={(e) => R(e.target.value)} />
      </label>
      <label>
        Amount received (₹)
        <input
          required
          type="number"
          min="1"
          max={p.due}
          value={amount}
          onChange={(e) => A(e.target.value)}
        />
      </label>
      <button disabled={!src}>Send to Super Admin</button>
    </form>
  );
}
function Projects({ admin, team }) {
  const [list, L] = useState([]),
    [error, X] = useState(""),
    [focus, F] = useState("");
  async function load() {
    try {
      L((await post({ action: "projects" })).list);
    } catch (e) {
      X(e.message);
    }
  }
  useEffect(() => {
    load();
    const i = setInterval(load, 45000);
    return () => clearInterval(i);
  }, []);
  const waiting = list.filter((p) =>
      p.receipts.some((r) => r.status === "Pending"),
    ),
    p = list.find((p) => p.id === focus);
  async function send(body) {
    try {
      X("");
      await post({ ...body, project: p.id });
      await load();
    } catch (e) {
      X(e.message);
    }
  }
  return (
    <div className="paper">
      <h2>Client projects · {waiting.length} payments to verify</h2>
      <div className="vl-tools">
        <select
          aria-label="Project"
          value={focus}
          onChange={(e) => F(e.target.value)}
        >
          <option value="">Choose a customer</option>
          {list.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name} {waiting.includes(v) ? "· Pending verification" : ""}
            </option>
          ))}
        </select>
        <button onClick={load}>Refresh</button>
      </div>
      {p && (
        <div key={p.id}>
          <Copy key={p.token} url={location.origin + "/p#" + p.token} />
          <button
            onClick={() =>
              confirm(
                "Replace this private link? The previous link will stop working.",
              ) && send({ action: "rotate" })
            }
          >
            Replace private link
          </button>
          <Ledger p={p} />
          <label>
            Correction designer
            <select
              value={p.designer || ""}
              onChange={(e) =>
                send({ action: "designer", designer: e.target.value })
              }
            >
              <option value="">Assign designer</option>
              {team.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          {p.receipts.map((r) => (
            <div key={r.id} className="vl-fold">
              <Proof p={p} r={r} />
              <small>
                {r.by} · {new Date(r.at).toLocaleString("en-IN")}
              </small>
              {admin && r.status === "Pending" && (
                <div className="vl-tools">
                  <button
                    onClick={() =>
                      confirm(
                        "Verified this transaction in your bank account?",
                      ) && send({ action: "verify", accept: true, id: r.id })
                    }
                  >
                    Verify payment
                  </button>
                  <button
                    onClick={() =>
                      send({ action: "verify", accept: false, id: r.id })
                    }
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
          {p.ready && !p.receipts.some((r) => r.status === "Pending") && (
            <UploadProof p={p} send={send} />
          )}
          {p.plan && (
            <div className="vl-fold">
              {p.stage === 0 && !p.ready && (
                <button onClick={() => send({ action: "meet" })}>
                  Confirm completed introductory meeting
                </button>
              )}
              {p.stage === 1 && !p.ready && (
                <LinkForm
                  text="Share draft or design review meeting"
                  send={(url) => send({ action: "draft", url })}
                />
              )}
              {p.approvedAt && (
                <p>
                  Design approved ·{" "}
                  {new Date(p.approvedAt).toLocaleDateString("en-IN")}
                </p>
              )}
              {p.stage === 2 && !p.ready && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    send({ action: "schedule", when: e.target.when.value });
                  }}
                >
                  <label>
                    Expected delivery · IST
                    <input required name="when" type="datetime-local" />
                  </label>
                  <button>Finish corrections & schedule delivery</button>
                </form>
              )}
              {p.deliveryAt && (
                <p>Delivery · {p.deliveryAt.replace("T", " ")} IST</p>
              )}
              {admin && p.ready && (
                <LinkForm
                  key={p.stage}
                  text={"Set payment link for " + money(p.due)}
                  send={(url) => send({ action: "paylink", url })}
                />
              )}
              {p.stage === -1 && !p.files && (
                <LinkForm
                  text="Release final files"
                  send={(url) => send({ action: "deliver", url })}
                />
              )}
              {p.files && <p>Final files released ✓</p>}
            </div>
          )}
        </div>
      )}
      <p role="alert">{error}</p>
    </div>
  );
}
function History({ token }) {
  const [phone, P] = useState(""),
    [ledger, L] = useState(null),
    [err, X] = useState(""),
    [date, D] = useState("");
  async function load() {
    try {
      X("");
      L(await post({ action: "history", phone, token }));
    } catch (e) {
      X(e.message);
    }
  }
  return (
    <section className="paper">
      <h2>My project</h2>
      <small>
        For your privacy, keep this link confidential. Use your registered phone
        to access your appointments, approvals and receipts.
      </small>
      {!ledger ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <label>
            Registered phone
            <input
              value={phone}
              required
              onChange={(e) => P(e.target.value)}
              type="tel"
            />
          </label>
          <button>View meetings, payments & corrections</button>
        </form>
      ) : (
        <>
          <Ledger p={ledger} />
          {ledger.receipts.map((r) => (
            <Proof key={r.id} p={{ token }} phone={phone} r={r} />
          ))}
          {ledger.meetings.map((m, i) => (
            <div key={i}>
              <p>
                {m.title} · {m.date} · {m.time} IST · {m.status}
              </p>
              {m.status === "Confirmed" && (
                <a
                  className="vio"
                  href={m.link}
                  target="_blank"
                  rel="noreferrer"
                >
                  Join meeting ↗
                </a>
              )}
            </div>
          ))}
          {ledger.pending && (
            <p>Payment submitted · Awaiting bank verification</p>
          )}
          {ledger.pay && (
            <a href={ledger.pay} className="vio" rel="noreferrer">
              Pay {money(ledger.due)} ↗
            </a>
          )}
          {ledger.reviewUrl && !ledger.approvedAt && (
            <>
              <a target="_blank" href={ledger.reviewUrl} rel="noreferrer">
                Open design review ↗
              </a>
              <button
                onClick={async () => {
                  if (
                    confirm(
                      "Approve this design and proceed to the second payment?",
                    )
                  )
                    try {
                      await post({ action: "approve", token, phone });
                      await load();
                    } catch (e) {
                      X(e.message);
                    }
                }}
              >
                Approve design
              </button>
            </>
          )}
          {ledger.approvedAt && <p>Design approved ✓</p>}
          {ledger.deliveryAt && (
            <p>Expected delivery · {ledger.deliveryAt.replace("T", " ")} IST</p>
          )}
          {ledger.files && (
            <a
              className="vio"
              href={ledger.files}
              target="_blank"
              rel="noreferrer"
            >
              Get final files ↗
            </a>
          )}
          {ledger.bookings.map((b, i) => (
            <p key={i}>
              Correction · {b.date} · {b.time} IST · {b.status}
            </p>
          ))}
          {ledger.days.length > 0 &&
            !ledger.bookings.some((b) => b.status === "Confirmed") && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await post({
                      ...Object.fromEntries(new FormData(e.target)),
                      action: "correct",
                      phone,
                      token,
                      date,
                    });
                    await load();
                  } catch (e) {
                    X(e.message);
                  }
                }}
              >
                <h3>Book a correction</h3>
                <p>
                  Designers have limited slots. Please share your changes and
                  join on time. Missing your slot can delay or cancel the
                  project.
                </p>
                <textarea
                  name="notes"
                  required
                  placeholder="Requested changes"
                />
                <select
                  required
                  value={date}
                  onChange={(e) => D(e.target.value)}
                >
                  <option value="">Choose a date</option>
                  {ledger.days.map((d) => (
                    <option key={d.date}>{d.date}</option>
                  ))}
                </select>
                <select required name="time">
                  <option value="">Choose a time (IST)</option>
                  {ledger.days
                    .find((d) => d.date === date)
                    ?.times.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                </select>
                <button>Confirm correction</button>
              </form>
            )}
          <button onClick={load}>Refresh project</button>
        </>
      )}
      <p role="alert">{err}</p>
    </section>
  );
}

function LinkForm({ text, send }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send(e.target.url.value);
      }}
    >
      <label>
        {text}
        <input type="url" required name="url" placeholder="https://…" />
      </label>
      <button>{text}</button>
    </form>
  );
}
