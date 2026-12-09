import React, { useState } from 'react'
import { Liver } from '../types/Liver.ts'
import { iconUrl } from '../utils/liver.ts'

type Props = {
  livers: Liver[]
  count?: number
}

/** 登録VTuberのアイコンを横に流す装飾 */
const IconMarquee: React.FC<Props> = ({ livers, count = 16 }) => {
  const [picked] = useState<Liver[]>(() => {
    const copy = [...livers]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy.slice(0, count)
  })

  if (picked.length === 0) return null

  // 2周分並べて -50% 移動でループさせる
  const loop = [...picked, ...picked]

  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {loop.map((liver, i) => (
          <img key={i} src={iconUrl(liver)} alt="" loading="lazy" />
        ))}
      </div>
    </div>
  )
}

export default IconMarquee
