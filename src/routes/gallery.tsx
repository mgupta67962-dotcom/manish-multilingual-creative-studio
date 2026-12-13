import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Chips, PageTitle } from "@/components/Shell";
import { deleteCreation, download, listCreations, type Creation } from "@/lib/gallery";
import { pageHead } from "@/lib/utils";

export const Route = createFileRoute("/gallery")({
  head: () => pageHead("My Creations", "Your saved MANISH X AI images and videos."),
  component: Gallery,
});

function Gallery() {
  const [items, setItems] = useState<Creation[]>([]);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("All");
  const [open, setOpen] = useState<Creation | null>(null);
  const load = () => listCreations().then(setItems);
  useEffect(() => { load(); }, []);
  const shown = useMemo(() => items.filter((i) => (kind === "All" || (kind === "Images" ? i.kind === "image" : i.kind === "video")) && i.title.toLowerCase().includes(q.toLowerCase())), [items, q, kind]);
  const urls = useMemo(() => new Map(items.map((i) => [i.id, URL.createObjectURL(i.blob)])), [items]);

  return (
    <div>
      <PageTitle title="My Creations" sub="Saved only in this browser on this device — no account, no cloud copy." />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search creations…" className="sm:max-w-xs" />
        <Chips label="Filter" options={["All", "Images", "Videos"]} value={kind} onChange={setKind} />
      </div>
      {!shown.length && <p className="py-16 text-center text-sm text-muted-foreground">Nothing here yet. Save an image or video to see it here.</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {shown.map((c) => (
          <div key={c.id} className="group overflow-hidden rounded-xl glass">
            <button className="block aspect-square w-full bg-muted" onClick={() => setOpen(c)}>
              {c.kind === "image" ? <img src={urls.get(c.id)} alt={c.title} className="size-full object-cover" /> : <video src={urls.get(c.id)} muted className="size-full object-cover" />}
            </button>
            <div className="flex items-center gap-1 p-2">
              <p className="min-w-0 flex-1 truncate text-xs" title={c.title}>{c.title}</p>
              <Button variant="ghost" size="icon" className="size-7" aria-label="Download" onClick={() => download(c.blob, `manish-ai-${c.id.slice(0, 6)}.${c.kind === "image" ? "png" : c.blob.type.includes("mp4") ? "mp4" : "webm"}`)}><Download /></Button>
              <AlertDialog>
                <AlertDialogTrigger asChild><Button variant="ghost" size="icon" className="size-7" aria-label="Delete"><Trash2 /></Button></AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader><AlertDialogTitle>Delete this creation?</AlertDialogTitle><AlertDialogDescription>This can't be undone.</AlertDialogDescription></AlertDialogHeader>
                  <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={async () => { await deleteCreation(c.id); load(); }}>Delete</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        ))}
      </div>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/90 p-4" onClick={() => setOpen(null)}>
          {open.kind === "image" ? <img src={urls.get(open.id)} alt={open.title} className="max-h-[85vh] rounded-xl" /> : <video src={urls.get(open.id)} controls autoPlay className="max-h-[85vh] rounded-xl" onClick={(e) => e.stopPropagation()} />}
        </div>
      )}
    </div>
  );
}
