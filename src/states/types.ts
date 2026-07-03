/** The casino games available in the app */
export type GameType = 'slots' | 'blackjack' | 'roulette' | 'poker'

/** Top-level views/screens the user can navigate to */
export type ViewType = 'casino' | 'shop' | 'leaderboard' | 'title'

/** Outcome of a resolved bet */
export type Outcome = 'win' | 'lose' | 'push'

/** A single bet placed by the player */
export interface BetEntry {
  game: GameType
  amount: number
  outcome: Outcome
  payout: number
  timestamp: number
}

/** An active or scheduled in-game event */
export interface GameEvent {
  id: string
  name: string
  /** Multiplier applied during the event (e.g. 2 = double coins) */
  multiplier: number
  expiresAt: number
}