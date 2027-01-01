import { expect, test } from 'vitest'

import { runUploadQueue } from './upload-queue'

const MB = 1024 * 1024

// Starts a queue whose uploads finish only when the test says so
function startQueue(sizes: number[]) {
  const started: string[] = []
  const finish = new Map<string, () => void>()
  const controller = new AbortController()
  const items = sizes.map((size, index) => ({
    name: `file-${index}`,
    file: { size },
  }))
  const done = runUploadQueue(
    items,
    (item) =>
      new Promise<void>((resolve) => {
        started.push(item.name)
        finish.set(item.name, resolve)
      }),
    controller.signal,
  )
  // Finishes one upload and lets the queue react to it
  async function complete(name: string) {
    finish.get(name)?.()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  return { started, complete, controller, done }
}

test('runs three small uploads together and starts the next as one finishes', async () => {
  const queue = startQueue([MB, MB, MB, MB, MB])
  expect(queue.started).toEqual(['file-0', 'file-1', 'file-2'])
  await queue.complete('file-1')
  expect(queue.started).toEqual(['file-0', 'file-1', 'file-2', 'file-3'])
  for (const name of ['file-0', 'file-2', 'file-3', 'file-4']) {
    await queue.complete(name)
  }
  await queue.done
  expect(queue.started).toHaveLength(5)
})

test('gives a large upload the whole connection', async () => {
  const queue = startQueue([MB, 25 * MB, MB])
  expect(queue.started).toEqual(['file-0'])
  await queue.complete('file-0')
  expect(queue.started).toEqual(['file-0', 'file-1'])
  await queue.complete('file-1')
  expect(queue.started).toEqual(['file-0', 'file-1', 'file-2'])
  await queue.complete('file-2')
  await queue.done
})

test('starts nothing new after the page cancels the batch', async () => {
  const queue = startQueue([MB, MB, MB, MB])
  queue.controller.abort()
  for (const name of ['file-0', 'file-1', 'file-2']) {
    await queue.complete(name)
  }
  await queue.done
  expect(queue.started).toEqual(['file-0', 'file-1', 'file-2'])
})
