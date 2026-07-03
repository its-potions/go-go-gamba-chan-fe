import { Container, Graphics, Text, TextStyle } from 'pixi.js'
import type { Card } from '../../rules/types'
import { createCardSprite, CARD_SCALE, CARD_WIDTH } from './CardSprite'
import { handValue } from '../../rules/blackjack'

// ── Visual constants ──
const FELT_COLOR = 0x0d6b3f
const FELT_BORDER = 0xc8a86e
const TEXT_COLOR = '#f0e6d3'
const FONT = 'Segoe UI, system-ui, sans-serif'

const labelStyle = new TextStyle({
  fontFamily: FONT,
  fontSize: 13,
  fill: TEXT_COLOR,
  fontWeight: '600',
})

const valueStyle = new TextStyle({
  fontFamily: FONT,
  fontSize: 22,
  fill: '#ffffff',
  fontWeight: '700',
})

const resultStyle = new TextStyle({
  fontFamily: FONT,
  fontSize: 16,
  fill: '#ffd700',
  fontWeight: '700',
})

// ── Layout constants ──
const PAD = 12
const CORNER_RADIUS = 14
const CARD_GAP = 8
const CARD_H = 400 * CARD_SCALE // 68px at 0.17
const CARD_TOP_OFFSET = CARD_H / 2  // cards have center anchor, so visual top is half height above position
const LABEL_H = 18              // approximate label text height
const LABEL_CARD_GAP = 4        // gap between a label and its card row
const SCORE_PAD = 18            // padding from right felt edge for scores

export class BlackjackTable {
  private container: Container
  private felt!: Graphics
  private dealerLabel!: Text
  private playerLabel!: Text
  private dealerCardSlots: Container
  private playerCardSlots: Container  // Holds all player hand containers
  private dealerCards: Container
  private playerHands: Container[] = []  // Multiple hands for split
  private activeHandBorder: Graphics  // Visual indicator for active hand
  private playerValueTexts: Text[] = []
  private dealerValueText!: Text
  private resultText!: Text
  private currentActiveIndex: number = 0

  constructor(stage: Container) {
    this.container = new Container({ label: 'blackjack-table' })
    this.dealerCards = new Container({ label: 'dealer-cards' })
    this.dealerCardSlots = new Container({ label: 'dealer-card-slots' })
    this.playerCardSlots = new Container({ label: 'player-card-slots' })
    this.activeHandBorder = new Graphics()

    this.buildScene()
    stage.addChild(this.container)
  }

  private buildScene(): void {
    this.felt = new Graphics()
    this.container.addChild(this.felt)

    // Labels — centered
    this.dealerLabel = new Text({ text: 'Dealer', style: labelStyle })
    this.dealerLabel.anchor.set(0.5, 0)
    this.container.addChild(this.dealerLabel)

    this.playerLabel = new Text({ text: 'You', style: labelStyle })
    this.playerLabel.anchor.set(0.5, 0)
    this.container.addChild(this.playerLabel)

    // Dealer card container
    this.container.addChild(this.dealerCardSlots)
    this.dealerCardSlots.addChild(this.dealerCards)

    // Player card container (holds multiple hand containers)
    this.container.addChild(this.playerCardSlots)

    // Active hand border (drawn around the current hand)
    this.activeHandBorder.visible = false
    this.playerCardSlots.addChild(this.activeHandBorder)

    // Hand values — right-aligned, felt edge minus padding
    this.dealerValueText = new Text({ text: '', style: valueStyle })
    this.dealerValueText.anchor.set(1, 1)
    this.container.addChild(this.dealerValueText)

    this.playerValueText = new Text({ text: '', style: valueStyle })
    this.playerValueText.anchor.set(1, 1)
    this.container.addChild(this.playerValueText)

    // Result overlay
    this.resultText = new Text({ text: '', style: resultStyle })
    this.resultText.anchor.set(0.5, 0)
    this.resultText.visible = false
    this.container.addChild(this.resultText)
  }

  setTableSize(w: number, h: number): void {
    // ── Simple vertical layout ──
    // Order from top to bottom:
    // "Dealer" label → Dealer cards → "You" label → Your cards
    // Use fixed gaps for predictable spacing
    // NOTE: Gaps are adjusted to keep card visual centers at fixed positions
    // Dealer center at y=88, Player center at y=206 (from scale 0.17)
    // When CARD_SCALE changes, recalculate these gaps to keep centers fixed

    const labelToCardsGap = 6   // Space between label and cards (adjusted for scale 0.20)
    const betweenHandsGap = 14  // Space between dealer cards and "You" label (adjusted for scale 0.20)

    // Start positioning from top with padding
    const dealerLabelY = PAD * 2
    const dealerCardsY = dealerLabelY + LABEL_H + labelToCardsGap
    const playerLabelY = dealerCardsY + CARD_H + betweenHandsGap
    const playerCardsY = playerLabelY + LABEL_H + labelToCardsGap

    const feltRight = w - PAD
    const scoreX = feltRight - SCORE_PAD

    // Felt
    this.felt.clear()
    this.felt.roundRect(PAD, PAD, w - PAD * 2, h - PAD * 2, CORNER_RADIUS)
    this.felt.fill({ color: FELT_COLOR })
    this.felt.stroke({ width: 2, color: FELT_BORDER })

    // Labels — centered
    this.dealerLabel.position.set(w / 2, dealerLabelY)
    this.playerLabel.position.set(w / 2, playerLabelY)

    // Card rows — centered
    // Cards have center anchor (0.5), so offset by half height to align visual top
    this.dealerCardSlots.position.set(w / 2, dealerCardsY + CARD_TOP_OFFSET)
    this.dealerCards.position.set(0, 0)
    this.positionCardRow(this.dealerCards)

    this.playerCardSlots.position.set(w / 2, playerCardsY + CARD_TOP_OFFSET)

    // Position all player hands
    this.positionAllHands(w)

    // Scores — right edge with padding (position below visual bottom of cards)
    this.dealerValueText.position.set(scoreX, dealerCardsY + CARD_H + 4)
    this.playerValueText.position.set(scoreX, playerCardsY + CARD_H + 4)

    // Result — center
    this.resultText.position.set(w / 2, h * 0.48)
  }

  private positionCardRow(row: Container): void {
    const count = row.children.length
    if (count === 0) return
    const cardW = CARD_WIDTH * CARD_SCALE

    // Overlap first 2 cards by 50%, 3rd+ at normal spacing
    if (count >= 3) {
      const overlap = cardW * 0.5  // 50% overlap
      const totalW = cardW + overlap + cardW + CARD_GAP
      const startX = -totalW / 2 + cardW / 2

      row.children[0].position.set(startX, 0)
      row.children[1].position.set(startX + overlap, 0)
      for (let i = 2; i < count; i++) {
        row.children[i].position.set(startX + overlap + cardW + CARD_GAP + (i - 2) * (cardW + CARD_GAP), 0)
      }
    } else {
      const totalW = count * cardW + (count - 1) * CARD_GAP
      const startX = -totalW / 2 + cardW / 2

      for (let i = 0; i < count; i++) {
        row.children[i].position.set(startX + i * (cardW + CARD_GAP), 0)
      }
    }
  }

  private positionAllHands(w: number): void {
    const handCount = this.playerHands.length
    if (handCount === 0) return

    // Space hands horizontally
    const handSpacing = 180  // pixels between hand centers
    const totalWidth = (handCount - 1) * handSpacing
    const startX = -totalWidth / 2

    for (let i = 0; i < handCount; i++) {
      const handContainer = this.playerHands[i]
      handContainer.position.set(startX + i * handSpacing, 0)
      this.positionCardRow(handContainer)
    }
  }

  renderPlayerHands(hands: Card[][], activeIndex: number): void {
    // Clear old hands
    this.playerCardSlots.removeChildren()
    this.playerHands = []

    // If only one hand, render normally (no border needed)
    if (hands.length === 1) {
      const handContainer = new Container({ label: 'player-hand-0' })
      for (const card of hands[0]) {
        const sprite = createCardSprite(card, true)
        if (sprite) handContainer.addChild(sprite)
      }
      this.positionCardRow(handContainer)
      this.playerHands.push(handContainer)
      this.playerCardSlots.addChild(handContainer)
      this.activeHandBorder.visible = false
      this.updatePlayerScore(`${handValue(hands[0]).best}`)
      return
    }

    // Multiple hands (split) - show them side by side with labels
    for (let i = 0; i < hands.length; i++) {
      const handContainer = new Container({ label: `player-hand-${i}` })

      for (const card of hands[i]) {
        const sprite = createCardSprite(card, true)
        if (sprite) handContainer.addChild(sprite)
      }

      this.positionCardRow(handContainer)
      this.playerHands.push(handContainer)
      this.playerCardSlots.addChild(handContainer)

      // Add hand label (only visible during split)
      const label = new Text({ text: `Hand ${i + 1}`, style: labelStyle })
      label.anchor.set(0.5, 1)
      label.position.set(0, -CARD_H / 2 - 4)
      label.visible = hands.length > 1
      handContainer.addChild(label)
    }

    // Re-add the active hand border on top
    this.playerCardSlots.addChild(this.activeHandBorder)

    // Position all hands
    const w = this.container.parent?.width ?? 800
    this.positionAllHands(w)

    // Set active hand (show border)
    this.setActiveHand(activeIndex)

    // Update player score display
    this.updatePlayerScore(`${handValue(hands[activeIndex]).best}`)
  }

  setActiveHand(index: number): void {
    this.currentActiveIndex = index
    this.activeHandBorder.visible = true

    // Draw border around active hand
    const handContainer = this.playerHands[index]
    if (!handContainer) return

    const cardCount = handContainer.children.length
    const cardW = CARD_WIDTH * CARD_SCALE
    const totalW = cardCount * cardW + (cardCount - 1) * CARD_GAP
    const padding = 10

    this.activeHandBorder.clear()
    this.activeHandBorder.rect(-totalW / 2 - padding, -CARD_H / 2 - padding, totalW + padding * 2, CARD_H + padding * 2)
    this.activeHandBorder.stroke({ width: 3, color: 0xffd700 })
  }

  renderPlayerCards(cards: Card[]): void {
    this.playerCards.removeChildren()
    for (const card of cards) {
      const sprite = createCardSprite(card, true)
      if (sprite) this.playerCards.addChild(sprite)
    }
    this.positionCardRow(this.playerCards)
  }

  renderDealerCards(cards: Card[], showHole: boolean = false): void {
    this.dealerCards.removeChildren()
    for (let i = 0; i < cards.length; i++) {
      const faceUp = i === 0 || showHole
      const sprite = createCardSprite(cards[i], faceUp)
      if (sprite) this.dealerCards.addChild(sprite)
    }
    this.positionCardRow(this.dealerCards)
  }

  updatePlayerScore(value: string): void {
    this.playerValueText.text = value
    this.playerValueText.visible = true
  }

  updateDealerScore(value: string): void {
    this.dealerValueText.text = value
  }

  showResult(text: string): void {
    this.resultText.text = text
    this.resultText.visible = true
  }

  hideResult(): void {
    this.resultText.visible = false
  }

  clear(): void {
    // Clear player hands
    this.playerCardSlots.removeChildren()
    this.playerHands = []
    this.playerValueTexts = []
    this.activeHandBorder.visible = false

    // Re-add the border for next use
    this.playerCardSlots.addChild(this.activeHandBorder)

    // Clear dealer cards
    this.dealerCards.removeChildren()

    this.dealerValueText.text = ''
    this.hideResult()
  }

  destroy(): void {
    this.container.removeFromParent()
    this.container.destroy({ children: true })
  }
}