import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { Authenticator } from "@aws-amplify/ui-react";
import { StorageImage } from "@aws-amplify/ui-react-storage";
import { generateClient } from "aws-amplify/data";
import { remove, uploadData } from "aws-amplify/storage";
import type { Schema } from "../amplify/data/resource";
import { fetchAuthSession } from "aws-amplify/auth";
import Extras from "./Extras.tsx";
import "./App.css";

const client = generateClient<Schema>();
type CampusEvent = Schema["Event"]["type"];
type Tab = "all" | "joined" | "mine";
const categories = ["Sports", "Tech", "Music", "Other"];

const tabs: { id: Tab; label: string; icon: string }[] = [
  { id: "all", label: "Explore", icon: "⌂" },
  { id: "joined", label: "Joined", icon: "♡" },
  { id: "mine", label: "My events", icon: "☺" },
];

function Board({ userId, signOut }: { userId: string; signOut?: () => void }) {
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [joins, setJoins] = useState<Schema["Attendance"]["type"][]>([]);
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<CampusEvent | null>(null);
  const [hidePast, setHidePast] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  const [category, setCategory] = useState("");
  const [name, setName] = useState(() => localStorage.getItem("name") ?? "");
  const [isAdmin, setIsAdmin] = useState(false);
  const [approvals, setApprovals] = useState<Schema["Approval"]["type"][]>([]);

  useEffect(() => {
    fetchAuthSession().then((s) => {
      const groups = s.tokens?.accessToken.payload["cognito:groups"];
      setIsAdmin(Array.isArray(groups) && groups.includes("ADMINS"));
    });
    const sub = client.models.Approval.observeQuery().subscribe({
      next: ({ items }) => setApprovals([...items]),
    });
    return () => sub.unsubscribe();
  }, []);

  const approved = (id: string) => approvals.some((a) => a.eventId === id);

  const today = new Date().toLocaleDateString("en-CA");

  function openForm(e: CampusEvent | null) {
    setEditing(e);
    setError("");
    setOpen(true);
  }

  useEffect(() => {
    const a = client.models.Event.observeQuery().subscribe({
      next: ({ items }) => setEvents([...items]),
    });
    const b = client.models.Attendance.observeQuery().subscribe({
      next: ({ items }) => setJoins([...items]),
    });
    return () => {
      a.unsubscribe();
      b.unsubscribe();
    };
  }, []);

  const isMine = (owner?: string | null) => !!owner?.startsWith(userId);
  const myJoin = (id: string) =>
    joins.find((j) => j.eventId === id && isMine(j.owner));

  const visible = events.filter(
    (e) => isAdmin || isMine(e.owner) || approved(e.id)
  );
  const shown = visible
    .filter((e) => !category || e.category === category)
    .filter((e) =>
      tab === "mine" ? isMine(e.owner) : tab === "joined" ? !!myJoin(e.id) : true
    )
    .filter((e) =>
      `${e.title} ${e.location}`.toLowerCase().includes(search.toLowerCase())
    )
    .filter((e) => !hidePast || (e.date ?? "") >= today)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));

  async function addEvent(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const values = new FormData(ev.currentTarget);
    const file = values.get("image") as File;
    setSaving(true);
    setError("");
    try {
      let imagePath: string | undefined;
      if (file.size > 0) {
        const result = await uploadData({
          path: ({ identityId }) =>
            `event-images/${identityId}/${Date.now()}-${file.name}`,
          data: file,
        }).result;
        imagePath = result.path;
      }
      const fields = {
        title: String(values.get("title")),
        description: String(values.get("description")),
        category: String(values.get("category")),
        time: String(values.get("time")) || null,
        capacity: Number(values.get("capacity")) || null,
        location: String(values.get("location")),
        date: String(values.get("date")),
      };
      const { errors } = editing
        ? await client.models.Event.update({
            id: editing.id,
            ...fields,
            ...(imagePath ? { imagePath } : {}),
          })
        : await client.models.Event.create({ ...fields, imagePath });
      if (errors) throw new Error(errors[0].message);
      if (imagePath && editing?.imagePath)
        await remove({ path: editing.imagePath });
      setToast(editing ? "Event updated" : "Event added");
      setOpen(false);
    } catch (e) {
      console.error(e);
      setError("The event was not saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent(e: CampusEvent) {
    if (!window.confirm(`Delete "${e.title}"?`)) return;
    await client.models.Event.delete({ id: e.id });
    if (e.imagePath) await remove({ path: e.imagePath });
    setToast("Event deleted");
  }

  const index = tabs.findIndex((t) => t.id === tab);
  const nav = (
    <div className="navlist" style={{ "--i": index } as CSSProperties}>
      <span className="pill" />
      {tabs.map((t) => (
        <button
          key={t.id}
          className={tab === t.id ? "tab active" : "tab"}
          onClick={() => setTab(t.id)}
        >
          <span className="icon" aria-hidden>{t.icon}</span>
          {t.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="shell">
      <aside className="glass side">
        <h1>CampusBuzz</h1>
        {nav}
        <button className="tab out" onClick={signOut}>Sign out</button>
      </aside>

      <main>
        <header className="glass top">
          <input
            placeholder="Search by title or place"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <input
            placeholder="Your name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              localStorage.setItem("name", e.target.value);
            }}
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <button className="primary" onClick={() => openForm(null)}>
            New event
          </button>
        </header>

        <section className="stats">
          <div className="glass"><b>{visible.length}</b>events</div>
          <div className="glass">
            <b>{joins.filter((j) => isMine(j.owner)).length}</b>joined
          </div>
          <div className="glass">
            <b>{events.filter((e) => isMine(e.owner)).length}</b>created by you
          </div>
        </section>

        <label className="check">
          <input
            type="checkbox"
            checked={hidePast}
            onChange={(e) => setHidePast(e.target.checked)}
          />
          Hide past events
        </label>

        <section className="grid" key={tab}>
          {shown.map((e) => {
            const join = myJoin(e.id);
            const going = joins.filter((j) => j.eventId === e.id).length;
            return (
              <article className="glass card" key={e.id}>
                {e.imagePath && (
                  <StorageImage className="poster" alt={e.title} path={e.imagePath} />
                )}
                <div className="body">
                  <h2>{e.title}</h2>
                  <p className="meta">{e.date} {e.time}, {e.location}</p>
                  <p>{e.category}{!approved(e.id) && " (waiting for approval)"}</p>
                  <p>{e.description}</p>
                  <div className="actions">
                    <span>{going}{e.capacity ? ` / ${e.capacity}` : ""} going</span>
                    {isAdmin && (
                      <button
                        onClick={() =>
                          approved(e.id)
                            ? client.models.Approval.delete({ eventId: e.id })
                            : client.models.Approval.create({ eventId: e.id })
                        }
                      >
                        {approved(e.id) ? "Unapprove" : "Approve"}
                      </button>
                    )}
                    {isMine(e.owner) && (
                      <>
                        <button onClick={() => openForm(e)}>Edit</button>
                        <button onClick={() => deleteEvent(e)}>Delete</button>
                      </>
                    )}
                    <button
                      className="primary"
                      disabled={!join && !!e.capacity && going >= e.capacity}
                      onClick={() =>
                        join
                          ? client.models.Attendance.delete({ id: join.id })
                          : client.models.Attendance.create({ eventId: e.id, name: name || "Student" })
                      }
                    >
                      {join ? "Leave" : e.capacity && going >= e.capacity ? "Full" : "Join"}
                    </button>
                  </div>
                  <Extras
                    event={e}
                    myName={name}
                    names={joins.filter((j) => j.eventId === e.id).map((j) => j.name ?? "Student")}
                  />
                </div>
              </article>
            );
          })}
          {shown.length === 0 && (
            <p className="glass empty">No events here yet. Press New event to add one.</p>
          )}
        </section>
      </main>

      <nav className="glass bottom">{nav}</nav>

      {toast && <p className="glass toast" role="status">{toast}</p>}

      {open && (
        <div className="overlay">
          <form className="glass modal" onSubmit={addEvent}>
            <h2>{editing ? "Edit event" : "New event"}</h2>
            <input name="title" placeholder="Title" defaultValue={editing?.title} required />
            <input name="location" placeholder="Place" defaultValue={editing?.location ?? ""} required />
            <input name="date" type="date" defaultValue={editing?.date ?? ""} required />
            <input name="time" type="time" defaultValue={editing?.time ?? ""} />
            <input name="capacity" type="number" min="1" placeholder="Capacity" defaultValue={editing?.capacity ?? ""} />
            <select name="category" defaultValue={editing?.category ?? "Other"}>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
            <textarea name="description" placeholder="Description" rows={3} defaultValue={editing?.description ?? ""} />
            <input name="image" type="file" accept="image/*" />
            {error && <p role="alert">{error}</p>}
            <div className="actions">
              <button type="button" onClick={() => setOpen(false)}>Cancel</button>
              <button className="primary" disabled={saving}>
                {saving ? "Saving..." : editing ? "Save changes" : "Add event"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <Authenticator
      components={{
        Header: () => (
          <div className="brand">
            <h1>CampusBuzz</h1>
            <p>Find and join events on your campus.</p>
          </div>
        ),
      }}
    >
      {({ signOut, user }) =>
        "Approval" in client.models && "Comment" in client.models ? (
          <Board userId={user!.userId} signOut={signOut} />
        ) : (
          <div className="glass empty">
            <p>The backend is not updated yet. Run npx ampx sandbox, wait for
              "Deployment completed", then refresh this page.</p>
            <button onClick={signOut}>Sign out</button>
          </div>
        )
      }
    </Authenticator>
  );
}