import { Assets, Sprite, Texture } from 'pixi.js'
import type { Card, Suit } from '../../rules/types'

export const CARD_WIDTH = 165
export const CARD_HEIGHT = 250
export const CARD_SCALE = 0.27

/** Maps our Suit type to the filename prefix */
const SUIT_MAP: Record<Suit, string> = {
  clubs: 'C',
  diamonds: 'D',
  hearts: 'H',
  spades: 'S',
}

/** Build the asset key for a card PNG */
function cardAssetKey(card: Card): string {
  const suit = SUIT_MAP[card.suit]
  return `/cards/${suit}${card.rank}.png`
}

/** Asset key for the card back */
const BACK_BLUE_KEY = '/cards/Back_Blue.png'

/** Preload all card textures from the public/cards/ folder */
export async function loadCardAssets(): Promise<void> {
  const assets = new Set<string>()

  const suits: Suit[] = ['clubs', 'diamonds', 'hearts', 'spades']
  const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']

  for (const suit of suits) {
    for (const rank of ranks) {
      const card: Card = {
        suit,
        rank: rank as Card['rank'],
        numericValue: 0,
      }
      assets.add(cardAssetKey(card))
    }
  }
  assets.add(BACK_BLUE_KEY)

  await Assets.load([...assets])
}

/** Get a cached texture for a card */
export function getCardTexture(card: Card): Texture {
  return Texture.from(cardAssetKey(card))
}

/** Get the card back texture */
export function getBackTexture(): Texture {
  return Texture.from(BACK_BLUE_KEY)
}

/** Create a PixiJS Sprite for a card */
export function createCardSprite(card: Card, faceUp: boolean = true): Sprite {
  const texture = faceUp ? getCardTexture(card) : getBackTexture()
  const sprite = new Sprite({
    texture,
    anchor: { x: 0.5, y: 0.5 },
    scale: CARD_SCALE,
  })
  return sprite
}