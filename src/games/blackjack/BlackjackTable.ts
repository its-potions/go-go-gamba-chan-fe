import { Container, Graphics, Text, TextStyle } from 'pixi.js'
import type { Card } from '../../rules/types'
import { createCardSprite, CARD_SCALE, CARD_WIDTH } from './CardSprite'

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
const DEALER_LABEL_Y = 34     // dealer label from canvas top
const DEALER_CARDS_Y = 56     // cards below dealer label
const SCORE_PAD = 18          // padding from right felt edge for scores
const BOTTOM_MARGIN = 14      // fixed gap from player cards to felt bottom

export class BlackjackTable {
  private container: Container
  private felt!: Graphics
  private dealerLabel!: Text
  private playerLabel!: Text
  private dealerCardSlots: Container
  private playerCardSlots: Container
  private dealerCards: Container
  private playerCards: Container
  private playerValueText!: Text
  private dealerValueText!: Text
  private resultText!: Text

  constructor(stage: Container) {
    this.container = new Container({ label: 'blackjack-table' })
    this.dealerCards = new Container({ label: 'dealer-cards' })
    this.playerCards = new Container({ label: 'player-cards' })
    this.dealerCardSlots = new Container({ label: 'dealer-card-slots' })
    this.playerCardSlots = new Container({ label: 'player-card-slots' })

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

    // Card containers
    this.container.addChild(this.dealerCardSlots)
    this.dealerCardSlots.addChild(this.dealerCards)

    this.container.addChild(this.playerCardSlots)
    this.playerCardSlots.addChild(this.playerCards)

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
    const feltRight = w - PAD
    const scoreX = feltRight - SCORE_PAD
    const playerCardsY = h - PAD - BOTTOM_MARGIN - CARD_H
    const playerLabelY = playerCardsY - 22

    // Felt
    this.felt.clear()
    this.felt.roundRect(PAD, PAD, w - PAD * 2, h - PAD * 2, CORNER_RADIUS)
    this.felt.fill({ color: FELT_COLOR })
    this.felt.stroke({ width: 2, color: FELT_BORDER })

    // Labels — centered
    this.dealerLabel.position.set(w / 2, DEALER_LABEL_Y)
    this.playerLabel.position.set(w / 2, playerLabelY)

    // Card rows — centered
    this.dealerCardSlots.position.set(w / 2, DEALER_CARDS_Y)
    this.dealerCards.position.set(0, 0)
    this.positionCardRow(this.dealerCards)

    this.playerCardSlots.position.set(w / 2, playerCardsY)
    this.playerCards.position.set(0, 0)
    this.positionCardRow(this.playerCards)

    // Scores — right edge with padding
    this.dealerValueText.position.set(scoreX, DEALER_CARDS_Y + CARD_H + 4)
    this.playerValueText.position.set(scoreX, playerCardsY + CARD_H + 4)

    // Result — center
    this.resultText.position.set(w / 2, h * 0.48)
  }

  private positionCardRow(row: Container): void {
    const count = row.children.length
    if (count === 0) return
    const cardW = CARD_WIDTH * CARD_SCALE
    const totalW = count * cardW + (count - 1) * CARD_GAP
    const startX = -totalW / 2 + cardW / 2

    for (let i = 0; i < count; i++) {
      row.children[i].position.set(startX + i * (cardW + CARD_GAP), 0)
    }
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
    this.playerCards.removeChildren()
    this.dealerCards.removeChildren()
    this.playerValueText.text = ''
    this.dealerValueText.text = ''
    this.hideResult()
  }

  destroy(): void {
    this.container.removeFromParent()
    this.container.destroy({ children: true })
  }
}