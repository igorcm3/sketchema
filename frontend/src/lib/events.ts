type Listener = (id: string) => void;
const listeners = new Set<Listener>();

/** Tells the sync layer that a local project changed (saved, renamed or deleted). */
export function emitProjectChanged(id: string) {
  for (const l of listeners) l(id);
}

export function onProjectChanged(l: Listener): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}
