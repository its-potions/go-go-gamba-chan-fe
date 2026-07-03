/** Standard playing-card suits */
export type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades'

/** Card ranks in ascending order of value */
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A'

/** A single playing card */
export interface Card {
  suit: Suit
  rank: Rank
  /** Numeric value for sorting/comparison (2–14, A=14) */
  numericValue: number
}

/** A deck is an array of Cards */
export type Deck = Card[]

/** Hand rankings from weakest to strongest */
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

/** Result of evaluating a 5-card hand */
export interface HandEvaluation {
  rank: HandRank
  /** Tiebreaker values descending — first element is the primary kicker */
  kickers: number[]
}

/** Player actions available in Blackjack */
export type BlackjackAction = 'hit' | 'stand' | 'double' | 'split'

/** Player actions available in Texas Hold'em */
export type HoldemAction = 'check' | 'call' | 'bet' | 'raise' | 'fold'

/** Generic casino game outcome */
export type GameResult = 'player' | 'dealer' | 'push'