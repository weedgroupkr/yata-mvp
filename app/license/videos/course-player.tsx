'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpRight, RotateCw } from 'lucide-react'
import g from '../license.module.css'
import s from './videos.module.css'

type Player = {
  getCurrentTime?(): number
  getPlaybackRate?(): number
  setPlaybackRate?(rate: number): void
  loadVideoById?(videoId: string, startSeconds: number): void
  destroy(): void
}
type Events = {
  onReady(): void
  onStateChange(event: { data: number }): void
  onError(event: { target: Player, data: number }): void
  onAutoplayBlocked(): void
}
type YouTube = { Player: new (frame: HTMLIFrameElement, options: { events: Events }) => Player }
type YouTubeWindow = Window & { YT?: YouTube, onYouTubeIframeAPIReady?: () => void }

// Load the official API only after a course is chosen. The iframe and direct
// link also work independently if the script is unavailable.
let pending: Promise<YouTube> | undefined
function youtube() {
  const host = window as YouTubeWindow
  if (host.YT?.Player) return Promise.resolve(host.YT)
  if (pending) return pending
  pending = new Promise<YouTube>((resolve, reject) => {
    const script = document.createElement('script')
    const previous = host.onYouTubeIframeAPIReady
    const finish = () => {
      clearTimeout(timeout)
      script.onerror = null
      host.onYouTubeIframeAPIReady = previous
      if (host.YT?.Player) resolve(host.YT)
      else {
        script.remove()
        pending = undefined
        reject(new Error('YouTube API unavailable'))
      }
    }
    const timeout = setTimeout(finish, 15000)
    host.onYouTubeIframeAPIReady = () => { finish(); previous?.() }
    script.onerror = finish
    script.src = 'https://www.youtube.com/iframe_api'
    document.head.appendChild(script)
  })
  return pending
}

function position(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

function currentSecond(player?: Player) {
  const seconds = Math.floor(player?.getCurrentTime?.() ?? 0)
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 0
}

function visible(frame: HTMLIFrameElement) {
  if (document.visibilityState !== 'visible' || !navigator.onLine) return false
  const { left, right, top, bottom, width, height } = frame.getBoundingClientRect()
  const w = Math.max(0, Math.min(right, window.innerWidth) - Math.max(0, left))
  const h = Math.max(0, Math.min(bottom, window.innerHeight) - Math.max(0, top))
  return w * h > width * height / 2
}

type Status = 'loading' | 'ready' | 'blocked' | 'recovering' | 'failed' | 'ended' | 'slow'

export function CoursePlayer({ title, url }: { title: string, url: string }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const connected = useRef<Player | undefined>(undefined)
  const [load, setLoad] = useState({ attempt: 0, start: 0 })
  const [status, setStatus] = useState<Status>('loading')
  const [stopped, setStopped] = useState(0)
  const params = new URLSearchParams({
    autoplay: '1', playsinline: '1', rel: '0', enablejsapi: '1', origin: window.location.origin,
  })
  if (load.start) params.set('start', String(load.start))
  const videoId = new URL(url).searchParams.get('v')!
  const src = 'https://www.youtube-nocookie.com/embed/' + videoId + '?' + params

  useLayoutEffect(() => {
    const node = frame.current
    const panel = node?.parentElement
    if (!node || !panel || status === 'ready' || status === 'recovering') return
    const video = node.getBoundingClientRect()
    const bottom = window.innerHeight - 76
    // Keep recovery controls above the bottom bar without pulling someone
    // back to a course they scrolled away from.
    const middle = video.top + video.height / 2
    if (status !== 'loading' && (middle >= bottom || middle < 64)) return
    const rect = panel.getBoundingClientRect()
    if (rect.bottom > bottom || rect.top < 64) {
      panel.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }, [load, status])

  useEffect(() => {
    const node = frame.current
    if (!node) return
    let active = true
    let playing = false
    let attempted = false
    let checkpoint = load.start
    let speed = 1
    let restoring = false
    let sample: number | undefined
    let recovery: number | undefined
    function stopTracking() {
      playing = false
      window.clearInterval(sample)
    }
    function cancelRecovery() {
      restoring = false
      window.clearTimeout(recovery)
      recovery = undefined
    }
    // The player can reset its clock to zero before reporting an HTML5 error.
    function track() {
      const player = connected.current
      checkpoint = currentSecond(player) || checkpoint
      speed = player?.getPlaybackRate?.() || speed
    }
    const timeout = setTimeout(() => {
      if (active) setStatus(last => last === 'loading' ? 'slow' : last)
    }, 15000)
    youtube().then(api => {
      if (!active) return
      connected.current = new api.Player(node, { events: {
        onReady() {
          if (active) setStatus(last => last === 'loading' || last === 'slow' ? 'ready' : last)
        },
        onError({ target, data }) {
          if (!active) return
          const at = currentSecond(target) || checkpoint
          const reload = target.loadVideoById?.bind(target)
          const retry = data === 5 && playing && at > 0 && !attempted && visible(node)
          stopTracking()
          cancelRecovery()
          checkpoint = at
          setStopped(at)
          if (!retry || !reload) {
            setStatus('failed')
            return
          }
          // One attempt per user launch. Wait for YouTube's reset event before
          // reloading the same video in place so the audio controls are kept.
          attempted = true
          setStatus('recovering')
          recovery = window.setTimeout(() => {
            if (!active) return
            if (!visible(node)) { cancelRecovery(); setStatus('failed'); return }
            restoring = true
            recovery = window.setTimeout(() => {
              cancelRecovery()
              if (active) setStatus('failed')
            }, 12000)
            try {
              reload(videoId, at)
            } catch {
              cancelRecovery()
              setStatus('failed')
            }
          }, 600)
        },
        onAutoplayBlocked() {
          if (!active) return
          stopTracking()
          cancelRecovery()
          setStatus('blocked')
        },
        onStateChange({ data }) {
          if (!active) return
          if (data === 1) {
            if (restoring && speed !== 1) connected.current?.setPlaybackRate?.(speed)
            cancelRecovery()
            stopTracking()
            playing = true
            track()
            sample = window.setInterval(track, 1000)
            setStatus('ready')
            setStopped(0)
          } else if (data === 2) {
            if (playing) track()
            stopTracking()
            if (recovery !== undefined && !restoring) {
              cancelRecovery()
              setStatus(last => last === 'recovering' ? 'failed' : last)
            }
          } else if (data === 0) {
            stopTracking()
            cancelRecovery()
            checkpoint = 0
            attempted = false
            setStatus('ended')
            setStopped(0)
          }
        },
      } })
    }).catch(() => { if (active) setStatus('slow') })
    return () => {
      active = false
      stopTracking()
      cancelRecovery()
      clearTimeout(timeout)
      connected.current?.destroy()
      connected.current = undefined
    }
  }, [load, videoId])

  const resume = status === 'slow' || status === 'blocked' ? stopped || load.start : stopped
  const external = resume ? url + '&t=' + resume + 's' : url
  function retry() {
    const start = status === 'ended' ? 0 : resume || currentSecond(connected.current) || load.start
    setStatus('loading')
    setStopped(0)
    setLoad({ attempt: load.attempt + 1, start })
  }

  return <div className={s.coursePlayer}>
    <h2 aria-live="polite">{title}</h2>
    <iframe key={load.attempt} ref={frame} title={title} className={s.player} src={src}
      referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/>
    <div role="status" data-error={status === 'failed'}>
      {status === 'recovering' && position(resume) + '부터 자동으로 한 번 더 재생을 시도합니다.'}
      {status === 'failed' && (resume
        ? position(resume) + '에서 영상이 멈췄습니다. 다시 멈추면 다른 브라우저나 YouTube 앱에서 열어 보세요.'
        : '영상을 재생할 수 없습니다. 다시 시도하거나 YouTube에서 열어 보세요.')}
      {status === 'blocked' && '자동 재생이 차단됐습니다. 영상 안의 재생 버튼을 눌러 주세요.'}
      {status === 'slow' && '영상이 열리지 않으면 다시 불러오거나 YouTube에서 열어 보세요.'}
      {status === 'ended' && '영상이 끝났습니다. 위에서 다른 코스를 선택할 수 있어요.'}
    </div>
    <div className={s.row}>
      <button type="button" onClick={retry}>
        <RotateCw size={16} aria-hidden="true"/>
        {resume ? position(resume) + '부터 다시 시도' : status === 'ended' ? '처음부터 다시 보기' : '다시 불러오기'}
      </button>
      <a href={external} target="_blank" rel="noopener" className={g.inline}>
        {resume ? 'YouTube에서 이어 보기' : 'YouTube에서 열기'}<ArrowUpRight size={16} aria-label="새 창"/>
      </a>
    </div>
  </div>
}
