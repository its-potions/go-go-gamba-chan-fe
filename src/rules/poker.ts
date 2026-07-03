import type { Card, Deck, HandEvaluation } from './types'
import { HandRank } from './types'
import type { HoldemAction } from './types'
import { dealCard } from './blackjack'

// ── Re-export deck utilities for consistent import ──
export { createDeck, shuffle, dealCard } from './blackjack'

/** Deal 2 hole cards per player from the deck */
export function dealHoleCards(deck: Deck, count: number = 2): Card[] {
  const cards: Card[] = []
  for (let i = 0; i < count; i++) {
    const card = dealCard(deck)
    if (card) cards.push(card)
  }
  return cards
}

/** Deal N community cards from the deck */
export function dealCommunity(deck: Deck, count: number): Card[] {
  const cards: Card[] = []
  for (let i = 0; i < count; i++) {
    const card = dealCard(deck)
    if (card) cards.push(card)
  }
  return cards
}

/** Evaluate the best 5-card hand from 7 available cards (2 hole + 5 community) */
export function evaluateHand(hole: Card[], community: Card[]): HandEvaluation {
  const allCards = [...hole, ...community]
  if (allCards.length < 5) {
    const sorted = [...allCards].sort((a, b) => b.numericValue - a.numericValue)
    return { rank: HandRank.HighCard, kickers: sorted.map(c => c.numericValue) }
  }

  // Generate all C(7,5) = 21 combinations and pick the best
  let best: HandEvaluation = { rank: HandRank.HighCard, kickers: [] }

  for (let i = 0; i < allCards.length; i++) {
    for (let j = i + 1; j < allCards.length; j++) {
      for (let k = j + 1; k < allCards.length; k++) {
        for (let l = k + 1; l < allCards.length; l++) {
          for (let m = l + 1; m < allCards.length; m++) {
            const hand = [allCards[i], allCards[j], allCards[k], allCards[l], allCards[m]]
            const evaluation = evaluate5(hand)
            if (compareEvaluations(evaluation, best) > 0) {
              best = evaluation
            }
          }
        }
      }
    }
  }

  return best
}

/** Evaluate a single 5-card hand */
function evaluate5(cards: Card[]): HandEvaluation {
  const values = cards.map(c => c.numericValue).sort((a, b) => b - a)
  const suits = cards.map(c => c.suit)

  const isFlush = suits.every(s => s === suits[0])
  const isStraight = checkStraight(values)
  const counts = getRankCounts(values)

  if (isFlush && isStraight && values[0] === 14 && values[4] === 10) {
    return { rank: HandRank.RoyalFlush, kickers: values }
  }
  if (isFlush && isStraight) {
    return { rank: HandRank.StraightFlush, kickers: values }
  }
  if (counts[0].count === 4) {
    return { rank: HandRank.FourOfAKind, kickers: [counts[0].value, counts[1].value] }
  }
  if (counts[0].count === 3 && counts.length >= 2 && counts[1].count === 2) {
    return { rank: HandRank.FullHouse, kickers: [counts[0].value, counts[1].value] }
  }
  if (isFlush) {
    return { rank: HandRank.Flush, kickers: values }
  }
  if (isStraight) {
    return { rank: HandRank.Straight, kickers: values }
  }
  if (counts[0].count === 3) {
    const kickers = [counts[0].value, ...counts.slice(1).map(c => c.value)]
    return { rank: HandRank.ThreeOfAKind, kickers }
  }
  if (counts[0].count === 2 && counts.length >= 2 && counts[1].count === 2) {
    const kickers = [counts[0].value, counts[1].value, counts[2]?.value ?? 0]
    return { rank: HandRank.TwoPair, kickers }
  }
  if (counts[0].count === 2) {
    const kickers = [counts[0].value, ...counts.slice(1).map(c => c.value)]
    return { rank: HandRank.Pair, kickers }
  }
  return { rank: HandRank.HighCard, kickers: values }
}

/** Check if values form a straight */
function checkStraight(values: number[]): boolean {
  for (let i = 1; i < values.length; i++) {
    if (values[i] !== values[i - 1] - 1) {
      // Wheel check: A-2-3-4-5
      return values[0] === 14 && values[1] === 5 && values[2] === 4 && values[3] === 3 && values[4] === 2
    }
  }
  return true
}

/** Get rank counts sorted by count desc, then value desc */
function getRankCounts(values: number[]): { value: number; count: number }[] {
  const freq: Record<number, number> = {}
  for (const v of values) {
    freq[v] = (freq[v] ?? 0) + 1
  }
  return Object.entries(freq)
    .map(([value, count]) => ({ value: Number(value), count }))
    .sort((a, b) => b.count - a.count || b.value - a.value)
}

/** Compare two hand evaluations. Returns >0 if a wins, <0 if b wins, 0 if tie */
function compareEvaluations(a: HandEvaluation, b: HandEvaluation): number {
  if (a.rank !== b.rank) return a.rank - b.rank
  for (let i = 0; i < Math.min(a.kickers.length, b.kickers.length); i++) {
    if (a.kickers[i] !== b.kickers[i]) return a.kickers[i] - b.kickers[i]
  }
  return 0
}

/** Compare two hands, returns >0 if hand1 wins */
export function compareHands(
  hole1: Card[], community1: Card[],
  hole2: Card[], community2: Card[],
): number {
  return compareEvaluations(evaluateHand(hole1, community1), evaluateHand(hole2, community2))
}

/** Get a human-readable name for a HandEvaluation */
export function handRankName(evaluation: HandEvaluation): string {
  const names: Record<HandRank, string> = {
    [HandRank.HighCard]: 'High Card',
    [HandRank.Pair]: 'Pair',
    [HandRank.TwoPair]: 'Two Pair',
    [HandRank.ThreeOfAKind]: 'Three of a Kind',
    [HandRank.Straight]: 'Straight',
    [HandRank.Flush]: 'Flush',
    [HandRank.FullHouse]: 'Full House',
    [HandRank.FourOfAKind]: 'Four of a Kind',
    [HandRank.StraightFlush]: 'Straight Flush',
    [HandRank.RoyalFlush]: 'Royal Flush',
  }
  return names[evaluation.rank]
}

// ── Betting Round States ──
export type BettingRound = 'pre-flop' | 'flop' | 'turn' | 'river' | 'showdown'

/** Simple AI decision for Texas Hold'em */
export function aiDecision(
  hole: Card[],
  community: Card[],
  _pot: number,
  _aiStack: number,
  currentBet: number,
): HoldemAction {
  const handEval = evaluateHand(hole, community)
  const handStrength = handEval.rank

  // Strong hands (pair or better) — bet/raise
  if (handStrength >= HandRank.Pair) {
    return 'raise'
  }

  // Marginal hands (high cards) — call or check
  const highestKicker = handEval.kickers[0] ?? 0
  if (highestKicker >= 12) {
    return currentBet === 0 ? 'bet' : 'call'
  }

  // Weak hands
  if (currentBet === 0) {
    return 'check'
  }

  return 'fold'
}