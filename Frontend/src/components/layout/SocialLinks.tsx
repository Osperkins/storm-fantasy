// Ссылки на Twitch и Telegram — используются в Sidebar, Topbar и AuthPage.

interface Props {
  /** 'row' — горизонтально (Topbar/AuthPage), 'col' — вертикально (Sidebar) */
  direction?: 'row' | 'col'
  size?: 'sm' | 'md'
}

const LINKS = [
  {
    label:   'Storm_Q',
    href:    'https://www.twitch.tv/Storm_Q',
    title:   'Twitch · Storm_Q',
    color:   'text-purple-400 hover:text-purple-300',
    bg:      'hover:bg-purple-500/10',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-[14px] h-[14px] flex-shrink-0">
        <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z"/>
      </svg>
    ),
  },
  {
    label:   'Osperyll',
    href:    'https://t.me/dota2nerd',
    title:   'Telegram · Osperyll',
    color:   'text-sky-400 hover:text-sky-300',
    bg:      'hover:bg-sky-500/10',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-[14px] h-[14px] flex-shrink-0">
        <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
      </svg>
    ),
  },
  {
    label:   'Liquipedia',
    href:    'https://liquipedia.net/dota2/STORM_CUP/2',
    title:   'Liquipedia · STORM CUP Season 2',
    color:   'text-orange-300 hover:text-orange-200',
    bg:      'hover:bg-orange-500/10',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-[14px] h-[14px] flex-shrink-0">
        <circle cx="12" cy="12" r="10"/>
        <line x1="2" y1="12" x2="22" y2="12"/>
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
      </svg>
    ),
  },
]

export default function SocialLinks({ direction = 'row', size = 'sm' }: Props) {
  const gap       = direction === 'row' ? 'flex-row gap-1' : 'flex-col gap-1'
  const padding   = size === 'sm' ? 'px-2 py-1.5' : 'px-3 py-2'
  const textSize  = size === 'sm' ? 'text-xs' : 'text-sm'

  return (
    <div className={`flex ${gap}`}>
      {LINKS.map(({ label, href, title, color, bg, icon }) => (
        <a
          key={href}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          title={title}
          className={`flex items-center gap-1.5 rounded-xl ${padding} ${color} ${bg} transition-all font-medium ${textSize}`}
        >
          {icon}
          <span>{label}</span>
        </a>
      ))}
    </div>
  )
}
