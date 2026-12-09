import React from 'react'
import { LazyLoadImage } from 'react-lazy-load-image-component'
import { Liver } from '../types/Liver.ts'
import { iconUrl, platformOf } from '../utils/liver.ts'

type Props = {
  vtuber: Liver
  /** 1 始まりの順位。省略時は順位を表示しない */
  rank?: number
  /** 大きく目立たせる表示（1位・ランダム結果用） */
  featured?: boolean
  /** featured 時に順位の代わりに出すラベル */
  label?: string
  /** 表示アニメーションの遅延（ms） */
  delay?: number
}

const VTCard: React.FC<Props> = ({ vtuber, rank, featured = false, label, delay = 0 }) => {
  const pf = platformOf(vtuber.yt)

  // ロングタップで似ている人を探す機能をつけたい
  return (
    <a
      href={vtuber.yt}
      target="_blank"
      rel="noopener"
      className={`vt-card${featured ? ' is-top' : ''}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {featured && (label || rank) && (
        <span className="vt-rank">{label ?? `No.${rank}`}</span>
      )}
      {!featured && rank !== undefined && <span className="vt-rank">{rank}</span>}

      <div className="vt-avatar">
        <LazyLoadImage src={iconUrl(vtuber)} alt="" width="100%" height="100%" />
      </div>

      <div className="vt-body">
        <span className="vt-name">{vtuber.name}</span>
        <span className="vt-meta">
          <span className={`pf pf-${pf.key}`}>{pf.label}</span>
        </span>
      </div>

      <svg className="vt-go" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </a>
  )
}

export default VTCard
