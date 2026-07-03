import { Sprite, Texture, ImageSource } from 'pixi.js'
import type { Card, Suit } from '../../rules/types'

// Actual card PNG dimensions are 290×400
export const CARD_WIDTH = 290
export const CARD_HEIGHT = 400
export const CARD_SCALE = 0.20

const SUIT_PREFIX: Record<Suit, string> = {
  clubs: 'C',
  diamonds: 'D',
  hearts: 'H',
  spades: 'S',
}

function cardFilename(card: Card): string {
  return `${SUIT_PREFIX[card.suit]}${card.rank}.png`
}

/** Local cache: filename → Texture (not PixiJS's global Cache) */
const localCache = new Map<string, Texture>()
let backTexture: Texture | null = null
let loaded = false

// Pre-load all asset URLs using Vite's import.meta.glob
// This creates a map of filename -> URL at build time
const assetMap = new Map<string, string>()

// Use eager glob to get all PNG files and their URLs
const modules = import.meta.glob('../../assets/playing_cards/cards/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

// Populate the asset map
for (const [path, url] of Object.entries(modules)) {
  const filename = path.split('/').pop()!
  assetMap.set(filename, url)
  console.log(`[CardSprite] Mapped: ${filename} -> ${url}`)
}

function getAssetUrl(filename: string): string {
  const url = assetMap.get(filename)
  if (!url) {
    console.error(`[CardSprite] No asset URL found for: ${filename}`)
    // Fallback - try to construct URL manually
    return new URL(`../../assets/playing_cards/cards/${filename}`, import.meta.url).href
  }
  return url
}

export async function loadCardAssets(): Promise<void> {
  if (loaded) return
  loaded = true

  const suits: Suit[] = ['clubs', 'diamonds', 'hearts', 'spades']
  const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']

  // Helper: load a single image → Texture
  const loadOne = (filename: string, key: string): Promise<boolean> =>
    new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        try {
          const tex = new Texture({ source: new ImageSource({ resource: img }) })
          if (key === 'back') {
            backTexture = tex
          } else {
            localCache.set(key, tex)
          }
          resolve(true)
        } catch (e) {
          console.warn(`[CardSprite] Texture creation failed: ${filename}`, e)
          resolve(false)
        }
      }
      img.onerror = () => {
        console.warn(`[CardSprite] Image load failed: ${filename}`)
        resolve(false)
      }
      img.src = getAssetUrl(filename)
    })

  // Load back first
  await loadOne('Back_Blue.png', 'back')

  // Load all 52 cards
  let okCount = 0
  const promises = []
  for (const suit of suits) {
    for (const rank of ranks) {
      const card: Card = { suit, rank: rank as Card['rank'], numericValue: 0 }
      const filename = cardFilename(card)
      promises.push(loadOne(filename, filename).then(r => { if (r) okCount++ }))
    }
  }
  await Promise.all(promises)

  console.log(`[CardSprite] loaded: back=${!!backTexture}, cards=${okCount}/52`)
}

export function getCardTexture(card: Card): Texture | null {
  const key = cardFilename(card)
  return localCache.get(key) ?? null
}

export function getBackTexture(): Texture | null {
  return backTexture
}

export function createCardSprite(card: Card, faceUp: boolean = true): Sprite | null {
  const texture = faceUp ? getCardTexture(card) : getBackTexture()
  if (!texture) {
    console.warn(`[CardSprite] missing texture for ${card.suit} ${card.rank}`)
    return null
  }
  return new Sprite({ texture, anchor: 0.5, scale: CARD_SCALE })
}