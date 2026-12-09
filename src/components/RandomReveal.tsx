import React, { useEffect, useState } from 'react'
import { Liver } from '../types/Liver.ts'
import { iconUrl } from '../utils/liver.ts'
import VTCard from './VTCard.tsx'

type Props = {
  /** 抽選に使う関数（結果は1回だけ確定させる） */
  pick: () => Liver
  /** シャッフル演出で流す候補 */
  pool: Liver[]
}

/** ルーレットで流す人数 */
const REEL_SIZE = 12
/** 画像の先読みを待つ上限（ms） */
const PRELOAD_TIMEOUT = 2500

function preload(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve()
    img.onerror = () => resolve()
    img.src = src
  })
}

/** ルーレット風に何人か流してから結果を表示する */
const RandomReveal: React.FC<Props> = ({ pick, pool }) => {
  const [winner] = useState<Liver>(() => pick())
  // 当選者以外からルーレットに流す人を選んでおく
  const [reel] = useState<Liver[]>(() => {
    const others = pool.filter((liver) => liver !== winner)
    const picked: Liver[] = []
    while (picked.length < REEL_SIZE && others.length > 0) {
      picked.push(others.splice(Math.floor(Math.random() * others.length), 1)[0])
    }
    return picked
  })
  // 視差効果を減らす設定のときや候補がいないときは演出せずに結果を出す
  const [skip] = useState<boolean>(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || reel.length === 0
  )
  const [ready, setReady] = useState(false)
  const [index, setIndex] = useState(-1)
  const [finished, setFinished] = useState(false)
  const done = skip || finished

  // アイコンを先読みしてから回し始める（読み込み前に回すと画像が切り替わらないため）
  useEffect(() => {
    if (skip) return
    let cancelled = false
    const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, PRELOAD_TIMEOUT))
    const all = Promise.all([...reel, winner].map((liver) => preload(iconUrl(liver))))
    Promise.race([all, timeout]).then(() => {
      if (!cancelled) setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [skip, reel, winner])

  useEffect(() => {
    if (!ready) return
    let delay = 60
    let step = 0
    let timer = 0
    const tick = () => {
      if (step >= reel.length) {
        setFinished(true)
        return
      }
      setIndex(step)
      step++
      delay *= 1.15
      timer = window.setTimeout(tick, delay)
    }
    tick()
    return () => window.clearTimeout(timer)
  }, [ready, reel])

  if (done) {
    return <VTCard vtuber={winner} featured label="RANDOM PICK" />
  }

  const current = index >= 0 ? reel[index] : null

  return (
    <div className="reveal" aria-live="polite">
      <div className={`reveal-slot${current ? '' : ' is-loading'}`}>
        {current ? <img src={iconUrl(current)} alt="" /> : <span className="reveal-q">?</span>}
      </div>
      <span className="reveal-name">{current ? current.name : 'シャッフル中…'}</span>
    </div>
  )
}

export default RandomReveal
