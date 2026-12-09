import { Liver } from '../types/Liver.ts'

export const iconBasePath = 'https://sonov.vtube.work/'

export function iconUrl(liver: Liver): string {
  return iconBasePath + liver.iconFile
}

export type Platform = {
  key: 'youtube' | 'twitch' | 'app' | 'other'
  label: string
}

/** チャンネルURLから配信プラットフォームの表示用情報を得る */
export function platformOf(url: string): Platform {
  if (url.includes('youtube.com')) return { key: 'youtube', label: 'YouTube' }
  if (url.includes('twitch.tv')) return { key: 'twitch', label: 'Twitch' }
  if (url.includes('iriam.app')) return { key: 'app', label: 'IRIAM' }
  if (url.includes('reality.app')) return { key: 'app', label: 'REALITY' }
  return { key: 'other', label: 'Channel' }
}
