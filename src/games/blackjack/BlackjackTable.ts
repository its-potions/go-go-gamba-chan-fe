import { Container, Graphics, Text, TextStyle } from 'pixi.js'
import type { Card } from '../../rules/types'
import { createCardSprite, CARD_SCALE, CARD_WIDTH } from './CardSprite'

const FELT_COLOR = 0x0d6b3f
const FELT_BORDER = 0xc8a86e
const TEXT_COLOR = '#f0e6d3'

const labelStyle = new TextStyle({
  fontFamily: 'Segoe UI, system-ui, sans-serif',
  fontSize: 13,
  fill: TEXT_COLOR,
  fontWeight: '600',
})

const valueStyle = new TextStyle({
  fontFamily: 'Segoe UI, system-ui, sans-serif',
  fontSize: 22,
  fill: '#ffffff',
  fontWeight: '700',
})

const resultStyle = new TextStyle({
  fontFamily: 'Segoe UI, system-ui, sans-serif',
  fontSize: 18,
  fill: '#ffd700',
  fontWeight: '700',
})

const betStyle = new TextStyle({
  fontFamily: 'Segoe UI, system-ui, sans-serif',
  fontSize: 14,
  fill: '#ffd700',
  fontWeight: '600',
})

const DEALER_LABEL = 'Dealer'
const PLAYER_LABEL = 'You'

export class BlackjackTable {
  private container: Container
  private felt!: Graphics
  private dealerLabel!: Text
  private playerLabel!: Text
  private dealerCardSlots: Container
  private playerCardSlots: Container
  private dealerCards: Container
  private playerCards: Container
  private handValueText!: Text
  private betText!: Text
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
    // Felt table
    this.felt = new Graphics()
    this.container.addChild(this.felt)

    // Dealer area
    this.dealerLabel = new Text({ text: DEALER_LABEL, style: labelStyle })
    this.dealerLabel.anchor.set(0.5, 0)
    this.container.addChild(this.dealerLabel)

    this.container.addChild(this.dealerCardSlots)
    this.dealerCardSlots.addChild(this.dealerCards)

    // Player area
    this.playerLabel = new Text({ text: PLAYER_LABEL, style: labelStyle })
    this.playerLabel.anchor.set(0.5, 0)
    this.container.addChild(this.playerLabel)

    this.container.addChild(this.playerCardSlots)
    this.playerCardSlots.addChild(this.playerCards)

    // Hand value
    this.handValueText = new Text({ text: '', style: valueStyle })
    this.handValueText.anchor.set(0.5, 0)
    this.container.addChild(this.handValueText)

    // Result text
    this.resultText = new Text({ text: '', style: resultStyle })
    this.resultText.anchor.set(0.5, 0)
    this.resultText.visible = false
    this.container.addChild(this.resultText)

    // Bet text
    this.betText = new Text({ text: '', style: betStyle })
    this.betText.anchor.set(0.5, 0)
    this.container.addChild(this.betText)
  }

  /** Recalculate layout when the canvas resizes */
  setTableSize(w: number, h: number): void {
    const pad = 12
    const cornerRadius = 14

    // Felt background
    this.felt.clear()
    this.felt.roundRect(pad, pad, w - pad * 2, h - pad * 2, cornerRadius)
    this.felt.fill({ color: FELT_COLOR })
    this.felt.stroke({ width: 2, color: FELT_BORDER })

    // Dealer label at 20% from top
    this.dealerLabel.position.set(w / 2, pad + 18)
    // Player label at 65% from top
    this.playerLabel.position.set(w / 2, h * 0.62)

    // Dealer card row — center horizontally, ~28% from top
    this.dealerCardSlots.position.set(w / 2, pad + 36)
    this.dealerCards.position.set(0, 0)
    this.positionCardRow(this.dealerCards)

    // Player card row — center horizontally, ~74% from top
    this.playerCardSlots.position.set(w / 2, h * 0.70)
    this.playerCards.position.set(0, 0)
    this.positionCardRow(this.playerCards)

    // Hand value below player cards
    this.handValueText.position.set(w / 2, h * 0.88)

    // Result text center screen
    this.resultText.position.set(w / 2, h * 0.48)

    // Bet text at top-right
    this.betText.position.set(w - pad - 8, pad + 18)
  }

  /** Center a container's children horizontally */
  private positionCardRow(row: Container): void {
    const count = row.children.length
    if (count === 0) return
    const cardW = CARD_WIDTH * CARD_SCALE
    const gap = 8
    const totalW = count * cardW + (count - 1) * gap
    const startX = -totalW / 2 + cardW / 2

    for (let i = 0; i < count; i++) {
      row.children[i].position.set(startX + i * (cardW + gap), 0)
    }
  }

  /** Render the player's hand */
  renderPlayerCards(cards: Card[]): void {
    this.playerCards.removeChildren()
    for (const card of cards) {
      const sprite = createCardSprite(card, true)
      if (sprite) this.playerCards.addChild(sprite)
    }
    this.positionCardRow(this.playerCards)
    console.log(`[Table] player cards: ${this.playerCards.children.length}`)
  }

  /** Render the dealer's hand. Set showHole=true after stand to flip the hole card */
  renderDealerCards(cards: Card[], showHole: boolean = false): void {
    this.dealerCards.removeChildren()
    for (let i = 0; i < cards.length; i++) {
      const faceUp = i === 0 || showHole // First card face up, rest face up after stand
      const sprite = createCardSprite(cards[i], faceUp)
      if (sprite) this.dealerCards.addChild(sprite)
    }
    this.positionCardRow(this.dealerCards)
    console.log(`[Table] dealer cards: ${this.dealerCards.children.length}`)
  }

  /** Update the hand value display */
  updateScore(value: string): void {
    this.handValueText.text = value
  }

  /** Update the bet display */
  updateBet(amount: number): void {
    this.betText.text = amount > 0 ? `Bet: ${amount}` : ''
  }

  /** Show a result message (e.g. "You win!", "Bust!", "Blackjack!") */
  showResult(text: string): void {
    this.resultText.text = text
    this.resultText.visible = true
  }

  /** Hide result text */
  hideResult(): void {
    this.resultText.visible = false
  }

  /** Clear all cards and reset text */
  clear(): void {
    this.playerCards.removeChildren()
    this.dealerCards.removeChildren()
    this.handValueText.text = ''
    this.hideResult()
  }

  /** Remove from stage and clean up */
  destroy(): void {
    this.container.removeFromParent()
    this.container.destroy({ children: true })
  }
}