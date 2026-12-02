'use client'

/**
 * Nexa: an interactive portfolio "design canvas" hero.
 *
 * A headline you can click and retype, a character whose eyes follow the pointer, a tool rail
 * (select, marquee, zoom, brush, text, pen), a cursor-lit grid, and a one-tap accent colour that repaints it all.
 * Every word, link, image and number is a prop, so the component is only structure, motion and behaviour.
 *
 * Dependencies: `motion`, `lucide-react`, `cn` (@/lib/utils). Tailwind CSS v4 with the shadcn tokens.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from 'react'
import type {
  ChangeEvent,
  CSSProperties,
  FocusEvent,
  HTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  RefObject,
  SVGProps
} from 'react'
import {
  AnimatePresence,
  LazyMotion,
  animate,
  domMax,
  m,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform
} from 'motion/react'
import type { MotionValue } from 'motion/react'
import {
  ArrowRight,
  ArrowUpRight,
  Brush,
  Check,
  Menu,
  MousePointer2,
  Move,
  Navigation2,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  RotateCcw,
  SquareDashed,
  Type,
  X,
  ZoomIn
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { RandomLetterSwap } from '@/components/ui/random-letter-swap'
import { FluxClipMark } from '@/components/FluxClipLogo'
import { FlowButton } from '@/components/ui/flow-button'
import { applySiteTheme, loadSiteTheme } from '@/lib/theme'

/* -------------------------------------------------------------------------- */
/*                                    Types                                   */
/* -------------------------------------------------------------------------- */

export interface NexaNavLink {
  label: string
  href: string
  current?: boolean
}

export interface NexaAction {
  label: string
  href: string
}

export interface NexaBrand {
  mark: string
  name: string
  sup?: string
  href?: string
}

export type NexaStatIcon = 'folder' | 'calendar' | 'globe'

export interface NexaStat {
  id: string
  label: string
  value: string
  caption: string
  icon?: NexaStatIcon
}

export interface NexaTheme {
  id: string
  label: string
  accent: string
  ink: string
}

export interface NexaEye {
  id: string
  box: [number, number, number, number]
  rest: [number, number]
  iris: number
  outline: [number, number][]
}

export interface NexaCharacter {
  src: string
  width: number
  height: number
  accentMaskSrc?: string
  pupilSrc?: string
  eyes?: NexaEye[]
  alt?: string
}

export interface NexaGridOptions {
  cell?: number
  line?: number
  reach?: number
  glow?: number
  fade?: number
}

export interface NexaGazeOptions {
  x?: number
  y?: number
  distance?: number
  lag?: number
  settle?: number
  turn?: number
  blinkEvery?: [number, number]
  blinkLength?: number
}

export interface NexaBrushOptions {
  width?: number
  life?: number
  glow?: number
}

export interface NexaFigureOptions {
  height?: number
  widthCap?: number
  centre?: number
  cropped?: number
  clearance?: number
  tabletCap?: number
  tabletCentre?: number
  tabletClearance?: number
  stackedMin?: number
  stackedMax?: number
}

export interface NexaProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  brand?: NexaBrand
  navLinks?: NexaNavLink[]
  status?: NexaAction
  title?: string
  description?: string
  disciplines?: string[]
  craftLabel?: string
  craftInterval?: number
  primaryAction?: NexaAction
  secondaryAction?: NexaAction
  stats?: NexaStat[]
  canvasLabel?: string
  greeting?: string
  character?: NexaCharacter
  rightContent?: ReactNode
  themes?: NexaTheme[]
  defaultThemeId?: string
  titleMaxLength?: number
  titleMaxLines?: number
  maxZoom?: number
  grid?: NexaGridOptions
  gaze?: NexaGazeOptions
  brush?: NexaBrushOptions
  figure?: NexaFigureOptions
  displayFontFamily?: string
  bodyFontFamily?: string
  viewportHeight?: string
  keyboardShortcuts?: boolean
  reducedMotion?: boolean
}

/* -------------------------------------------------------------------------- */
/*                                  Defaults                                  */
/* -------------------------------------------------------------------------- */

const DEFAULT_THEMES: NexaTheme[] = [
  { id: 'amber', label: 'Amber', accent: '#e5a93c', ink: '#141415' },
  { id: 'lime', label: 'Lime', accent: '#c6f432', ink: '#0b0d05' },
  { id: 'violet', label: 'Violet', accent: '#a78bfa', ink: '#0f0a1f' },
  { id: 'sky', label: 'Sky', accent: '#5ccbff', ink: '#041219' },
  { id: 'coral', label: 'Coral', accent: '#ff7a59', ink: '#1c0804' }
]

const DEFAULT_GRID: Required<NexaGridOptions> = { cell: 80, line: 0.05, reach: 2.35, glow: 0.75, fade: 520 }

const DEFAULT_GAZE: Required<NexaGazeOptions> = {
  x: 14,
  y: 7,
  distance: 240,
  lag: 1.05,
  settle: 1.85,
  turn: 0.1,
  blinkEvery: [2800, 6200],
  blinkLength: 150
}

const DEFAULT_BRUSH: Required<NexaBrushOptions> = { width: 7, life: 1700, glow: 14 }

const DEFAULT_FIGURE: Required<NexaFigureOptions> = {
  height: 114,
  widthCap: 62,
  centre: 66,
  cropped: 20,
  clearance: 140,
  tabletCap: 70,
  tabletCentre: 63,
  tabletClearance: 44,
  stackedMin: 300,
  stackedMax: 520
}

const DEFAULT_DISPLAY_FONT = "'Archivo', var(--font-sans, ui-sans-serif), ui-sans-serif, system-ui, sans-serif"
const DEFAULT_BODY_FONT = "'Figtree', var(--font-sans, ui-sans-serif), ui-sans-serif, system-ui, sans-serif"

const HINT = { gap: 12, delay: 140, zone: [0.2, 0.82] as const }
const EASE = [0.16, 1, 0.3, 1] as const
const MAGNET = { type: 'spring', stiffness: 520, damping: 34, mass: 0.8 } as const

/* -------------------------------------------------------------------------- */
/*                                 Scoped CSS                                 */
/* -------------------------------------------------------------------------- */

const NEXA_CSS = `
@property --nx-accent {
  syntax: '<color>';
  inherits: true;
  initial-value: #c6f432;
}

@property --nx-accent-ink {
  syntax: '<color>';
  inherits: true;
  initial-value: #0b0d05;
}

[data-slot='nexa'] {
  --nx-nav: 64px;
  --nx-pad: 24px;
  --nx-rail: 0px;
  --nx-mark: 32px;
  --nx-rail-inset: 24px;
  --nx-accent-text: color-mix(in oklab, var(--nx-accent) 42%, var(--color-foreground));
  font-family: var(--nx-font-sans);
  transition:
    --nx-accent 600ms cubic-bezier(0.16, 1, 0.3, 1),
    --nx-accent-ink 600ms cubic-bezier(0.16, 1, 0.3, 1);
}

.dark [data-slot='nexa'],
[data-theme='dark'] [data-slot='nexa'] {
  --nx-accent-text: var(--nx-accent);
}

@media (min-width: 640px) {
  [data-slot='nexa'] {
    --nx-nav: 72px;
    --nx-pad: 32px;
    --nx-rail: 0px;
    --nx-mark: 36px;
    --nx-rail-inset: 32px;
  }
}

[data-slot='nexa'][data-nav='off'] {
  --nx-nav: 0px;
}

[data-slot='nexa'] .nx-display {
  font-family: var(--nx-font-display);
}

[data-slot='nexa'] .nx-accent-text {
  color: var(--nx-accent-text);
}

[data-slot='nexa'] .nx-nav {
  background-color: color-mix(in oklab, var(--color-background) 55%, transparent);
  border-bottom: 1px solid var(--color-border);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  transition: background-color 300ms ease;
}

[data-slot='nexa'] .nx-nav.is-solid {
  background-color: color-mix(in oklab, var(--color-background) 88%, transparent);
}

@media (max-width: 1023px) {
  [data-slot='nexa'] .nx-nav {
    background-color: color-mix(in oklab, var(--color-background) 82%, transparent);
    -webkit-backdrop-filter: blur(18px) saturate(140%);
    backdrop-filter: blur(18px) saturate(140%);
    box-shadow: 0 10px 30px -18px color-mix(in oklab, var(--color-foreground) 40%, transparent);
  }

  [data-slot='nexa'] .nx-nav.is-solid {
    background-color: color-mix(in oklab, var(--color-background) 94%, transparent);
  }
}

@keyframes nexa-pulse {
  from {
    transform: scale(1);
    opacity: 0.55;
  }

  to {
    transform: scale(2.6);
    opacity: 0;
  }
}

[data-slot='nexa'] .nx-pulse {
  animation: nexa-pulse 2.2s cubic-bezier(0.16, 1, 0.3, 1) infinite;
}

[data-slot='nexa'] .nx-hero {
  min-height: auto;
}

@media (min-width: 768px) {
  [data-slot='nexa'] .nx-hero {
    min-height: 520px;
  }
}

[data-slot='nexa'] .nx-canvas {
  container-type: inline-size;
}

@media (min-width: 768px) {
  [data-slot='nexa'] .nx-stage {
    container-type: size;
    overflow: clip;
  }
}

[data-slot='nexa'] .nx-tip {
  opacity: 0;
  margin-left: 6px;
  transition:
    opacity 150ms ease,
    margin-left 200ms cubic-bezier(0.16, 1, 0.3, 1);
}

[data-slot='nexa'] button:hover > .nx-tip,
[data-slot='nexa'] button:focus-visible > .nx-tip {
  opacity: 1;
  margin-left: 12px;
}

@media (hover: none) {
  [data-slot='nexa'] .nx-tip {
    display: none;
  }
}

@media (pointer: coarse) {
  [data-slot='nexa'] .nx-hit {
    min-width: 44px;
    min-height: 44px;
  }
}

[data-slot='nexa'] .nx-grid {
  background-image:
    linear-gradient(to right, color-mix(in oklab, var(--color-foreground) var(--nx-grid-line), transparent) 1px, transparent 1px),
    linear-gradient(to bottom, color-mix(in oklab, var(--color-foreground) var(--nx-grid-line), transparent) 1px, transparent 1px);
  background-size: var(--nx-cell) var(--nx-cell);
  -webkit-mask-image: linear-gradient(
    to right,
    transparent,
    transparent 20%,
    color-mix(in oklab, #000 30%, transparent) 45%,
    #000 65%
  );
  mask-image: linear-gradient(
    to right,
    transparent,
    transparent 20%,
    color-mix(in oklab, #000 30%, transparent) 45%,
    #000 65%
  );
}

[data-slot='nexa'] .nx-room {
  --nx-room-x: 50%;
  --nx-room-y: 78%;

  background:
    radial-gradient(
      34% 42% at var(--nx-room-x) var(--nx-room-y),
      color-mix(in oklab, var(--nx-accent) 13%, transparent),
      transparent 72%
    ),
    radial-gradient(
      55% 30% at var(--nx-room-x) 104%,
      color-mix(in oklab, var(--nx-accent) 12%, transparent),
      transparent 70%
    );
}

@media (min-width: 768px) {
  [data-slot='nexa'] .nx-room {
    --nx-room-x: var(--nx-fig-x, 66%);
    --nx-room-y: 55%;
  }
}

[data-slot='nexa'] .nx-content {
  padding: 28px var(--nx-pad) 24px;
}

@media (min-width: 768px) {
  [data-slot='nexa'] .nx-content {
    padding: 36px max(var(--nx-pad), 5cqw) 140px;
  }
}

[data-slot='nexa'] .nx-title-col {
  width: 100%;
}

@media (min-width: 768px) {
  [data-slot='nexa'] .nx-title-col {
    width: 42cqw;
  }
}

[data-slot='nexa'] .nx-title {
  --nx-title-size: clamp(2.6rem, 16.5cqw, 5.75rem);

  font-size: calc(var(--nx-title-size) * var(--nx-fit, 1));
  font-weight: 900;
  font-stretch: 125%;
  line-height: 0.92;
  letter-spacing: -0.012em;
  text-transform: uppercase;
  white-space: pre;
}

@media (min-width: 768px) {
  [data-slot='nexa'] .nx-title {
    --nx-title-size: clamp(3.25rem, 6.9cqw, 11rem);
  }
}

[data-slot='nexa'] .nx-title-input {
  width: calc(100% + 1em);
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: transparent;
  caret-color: var(--nx-accent);
  resize: none;
  overflow: hidden;
  outline: 0;
}

[data-slot='nexa'] .nx-title-input::selection {
  background: color-mix(in oklab, var(--nx-accent) 35%, transparent);
  color: transparent;
}

[data-slot='nexa'] .nx-figure {
  position: relative;
  margin-top: clamp(4px, 2cqw, 16px);
  height: clamp(var(--nx-fig-min), 98cqw, var(--nx-fig-max));
  overflow: hidden;
  pointer-events: none;
}

@media (max-width: 767px) {
  [data-slot='nexa'] .nx-figure {
    overflow-x: clip;
    overflow-y: visible;
  }
}

@media (max-width: 767px) and (hover: hover) and (pointer: fine) {
  [data-slot='nexa'] .nx-content {
    padding-bottom: 48px;
  }
}

[data-slot='nexa'] .nx-figure-inner {
  position: absolute;
  top: 12px;
  left: 50%;
  height: min(calc(100% / (1 - var(--nx-cropped))), 122cqw);
  translate: -50% 0;
}

@media (min-width: 768px) {
  [data-slot='nexa'] .nx-stage {
    --nx-cap: var(--nx-tab-cap);
    --nx-centre: var(--nx-tab-centre);
    --nx-clear: var(--nx-tab-clear);
    --nx-fig-size: min(calc(var(--nx-fig-h) * 1cqh), calc(var(--nx-cap) * 1cqw));
    --nx-copy-right: calc(max(var(--nx-pad), 6cqw) + min(max(34rem, 29.5cqw), 44cqw));
    --nx-fig-x: min(
      max(calc(var(--nx-centre) * 1cqw), calc(var(--nx-copy-right) + var(--nx-clear) + 0.245 * var(--nx-fig-size))),
      calc(100cqw - 12px - 0.331 * var(--nx-fig-size))
    );
  }

  [data-slot='nexa'] .nx-figure {
    position: absolute;
    inset: 0;
    height: auto;
    margin: 0;
    overflow: visible;
  }

  [data-slot='nexa'] .nx-figure-inner {
    top: auto;
    bottom: 0;
    left: var(--nx-fig-x);
    height: var(--nx-fig-size);
    translate: -50% calc(var(--nx-cropped) * 100%);
  }
}

@media (min-width: 1200px) {
  [data-slot='nexa'] .nx-stage {
    --nx-cap: var(--nx-fig-cap);
    --nx-centre: var(--nx-fig-centre);
    --nx-clear: var(--nx-fig-clear);
  }
}

[data-slot='nexa'] .nx-rim {
  background: linear-gradient(258deg, color-mix(in oklab, var(--nx-accent) 80%, transparent) 0%, transparent 34%);
  -webkit-mask: var(--nx-src) center / 100% 100% no-repeat;
  mask: var(--nx-src) center / 100% 100% no-repeat;
  mix-blend-mode: soft-light;
}

[data-slot='nexa'] .nx-char-accent {
  background: var(--nx-accent);
  -webkit-mask: var(--nx-mask) center / 100% 100% no-repeat;
  mask: var(--nx-mask) center / 100% 100% no-repeat;
  mix-blend-mode: color;
}

[data-slot='nexa'] .nx-eye-shade {
  background: linear-gradient(to bottom, rgb(84 36 18 / 0.5), rgb(84 36 18 / 0) 42%);
}

[data-slot='nexa'] .nx-eyelid {
  background: linear-gradient(to bottom, #e89163 0%, #d9794c 82%, #3b1a0c 100%);
}

[data-slot='nexa'] .nx-ants-base,
[data-slot='nexa'] .nx-ants {
  width: calc(100% - 1px);
  height: calc(100% - 1px);
  fill: none;
  stroke-width: 1;
}

[data-slot='nexa'] .nx-ants-base {
  stroke: rgb(0 0 0 / 0.85);
}

[data-slot='nexa'] .nx-ants {
  stroke: #fff;
  stroke-dasharray: 5 4;
}

@keyframes nexa-march {
  to {
    stroke-dashoffset: -9;
  }
}

[data-slot='nexa'] .nx-ants-march {
  animation: nexa-march 600ms linear infinite;
}

[data-slot='nexa'] .nx-brush-cursor {
  cursor:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20'%3E%3Ccircle cx='10' cy='10' r='6' fill='none' stroke='white' stroke-width='1.5'/%3E%3Ccircle cx='10' cy='10' r='6' fill='none' stroke='black' stroke-opacity='.5' stroke-width='.5'/%3E%3C/svg%3E")
      10 10,
    crosshair;
}

[data-slot='nexa'] .nx-pen-cursor {
  cursor:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M15.7 21.3a1 1 0 0 1-1.4 0l-1.6-1.6a1 1 0 0 1 0-1.4l5.6-5.6a1 1 0 0 1 1.4 0l1.6 1.6a1 1 0 0 1 0 1.4z' fill='black'/%3E%3Cpath d='m18 13-1.4-6.9a1 1 0 0 0-.7-.8L3.2 2a.5.5 0 0 0-.6.6l3.3 12.7a1 1 0 0 0 .8.7L13.6 17.4z' fill='black'/%3E%3Cpath d='M2.3 2.3 9.6 9.6'/%3E%3Ccircle cx='11' cy='11' r='2'/%3E%3C/svg%3E")
      2 2,
    crosshair;
}

[data-slot='nexa'][data-reduced='true'] {
  transition: none;
}

[data-slot='nexa'][data-reduced='true'] .nx-pulse,
[data-slot='nexa'][data-reduced='true'] .nx-ants-march {
  animation: none;
}
`

/* -------------------------------------------------------------------------- */
/*                               Hooks and helpers                            */
/* -------------------------------------------------------------------------- */

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef<T>(value)

  useIsoLayoutEffect(() => {
    ref.current = value
  })

  return ref
}

function useEvent<A extends unknown[], R>(callback: (...args: A) => R): (...args: A) => R {
  const latest = useLatest(callback)

  return useCallback((...args: A) => latest.current(...args), [latest])
}

function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query)

      mql.addEventListener('change', onChange)

      return () => mql.removeEventListener('change', onChange)
    },
    [query]
  )

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  )
}

const pct = (value: number, of: number) => `${(value / of) * 100}%`

interface PointerSample {
  x: number
  y: number
  t: number
}

type PointerListener = (sample: PointerSample) => void

const createPointerStore = () => {
  const listeners = new Set<PointerListener>()

  return {
    set: (sample: PointerSample) => {
      listeners.forEach(listener => listener(sample))
    },
    subscribe: (listener: PointerListener) => {
      listeners.add(listener)

      return () => {
        listeners.delete(listener)
      }
    }
  }
}

type PointerStore = ReturnType<typeof createPointerStore>

/* -------------------------------------------------------------------------- */
/*                                   Context                                  */
/* -------------------------------------------------------------------------- */

interface NexaContextValue {
  theme: NexaTheme
  themes: NexaTheme[]
  defaultThemeId: string
  setTheme: (id: string) => void
  reduce: boolean
  grid: Required<NexaGridOptions>
  gaze: Required<NexaGazeOptions>
  brush: Required<NexaBrushOptions>
}

const NexaContext = createContext<NexaContextValue | null>(null)

const useNexa = (): NexaContextValue => {
  const value = useContext(NexaContext)

  if (!value) throw new Error('Nexa parts must be rendered inside <Nexa>')

  return value
}

/* -------------------------------------------------------------------------- */
/*                                    Tools                                   */
/* -------------------------------------------------------------------------- */

interface Anchor {
  x: number
  y: number
  hx: number
  hy: number
}

interface PenPath {
  id: number
  anchors: Anchor[]
  closed: boolean
}

type ToolId = 'select' | 'move' | 'marquee' | 'crop' | 'brush' | 'text' | 'pen'

interface Tool {
  id: ToolId
  label: string
  key: string
  icon: LucideIcon
  hint: string
}

const TOOLS: Tool[] = [
  { id: 'select', label: 'Select', key: 'V', icon: MousePointer2, hint: 'Click the name to edit it' },
  { id: 'move', label: 'Move', key: 'H', icon: Move, hint: 'Move tool' },
  { id: 'marquee', label: 'Marquee', key: 'M', icon: SquareDashed, hint: 'Drag to select an area' },
  { id: 'crop', label: 'Zoom', key: 'Z', icon: ZoomIn, hint: 'Drag an area to zoom into it' },
  { id: 'brush', label: 'Brush', key: 'B', icon: Brush, hint: 'Paint. Strokes fade on their own' },
  { id: 'text', label: 'Text', key: 'T', icon: Type, hint: 'Click anywhere to add text' },
  { id: 'pen', label: 'Pen', key: 'P', icon: PenTool, hint: 'Click to place points, drag for curves, Enter to finish' }
]

const CAPTURING: ToolId[] = ['marquee', 'crop', 'brush', 'text', 'pen']

const segment = (from: Anchor, to: Anchor) =>
  ` C ${from.x + from.hx} ${from.y + from.hy} ${to.x - to.hx} ${to.y - to.hy} ${to.x} ${to.y}`

const toPath = (anchors: Anchor[], closed: boolean) => {
  if (!anchors.length) return ''

  let d = `M ${anchors[0].x} ${anchors[0].y}`

  for (let i = 1; i < anchors.length; i++) d += segment(anchors[i - 1], anchors[i])

  if (closed && anchors.length > 2) d += segment(anchors[anchors.length - 1], anchors[0]) + ' Z'

  return d
}

/* -------------------------------------------------------------------------- */
/*                               Inline SVG icons                             */
/* -------------------------------------------------------------------------- */

const FolderIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox='0 0 256 256' fill='currentColor' aria-hidden='true' {...props}>
    <path d='M216 72h-84.69L104 44.69A15.88 15.88 0 0 0 92.69 40H40a16 16 0 0 0-16 16v144.62A15.41 15.41 0 0 0 39.39 216h177.5A15.13 15.13 0 0 0 232 200.89V88a16 16 0 0 0-16-16M40 56h52.69l16 16H40Z' />
  </svg>
)

const CalendarIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox='0 0 256 256' fill='currentColor' aria-hidden='true' {...props}>
    <path d='M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M84 184a12 12 0 1 1 12-12a12 12 0 0 1-12 12m44 0a12 12 0 1 1 12-12a12 12 0 0 1-12 12m0-40a12 12 0 1 1 12-12a12 12 0 0 1-12 12m44 40a12 12 0 1 1 12-12a12 12 0 0 1-12 12m0-40a12 12 0 1 1 12-12a12 12 0 0 1-12 12m36-64H48V48h24v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24Z' />
  </svg>
)

const GlobeIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox='0 0 256 256' fill='currentColor' aria-hidden='true' {...props}>
    <path d='M128 24a104 104 0 1 0 104 104A104.12 104.12 0 0 0 128 24m78.36 64h-35.65a135.3 135.3 0 0 0-22.3-45.6A88.29 88.29 0 0 1 206.37 88Zm9.64 40a87.6 87.6 0 0 1-3.33 24h-38.51a157.4 157.4 0 0 0 0-48h38.51a87.6 87.6 0 0 1 3.33 24m-88-85a115.3 115.3 0 0 1 26 45h-52a115.1 115.1 0 0 1 26-45m-26 125h52a115.1 115.1 0 0 1-26 45a115.3 115.3 0 0 1-26-45m-3.9-16a140.8 140.8 0 0 1 0-48h59.88a140.8 140.8 0 0 1 0 48Zm50.35 61.6a135.3 135.3 0 0 0 22.3-45.6h35.66a88.29 88.29 0 0 1-58 45.6Z' />
  </svg>
)

const STAT_ICONS: Record<NexaStatIcon, (props: SVGProps<SVGSVGElement>) => ReactNode> = {
  folder: FolderIcon,
  calendar: CalendarIcon,
  globe: GlobeIcon
}

const MarchingAnts = ({ march }: { march: boolean }) => (
  <svg aria-hidden='true' className='absolute inset-0 size-full overflow-visible'>
    <rect x='0.5' y='0.5' width='100%' height='100%' className='nx-ants-base' />
    <rect x='0.5' y='0.5' width='100%' height='100%' className={cn('nx-ants', march && 'nx-ants-march')} />
  </svg>
)

const PenPathsSvg = ({ paths }: { paths: PenPath[] }) => (
  <svg aria-hidden='true' className='absolute inset-0 size-full overflow-visible'>
    {paths.map(path => (
      <path
        key={path.id}
        d={toPath(path.anchors, path.closed)}
        className={cn('stroke-(--nx-accent)', path.closed ? 'fill-(--nx-accent)/10' : 'fill-none')}
        strokeWidth={1.75}
      />
    ))}
  </svg>
)

interface PenDraftSvgProps {
  anchors: Anchor[]
  pointer: { x: number; y: number } | null
  dragging: boolean
  closing: boolean
}

const PenDraftSvg = ({ anchors, pointer, dragging, closing }: PenDraftSvgProps) => {
  const last = anchors[anchors.length - 1]

  return (
    <svg aria-hidden='true' className='absolute inset-0 size-full overflow-visible'>
      {anchors.length > 0 && (
        <>
          <path d={toPath(anchors, false)} className='fill-none stroke-(--nx-accent)' strokeWidth={1.75} />

          {last && pointer && !dragging && (
            <path
              d={`M ${last.x} ${last.y} C ${last.x + last.hx} ${last.y + last.hy} ${pointer.x} ${pointer.y} ${pointer.x} ${pointer.y}`}
              className='stroke-foreground/40 fill-none'
              strokeWidth={1}
              strokeDasharray='4 4'
            />
          )}

          {last && (last.hx !== 0 || last.hy !== 0) && (
            <g className='stroke-foreground/60'>
              <line x1={last.x - last.hx} y1={last.y - last.hy} x2={last.x + last.hx} y2={last.y + last.hy} />
              <circle cx={last.x - last.hx} cy={last.y - last.hy} r={3.5} className='fill-background' />
              <circle cx={last.x + last.hx} cy={last.y + last.hy} r={3.5} className='fill-background' />
            </g>
          )}

          {anchors.map((a, i) => (
            <rect
              key={i}
              x={a.x - 3.5}
              y={a.y - 3.5}
              width={7}
              height={7}
              className={cn(
                'stroke-(--nx-accent)',
                i === anchors.length - 1 || (i === 0 && closing) ? 'fill-(--nx-accent)' : 'fill-background'
              )}
              strokeWidth={1.25}
            />
          ))}

          {closing && (
            <circle cx={anchors[0].x} cy={anchors[0].y} r={8} className='fill-none stroke-(--nx-accent)' strokeWidth={1} />
          )}
        </>
      )}
    </svg>
  )
}

/* -------------------------------------------------------------------------- */
/*                                  Swatches                                  */
/* -------------------------------------------------------------------------- */

const SWATCH_STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
const keepFocus = (event: ReactPointerEvent<HTMLButtonElement>) => event.preventDefault()

const Swatches = () => {
  const { theme, themes, setTheme } = useNexa()
  const uid = useId()
  const groupRef = useRef<HTMLDivElement | null>(null)

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = SWATCH_STEP[event.key]

    if (!step) return

    event.preventDefault()

    const index = themes.findIndex(item => item.id === theme.id)
    const next = (index + step + themes.length) % themes.length

    setTheme(themes[next].id)
    groupRef.current?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus()
  }

  return (
    <div
      ref={groupRef}
      role='radiogroup'
      aria-label='Theme colour'
      onKeyDown={handleKeyDown}
      className='flex items-center gap-0.5 sm:gap-1.5'
    >
      {themes.map(swatch => {
        const active = swatch.id === theme.id

        return (
          <button
            key={swatch.id}
            type='button'
            role='radio'
            aria-checked={active}
            aria-label={swatch.label}
            tabIndex={active ? 0 : -1}
            onPointerDown={keepFocus}
            onClick={() => setTheme(swatch.id)}
            className='nx-hit focus-visible:ring-ring focus-visible:ring-offset-background relative grid size-7 place-items-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2'
          >
            {active && (
              <m.span
                layoutId={`nx-swatch-${uid}`}
                transition={MAGNET}
                className='border-foreground/80 absolute inset-0 rounded-full border'
              />
            )}
            <span style={{ backgroundColor: swatch.accent }} className='size-4.5 rounded-full' />
          </button>
        )
      })}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*                                 Canvas grid                                */
/* -------------------------------------------------------------------------- */

interface GridCell {
  value: number
  target: number
}

const CanvasGrid = ({ store }: { store: PointerStore }) => {
  const { theme, grid } = useNexa()
  const ref = useRef<HTMLCanvasElement | null>(null)
  const accent = useLatest(theme.accent)
  const options = useLatest(grid)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')

    if (!canvas || !ctx) return

    const cells = new Map<number, GridCell>()
    let width = 0
    let height = 0
    let dpr = 1
    let raf = 0
    let last = 0

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.offsetWidth
      height = canvas.offsetHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }

    const frame = (now: number) => {
      const { cell: size, fade, glow } = options.current
      const dt = Math.min(now - last, 64)

      last = now

      const rise = 1 - Math.exp(-dt / 70)
      const decay = Math.exp(-dt / fade)

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.lineWidth = 1
      ctx.strokeStyle = accent.current
      ctx.shadowColor = accent.current
      ctx.shadowBlur = 12

      for (const [key, cell] of cells) {
        cell.value += (cell.target - cell.value) * rise
        cell.target *= decay

        if (cell.value < 0.01 && cell.target < 0.01) {
          cells.delete(key)
          continue
        }

        const col = Math.floor(key / 1000)
        const row = key % 1000

        ctx.globalAlpha = cell.value * glow
        ctx.strokeRect(col * size + 0.5, row * size + 0.5, size, size)
      }

      raf = cells.size ? requestAnimationFrame(frame) : 0
    }

    const light = (clientX: number, clientY: number) => {
      const { cell: size, reach } = options.current
      const rect = canvas.getBoundingClientRect()
      const scale = rect.width / (width || 1)
      const x = (clientX - rect.left) / scale
      const y = (clientY - rect.top) / scale

      if (x < 0 || y < 0 || x > width || y > height) return

      const normalized = Math.min(1, Math.max(0, x / width))
      const intensity = Math.pow(normalized, 1.5) * 0.985 + 0.015

      const cx = x / size
      const cy = y / size

      for (let col = Math.floor(cx - reach); col <= Math.floor(cx + reach); col++) {
        for (let row = Math.floor(cy - reach); row <= Math.floor(cy + reach); row++) {
          if (col < 0 || row < 0) continue

          const distance = Math.hypot(col + 0.5 - cx, row + 0.5 - cy)
          const strength = Math.max(0, 1 - distance / (reach + 0.5)) ** 2 * intensity

          if (strength <= 0) continue

          const key = col * 1000 + row
          const cell = cells.get(key)

          if (cell) cell.target = Math.max(cell.target, strength)
          else cells.set(key, { value: 0, target: strength })
        }
      }

      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }

    const observer = new ResizeObserver(resize)

    observer.observe(canvas)
    resize()

    const unsubscribe = store.subscribe(sample => light(sample.x, sample.y))

    return () => {
      observer.disconnect()
      unsubscribe()
      cancelAnimationFrame(raf)
    }
  }, [store, accent, options])

  return <canvas ref={ref} aria-hidden='true' className='pointer-events-none absolute inset-0 size-full' />
}

/* -------------------------------------------------------------------------- */
/*                                 Brush layer                                */
/* -------------------------------------------------------------------------- */

interface BrushPoint {
  x: number
  y: number
  t: number
}

const BrushLayer = ({ active }: { active: boolean }) => {
  const { theme, brush } = useNexa()
  const ref = useRef<HTMLCanvasElement | null>(null)
  const colour = useLatest(theme.accent)
  const options = useLatest(brush)
  const api = useRef<{ begin: (event: PointerEvent) => void } | null>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')

    if (!canvas || !ctx) return

    const strokes: BrushPoint[][] = []
    let current: BrushPoint[] | null = null
    let owner = -1
    let width = 0
    let height = 0
    let dpr = 1
    let raf = 0

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.offsetWidth
      height = canvas.offsetHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }

    const draw = () => {
      const { width: lineWidth, life: lifetime, glow } = options.current
      const now = performance.now()

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = colour.current
      ctx.shadowColor = colour.current
      ctx.shadowBlur = glow

      for (let s = strokes.length - 1; s >= 0; s--) {
        const points = strokes[s]

        while (points.length > 1 && now - points[0].t > lifetime && points !== current) points.shift()

        if (points.length < 2) {
          if (points !== current) strokes.splice(s, 1)
          continue
        }

        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1]
          const b = points[i]
          const life = 1 - (now - b.t) / lifetime

          if (life <= 0) continue

          const prev = points[i - 2] ?? a
          const startX = (prev.x + a.x) / 2
          const startY = (prev.y + a.y) / 2

          ctx.globalAlpha = life * life
          ctx.lineWidth = lineWidth * (0.45 + 0.55 * life)
          ctx.beginPath()
          ctx.moveTo(startX, startY)
          ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2)
          ctx.stroke()
        }
      }

      raf = strokes.length ? requestAnimationFrame(draw) : 0
    }

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(draw)
    }

    const point = (event: PointerEvent): BrushPoint => {
      const rect = canvas.getBoundingClientRect()

      return { x: event.clientX - rect.left, y: event.clientY - rect.top, t: performance.now() }
    }

    const handlePointerMove = (event: PointerEvent) => {
      const stroke = current

      if (!stroke || event.pointerId !== owner) return

      const events = event.getCoalescedEvents?.() ?? [event]

      events.forEach(e => stroke.push(point(e)))
      wake()
    }

    const handlePointerEnd = (event: PointerEvent) => {
      if (event.pointerId === owner) current = null
    }

    api.current = {
      begin: (event: PointerEvent) => {
        owner = event.pointerId
        current = [point(event)]
        strokes.push(current)
        canvas.setPointerCapture(event.pointerId)
        wake()
      }
    }

    const observer = new ResizeObserver(resize)

    observer.observe(canvas)
    resize()
    canvas.addEventListener('pointermove', handlePointerMove)
    canvas.addEventListener('pointerup', handlePointerEnd)
    canvas.addEventListener('pointercancel', handlePointerEnd)

    return () => {
      observer.disconnect()
      canvas.removeEventListener('pointermove', handlePointerMove)
      canvas.removeEventListener('pointerup', handlePointerEnd)
      canvas.removeEventListener('pointercancel', handlePointerEnd)
      cancelAnimationFrame(raf)
    }
  }, [colour, options])

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    api.current?.begin(event.nativeEvent)
  }

  return (
    <canvas
      ref={ref}
      aria-hidden='true'
      onPointerDown={handlePointerDown}
      className={cn(
        'nx-brush-cursor absolute inset-0 size-full touch-none',
        active ? 'pointer-events-auto' : 'pointer-events-none'
      )}
    />
  )
}

/* -------------------------------------------------------------------------- */
/*                                  Pen layer                                 */
/* -------------------------------------------------------------------------- */

type PathsUpdate = (update: (paths: PenPath[]) => PenPath[]) => void

const CLOSE_RADIUS = 10
const MAX_PATHS = 10

const isNearFirst = (anchors: Anchor[], point: { x: number; y: number } | null) =>
  !!point && anchors.length > 2 && Math.hypot(point.x - anchors[0].x, point.y - anchors[0].y) < CLOSE_RADIUS

const PenDraft = ({ onPaths }: { onPaths: PathsUpdate }) => {
  const [anchors, setAnchors] = useState<Anchor[]>([])
  const [dragging, setDragging] = useState(false)
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null)
  const ref = useRef<HTMLDivElement | null>(null)
  const latest = useLatest(anchors)
  const closing = isNearFirst(anchors, pointer)

  const local = (event: ReactPointerEvent) => {
    const rect = ref.current!.getBoundingClientRect()

    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const save = (list: Anchor[], closed: boolean) => {
    const clean = list.filter((a, i) => i === 0 || Math.hypot(a.x - list[i - 1].x, a.y - list[i - 1].y) > 2)

    if (clean.length >= 2) {
      onPaths(all => [...all.slice(-(MAX_PATHS - 1)), { id: Date.now(), anchors: clean, closed }])
    }
  }

  const finish = (closed: boolean) => {
    save(anchors, closed)
    setAnchors([])
    setPointer(null)
  }

  const handleKeyDown = useEvent((event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== 'Escape') return

    event.preventDefault()
    event.stopPropagation()
    finish(false)
  })

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown, true)

    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [handleKeyDown])

  const saveOnExit = useEvent(() => save(latest.current, false))

  useEffect(() => () => saveOnExit(), [saveOnExit])

  const handlePointerDown = (event: ReactPointerEvent) => {
    if (event.button !== 0) return

    event.preventDefault()

    const point = local(event)

    if (isNearFirst(anchors, point)) {
      finish(true)

      return
    }

    event.currentTarget.setPointerCapture(event.pointerId)
    setAnchors(list => [...list, { ...point, hx: 0, hy: 0 }])
    setDragging(true)
  }

  const handlePointerMove = (event: ReactPointerEvent) => {
    const point = local(event)

    setPointer(point)

    if (!dragging) return

    setAnchors(list => {
      const last = list[list.length - 1]

      if (!last) return list

      const hx = point.x - last.x
      const hy = point.y - last.y

      return [...list.slice(0, -1), Math.hypot(hx, hy) > 3 ? { ...last, hx, hy } : { ...last, hx: 0, hy: 0 }]
    })
  }

  const handlePointerUp = () => {
    setDragging(false)
  }

  const handlePointerLeave = () => {
    if (!dragging) setPointer(null)
  }

  const handleDoubleClick = () => {
    finish(false)
  }

  return (
    <div
      ref={ref}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onDoubleClick={handleDoubleClick}
      className='nx-pen-cursor pointer-events-auto absolute inset-0 touch-none'
    >
      <PenDraftSvg anchors={anchors} pointer={pointer} dragging={dragging} closing={closing} />
    </div>
  )
}

interface PenLayerProps {
  active: boolean
  paths: PenPath[]
  onPaths: PathsUpdate
}

const PenLayer = ({ active, paths, onPaths }: PenLayerProps) => (
  <div className='pointer-events-none absolute inset-0'>
    <PenPathsSvg paths={paths} />

    {active && <PenDraft onPaths={onPaths} />}
  </div>
)

/* -------------------------------------------------------------------------- */
/*                               Selection layer                              */
/* -------------------------------------------------------------------------- */

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

interface SelectionLayerProps {
  mode: 'marquee' | 'crop'
  zoomed: boolean
  onMeasure: (size: { w: number; h: number } | null) => void
  onCrop: (rect: Rect) => void
  onUncrop: () => void
}

const MIN_SELECTION = 8

const CROP_CORNERS = [
  '-left-0.5 -top-0.5 border-t-2 border-l-2',
  '-right-0.5 -top-0.5 border-t-2 border-r-2',
  '-left-0.5 -bottom-0.5 border-b-2 border-l-2',
  '-right-0.5 -bottom-0.5 border-b-2 border-r-2'
] as const

const SelectionLayer = ({ mode, zoomed, onMeasure, onCrop, onUncrop }: SelectionLayerProps) => {
  const [rect, setRect] = useState<Rect | null>(null)
  const [dragging, setDragging] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)
  const anchor = useRef<{ x: number; y: number } | null>(null)
  const { reduce } = useNexa()

  const local = (event: ReactPointerEvent) => {
    const box = ref.current!.getBoundingClientRect()

    return {
      x: Math.min(Math.max(event.clientX - box.left, 0), box.width),
      y: Math.min(Math.max(event.clientY - box.top, 0), box.height)
    }
  }

  const handlePointerDown = (event: ReactPointerEvent) => {
    if (event.button !== 0) return

    event.preventDefault()

    if (zoomed) {
      onUncrop()

      return
    }

    event.currentTarget.setPointerCapture(event.pointerId)
    anchor.current = local(event)
    setRect({ ...anchor.current, w: 0, h: 0 })
    setDragging(true)
  }

  const handlePointerMove = (event: ReactPointerEvent) => {
    if (!dragging || !anchor.current) return

    const point = local(event)

    const next = {
      x: Math.min(point.x, anchor.current.x),
      y: Math.min(point.y, anchor.current.y),
      w: Math.abs(point.x - anchor.current.x),
      h: Math.abs(point.y - anchor.current.y)
    }

    setRect(next)
    onMeasure({ w: next.w, h: next.h })
  }

  const handlePointerUp = () => {
    if (!dragging) return

    setDragging(false)
    anchor.current = null

    if (!rect || rect.w < MIN_SELECTION || rect.h < MIN_SELECTION) {
      setRect(null)
      onMeasure(null)

      return
    }

    if (mode === 'crop') {
      onCrop(rect)
      setRect(null)
      onMeasure(null)
    }
  }

  return (
    <div
      ref={ref}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={cn('pointer-events-auto absolute inset-0 touch-none', zoomed ? 'cursor-zoom-out' : 'cursor-crosshair')}
    >
      {rect && (
        <div
          style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
          className='pointer-events-none absolute shadow-[0_0_0_9999px_rgb(0_0_0/0.42)]'
        >
          <MarchingAnts march={!reduce} />

          {mode === 'crop' && (
            <>
              <span className='bg-foreground/25 absolute inset-y-0 left-1/3 w-px' />
              <span className='bg-foreground/25 absolute inset-y-0 left-2/3 w-px' />
              <span className='bg-foreground/25 absolute inset-x-0 top-1/3 h-px' />
              <span className='bg-foreground/25 absolute inset-x-0 top-2/3 h-px' />
              {CROP_CORNERS.map(corner => (
                <span key={corner} className={cn('absolute size-3.5 border-(--nx-accent)', corner)} />
              ))}
            </>
          )}

          {rect.w >= MIN_SELECTION && rect.h >= MIN_SELECTION && (
            <m.span
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE }}
              className='absolute top-full left-1/2 mt-2 -translate-x-1/2 rounded-sm bg-(--nx-accent) px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-(--nx-accent-ink) tabular-nums'
            >
              {Math.round(rect.w)} × {Math.round(rect.h)}
            </m.span>
          )}
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*                                  Text layer                                */
/* -------------------------------------------------------------------------- */

interface TextItem {
  id: number
  x: number
  y: number
  text: string
}

interface TextLayerProps {
  active: boolean
  items: TextItem[]
  editingId: number | null
  onItems: (update: (items: TextItem[]) => TextItem[]) => void
  onEditing: (id: number | null) => void
}

interface TextBoxProps {
  item: TextItem
  editing: boolean
  selectable: boolean
  onEdit: () => void
  onCommit: (text: string) => void
}

const MAX_TEXT_ITEMS = 12
const blurActive = () => (document.activeElement as HTMLElement | null)?.blur()

const TextBox = ({ item, editing, selectable, onEdit, onCommit }: TextBoxProps) => {
  const ref = useRef<HTMLDivElement | null>(null)
  const { reduce } = useNexa()

  useEffect(() => {
    const el = ref.current

    if (!editing || !el) return

    el.textContent = item.text
    el.focus({ preventScroll: true })

    const range = document.createRange()

    range.selectNodeContents(el)
    range.collapse(false)
    window.getSelection()?.removeAllRanges()
    window.getSelection()?.addRange(range)
  }, [editing]) // eslint-disable-line react-hooks/exhaustive-deps

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!selectable || editing) return
    event.stopPropagation()
    event.preventDefault()
    blurActive()
    onEdit()
  }

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    onCommit(event.currentTarget.textContent ?? '')
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' || (event.key === 'Enter' && !event.shiftKey)) {
      event.preventDefault()
      event.currentTarget.blur()
    }
  }

  return (
    <m.div
      initial={reduce ? false : { opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={MAGNET}
      style={{ left: item.x, top: item.y }}
      className='absolute -translate-y-1/2'
    >
      <div
        ref={ref}
        role={editing ? 'textbox' : undefined}
        aria-label={editing ? 'Text layer' : undefined}
        contentEditable={editing ? 'plaintext-only' : false}
        suppressContentEditableWarning
        spellCheck={false}
        onPointerDown={handlePointerDown}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className={cn(
          'text-foreground min-w-6 px-1.5 py-0.5 text-xl font-semibold whitespace-pre caret-(--nx-accent) outline-hidden sm:text-2xl',
          editing ? 'border border-dashed border-(--nx-accent)' : 'border border-transparent',
          !editing && selectable && 'hover:border-foreground/30 pointer-events-auto'
        )}
      >
        {editing ? null : item.text}
      </div>
    </m.div>
  )
}

const TextLayer = ({ active, items, editingId, onItems, onEditing }: TextLayerProps) => {
  const ref = useRef<HTMLDivElement | null>(null)

  const handlePointerDown = (event: ReactPointerEvent) => {
    if (!active || event.button !== 0 || event.target !== event.currentTarget) return

    event.preventDefault()
    blurActive()

    const rect = ref.current!.getBoundingClientRect()
    const id = Date.now()

    onItems(list => [
      ...list.slice(-(MAX_TEXT_ITEMS - 1)),
      { id, x: event.clientX - rect.left, y: event.clientY - rect.top, text: '' }
    ])
    onEditing(id)
  }

  const handleCommit = (id: number, text: string) => {
    onItems(list => (text.trim() ? list.map(i => (i.id === id ? { ...i, text } : i)) : list.filter(i => i.id !== id)))
    onEditing(null)
  }

  return (
    <div
      ref={ref}
      onPointerDown={handlePointerDown}
      className={cn('absolute inset-0', active ? 'pointer-events-auto cursor-text' : 'pointer-events-none')}
    >
      {items.map(item => (
        <TextBox
          key={item.id}
          item={item}
          editing={item.id === editingId}
          selectable={active}
          onEdit={() => onEditing(item.id)}
          onCommit={text => handleCommit(item.id, text)}
        />
      ))}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*                                  Character                                 */
/* -------------------------------------------------------------------------- */

const INTERACTIVE = '[data-nx-cursor="off"], button, a, textarea, [role="slider"], [role="menu"]'

interface EyeProps {
  eye: NexaEye
  character: NexaCharacter
  pupilSrc: string
  lookX: MotionValue<number>
  lookY: MotionValue<number>
  blinking: boolean
}

const Eye = ({ eye, character, pupilSrc, lookX, lookY, blinking }: EyeProps) => {
  const { gaze } = useNexa()
  const x = useTransform(lookX, v => `${((v * gaze.x) / eye.iris) * 100}%`)
  const y = useTransform(lookY, v => `${((v * gaze.y) / eye.iris) * 100}%`)
  const scaleX = useTransform(lookX, v => 1 - gaze.turn * Math.abs(v))

  const [x0, y0, x1, y1] = eye.box
  const w = x1 - x0
  const h = y1 - y0
  const outline = eye.outline.map(([px, py]) => `${pct(px - x0, w)} ${pct(py - y0, h)}`).join(', ')

  return (
    <div
      aria-hidden='true'
      style={{
        left: pct(x0, character.width),
        top: pct(y0, character.height),
        width: pct(w, character.width),
        height: pct(h, character.height),
        clipPath: `polygon(${outline})`
      }}
      className='absolute'
    >
      <m.img
        src={pupilSrc}
        alt=''
        draggable={false}
        style={{
          x,
          y,
          scaleX,
          left: pct(eye.rest[0] - x0, w),
          top: pct(eye.rest[1] - y0, h),
          width: pct(eye.iris, w),
          marginLeft: `-${(eye.iris / 2 / w) * 100}%`,
          marginTop: `-${(eye.iris / 2 / w) * 100}%`
        }}
        className='absolute aspect-square max-w-none select-none'
      />
      <div className='nx-eye-shade absolute inset-0' />
      <m.div
        initial={false}
        animate={{ scaleY: blinking ? 1 : 0 }}
        transition={{ duration: 0.07, ease: 'easeInOut' }}
        className='nx-eyelid absolute inset-0 origin-top'
      />
    </div>
  )
}

interface CharacterProps {
  store: PointerStore
  name: string
  character: NexaCharacter
  greeting?: string
  className?: string
  hint?: boolean
}

const Character = ({ store, name, character, greeting, className, hint = true }: CharacterProps) => {
  const [blinking, setBlinking] = useState(false)
  const [hovering, setHovering] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const { reduce, gaze } = useNexa()
  const pupilSrc = character.pupilSrc
  const eyes = useMemo(() => (character.pupilSrc ? (character.eyes ?? []) : []), [character.pupilSrc, character.eyes])

  const mid = useMemo(
    () =>
      eyes.length
        ? {
            x: eyes.reduce((sum, eye) => sum + eye.rest[0], 0) / eyes.length / character.width,
            y: eyes.reduce((sum, eye) => sum + eye.rest[1], 0) / eyes.length / character.height
          }
        : { x: 0.5, y: 0.25 },
    [eyes, character.width, character.height]
  )

  const midRef = useLatest(mid)
  const gazeRef = useLatest(gaze)
  const gazeX = useMotionValue(0)
  const gazeY = useMotionValue(0)
  const stiffness = 120 / (gaze.lag * gaze.lag)
  const spring = useMemo(() => ({ stiffness, damping: gaze.settle * Math.sqrt(stiffness), mass: 1 }), [stiffness, gaze.settle])
  const lookX = useSpring(gazeX, spring)
  const lookY = useSpring(gazeY, spring)

  useEffect(() => {
    const unsubscribe = store.subscribe(sample => {
      const root = rootRef.current

      if (!root) return

      const rect = root.getBoundingClientRect()
      const dx = sample.x - (rect.left + rect.width * midRef.current.x)
      const dy = sample.y - (rect.top + rect.height * midRef.current.y)
      const { distance } = gazeRef.current

      gazeX.set(dx / (Math.abs(dx) + distance))
      gazeY.set(dy / (Math.abs(dy) + distance))
    })

    const lookAhead = () => {
      gazeX.set(0)
      gazeY.set(0)
    }

    const handlePointerOut = (event: PointerEvent) => event.relatedTarget === null && lookAhead()
    const root = document.documentElement

    root.addEventListener('pointerout', handlePointerOut)
    window.addEventListener('blur', lookAhead)

    return () => {
      unsubscribe()
      root.removeEventListener('pointerout', handlePointerOut)
      window.removeEventListener('blur', lookAhead)
    }
  }, [store, gazeX, gazeY, midRef, gazeRef])

  useEffect(() => {
    const root = rootRef.current

    if (reduce || !root || !eyes.length) return

    let timer = 0
    let onScreen = true
    let running = false

    const schedule = () => {
      const [min, max] = gazeRef.current.blinkEvery

      timer = window.setTimeout(
        () => {
          setBlinking(true)
          timer = window.setTimeout(() => {
            setBlinking(false)
            schedule()
          }, gazeRef.current.blinkLength)
        },
        min + Math.random() * (max - min)
      )
    }

    const sync = () => {
      const active = onScreen && !document.hidden

      if (active && !running) {
        running = true
        schedule()
      } else if (!active && running) {
        running = false
        window.clearTimeout(timer)
        setBlinking(false)
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      sync()
    })

    sync()
    observer.observe(root)
    document.addEventListener('visibilitychange', sync)

    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      window.clearTimeout(timer)
    }
  }, [reduce, eyes.length, gazeRef])

  useEffect(() => {
    let timer = 0
    let inside = false

    const set = (next: boolean) => {
      if (next === inside) return
      inside = next
      window.clearTimeout(timer)

      if (next) timer = window.setTimeout(() => setHovering(true), HINT.delay)
      else setHovering(false)
    }

    const unsubscribe = store.subscribe(sample => {
      const rect = rootRef.current?.getBoundingClientRect()

      if (!rect) return

      const [from, to] = HINT.zone

      const over =
        sample.x >= rect.left + rect.width * from &&
        sample.x <= rect.left + rect.width * to &&
        sample.y >= rect.top &&
        sample.y <= rect.bottom

      set(over && !document.elementFromPoint(sample.x, sample.y)?.closest(INTERACTIVE))
    })

    const handlePointerOut = (event: PointerEvent) => event.relatedTarget === null && set(false)
    const root = document.documentElement

    root.addEventListener('pointerout', handlePointerOut)

    return () => {
      unsubscribe()
      root.removeEventListener('pointerout', handlePointerOut)
      window.clearTimeout(timer)
    }
  }, [store])

  return (
    <div
      ref={rootRef}
      {...(character.alt ? { role: 'img', 'aria-label': character.alt } : { 'aria-hidden': true })}
      style={{ aspectRatio: `${character.width} / ${character.height}` }}
      className={cn('relative isolate', className)}
    >
      <AnimatePresence>
        {greeting && hint && hovering && (
          <m.div
            key='hint'
            aria-hidden='true'
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } }}
            exit={{ opacity: 0, transition: { duration: 0.25, ease: 'easeOut' } }}
            style={{ left: `${mid.x * 100}%`, marginBottom: HINT.gap }}
            className='nx-accent-text bg-card/90 border-border pointer-events-none absolute bottom-full z-20 -translate-x-1/2 rounded-lg border px-3 py-1.5 text-[13px] leading-none font-medium whitespace-nowrap shadow-xl shadow-black/40 backdrop-blur-md'
          >
            {greeting.replace('{name}', name)}
          </m.div>
        )}
      </AnimatePresence>

      <img
        src={character.src}
        alt=''
        decoding='async'
        className='absolute inset-0 size-full object-contain select-none'
        draggable={false}
      />

      <div
        aria-hidden='true'
        style={{ '--nx-src': `url("${character.src}")` } as CSSProperties}
        className='nx-rim absolute inset-0'
      />

      {pupilSrc &&
        eyes.map(eye => (
          <Eye
            key={eye.id}
            eye={eye}
            character={character}
            pupilSrc={pupilSrc}
            lookX={lookX}
            lookY={lookY}
            blinking={blinking}
          />
        ))}

      {character.accentMaskSrc && (
        <div
          aria-hidden='true'
          style={{ '--nx-mask': `url("${character.accentMaskSrc}")` } as CSSProperties}
          className='nx-char-accent absolute inset-0'
        />
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*                                 Craft label                                */
/* -------------------------------------------------------------------------- */

const LABEL_LAYOUT = { layout: { duration: 0.45, ease: EASE } }

interface CraftLabelProps {
  label?: string
  words: string[]
  interval: number
}

const CraftLabel = ({ label, words, interval }: CraftLabelProps) => {
  const [index, setIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const { reduce } = useNexa()
  const count = words.length
  const word = words[index % Math.max(count, 1)]

  useEffect(() => {
    const element = rootRef.current

    if (!element || reduce || count < 2) return

    let timer = 0
    let dueAt = 0
    let remaining = interval
    let onScreen = true
    let running = false

    const start = () => {
      running = true
      dueAt = performance.now() + remaining
      timer = window.setTimeout(() => {
        setIndex(i => (i + 1) % count)
        remaining = interval
        start()
      }, remaining)
    }

    const stop = () => {
      running = false
      window.clearTimeout(timer)
      remaining = Math.max(0, dueAt - performance.now())
    }

    const sync = () => {
      const active = onScreen && !document.hidden

      if (active && !running) start()
      else if (!active && running) stop()
    }

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      sync()
    })

    sync()
    observer.observe(element)
    document.addEventListener('visibilitychange', sync)

    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      window.clearTimeout(timer)
    }
  }, [count, interval, reduce])

  if (!count) return null

  return (
    <m.div
      ref={rootRef}
      layout
      transition={LABEL_LAYOUT}
      style={{ borderRadius: 10 }}
      role='group'
      aria-label={`${label ?? ''} ${words.join(', ')}`.trim()}
      className='bg-card/90 border-border inline-flex items-center gap-2 border px-5 py-2.5 text-[13px] font-medium shadow-lg shadow-black/30 backdrop-blur-md sm:text-sm'
    >
      <m.span
        layout='position'
        transition={LABEL_LAYOUT}
        aria-hidden='true'
        className='size-2 shrink-0 rounded-full bg-(--nx-accent) shadow-[0_0_8px_var(--nx-accent)]'
      />

      {label && (
        <m.span layout='position' transition={LABEL_LAYOUT} aria-hidden='true' className='text-foreground/60'>
          {label}
        </m.span>
      )}

      <span aria-hidden='true' className='inline-flex overflow-hidden'>
        <AnimatePresence mode='wait' initial={false}>
          <m.span
            key={word}
            layout='position'
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: 'blur(2px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.35, ease: EASE } }}
            exit={
              reduce
                ? { opacity: 0, transition: { duration: 0.15 } }
                : { opacity: 0, y: -8, filter: 'blur(2px)', transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } }
            }
            className='nx-accent-text font-bold whitespace-nowrap'
          >
            {word}
          </m.span>
        </AnimatePresence>
      </span>
    </m.div>
  )
}

/* -------------------------------------------------------------------------- */
/*                                  Stats row                                 */
/* -------------------------------------------------------------------------- */

const parseStat = (value: string) => {
  const match = value.match(/^(\d+)(.*)$/)

  if (!match) return null

  const [, digits, suffix] = match

  return { target: Number(digits), pad: digits.startsWith('0') ? digits.length : 0, suffix }
}

const formatStat = (value: string, latest: number) => {
  const parsed = parseStat(value)

  return parsed ? `${String(Math.round(latest)).padStart(parsed.pad, '0')}${parsed.suffix}` : value
}

interface CounterProps {
  value: string
  delay: number
  reduce: boolean
}

const Counter = ({ value, delay, reduce }: CounterProps) => {
  const ref = useRef<HTMLSpanElement | null>(null)
  const seen = useInView(ref, { once: true, amount: 0.6 })
  const count = useMotionValue(reduce ? (parseStat(value)?.target ?? 0) : 0)
  const text = useTransform(count, latest => formatStat(value, latest))
  const target = parseStat(value)?.target ?? 0

  useEffect(() => {
    if (!seen || reduce) return

    const controls = animate(count, target, { duration: 1.8, delay, ease: EASE })

    return () => controls.stop()
  }, [seen, reduce, count, target, delay])

  return (
    <span
      ref={ref}
      className='text-foreground block text-[19px] leading-none font-bold tabular-nums min-[360px]:text-[22px] min-[400px]:text-[26px] xl:text-[30px]'
    >
      <span className='sr-only'>{value}</span>
      <m.span aria-hidden='true'>{text}</m.span>
    </span>
  )
}

const StatsRow = ({ stats, interactive }: { stats: NexaStat[]; interactive: boolean }) => {
  const { reduce } = useNexa()

  if (!stats.length) return null

  return (
    <ul
      aria-label='Highlights'
      className='pointer-events-none relative z-40 -mt-14 grid grid-flow-col auto-cols-fr gap-1.5 px-(--nx-pad) pb-6 min-[360px]:gap-2 md:absolute md:right-[clamp(40px,3cqw,56px)] md:bottom-[clamp(36px,3cqw,56px)] md:mt-0 md:flex md:gap-3 md:p-0'
    >
      {stats.map((stat, index) => {
        const enter = 0.7 + index * 0.08
        const Icon = STAT_ICONS[stat.icon ?? 'folder']

        return (
          <m.li
            key={stat.id}
            data-nx-cursor='off'
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: enter, ease: EASE }}
            className={cn(
              'bg-card/70 border-border flex min-h-24 min-w-0 flex-col justify-between gap-2 rounded-xl border px-1.5 py-2 backdrop-blur-md transition-[translate] duration-300 ease-out select-none min-[360px]:p-2.5 min-[400px]:p-3 md:h-24 md:w-[148px] md:shrink-0 md:gap-0 xl:h-28 xl:w-[170px] xl:p-4',
              interactive && 'pointer-events-auto hover:-translate-y-[3px]'
            )}
          >
            <span className='flex h-4 items-center gap-2'>
              <Icon className='size-4 shrink-0 text-(--nx-accent-text)' />
              <span className='text-foreground/60 truncate text-[11px] leading-none font-medium tracking-[0.12em] uppercase max-[559px]:hidden'>
                {stat.label}
              </span>
            </span>

            <Counter value={stat.value} delay={enter + 0.25} reduce={reduce} />

            <span className='text-foreground/70 block text-[9.5px] leading-tight hyphens-auto min-[360px]:text-[11px] min-[400px]:text-xs xl:text-[13px]'>
              {stat.caption}
            </span>
          </m.li>
        )
      })}
    </ul>
  )
}

/* -------------------------------------------------------------------------- */
/*                                   Navbar                                   */
/* -------------------------------------------------------------------------- */

interface NavbarProps {
  brand?: NexaBrand
  navLinks: NexaNavLink[]
  status?: NexaAction
}

const FOCUS_RING =
  'outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'

const Navbar = ({ brand, navLinks, status }: NavbarProps) => {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { reduce } = useNexa()
  const { scrollY } = useScroll()
  const wide = useMediaQuery('(min-width: 1024px)')
  const menuId = useId()
  const open = menuOpen && !wide

  useMotionValueEvent(scrollY, 'change', y => setScrolled(y > 12))

  useEffect(() => {
    if (!open) return

    const handleKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && setMenuOpen(false)

    window.addEventListener('keydown', handleKeyDown)

    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open])

  return (
    <m.header
      initial={reduce ? false : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE }}
      className={cn('nx-nav sticky top-0 z-50', (scrolled || open) && 'is-solid')}
    >
      <nav
        aria-label='Primary'
        className='flex h-(--nx-nav) items-center justify-between gap-6 pr-4 pl-(--nx-rail-inset) sm:pr-6 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:pr-7'
      >
        {brand ? (
          <a href={brand.href ?? '#'} className={cn('nx-hit flex items-center gap-2.5 justify-self-start rounded-md', FOCUS_RING)}>
            {brand.mark === 'FC' ? (
              <FluxClipMark size={26} />
            ) : (
              <span className='nx-display grid size-(--nx-mark) place-items-center rounded-md bg-(--nx-accent) text-[12px] font-black tracking-tight text-(--nx-accent-ink) sm:text-[13px]'>
                {brand.mark}
              </span>
            )}
            <span className='text-foreground text-[17px] font-semibold tracking-tight sm:text-lg'>
              {brand.name}
              {brand.sup && <sup className='ml-0.5 text-[9px] font-medium'>{brand.sup}</sup>}
            </span>
          </a>
        ) : (
          <span />
        )}

        <ul className='hidden items-center gap-9 lg:flex xl:gap-10'>
          {navLinks.map(link => (
            <li key={link.label}>
              <a
                href={link.href}
                aria-current={link.current ? 'page' : undefined}
                className={cn(
                  'text-foreground/85 relative py-2 text-[15px] font-medium transition-colors duration-200 hover:text-(--nx-accent-text) focus-visible:rounded-sm',
                  "after:bg-foreground after:absolute after:inset-x-0 after:bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:transition-transform after:duration-300 after:content-[''] hover:after:scale-x-100 focus-visible:after:scale-x-100",
                  link.current && 'text-foreground after:scale-x-100',
                  FOCUS_RING
                )}
              >
                <RandomLetterSwap
                  label={link.label}
                  staggerDuration={0.025}
                  transition={{ duration: 0.6, type: 'spring' }}
                />
              </a>
            </li>
          ))}
        </ul>

        <div className='flex items-center gap-2 justify-self-end sm:gap-4'>
          {status && (
            <FlowButton
              text={status.label}
              href={status.href}
              variant='primary'
              className='py-2 px-7 text-xs sm:text-sm'
            />
          )}

          {navLinks.length > 0 && (
            <button
              type='button'
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls={menuId}
              onClick={() => setMenuOpen(v => !v)}
              className={cn('nx-hit text-foreground hover:bg-foreground/[0.06] grid size-10 place-items-center rounded-lg lg:hidden', FOCUS_RING)}
            >
              {open ? <X aria-hidden='true' className='size-5' /> : <Menu aria-hidden='true' className='size-5' />}
            </button>
          )}
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <m.div
            id={menuId}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE }}
            className='bg-background/95 border-border absolute inset-x-0 top-full border-b backdrop-blur-xl lg:hidden'
          >
            <ul className='flex flex-col px-4 py-3 sm:px-6'>
              {navLinks.map(link => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    aria-current={link.current ? 'page' : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={cn('text-foreground/90 hover:text-foreground block rounded-md py-3 text-lg font-medium', FOCUS_RING)}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </m.div>
        )}
      </AnimatePresence>
    </m.header>
  )
}

/* -------------------------------------------------------------------------- */
/*                                   Toolbar                                  */
/* -------------------------------------------------------------------------- */

interface ToolbarProps {
  tool: ToolId
  onTool: (tool: ToolId) => void
  onReset: () => void
  open: boolean
  onClose: () => void
}

const Toolbar = ({ tool, onTool, onReset, open, onClose }: ToolbarProps) => {
  const [paletteOpen, setPaletteOpen] = useState(false)
  const asideRef = useRef<HTMLElement | null>(null)
  const paletteRef = useRef<HTMLDivElement | null>(null)
  const paletteButtonRef = useRef<HTMLButtonElement | null>(null)
  const { reduce } = useNexa()
  const phone = !useMediaQuery('(min-width: 768px)')
  const uid = useId()
  const hidden = phone && !open

  useEffect(() => {
    if (asideRef.current) asideRef.current.inert = hidden
  }, [hidden])

  useEffect(() => {
    if (!phone || !open) return

    const handleKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && onClose()

    window.addEventListener('keydown', handleKeyDown)

    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [phone, open, onClose])

  useEffect(() => {
    if (!paletteOpen) return

    const handlePointerDown = (event: PointerEvent) => {
      if (!paletteRef.current?.contains(event.target as Node)) setPaletteOpen(false)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return

      setPaletteOpen(false)
      paletteButtonRef.current?.focus()
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [paletteOpen])

  const handleToolbarKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return

    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button'))
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)

    if (index < 0) return

    event.preventDefault()

    const step = event.key === 'ArrowDown' ? 1 : -1
    const next =
      event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + step + buttons.length) % buttons.length

    buttons[next].focus()
  }

  return (
    <aside
      ref={asideRef}
      aria-label='Canvas tools'
      className={cn(
        'bg-background border-border z-50 flex w-(--nx-rail) flex-col items-center border-r py-3 max-md:fixed max-md:top-(--nx-nav) max-md:bottom-0 max-md:left-0 max-md:overflow-y-auto max-md:shadow-2xl max-md:shadow-black/60 max-md:transition-transform max-md:duration-300 max-md:ease-out sm:py-4 md:relative md:z-40',
        hidden && 'max-md:-translate-x-full'
      )}
    >
      <div
        role='toolbar'
        aria-label='Tools'
        aria-orientation='vertical'
        onKeyDown={handleToolbarKeyDown}
        className='flex flex-col items-center gap-1 sm:gap-1.5'
      >
        {TOOLS.map((item, index) => {
          const active = item.id === tool
          const Icon = item.icon

          return (
            <m.button
              key={item.id}
              type='button'
              aria-pressed={active}
              aria-label={`${item.label} (${item.key})`}
              onClick={() => onTool(item.id)}
              initial={reduce ? false : { opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: 0.2 + index * 0.04, ease: EASE }}
              whileTap={reduce ? undefined : { scale: 0.92 }}
              className={cn(
                'nx-hit group relative grid size-10 place-items-center rounded-lg',
                FOCUS_RING,
                active ? 'text-(--nx-accent-ink)' : 'text-foreground/70 hover:bg-foreground/[0.06] hover:text-foreground'
              )}
            >
              {active && (
                <m.span layoutId={`nx-active-tool-${uid}`} transition={MAGNET} className='absolute inset-0 rounded-lg bg-(--nx-accent)' />
              )}
              <Icon aria-hidden='true' className='relative size-[18px]' strokeWidth={active ? 2.25 : 1.75} />

              <span
                aria-hidden='true'
                className='nx-tip bg-card border-border text-foreground pointer-events-none absolute top-1/2 left-full z-50 ml-3 hidden -translate-y-1/2 items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shadow-xl shadow-black/40 sm:flex'
              >
                {item.label}
                <kbd className='bg-foreground/10 text-foreground/70 rounded px-1 font-sans text-[10px]'>{item.key}</kbd>
              </span>
            </m.button>
          )
        })}
      </div>

      <span aria-hidden='true' className='bg-foreground/10 my-3 h-px w-6' />

      <div ref={paletteRef} className='relative'>
        <button
          ref={paletteButtonRef}
          type='button'
          aria-label='Theme colour'
          aria-expanded={paletteOpen}
          aria-controls={`nx-palette-${uid}`}
          onClick={() => setPaletteOpen(value => !value)}
          className={cn('nx-hit group hover:bg-foreground/[0.06] grid size-10 place-items-center rounded-lg', FOCUS_RING)}
        >
          <span className='size-6 rounded-md bg-(--nx-accent) shadow-[0_0_18px_-2px_var(--nx-accent)] transition-transform duration-200 group-hover:scale-110' />
        </button>

        <AnimatePresence>
          {paletteOpen && (
            <m.div
              id={`nx-palette-${uid}`}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: -6, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -4, scale: 0.98 }}
              transition={{ duration: 0.2, ease: EASE }}
              className='bg-card border-border absolute top-1/2 left-full z-50 ml-3 flex origin-left -translate-y-1/2 items-center gap-3 rounded-xl border py-2 pr-2 pl-3 shadow-2xl shadow-black/50'
            >
              <span className='text-foreground/60 text-[11px] font-medium tracking-[0.12em] uppercase max-sm:hidden'>Fill</span>
              <Swatches />
            </m.div>
          )}
        </AnimatePresence>
      </div>

      <button
        type='button'
        aria-label='Reset hero'
        title='Reset hero to default'
        onClick={onReset}
        className={cn('nx-hit group hover:bg-foreground/[0.06] grid size-10 place-items-center rounded-lg', FOCUS_RING)}
      >
        <RotateCcw
          aria-hidden='true'
          className='text-foreground/70 group-hover:text-foreground size-[18px] transition-colors duration-200'
          strokeWidth={1.75}
        />
      </button>
    </aside>
  )
}

/* -------------------------------------------------------------------------- */
/*                               Editable headline                            */
/* -------------------------------------------------------------------------- */

type EditOrigin = { x: number; y: number } | null

const tidy = (raw: string, fallback: string, maxLines: number) => {
  let lines = raw
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

  if (lines.length === 1) {
    const words = lines[0].split(' ')

    lines = [...words.slice(0, maxLines - 1), words.slice(maxLines - 1).join(' ')].filter(Boolean)
  }

  return lines.length ? lines.join('\n') : fallback
}

const TitleLines = ({ text }: { text: string }) => {
  let word = 0

  return text.split('\n').map((line, index) => (
    <span key={index} className='block'>
      {line === ''
        ? ''
        : line.split(/(\s+)/).map((part, i) =>
            part.trim() === '' ? (
              part
            ) : (
              <span key={i} className={word++ === 1 ? 'nx-accent-text' : undefined}>
                {part}
              </span>
            )
          )}
    </span>
  ))
}

const FRAME_CORNERS = ['-left-1 -top-1', '-right-1 -top-1', '-left-1 -bottom-1', '-right-1 -bottom-1'] as const

const FRAME_EDGES = [
  'left-1/2 -top-1 -ml-1',
  'left-1/2 -bottom-1 -ml-1',
  'top-1/2 -left-1 -mt-1',
  'top-1/2 -right-1 -mt-1'
] as const

interface EditableTitleProps {
  headingId: string
  text: string
  onText: (text: string) => void
  editing: boolean
  origin: EditOrigin
  onStart: (origin: EditOrigin) => void
  onDone: () => void
  interactive: boolean
  maxLength: number
  maxLines: number
  boxRef: RefObject<HTMLDivElement | null>
}

const EditableTitle = ({
  headingId,
  text,
  onText,
  editing,
  origin,
  onStart,
  onDone,
  interactive,
  maxLength,
  maxLines,
  boxRef
}: EditableTitleProps) => {
  const [size, setSize] = useState({ w: 0, h: 0 })
  const titleRef = useRef<HTMLHeadingElement | null>(null)
  const areaRef = useRef<HTMLTextAreaElement | null>(null)
  const before = useRef(text)
  const { reduce } = useNexa()
  const start = origin ?? { x: size.w / 2, y: size.h / 2 }
  const lineCount = text.split('\n').length

  useLayoutEffect(() => {
    const box = boxRef.current
    const title = titleRef.current
    const column = box?.parentElement

    if (!box || !title || !column) return

    let cancelled = false

    const fit = () => {
      box.style.setProperty('--nx-fit', '1')

      const natural = title.scrollWidth
      const scale = Math.min(1, column.clientWidth / Math.max(natural, 1))

      box.style.setProperty('--nx-fit', String(scale))

      const rect = title.getBoundingClientRect()

      setSize(prev => (prev.w === rect.width && prev.h === rect.height ? prev : { w: rect.width, h: rect.height }))

      if (areaRef.current) areaRef.current.scrollLeft = 0
    }

    fit()

    const observer = new ResizeObserver(fit)

    observer.observe(column)
    document.fonts?.ready.then(() => {
      if (!cancelled) fit()
    })

    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [text, boxRef])

  useEffect(() => {
    if (!editing) return

    before.current = text

    const area = areaRef.current

    area?.focus({ preventScroll: true })
    area?.select()
  }, [editing]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleCommit = useEvent(() => {
    onText(tidy(text, before.current, maxLines).toUpperCase())
    onDone()
  })

  useEffect(() => {
    if (!editing) return

    const handlePointerDown = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) handleCommit()
    }

    document.addEventListener('pointerdown', handlePointerDown, true)

    return () => document.removeEventListener('pointerdown', handlePointerDown, true)
  }, [editing, boxRef, handleCommit])

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    onText(event.target.value)
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape' || (event.key === 'Enter' && (event.metaKey || event.ctrlKey))) {
      event.preventDefault()
      handleCommit()
    } else if (event.key === 'Enter' && lineCount >= maxLines) {
      event.preventDefault()
    }
  }

  const handleBlur = (event: FocusEvent<HTMLTextAreaElement>) => {
    if (event.relatedTarget && !boxRef.current?.contains(event.relatedTarget)) handleCommit()
  }

  const handleEditClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const rect = boxRef.current?.getBoundingClientRect()

    onStart(rect && event.detail > 0 ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null)
  }

  const handleDonePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
  }

  return (
    <div ref={boxRef} className='group/title relative w-max max-w-full'>
      <m.h1
        id={headingId}
        ref={titleRef}
        aria-label={text.replace(/\n/g, ' ')}
        animate={editing && !reduce ? { scale: [1, 1.012, 1] } : { scale: 1 }}
        transition={{ duration: 0.45, ease: EASE }}
        className='nx-title nx-display text-foreground origin-left'
      >
        <TitleLines text={text} />
      </m.h1>

      {editing ? (
        <textarea
          ref={areaRef}
          value={text}
          aria-label='Headline'
          spellCheck={false}
          autoComplete='off'
          wrap='off'
          maxLength={maxLength}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          className='nx-title nx-title-input nx-display absolute inset-y-0 left-0'
        />
      ) : (
        interactive && (
          <button
            type='button'
            aria-label='Edit headline'
            onClick={handleEditClick}
            className='focus-visible:ring-ring focus-visible:ring-offset-background absolute -inset-3 z-10 cursor-text rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2'
          >
            <span className='pointer-events-none absolute inset-0 border border-(--nx-accent)/70 opacity-0 transition-opacity duration-200 group-hover/title:opacity-100 group-has-[:focus-visible]/title:opacity-100' />
            <span className='pointer-events-none absolute -top-6 left-0 rounded-sm bg-(--nx-accent) px-1.5 py-0.5 text-[11px] font-semibold text-(--nx-accent-ink) opacity-0 transition-opacity duration-200 group-hover/title:opacity-100 group-has-[:focus-visible]/title:opacity-100'>
              Click to edit
            </span>
          </button>
        )
      )}

      <AnimatePresence>
        {editing && (
          <m.div
            key='frame'
            initial={
              reduce
                ? { opacity: 0, left: -12, top: -12, width: size.w + 24, height: size.h + 24 }
                : { opacity: 0.4, left: start.x - 10, top: start.y - 10, width: 20, height: 20 }
            }
            animate={{ opacity: 1, left: -12, top: -12, width: size.w + 24, height: size.h + 24 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={MAGNET}
            className='pointer-events-none absolute z-20'
          >
            <span className='absolute inset-0 border border-(--nx-accent)' />
            {FRAME_CORNERS.map(corner => (
              <span key={corner} className={cn('bg-background absolute size-2 border border-(--nx-accent)', corner)} />
            ))}
            {FRAME_EDGES.map(edge => (
              <span key={edge} className={cn('bg-background absolute size-2 border border-(--nx-accent)', edge)} />
            ))}

            <span className='absolute -bottom-8 left-1/2 -translate-x-1/2 rounded-sm bg-(--nx-accent) px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-(--nx-accent-ink) tabular-nums'>
              {Math.round(size.w)} × {Math.round(size.h)}
            </span>

            <m.div
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: reduce ? 0 : 0.12, ease: EASE }}
              className='bg-card border-border pointer-events-auto absolute bottom-full left-0 mb-4 flex w-max max-w-[calc(100cqw-var(--nx-pad)*2)] flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border py-1.5 pr-1.5 pl-3 shadow-2xl shadow-black/50'
            >
              <span className='text-foreground/60 text-[11px] font-medium tracking-[0.12em] whitespace-nowrap uppercase max-sm:hidden'>
                Text fill
              </span>
              <Swatches />
              <span aria-hidden='true' className='bg-foreground/10 h-5 w-px' />
              <button
                type='button'
                onPointerDown={handleDonePointerDown}
                onClick={handleCommit}
                className={cn(
                  'nx-hit flex h-7 items-center gap-1 rounded-md bg-(--nx-accent) px-2.5 text-xs font-semibold text-(--nx-accent-ink)',
                  FOCUS_RING
                )}
              >
                <Check aria-hidden='true' className='size-3.5' strokeWidth={2.5} />
                Done
              </button>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*                                    Hero                                    */
/* -------------------------------------------------------------------------- */

type Zoom = { x: number; y: number; scale: number }

const rise = (delay: number, reduce: boolean) => ({
  initial: reduce ? false : { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay, ease: EASE }
})

const slide = (reduce: boolean) => ({
  initial: reduce ? false : { y: 18 },
  animate: { y: 0 },
  transition: { duration: 0.7, ease: EASE }
})

const CTA_SIZE =
  'min-[1900px]:h-[clamp(56px,3.3cqw,76px)]! min-[1900px]:px-[clamp(32px,1.9cqw,44px)]! min-[1900px]:text-[length:clamp(15px,0.85cqw,20px)]'

interface HeroProps {
  headingId: string
  title: string
  description?: string
  disciplines: string[]
  craftLabel?: string
  craftInterval: number
  primaryAction?: NexaAction
  secondaryAction?: NexaAction
  stats: NexaStat[]
  canvasLabel?: string
  greeting?: string
  character?: NexaCharacter
  rightContent?: ReactNode
  titleMaxLength: number
  titleMaxLines: number
  maxZoom: number
  keyboardShortcuts: boolean
}

const Hero = ({
  headingId,
  title: initialTitle,
  description,
  disciplines,
  craftLabel,
  craftInterval,
  primaryAction,
  secondaryAction,
  stats,
  canvasLabel,
  greeting,
  character,
  rightContent,
  titleMaxLength,
  titleMaxLines,
  maxZoom,
  keyboardShortcuts
}: HeroProps) => {
  const [store] = useState(createPointerStore)
  const [tool, setToolState] = useState<ToolId>('select')
  const [title, setTitle] = useState(initialTitle)
  const [editing, setEditing] = useState(false)
  const [origin, setOrigin] = useState<EditOrigin>(null)
  const [texts, setTexts] = useState<TextItem[]>([])
  const [textEditing, setTextEditing] = useState<number | null>(null)
  const [paths, setPaths] = useState<PenPath[]>([])
  const [measure, setMeasure] = useState<{ w: number; h: number } | null>(null)
  const [zoom, setZoom] = useState<Zoom | null>(null)
  const [railOpen, setRailOpen] = useState(false)

  const sectionRef = useRef<HTMLElement | null>(null)
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const titleBoxRef = useRef<HTMLDivElement | null>(null)
  const pointerInside = useRef(false)
  const { reduce, setTheme, defaultThemeId } = useNexa()
  const active = TOOLS.find(item => item.id === tool) ?? TOOLS[0]

  const firstLine = title.split('\n')[0]?.trim() || 'there'
  const name = firstLine.charAt(0).toUpperCase() + firstLine.slice(1).toLowerCase()

  const readout = zoom
    ? `${Math.round(zoom.scale * 100)}% (click or Esc to reset)`
    : measure
      ? `${Math.round(measure.w)} × ${Math.round(measure.h)} px`
      : tool === 'select' && canvasLabel
        ? canvasLabel
        : active.hint

  useEffect(() => {
    setTitle(initialTitle)
  }, [initialTitle])

  const setTool = (next: ToolId) => {
    setToolState(next)
    setZoom(null)
    setMeasure(null)

    if (next === 'text') {
      setOrigin(null)
      setEditing(true)
    }
  }

  const handleStartEdit = (from: EditOrigin) => {
    setToolState('select')
    setZoom(null)
    setOrigin(from)
    setEditing(true)
  }

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) =>
      store.set({ x: event.clientX, y: event.clientY, t: event.timeStamp })

    window.addEventListener('pointermove', handlePointerMove, { passive: true })

    return () => window.removeEventListener('pointermove', handlePointerMove)
  }, [store])

  const handleShortcut = useEvent((event: KeyboardEvent) => {
    const section = sectionRef.current
    const target = event.target as HTMLElement

    if (!keyboardShortcuts || !section) return
    if (!pointerInside.current && !section.contains(document.activeElement)) return
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return
    if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return

    if (event.key === 'Escape') {
      if (zoom) setZoom(null)
      else setTool('select')

      return
    }

    const match = TOOLS.find(item => item.key.toLowerCase() === event.key.toLowerCase())

    if (match) setTool(match.id)
  })

  useEffect(() => {
    const section = sectionRef.current

    if (!section) return

    const handleEnter = () => {
      pointerInside.current = true
    }

    const handleLeave = () => {
      pointerInside.current = false
    }

    section.addEventListener('pointerenter', handleEnter)
    section.addEventListener('pointerleave', handleLeave)
    window.addEventListener('keydown', handleShortcut)

    return () => {
      section.removeEventListener('pointerenter', handleEnter)
      section.removeEventListener('pointerleave', handleLeave)
      window.removeEventListener('keydown', handleShortcut)
    }
  }, [handleShortcut])

  const handleCrop = (rect: Rect) => {
    const canvas = canvasRef.current

    if (!canvas) return

    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const scale = Math.min(maxZoom, Math.max(1, Math.min(w / rect.w, h / rect.h)))
    const x = Math.min(0, Math.max(w - w * scale, w / 2 - scale * (rect.x + rect.w / 2)))
    const y = Math.min(0, Math.max(h - h * scale, h / 2 - scale * (rect.y + rect.h / 2)))

    setZoom({ x, y, scale })
  }

  const handleReset = () => {
    setTexts([])
    setTextEditing(null)
    setPaths([])
    setTitle(initialTitle)
    setEditing(false)
    setTheme(defaultThemeId)
    setTool('select')
  }

  const handleTool = (next: ToolId) => {
    setTool(next)
    setRailOpen(false)
  }

  const handleRailClose = useCallback(() => setRailOpen(false), [])

  return (
    <section ref={sectionRef} aria-labelledby={headingId} className='nx-hero relative flex'>
      <div ref={canvasRef} className='nx-canvas relative flex min-w-0 flex-1 flex-col overflow-hidden'>
        <m.div
          initial={false}
          animate={zoom ?? { x: 0, y: 0, scale: 1 }}
          transition={{ duration: reduce ? 0 : 0.85, ease: EASE }}
          style={{ originX: 0, originY: 0 }}
          className='nx-stage relative flex flex-1 flex-col min-[1200px]:absolute min-[1200px]:inset-0'
        >
          <div aria-hidden='true' className='nx-grid absolute inset-0' />
          <div aria-hidden='true' className='nx-room absolute inset-0' />
          <div aria-hidden='true' className='absolute inset-0'>
            <CanvasGrid store={store} />
          </div>

          <div className='nx-content relative z-10 flex flex-col gap-10 md:min-h-0 md:flex-1 lg:flex-row lg:items-start lg:justify-between'>
            <div className='flex flex-col md:justify-center lg:max-w-[48%]'>
              {disciplines.length > 0 && (
                <m.div {...rise(0.3, reduce)} className='mb-5 flex sm:mb-6'>
                  <CraftLabel label={craftLabel} words={disciplines} interval={craftInterval} />
                </m.div>
              )}

              <m.div {...slide(reduce)} className='nx-title-col'>
                <EditableTitle
                  headingId={headingId}
                  text={title}
                  onText={setTitle}
                  editing={editing}
                  origin={origin}
                  onStart={handleStartEdit}
                  onDone={() => setEditing(false)}
                  interactive={tool === 'select' || tool === 'move'}
                  maxLength={titleMaxLength}
                  maxLines={titleMaxLines}
                  boxRef={titleBoxRef}
                />
              </m.div>

              {description && (
                <m.p
                  {...rise(0.55, reduce)}
                  className='text-foreground/70 mt-6 max-w-[34rem] text-base leading-relaxed min-[1900px]:text-[length:clamp(19px,1.03cqw,26px)] sm:mt-7 sm:text-lg md:max-w-[min(max(34rem,29.5cqw),44cqw)] md:text-base lg:text-[17px] xl:text-[19px]'
                >
                  {description}
                </m.p>
              )}

              {(primaryAction || secondaryAction) && (
                <m.div
                  {...rise(0.65, reduce)}
                  className='mt-8 flex flex-wrap items-center gap-3 sm:mt-9 sm:gap-4'
                >
                  {primaryAction && (
                    <FlowButton text={primaryAction.label} href={primaryAction.href} variant='primary' />
                  )}
                  {secondaryAction && (
                    <FlowButton text={secondaryAction.label} href={secondaryAction.href} variant='ghost' />
                  )}
                </m.div>
              )}
            </div>

            {rightContent && (
              <m.div
                {...rise(0.45, reduce)}
                className='relative z-20 flex shrink-0 items-center justify-center lg:w-[46%]'
              >
                {rightContent}
              </m.div>
            )}
          </div>

          {character && (
            <m.div
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.25, ease: EASE }}
              className='nx-figure'
            >
              <Character
                store={store}
                name={name}
                character={character}
                greeting={greeting}
                className='nx-figure-inner'
                hint={!CAPTURING.includes(tool) && !editing}
              />
              <div
                aria-hidden='true'
                className='from-background absolute inset-x-0 bottom-0 h-20 bg-linear-to-t to-transparent md:hidden'
              />
            </m.div>
          )}
        </m.div>

        <StatsRow stats={stats} interactive={!CAPTURING.includes(tool)} />
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*                                    Nexa                                    */
/* -------------------------------------------------------------------------- */

export const Nexa = ({
  brand,
  navLinks = [],
  status,
  title = 'YOUR\nNAME',
  description,
  disciplines = [],
  craftLabel,
  craftInterval = 2400,
  primaryAction,
  secondaryAction,
  stats = [],
  canvasLabel,
  greeting,
  character,
  rightContent,
  themes,
  defaultThemeId,
  titleMaxLength = 40,
  titleMaxLines = 4,
  maxZoom = 3.5,
  grid,
  gaze,
  brush,
  figure,
  displayFontFamily = DEFAULT_DISPLAY_FONT,
  bodyFontFamily = DEFAULT_BODY_FONT,
  viewportHeight = '100dvh',
  keyboardShortcuts = true,
  reducedMotion,
  className,
  style,
  ...rest
}: NexaProps) => {
  const headingId = useId()
  const systemReduce = useReducedMotion()
  const palette = themes && themes.length > 0 ? themes : DEFAULT_THEMES
  const initialThemeId = palette.find(item => item.id === defaultThemeId)?.id ?? palette[0].id
  const reduce = reducedMotion ?? systemReduce ?? false
  const hasNav = !!(brand || navLinks.length || status)
  const [themeId, setThemeId] = useState(initialThemeId)
  const theme = palette.find(item => item.id === themeId) ?? palette[0]

  useEffect(() => {
    const saved = loadSiteTheme()
    if (saved && palette.some(p => p.id === saved.id)) {
      setThemeId(saved.id)
    }
  }, [palette])

  const handleSetTheme = useCallback(
    (id: string) => {
      setThemeId(id)
      const next = palette.find(item => item.id === id)
      if (next) applySiteTheme(next)
    },
    [palette]
  )

  const gridOptions = useMemo(() => {
    const merged = { ...DEFAULT_GRID, ...grid }

    return { ...merged, cell: Math.max(8, merged.cell), fade: Math.max(1, merged.fade) }
  }, [grid])

  const gazeOptions = useMemo(() => {
    const merged = { ...DEFAULT_GAZE, ...gaze }

    return { ...merged, lag: Math.max(0.2, merged.lag), distance: Math.max(1, merged.distance) }
  }, [gaze])

  const brushOptions = useMemo(() => {
    const merged = { ...DEFAULT_BRUSH, ...brush }

    return { ...merged, width: Math.max(1, merged.width), life: Math.max(1, merged.life) }
  }, [brush])

  const placement = useMemo(() => ({ ...DEFAULT_FIGURE, ...figure }), [figure])

  const context = useMemo<NexaContextValue>(
    () => ({
      theme,
      themes: palette,
      defaultThemeId: initialThemeId,
      setTheme: handleSetTheme,
      reduce,
      grid: gridOptions,
      gaze: gazeOptions,
      brush: brushOptions
    }),
    [theme, palette, initialThemeId, handleSetTheme, reduce, gridOptions, gazeOptions, brushOptions]
  )

  const vars = {
    '--nx-accent': theme.accent,
    '--nx-accent-ink': theme.ink,
    '--nx-font-display': displayFontFamily,
    '--nx-font-sans': bodyFontFamily,
    '--nx-vh': viewportHeight,
    '--nx-cell': `${gridOptions.cell}px`,
    '--nx-grid-line': `${gridOptions.line * 100}%`,
    '--nx-fig-h': placement.height,
    '--nx-fig-cap': placement.widthCap,
    '--nx-fig-centre': placement.centre,
    '--nx-fig-clear': `${placement.clearance}px`,
    '--nx-tab-cap': placement.tabletCap,
    '--nx-tab-centre': placement.tabletCentre,
    '--nx-tab-clear': `${placement.tabletClearance}px`,
    '--nx-cropped': placement.cropped / 100,
    '--nx-fig-min': `${placement.stackedMin}px`,
    '--nx-fig-max': `${placement.stackedMax}px`
  } as CSSProperties

  return (
    <div
      {...rest}
      data-slot='nexa'
      data-reduced={reduce}
      data-nav={hasNav ? undefined : 'off'}
      style={{ ...vars, ...style }}
      className={cn('bg-background text-foreground w-full overflow-x-clip antialiased', className)}
    >
      <style>{NEXA_CSS}</style>
      <NexaContext.Provider value={context}>
        <LazyMotion features={domMax}>
          {hasNav && <Navbar brand={brand} navLinks={navLinks} status={status} />}
          <Hero
            headingId={headingId}
            title={title}
            description={description}
            disciplines={disciplines}
            craftLabel={craftLabel}
            craftInterval={craftInterval}
            primaryAction={primaryAction}
            secondaryAction={secondaryAction}
            stats={stats}
            canvasLabel={canvasLabel}
            greeting={greeting}
            character={character}
            rightContent={rightContent}
            titleMaxLength={titleMaxLength}
            titleMaxLines={titleMaxLines}
            maxZoom={maxZoom}
            keyboardShortcuts={keyboardShortcuts}
          />
        </LazyMotion>
      </NexaContext.Provider>
    </div>
  )
}

export default Nexa
