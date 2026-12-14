import { mkdir, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { settled } from '../lib/errors.shared.ts'
import { pace } from '../lib/timers.shared.ts'
import type { Watch } from './extensions.ts'

export const watchProbeTimeoutMs = 30_000
const rewriteUntilTheNewWatchSettlesMs = 2_000
const probeFile = 'probe'

export async function watchStaysSilent(
  watch: Watch,
  directory: string,
  signal: AbortSignal,
  timeoutMs = watchProbeTimeoutMs,
) {
  if (signal.aborted) return false
  await mkdir(directory, { recursive: true })
  const heard = new AbortController()
  const onEvent = (path: string) => {
    if (basename(path) === probeFile) heard.abort()
  }
  const stop = AbortSignal.any([signal, heard.signal])
  const unwatch = watch((watcher) => {
    watcher.on('add', onEvent)
    watcher.on('change', onEvent)
    watcher.add(directory)
    return () => {
      watcher.off('add', onEvent)
      watcher.off('change', onEvent)
      watcher.unwatch(directory)
    }
  })
  try {
    for (
      let waited = 0;
      !stop.aborted && waited < timeoutMs;
      waited += rewriteUntilTheNewWatchSettlesMs
    ) {
      await writeFile(join(directory, probeFile), String(Date.now()))
      await settled(pace(rewriteUntilTheNewWatchSettlesMs, stop))
    }
  } finally {
    unwatch()
    await rm(directory, { recursive: true, force: true })
  }
  return !stop.aborted
}
