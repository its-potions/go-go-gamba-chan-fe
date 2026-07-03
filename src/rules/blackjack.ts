import type { Card, Deck, Suit, Rank, GameResult } from './types'

/** Rank-to-numeric-value mapping */
const RANK_VALUES: Record<Rank, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8,
  '9': 9, '10': 10, 'J': 10, 'Q': 10, 'K': 10, 'A': 11,
}

const SUITS: Suit[] = ['hearts', 'diamonds', 'clubs', 'spades']
const RANKS: Rank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']

/** Create a standard 52-card deck */
export function createDeck(): Deck {
  const deck: Deck = []
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank, numericValue: RANK_VALUES[rank] })
    }
  }
  return deck
}

/** Fisher-Yates shuffle (mutates the deck in place) */
export function shuffle(deck: Deck): Deck {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

/** Create a shuffled multi-deck shoe (default 6 decks) */
export function createShoe(decks: number = 6): Deck {
  const shoe: Deck = []
  for (let i = 0; i < decks; i++) {
    shoe.push(...createDeck())
  }
  return shuffle(shoe)
}

/** Deal the top card from the deck */
export function dealCard(deck: Deck): Card | undefined {
  return deck.pop()
}

/** Hand value result */
export interface HandValue {
  soft: number   // ace counted as 11
  hard: number   // aces counted as 1
  best: number   // best valid value (<=21, or lowest if bust)
}

/** Calculate the value of a Blackjack hand */
export function handValue(hand: Card[]): HandValue {
  let total = 0
  let aceCount = 0

  for (const card of hand) {
    if (card.rank === 'A') {
      aceCount++
      total += 11
    } else {
      total += card.numericValue
    }
  }

  // Convert aces from 11→1 until under 21 or no more aces
  let soft = total
  let hard = total
  while (hard > 21 && aceCount > 0) {
    hard -= 10
    aceCount--
  }

  return {
    soft,
    hard: hard,
    best: hard > 21 ? soft : hard,
  }
}

/** Check if a hand is a natural Blackjack (ace + 10-value in exactly 2 cards) */
export function isBlackjack(hand: Card[]): boolean {
  return hand.length === 2 && handValue(hand).best === 21
}

/** Check if a hand is bust (over 21) */
export function isBust(hand: Card[]): boolean {
  return handValue(hand).best > 21
}

/** Check if the hand can be split (two cards of equal rank) */
export function canSplit(hand: Card[]): boolean {
  return hand.length === 2 && hand[0].rank === hand[1].rank
}

/** Check if the hand can double down (exactly 2 cards) */
export function canDouble(hand: Card[]): boolean {
  return hand.length === 2
}

/** Dealer AI: plays their hand according to standard casino rules */
export function dealerPlay(hand: Card[], deck: Deck): Card[] {
  const result = [...hand]
  while (handValue(result).best < 17) {
    const card = dealCard(deck)
    if (card) result.push(card)
    else break
  }
  return result
}

/** Determine the winner between player and dealer hands */
export function determineWinner(player: Card[], dealer: Card[]): GameResult {
  const playerBust = isBust(player)
  const dealerBust = isBust(dealer)
  const playerBJ = isBlackjack(player)
  const dealerBJ = isBlackjack(dealer)

  if (playerBust) return 'dealer'
  if (dealerBust) return 'player'

  const playerVal = handValue(player).best
  const dealerVal = handValue(dealer).best

  if (playerBJ && !dealerBJ) return 'player'
  if (dealerBJ && !playerBJ) return 'dealer'
  if (playerVal > dealerVal) return 'player'
  if (dealerVal > playerVal) return 'dealer'
  return 'push'
}

/** Calculate payout multiplier for a winning hand */
export function payout(result: GameResult, bet: number, isPlayerBlackjack: boolean): number {
  if (result === 'push') return bet
  if (result === 'player') {
    return isPlayerBlackjack ? Math.floor(bet * 1.5) + bet : bet * 2
  }
  return 0 // lose
}