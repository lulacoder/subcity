// Convex ends any single upload after two minutes, and uploads running together
// share the connection. Small files gain the most from running together, so
// larger ones go alone and get the whole connection.
const MAX_ACTIVE_UPLOADS = 3
const MAX_ACTIVE_BYTES = 8 * 1024 * 1024

// Runs a task for each item in order, several at a time while they are small
export async function runUploadQueue<TItem extends { file: { size: number } }>(
  items: TItem[],
  task: (item: TItem) => Promise<void>,
  signal: AbortSignal,
) {
  const active = new Set<Promise<void>>()
  let activeBytes = 0
  for (const item of items) {
    const { size } = item.file
    while (
      active.size >= MAX_ACTIVE_UPLOADS ||
      (active.size > 0 && activeBytes + size > MAX_ACTIVE_BYTES)
    ) {
      await Promise.race(active)
    }
    if (signal.aborted) break
    activeBytes += size
    const running: Promise<void> = task(item).finally(() => {
      activeBytes -= size
      active.delete(running)
    })
    active.add(running)
  }
  await Promise.all(active)
}
