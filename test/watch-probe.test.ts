import { EventEmitter } from 'node:events'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { isWatchFailure, silentWatchFailure } from '../lib/watch.ts'
import { watchStaysSilent } from '../server/watch-probe.ts'
import { removeTemp, temp, until } from './helpers.ts'

// A wedged macOS fseventsd kept every watch open and silent, with no error: live reload stopped without a word.
it('tells @ultimate when a test write raises no file-change event', async () => {
  const home = await temp('ultimate-watch-probe-')
  const silent = Object.assign(new EventEmitter(), { add: () => {}, unwatch: () => {} })
  const watch = (attach: (watcher: never) => () => void) => attach(silent as never)
  vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval'] })
  try {
    let result: boolean | undefined
    const probe = watchStaysSilent(watch, join(home, 'probe'), new AbortController().signal).then(
      (silentWatch) => {
        result = silentWatch
      },
    )
    await until(
      () => result !== undefined,
      30000,
      () => vi.advanceTimersByTimeAsync(1000),
    )
    await probe
    expect(result).toBe(true)
    expect(existsSync(join(home, 'probe'))).toBe(false)
    expect(isWatchFailure(silentWatchFailure(home))).toBe(true)
  } finally {
    vi.useRealTimers()
    await removeTemp(home)
  }
})
