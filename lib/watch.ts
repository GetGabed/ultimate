import type { FSWatcher } from 'node:fs'

const fixes: Record<string, string> = {
  ENOSPC:
    "The system's inotify watch limit is reached: raise it with `sudo sysctl fs.inotify.max_user_watches=524288` (persist it in /etc/sysctl.d/)",
  EMFILE:
    'Too many open files: raise the open-file limit (`ulimit -n`; `fs.inotify.max_user_instances` when inotify instances ran out) or stop processes that hold many files open',
}

export function watchFailure(directory: string, error: Error) {
  const fix =
    fixes[(error as NodeJS.ErrnoException).code ?? ''] ??
    'Check that the folder exists and this user can read it'
  return `Cannot watch ${directory}: ${error.message}. Live reload of it is off until Ultimate restarts. ${fix}, then restart Ultimate.`
}

export function silentWatchFailure(directory: string) {
  const fix =
    process.platform === 'darwin'
      ? "macOS's file-change service is stuck: restart it with `sudo killall fseventsd`"
      : 'Check that this machine delivers file-change events (inotify) to this user'
  return `Cannot watch ${directory}: a test write there raised no file-change event. Live reload is off until Ultimate restarts. ${fix}, then restart Ultimate.`
}

export function closeOnWatchError(
  watcher: FSWatcher,
  directory: string,
  report: (message: string) => void,
) {
  watcher.on('error', (error) => {
    report(watchFailure(directory, error))
    watcher.close()
  })
  return watcher
}

export const isWatchFailure = (message: string) => message.startsWith('Cannot watch ')
