import { useState } from 'react'
import type { ComponentType } from 'react'
import {
  Bot,
  BookOpen,
  Calculator,
  ChefHat,
  Code2,
  Crown,
  Drama,
  Dumbbell,
  FlaskConical,
  Languages,
  Music,
  Palette,
  Trophy,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { GoldCurves } from '@/components/ui/GoldCurves'

type Theme = {
  icon: ComponentType<{ className?: string }>
}

// Picked by keywords in the class name when no photo has been uploaded.
const THEMES: [RegExp, Theme][] = [
  [/robot|lego|engineer|stem/i, { icon: Bot }],
  [/code|coding|program|computer|game design/i, { icon: Code2 }],
  [/art|paint|draw|craft|clay|design/i, { icon: Palette }],
  [/chess|strategy|board game/i, { icon: Crown }],
  [/soccer|football|basket|sport|tennis|swim|athlet/i, { icon: Trophy }],
  [/yoga|dance|gym|fitness|martial|karate/i, { icon: Dumbbell }],
  [
    /spanish|french|english|language|mandarin|chinese|german/i,
    { icon: Languages },
  ],
  [/music|piano|guitar|choir|sing|band|violin/i, { icon: Music }],
  [/drama|theat|acting/i, { icon: Drama }],
  [/science|chem|lab|experiment/i, { icon: FlaskConical }],
  [/math|maths|abacus/i, { icon: Calculator }],
  [/cook|bak|chef/i, { icon: ChefHat }],
]

const FALLBACK: Theme = {
  icon: BookOpen,
}

export function classTheme(name: string): Theme {
  return THEMES.find(([re]) => re.test(name))?.[1] ?? FALLBACK
}

/**
 * Class cover: the uploaded photo (classes.image_url) when there is one,
 * otherwise a coloured cover with an icon that matches the subject.
 */
export function ClassImage({
  name,
  imageUrl,
  className,
  iconSize = 'md',
}: {
  name: string
  imageUrl?: string | null
  className?: string
  iconSize?: 'md' | 'lg'
}) {
  const [failed, setFailed] = useState(false)
  const theme = classTheme(name)
  const Icon = theme.icon

  if (imageUrl && !failed) {
    return (
      <div className={cn('relative overflow-hidden bg-slate-100', className)}>
        <img
          src={imageUrl}
          alt={name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent"
        />
      </div>
    )
  }

  // Elegant cover: deep green with gold ribbons and the subject icon
  // in a fine gold frame.
  const big = iconSize === 'lg'
  return (
    <div
      aria-hidden
      className={cn(
        'relative flex items-center justify-center overflow-hidden',
        className,
      )}
    >
      <GoldCurves variant="corner" />
      <span
        className={cn(
          'relative flex items-center justify-center rounded-full border border-accent-300/60 bg-brand-950/30 shadow-lift backdrop-blur-sm transition-transform duration-500 group-hover:scale-105',
          big ? 'h-28 w-28' : 'h-20 w-20',
        )}
      >
        <span className="absolute inset-1.5 rounded-full border border-accent-300/25" />
        <Icon
          className={cn('text-accent-300', big ? 'h-12 w-12' : 'h-9 w-9')}
        />
      </span>
    </div>
  )
}
