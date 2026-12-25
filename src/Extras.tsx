import { useEffect, useState, type FormEvent } from "react";
import { generateClient } from "aws-amplify/data";
import type { Schema } from "../amplify/data/resource";

export default function Extras({ event, names, myName }: {
  event: Schema["Event"]["type"];
  names: string[];
  myName: string;
}) {
  const [client] = useState(() => generateClient<Schema>());
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Schema["Comment"]["type"][]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const sub = client.models.Comment.observeQuery({
      filter: { eventId: { eq: event.id } },
    }).subscribe({ next: ({ items }) => setComments([...items]) });
    return () => sub.unsubscribe();
  }, [open, event.id, client]);

  const today = new Date().toLocaleDateString("en-CA");
  const days = Math.round((Date.parse(event.date ?? today) - Date.parse(today)) / 86400000);
  const countdown = days < 0 ? "Ended" : days === 0 ? "Today" : `${days} days left`;

  async function share() {
    const text = `${event.title}\n${event.date} ${event.time ?? ""}\n${event.location}`;
    if (navigator.share) await navigator.share({ text }).catch(() => {});
    else {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    }
  }

  async function addComment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const text = String(new FormData(form).get("text")).trim();
    if (!text) return;
    const { errors } = await client.models.Comment.create({
      eventId: event.id,
      name: myName || "Student",
      text,
    });
    if (!errors) form.reset();
  }

  return (
    <div className="extras">
      <p className="meta">{countdown}</p>
      {names.length > 0 && <p>Going: {names.join(", ")}</p>}
      <div className="actions">
        <button onClick={share}>{copied ? "Copied" : "Share"}</button>
        <button onClick={() => setOpen(!open)}>{open ? "Hide comments" : "Comments"}</button>
      </div>
      {open && (
        <>
          {[...comments]
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
            .map((c) => <p key={c.id}><b>{c.name}:</b> {c.text}</p>)}
          <form className="actions" onSubmit={addComment}>
            <input name="text" placeholder="Ask a question" />
            <button>Send</button>
          </form>
        </>
      )}
    </div>
  );
}
