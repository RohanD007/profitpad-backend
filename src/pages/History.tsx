import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Grid2x2, List, Trash2, Search, Heart, Hammer, ChevronRight, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { loadIdeas, toggleFavorite, deleteIdea, deleteAllIdeas, type StoredIdea } from "@/lib/ideaContent";
import { getCommittedId } from "@/lib/commit";
import { AppShell } from "@/components/AppShell";
import { GradientText, useEntranceStagger, usePressBounce } from "@/components/Brand";
import { BRAND, GRADIENTS } from "@/lib/theme";

type SortMode = "newest" | "oldest" | "favorites";

// Web port of HistoryView.swift: header with saved-idea count + grid/list
// toggle + delete-all, sort pills (Newest/Oldest/Favorites), search bar, and
// either a list (title + date + BUILDING badge + favorite heart + chevron)
// or a 2-column grid of cards.
export default function History() {
  const { user, dek } = useAuth();
  const navigate = useNavigate();
  const [ideas, setIdeas] = useState<StoredIdea[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("newest");
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const committedId = getCommittedId();

  const mainRef = useRef<HTMLElement>(null);
  const viewToggleBounce = usePressBounce<HTMLButtonElement>();
  useEntranceStagger(mainRef, ".hist-header-reveal", []);

  const reload = () => {
    if (!user || !dek) return;
    loadIdeas(user.id, dek).then(setIdeas).catch((err) => setError(err instanceof Error ? err.message : "Couldn't load your ideas."));
  };

  useEffect(reload, [user, dek]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ideas are fetched once on mount, not pushed live — so if this tab was
  // already open before an idea was generated/edited on another device (or
  // the iOS app), it would otherwise keep showing stale data indefinitely.
  // Re-pull whenever the tab regains focus or comes back from the
  // background, same idea as pull-to-refresh.
  useEffect(() => {
    const onFocus = () => reload();
    const onVisible = () => { if (document.visibilityState === "visible") reload(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, dek]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = (ideas ?? [])
    .filter((i) => (sort === "favorites" ? i.isFavorite : true))
    .filter((i) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return i.title.toLowerCase().includes(q) || i.tagline.toLowerCase().includes(q) || i.ideaDescription.toLowerCase().includes(q);
    })
    .sort((a, b) => {
      const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return sort === "oldest" ? da - db : db - da;
    });

  useEntranceStagger(mainRef, ".hist-item-reveal", [filtered.length, showGrid, sort, search]);

  const onFav = async (idea: StoredIdea) => {
    await toggleFavorite(idea.id, !idea.isFavorite);
    reload();
  };
  const onDelete = async (idea: StoredIdea) => {
    await deleteIdea(idea.id);
    reload();
  };
  const onDeleteAll = async () => {
    if (!user) return;
    await deleteAllIdeas(user.id);
    setConfirmDeleteAll(false);
    reload();
  };

  return (
    <AppShell activeTab="history">
      <main ref={mainRef} className="container relative z-10 max-w-2xl pt-6">
        <div className="hist-header-reveal mb-3 flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              <img src="/assets/romiia-logo.png" alt="" className="h-[16px] w-[16px] rounded-[5px] object-cover" style={{ border: "1px solid rgba(255,255,255,0.14)" }} />
              <span className="text-[12px] font-bold tracking-wide" style={{ backgroundImage: "linear-gradient(90deg, #A585A0, #A79BD0)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
                Romiia
              </span>
            </div>
            <h1 className="text-[30px] font-semibold leading-tight tracking-tight">
              <GradientText gradient={GRADIENTS.titleAlt}>History</GradientText>
            </h1>
            <p className="text-[13px] font-medium text-white/50">
              {filtered.length} saved {filtered.length === 1 ? "idea" : "ideas"}
            </p>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              ref={viewToggleBounce.ref}
              onClick={() => { viewToggleBounce.onTap(); setShowGrid((s) => !s); }}
              className="flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white/[0.08] text-white/85"
              style={{ border: "1px solid rgba(255,255,255,0.10)" }}
            >
              {showGrid ? <List size={15} /> : <Grid2x2 size={15} />}
            </button>
            {filtered.length > 0 && (
              <button onClick={() => setConfirmDeleteAll(true)} className="flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white/[0.08] text-white/55" style={{ border: "1px solid rgba(255,255,255,0.10)" }}>
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>

        <div className="hist-header-reveal my-3 flex gap-2 rounded-full p-1" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
          {(["newest", "oldest", "favorites"] as SortMode[]).map((m) => (
            <button
              key={m}
              onClick={() => setSort(m)}
              className="flex-1 rounded-full px-4 py-2.5 text-[13.5px] font-semibold capitalize transition-colors"
              style={
                sort === m
                  ? { background: GRADIENTS.titleAlt, color: "#fff", boxShadow: "0 6px 16px rgba(126,112,180,0.35)" }
                  : { color: "rgba(255,255,255,0.55)" }
              }
            >
              {m}
            </button>
          ))}
        </div>

        <div className="hist-header-reveal mb-4 flex items-center gap-2.5 rounded-2xl px-4 py-3.5" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)" }}>
          <Search size={16} className="text-white/50" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ideas…"
            className="flex-1 bg-transparent text-[14px] text-white placeholder:text-white/40 focus:outline-none"
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {!ideas && !error && <p className="text-sm text-white/50">Loading…</p>}

        {ideas && filtered.length === 0 && (
          <p className="py-16 text-center text-sm text-white/45">No ideas yet.</p>
        )}

        {!showGrid && filtered.length > 0 && (
          <div className="flex flex-col gap-2.5 pb-6">
            {filtered.map((idea) => (
              <div className="hist-item-reveal" key={idea.id}>
                <HistoryRow idea={idea} isBuilding={committedId === idea.id} onOpen={() => navigate(`/app/idea/${idea.id}`)} onFav={() => onFav(idea)} onDelete={() => onDelete(idea)} />
              </div>
            ))}
          </div>
        )}

        {showGrid && filtered.length > 0 && (
          <div className="grid grid-cols-2 gap-3.5 pb-6">
            {filtered.map((idea) => (
              <div className="hist-item-reveal" key={idea.id}>
                <HistoryGridCard idea={idea} isBuilding={committedId === idea.id} onOpen={() => navigate(`/app/idea/${idea.id}`)} />
              </div>
            ))}
          </div>
        )}
      </main>

      <AnimatePresence>
        {confirmDeleteAll && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-6"
            style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setConfirmDeleteAll(false)}
          >
            <motion.div
              className="relative w-full max-w-sm overflow-hidden rounded-[28px] p-6 text-center"
              style={{ background: "rgba(255,255,255,0.06)", backdropFilter: "blur(24px)", border: "1px solid rgba(255,255,255,0.14)", boxShadow: "0 30px 80px rgba(0,0,0,0.55)" }}
              initial={{ opacity: 0, y: 24, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.96 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="pointer-events-none absolute -top-20 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full opacity-25"
                style={{ background: "#FF6B6B", filter: "blur(60px)" }}
              />
              <div className="relative mx-auto mb-3 flex h-[60px] w-[60px] items-center justify-center rounded-full bg-[#FF6B6B]/15">
                <Trash2 size={23} style={{ color: "#FF6B6B" }} />
              </div>
              <h2 className="relative mb-1.5 text-[20px] font-semibold text-white">Delete all ideas?</h2>
              <p className="relative mb-5 text-[13.5px] font-medium text-white/60">
                This permanently removes all {ideas?.length ?? 0} saved ideas. This can't be undone.
              </p>
              <div className="relative flex flex-col gap-2.5">
                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={onDeleteAll}
                  className="h-[48px] rounded-full text-[15px] font-semibold text-white"
                  style={{ background: "#FF6B6B" }}
                >
                  Delete all
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setConfirmDeleteAll(false)}
                  className="h-[48px] rounded-full bg-white/10 text-[15px] font-semibold text-white"
                >
                  Cancel
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}

function HistoryRow({
  idea, isBuilding, onOpen, onFav, onDelete,
}: {
  idea: StoredIdea; isBuilding: boolean; onOpen: () => void; onFav: () => void; onDelete: () => void;
}) {
  return (
    <div
      onClick={onOpen}
      className="flex cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-3.5 transition-colors hover:bg-white/[0.06]"
      style={{ background: "rgba(255,255,255,0.045)", border: isBuilding ? `1px solid ${BRAND.lavender}55` : "1px solid rgba(255,255,255,0.07)" }}
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] text-white" style={{ background: "linear-gradient(135deg, #A79BD0, #A585A0)" }}>
        <Hammer size={15} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[16px] font-semibold text-white">{idea.title}</p>
        <p className="text-[12.5px] text-white/45">{idea.createdAt ? new Date(idea.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : ""}</p>
      </div>
      {isBuilding && (
        <span className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold tracking-wide text-white" style={{ background: GRADIENTS.primaryButton }}>
          <Hammer size={9} /> BUILDING
        </span>
      )}
      <button onClick={(e) => { e.stopPropagation(); onFav(); }} className="shrink-0">
        <Heart size={15} fill={idea.isFavorite ? BRAND.mauve : "none"} color={idea.isFavorite ? BRAND.mauve : "rgba(255,255,255,0.3)"} />
      </button>
      <button onClick={(e) => { e.stopPropagation(); onDelete(); }} className="shrink-0 text-white/25 hover:text-white/60">
        <X size={15} />
      </button>
      <ChevronRight size={13} className="shrink-0 text-white/25" />
    </div>
  );
}

function HistoryGridCard({ idea, isBuilding, onOpen }: { idea: StoredIdea; isBuilding: boolean; onOpen: () => void }) {
  return (
    <div
      onClick={onOpen}
      className="relative flex h-[158px] cursor-pointer flex-col justify-between overflow-hidden rounded-[20px] p-3.5"
      style={{
        background: "rgba(255,255,255,0.05)",
        border: isBuilding ? `1.5px solid ${BRAND.mauve}99` : "1px solid rgba(255,255,255,0.07)",
      }}
    >
      {isBuilding && (
        <div className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full opacity-[0.22]" style={{ background: BRAND.mauve, filter: "blur(36px)" }} />
      )}
      <div className="relative flex items-start justify-between gap-1">
        <p className="line-clamp-3 text-[15.5px] font-semibold text-white">{idea.title}</p>
        {idea.isFavorite && <Heart size={13} fill={BRAND.mauve} color={BRAND.mauve} className="mt-0.5 shrink-0" />}
      </div>
      <div className="relative flex flex-col gap-1.5">
        {isBuilding && (
          <span className="flex w-fit items-center gap-1 rounded-full px-2 py-1 text-[9.5px] font-bold tracking-wide text-white" style={{ background: GRADIENTS.primaryButton }}>
            <Hammer size={8} /> BUILDING
          </span>
        )}
        <p className="text-[11.5px] text-white/45">{idea.createdAt ? new Date(idea.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : ""}</p>
      </div>
    </div>
  );
}
