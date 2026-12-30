"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { AvatarGlyph } from "@/components/ai/ai-avatar";
import { unlocksAt } from "@/lib/avatars";

export function LevelUp({ show, level, name, avatar, onDone }: { show: boolean; level: number; name: string; avatar: string; onDone: () => void }) {
  useEffect(() => { if (show) { const t = setTimeout(onDone, 4500); return () => clearTimeout(t); } }, [show, onDone]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div role="status" aria-live="polite" onClick={onDone} className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 backdrop-blur-sm"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="space-y-4 text-center" initial={{ scale: 0.8, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
            <motion.div className="mx-auto flex size-24 items-center justify-center rounded-full bg-primary/12 text-5xl ring-1 ring-primary/30"
              animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.12, 1] }} transition={{ duration: 0.9 }}>
              <AvatarGlyph avatar={avatar} />
            </motion.div>
            <p className="text-sm text-muted-foreground">Level up</p>
            <p className="text-3xl font-medium tracking-tight">Level {level} · {name}</p>
            {unlocksAt(level).length > 0 && (
              <p className="text-sm text-primary">🎁 Unlocked {unlocksAt(level).map((u) => u.label).join(", ")}</p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
