// ── Poker Hand Evaluation ──
// Evaluates Texas Hold'em hands and compares them

import type { Card } from './types'

// ── Hand Rank (higher = better) ──
export enum HandRank {
  HighCard = 0,
  Pair = 1,
  TwoPair = 2,
  ThreeOfAKind = 3,
  Straight = 4,
  Flush = 5,
  FullHouse = 6,
  FourOfAKind = 7,
  StraightFlush = 8,
  RoyalFlush = 9,
}

// ── Hand Evaluation ──
export interface HandEvaluation {
  rank: HandRank
  kickers: number[] // Cards that contribute to the hand, sorted by importance
}

// ── Rank Values (for sorting) ──
const RANK_VALUES: Record<string, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8,
  '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14,
}

// ── Get Rank Value ──
function getRankValue(rank: string): number {
  return RANK_VALUES[rank] || 0
}

// ── Evaluate Hand (2 hole + 5 community = best 5-card hand) ──
export function evaluateHand(holeCards: Card[], communityCards: Card[]): HandEvaluation {
  const allCards = [...holeCards, ...communityCards]

  if (allCards.length < 5) {
    return { rank: HandRank.HighCard, kickers: allCards.map(c => getRankValue(c.rank)) }
  }

  // Check for each hand type (from highest to lowest)
  const flushCheck = checkFlush(allCards)
  const straightCheck = checkStraight(allCards)

  // Royal Flush / Straight Flush
  if (flushCheck && straightCheck) {
    const flushCards = getFlushCards(allCards)
    const straight = findStraight(flushCards)
    if (straight) {
      const highCard = Math.max(...straight.map(c => getRankValue(c.rank)))
      if (highCard === 14) {
        return { rank: HandRank.RoyalFlush, kickers: [14] }
      }
      return { rank: HandRank.StraightFlush, kickers: [highCard] }
    }
  }

  // Four of a Kind
  const fourKind = checkNOfAKind(allCards, 4)
  if (fourKind) {
    const quadRank = fourKind[0]
    const kicker = allCards
      .filter(c => getRankValue(c.rank) !== quadRank)
      .map(c => getRankValue(c.rank))
      .sort((a, b) => b - a)[0]
    return { rank: HandRank.FourOfAKind, kickers: [quadRank, kicker] }
  }

  // Full House
  const threeKind = checkNOfAKind(allCards, 3)
  const pair = checkNOfAKind(allCards, 2)
  if (threeKind && pair) {
    return { rank: HandRank.FullHouse, kickers: [threeKind[0], pair[0]] }
  }

  // Flush
  if (flushCheck) {
    const flushCards = getFlushCards(allCards)
    const kickers = flushCards
      .map(c => getRankValue(c.rank))
      .sort((a, b) => b - a)
      .slice(0, 5)
    return { rank: HandRank.Flush, kickers }
  }

  // Straight
  if (straightCheck) {
    const allCardsSorted = [...allCards].sort((a, b) => getRankValue(b.rank) - getRankValue(a.rank))
    const straight = findStraight(allCardsSorted)
    if (straight) {
      const highCard = Math.max(...straight.map(c => getRankValue(c.rank)))
      return { rank: HandRank.Straight, kickers: [highCard] }
    }
  }

  // Three of a Kind
  if (threeKind) {
    const tripRank = threeKind[0]
    const kickers = allCards
      .filter(c => getRankValue(c.rank) !== tripRank)
      .map(c => getRankValue(c.rank))
      .sort((a, b) => b - a)
      .slice(0, 2)
    return { rank: HandRank.ThreeOfAKind, kickers: [tripRank, ...kickers] }
  }

  // Two Pair
  const twoPair = checkTwoPair(allCards)
  if (twoPair) {
    const [highPair, lowPair] = twoPair
    const kicker = allCards
      .filter(c => getRankValue(c.rank) !== highPair && getRankValue(c.rank) !== lowPair)
      .map(c => getRankValue(c.rank))
      .sort((a, b) => b - a)[0]
    return { rank: HandRank.TwoPair, kickers: [highPair, lowPair, kicker || 0] }
  }

  // Pair
  if (pair) {
    const pairRank = pair[0]
    const kickers = allCards
      .filter(c => getRankValue(c.rank) !== pairRank)
      .map(c => getRankValue(c.rank))
      .sort((a, b) => b - a)
      .slice(0, 3)
    return { rank: HandRank.Pair, kickers: [pairRank, ...kickers] }
  }

  // High Card
  const kickers = allCards
    .map(c => getRankValue(c.rank))
    .sort((a, b) => b - a)
    .slice(0, 5)
  return { rank: HandRank.HighCard, kickers }
}

// ── Check Flush ──
function checkFlush(cards: Card[]): boolean {
  const suitCounts: Record<string, number> = {}
  for (const card of cards) {
    suitCounts[card.suit] = (suitCounts[card.suit] || 0) + 1
  }
  return Object.values(suitCounts).some(count => count >= 5)
}

// ── Get Flush Cards ──
function getFlushCards(cards: Card[]): Card[] {
  const suitCounts: Record<string, Card[]> = {}
  for (const card of cards) {
    if (!suitCounts[card.suit]) suitCounts[card.suit] = []
    suitCounts[card.suit].push(card)
  }
  for (const suit in suitCounts) {
    if (suitCounts[suit].length >= 5) {
      return suitCounts[suit]
    }
  }
  return []
}

// ── Check Straight ──
function checkStraight(cards: Card[]): boolean {
  const values = cards.map(c => getRankValue(c.rank)).sort((a, b) => b - a)
  const uniqueValues = [...new Set(values)]

  // Check for A-2-3-4-5 straight
  if (uniqueValues.includes(14) && uniqueValues.includes(2) &&
      uniqueValues.includes(3) && uniqueValues.includes(4) &&
      uniqueValues.includes(5)) {
    return true
  }

  // Check for normal straight
  for (let i = 0; i <= uniqueValues.length - 5; i++) {
    if (uniqueValues[i] - uniqueValues[i + 4] === 4) {
      return true
    }
  }

  return false
}

// ── Find Straight ──
function findStraight(cards: Card[]): Card[] | null {
  const values = cards.map(c => ({ card: c, value: getRankValue(c.rank) }))
  const uniqueValues = values.filter((v, i, arr) =>
    arr.findIndex(u => u.value === v.value) === i
  ).sort((a, b) => b.value - a.value)

  // Check for A-2-3-4-5 straight
  if (uniqueValues.some(v => v.value === 14) && uniqueValues.some(v => v.value === 2) &&
      uniqueValues.some(v => v.value === 3) && uniqueValues.some(v => v.value === 4) &&
      uniqueValues.some(v => v.value === 5)) {
    const lowStraight = uniqueValues.filter(v => v.value <= 5)
    return lowStraight.slice(0, 5).map(v => v.card)
  }

  // Check for normal straight
  for (let i = 0; i <= uniqueValues.length - 5; i++) {
    if (uniqueValues[i].value - uniqueValues[i + 4].value === 4) {
      return uniqueValues.slice(i, i + 5).map(v => v.card)
    }
  }

  return null
}

// ── Check N of a Kind ──
function checkNOfAKind(cards: Card[], n: number): number[] | null {
  const rankCounts: Record<number, number> = {}
  for (const card of cards) {
    const value = getRankValue(card.rank)
    rankCounts[value] = (rankCounts[value] || 0) + 1
  }

  const matches = Object.entries(rankCounts)
    .filter(([_, count]) => count >= n)
    .map(([rank, _]) => parseInt(rank))
    .sort((a, b) => b - a)

  return matches.length > 0 ? matches : null
}

// ── Check Two Pair ──
function checkTwoPair(cards: Card[]): number[] | null {
  const pair = checkNOfAKind(cards, 2)
  if (pair && pair.length >= 2) {
    return [pair[0], pair[1]]
  }
  return null
}

// ── Compare Evaluations (returns positive if a > b) ──
export function compareEvaluations(a: HandEvaluation, b: HandEvaluation): number {
  if (a.rank !== b.rank) {
    return a.rank - b.rank
  }

  // Same rank - compare kickers
  for (let i = 0; i < Math.min(a.kickers.length, b.kickers.length); i++) {
    if (a.kickers[i] !== b.kickers[i]) {
      return a.kickers[i] - b.kickers[i]
    }
  }

  return 0
}

// ── Hand Rank Name ──
export function handRankName(evaluation: HandEvaluation): string {
  const rankNames: Record<HandRank, string> = {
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

  return rankNames[evaluation.rank] || 'Unknown'
}
