import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { remember } from "@/lib/discovery";

export function useRecent(scope: string | undefined, id?: number) {
  const [state, set] = useState<{ scope: string; ids: number[] }>();
  useEffect(() => {
    if (!scope) return;
    const frame = requestAnimationFrame(() => {
      let ids: number[] = [];
      try {
        const stored = JSON.parse(localStorage.getItem(scope) || "[]");
        if (Array.isArray(stored))
          ids = stored.filter(Number.isSafeInteger).slice(0, 12);
      } catch {}
      if (id !== undefined) {
        ids = remember(ids, id);
        try {
          localStorage.setItem(scope, JSON.stringify(ids));
        } catch {}
      }
      set({ scope, ids });
    });
    return () => cancelAnimationFrame(frame);
  }, [scope, id]);
  return {
    ids: state && state.scope === scope ? state.ids : [],
    clear: () => {
      if (!scope) return;
      try {
        localStorage.removeItem(scope);
      } catch {}
      set({ scope, ids: [] });
    },
  };
}

export function useSaved(userId?: string) {
  const [snapshot, set] = useState<{ userId: string; ids: number[] }>();
  const [failure, warn] = useState("");
  const [attempt, retry] = useState(0);
  const current = useRef(0);
  const pending = useRef(new Set<number>());
  const reconcile = useRef<() => void>(() => {});
  const ready = !!userId && snapshot?.userId === userId;
  const ids = ready ? snapshot.ids : [];
  useEffect(() => {
    const writes = new Set<number>();
    pending.current = writes;
    let active = true;
    let sequence = 0;
    let queued = false;
    async function refresh() {
      if (!active || !userId || document.hidden) return;
      if (writes.size) {
        queued = true;
        return;
      }
      queued = false;
      const request = ++sequence;
      const version = ++current.current;
      try {
        const { data, error } = await createClient()
          .from("saved_stays")
          .select("listing_id")
          .eq("user_id", userId)
          .order("saved_at", { ascending: false });
        if (error) throw error;
        if (active && request === sequence && current.current === version) {
          set({ userId, ids: data.map((row) => row.listing_id) });
          warn("");
        }
      } catch {
        if (active && request === sequence && version === current.current)
          warn("Couldn’t sync saved stays.");
      }
    }
    if (!userId) return;
    reconcile.current = () => {
      if (queued && !writes.size) void refresh();
    };
    const client = createClient();
    const channel = client.channel("saved:" + userId, {
      config: { private: true },
    });
    channel.on("broadcast", { event: "changed" }, refresh)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void refresh();
      });
    void refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      void client.removeChannel(channel);
      window.removeEventListener("online", refresh);
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [userId, attempt]);

  async function change(list: number[], add: boolean) {
    const writes = pending.current;
    if (!userId || !ready || !list.length || list.some((id) => writes.has(id)))
      return false;
    current.current++;
    list.forEach((id) => writes.add(id));
    function update(on: boolean) {
      set((prev) =>
        prev && prev.userId === userId
          ? {
              userId,
              ids: on
                ? [...new Set([...list, ...prev.ids])]
                : prev.ids.filter((n) => !list.includes(n)),
            }
          : prev,
      );
    }
    update(add);
    try {
      const table = createClient().from("saved_stays");
      const { error } = add
        ? await table.upsert(
            list.map((listing_id) => ({ user_id: userId, listing_id })),
            { ignoreDuplicates: true, onConflict: "user_id,listing_id" },
          )
        : await table.delete().eq("user_id", userId).in("listing_id", list);
      if (error) throw error;
      return writes === pending.current;
    } catch {
      if (writes === pending.current) {
        update(!add);
        warn("Couldn’t update saved stays. Check your connection.");
      }
      return false;
    } finally {
      list.forEach((id) => writes.delete(id));
      if (writes === pending.current) reconcile.current();
    }
  }
  return {
    ids,
    ready,
    change,
    failure: userId ? failure : "",
    retry: () => retry((n) => n + 1),
  };
}
