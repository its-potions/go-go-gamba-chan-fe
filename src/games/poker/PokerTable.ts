// ── Poker Table Renderer (PixiJS) ──
// Renders the poker table, cards, chips, and player info

import * as PIXI from 'pixi.js'
import type { Card } from '../../rules/types'
import { createCardSprite, loadCardAssets } from '../shared/CardSprite'

// ── Constants ──
const TABLE_COLOR = 0x0d6b3f // Green felt
const TABLE_STROKE = 0xffd700 // Gold border

// Larger cards - allow them to be cut off at edges
const POKER_CARD_SCALE = 0.25 // ~72px wide, 100px tall
const CARD_WIDTH = 290 * POKER_CARD_SCALE
const CARD_HEIGHT = 400 * POKER_CARD_SCALE
const CARD_OVERLAP = CARD_WIDTH * 0.60 // 60% overlap for compact fan

export interface PokerPlayerRenderInfo {
  id: string
  name: string
  chips: number
  isActive: boolean
  isFolded: boolean
  position: number // 0-N for table position
  holeCards?: Card[] // Player's hole cards (for rendering)
}

export class PokerTable {
  private container: PIXI.Container
  private app: PIXI.Application | null = null
  private players: Map<string, PokerPlayerRenderInfo> = new Map()
  private communityCardSprites: PIXI.Sprite[] = []
  private playerCardSprites: Map<string, PIXI.Sprite[]> = new Map()
  private playerDisplays: Map<string, PIXI.Container> = new Map()
  private potText: PIXI.Text | null = null
  private assetsLoaded: boolean = false
  private playerCount: number = 0

  constructor() {
    this.container = new PIXI.Container()
  }

  // ── Initialization ──

  async init(app: PIXI.Application): Promise<void> {
    this.app = app

    // Load card assets
    if (!this.assetsLoaded) {
      await loadCardAssets()
      this.assetsLoaded = true
    }

    this.drawTable()
  }

  // ── Table Rendering ──

  private drawTable(): void {
    if (!this.app) return

    // Clear existing table graphics
    this.container.removeChildren()

    const graphics = new PIXI.Graphics()
    const centerX = this.app.screen.width / 2
    const centerY = this.app.screen.height / 2

    // Table size: use more of the screen
    // Position table slightly lower to give more space at bottom for Player 0
    const tableRadiusX = this.app.screen.width * 0.40
    const tableRadiusY = this.app.screen.height * 0.28

    // Draw oval table (poker table shape)
    graphics.ellipse(centerX, centerY, tableRadiusX, tableRadiusY)
    graphics.fill({ color: TABLE_COLOR })
    graphics.stroke({ width: 3, color: TABLE_STROKE })

    this.container.addChild(graphics)

    // Draw community card area (center)
    const cardAreaWidth = 5 * CARD_WIDTH + 4 * 12  // Space for 5 community cards
    const cardAreaHeight = CARD_HEIGHT + 20
    const communityArea = new PIXI.Graphics()
    communityArea.roundRect(
      centerX - cardAreaWidth / 2,
      centerY - cardAreaHeight / 2,
      cardAreaWidth,
      cardAreaHeight,
      8
    )
    communityArea.fill({ color: 0x0a552f, alpha: 0.25 })
    this.container.addChild(communityArea)

    // Pot is now displayed in DOM, not in PixiJS
    // (Removed to avoid duplicate display)

    // DEBUG: Log table dimensions
    console.log(`[PokerTable] drawTable:`, {
      centerX,
      centerY,
      tableRadiusX,
      tableRadiusY,
      screenWidth: this.app.screen.width,
      screenHeight: this.app.screen.height,
    })
  }

  // ── Player Management ──

  setPlayers(players: PokerPlayerRenderInfo[]): void {
    this.playerCount = players.length

    // Clear existing player displays
    for (const display of this.playerDisplays.values()) {
      this.container.removeChild(display)
    }
    this.playerDisplays.clear()
    this.players.clear()

    // Clear player card sprites
    for (const [, sprites] of this.playerCardSprites) {
      for (const sprite of sprites) {
        this.container.removeChild(sprite)
        sprite.destroy()
      }
    }
    this.playerCardSprites.clear()

    // Create new player displays
    for (const player of players) {
      this.players.set(player.id, player)
      this.createPlayerDisplay(player)

      // Render player's hole cards if available
      if (player.holeCards && player.holeCards.length > 0) {
        const isHuman = player.id === 'gamba-chan'
        this.renderPlayerCards(player.id, player.holeCards, isHuman)
      }
    }
  }

  private createPlayerDisplay(player: PokerPlayerRenderInfo): void {
    if (!this.app) return

    const container = new PIXI.Container()
    const width = this.app.screen.width
    const height = this.app.screen.height

    // Fixed positions based on player position (ignore table)
    let nameX: number
    let nameY: number
    let chipsX: number
    let chipsY: number
    let indicatorX: number
    let indicatorY: number

    if (player.position === 0) {
      // BOTTOM player (Gamba-Chan): info at BOTTOM LEFT
      nameX = 60
      nameY = height - 40
      chipsX = 60
      chipsY = height - 20
      indicatorX = 45
      indicatorY = nameY
    } else if (player.position === 1) {
      // TOP player (AI): info to the RIGHT of cards (not covering them)
      const cardRightX = width / 2 + CARD_WIDTH / 2 + 10
      nameX = cardRightX
      nameY = 15
      chipsX = cardRightX
      chipsY = 35
      indicatorX = cardRightX - 15
      indicatorY = nameY
    } else if (player.position === 2) {
      // LEFT player
      nameX = CARD_WIDTH + 10
      nameY = height / 2
      chipsX = nameX
      chipsY = height / 2 + 20
      indicatorX = CARD_WIDTH - 5
      indicatorY = nameY
    } else {
      // RIGHT player
      nameX = width - CARD_WIDTH - 10
      nameY = height / 2
      chipsX = nameX
      chipsY = height / 2 + 20
      indicatorX = width - CARD_WIDTH - 25
      indicatorY = nameY
    }

    // Player name text
    const nameText = new PIXI.Text({
      text: player.name,
      style: { fontSize: 13, fill: 0xf0e6d3, align: 'left' },
    })
    nameText.anchor.set(0, 0.5)
    nameText.x = nameX
    nameText.y = nameY
    container.addChild(nameText)

    // Chips text
    const chipsText = new PIXI.Text({
      text: `$${player.chips}`,
      style: { fontSize: 11, fill: 0xffd700, align: 'left' },
    })
    chipsText.anchor.set(0, 0.5)
    chipsText.x = chipsX
    chipsText.y = chipsY
    container.addChild(chipsText)

    // Active indicator (green dot)
    if (player.isActive) {
      const indicator = new PIXI.Graphics()
      indicator.circle(indicatorX, indicatorY, 5)
      indicator.fill({ color: 0x00ff00 })
      container.addChild(indicator)
    }

    this.container.addChild(container)
    this.playerDisplays.set(player.id, container)
  }

  private getPlayerPosition(index: number): { x: number; y: number } {
    if (!this.app) return { x: 0, y: 0 }

    const width = this.app.screen.width
    const height = this.app.screen.height
    const centerX = width / 2

    // Raw screen positioning - IGNORE TABLE
    // Position cards so they extend beyond screen edges (cut off)
    const positions = [
      { x: centerX, y: height - CARD_HEIGHT * 0.4 },      // Bottom: 40% of card visible from middle-up
      { x: centerX, y: -CARD_HEIGHT * 0.6 },              // Top: 40% of card visible from middle-down
      { x: CARD_WIDTH * 2, y: height / 2 },               // Left
      { x: width - CARD_WIDTH * 2, y: height / 2 },       // Right
    ]

    if (positions[index]) {
      console.log(`[PokerTable] getPlayerPosition(${index}):`, positions[index], { width, height })
      return positions[index]
    }

    // Fallback
    const radiusX = width * 0.35
    const radiusY = height * 0.35
    const centerY = height / 2
    const angle = (index / this.playerCount) * Math.PI * 2 - Math.PI / 2
    return {
      x: centerX + Math.cos(angle) * radiusX,
      y: centerY + Math.sin(angle) * radiusY,
    }
  }

  // ── Card Rendering ──

  renderCommunityCards(cards: Card[]): void {
    console.log(`[PokerTable] renderCommunityCards called with ${cards.length} cards`)

    // Clear existing community cards
    for (const sprite of this.communityCardSprites) {
      this.container.removeChild(sprite)
      sprite.destroy()
    }
    this.communityCardSprites = []

    if (!this.app) {
      console.warn('[PokerTable] No app available')
      return
    }

    if (!this.assetsLoaded) {
      console.warn('[PokerTable] Assets not loaded yet')
      return
    }

    const centerX = this.app.screen.width / 2
    const centerY = this.app.screen.height / 2

    // Community cards: PROPERLY centered (anchor=0.5 means sprite.y = card CENTER)
    const gap = 4
    const totalWidth = cards.length * CARD_WIDTH + (cards.length - 1) * gap
    const startX = centerX - totalWidth / 2
    const startY = centerY  // Card CENTER at screen center

    console.log(`[PokerTable] Rendering ${cards.length} community cards: startY=${startY}, centerY=${centerY}`)

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i]
      const sprite = createCardSprite(card, true)
      if (!sprite) continue

      sprite.x = startX + i * (CARD_WIDTH + gap)
      sprite.y = startY
      this.container.addChild(sprite)
      this.communityCardSprites.push(sprite)
    }
  }

  renderPlayerCards(playerId: string, cards: Card[], faceUp: boolean = false): void {
    if (!this.app || !this.assetsLoaded) return

    // Clear existing cards for this player
    const existingSprites = this.playerCardSprites.get(playerId)
    if (existingSprites) {
      for (const sprite of existingSprites) {
        this.container.removeChild(sprite)
        sprite.destroy()
      }
    }

    const player = this.players.get(playerId)
    if (!player) return

    const width = this.app.screen.width
    const height = this.app.screen.height
    const centerX = width / 2

    // Cards overlap for compact display
    const overlap = CARD_OVERLAP

    // With anchor=0.5: sprite.(x,y) = CARD CENTER
    // To center a hand of N cards at centerX:
    //   first card x = centerX - (N-1) * overlap / 2
    const handCenterOffset = (cards.length - 1) * overlap / 2

    let card0X: number
    let card0Y: number

    if (player.position === 0) {
      // BOTTOM player (Gamba-Chan): cards at BOTTOM, extend upward off screen
      // Show only bottom ~25% of cards (rest cut off above screen)
      card0X = centerX - handCenterOffset
      card0Y = height - CARD_HEIGHT * 0.25  // Card center 25% from bottom
    } else if (player.position === 1) {
      // TOP player (AI): cards at TOP, extend downward off screen
      // Show only top ~25% of cards (rest cut off below screen)
      card0X = centerX - handCenterOffset
      card0Y = CARD_HEIGHT * 0.25  // Card center 25% from top
    } else if (player.position === 2) {
      // Left player
      card0X = CARD_WIDTH
      card0Y = height / 2
    } else {
      // Right player
      card0X = width - CARD_WIDTH * 2
      card0Y = height / 2
    }

    // DEBUG
    console.log(`[PokerTable] renderPlayerCards - ${playerId} (pos ${player.position}):`, {
      card0X,
      card0Y,
      screenWidth: width,
      screenHeight: height,
    })

    const sprites: PIXI.Sprite[] = []
    for (let i = 0; i < cards.length; i++) {
      const sprite = createCardSprite(cards[i], faceUp)
      if (!sprite) continue

      sprite.x = card0X + i * overlap
      sprite.y = card0Y

      this.container.addChild(sprite)
      sprites.push(sprite)
    }

    this.playerCardSprites.set(playerId, sprites)
  }

  // ── Game State Updates ──

  updateActivePlayer(playerId: string): void {
    // Update active player indicator
    for (const [id, display] of this.playerDisplays) {
      // TODO: Update visual indicator (border, glow, etc.)
    }
  }

  updatePot(amount: number): void {
    if (this.potText) {
      this.potText.text = `Pot: $${amount}`
    }
  }

  // ── Lifecycle ──

  setTableSize(width: number, height: number): void {
    if (!this.app) return
    this.app.renderer.resize(width, height)
    this.drawTable()
  }

  clear(): void {
    // Clear all rendered elements
    for (const sprite of this.communityCardSprites) {
      this.container.removeChild(sprite)
      sprite.destroy()
    }
    this.communityCardSprites = []

    for (const sprites of this.playerCardSprites.values()) {
      for (const sprite of sprites) {
        this.container.removeChild(sprite)
        sprite.destroy()
      }
    }
    this.playerCardSprites.clear()

    for (const display of this.playerDisplays.values()) {
      this.container.removeChild(display)
      display.destroy()
    }
    this.playerDisplays.clear()
  }

  destroy(): void {
    this.clear()
    this.container.destroy()
  }

  getContainer(): PIXI.Container {
    return this.container
  }
}
