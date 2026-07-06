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

// ── Generic Player Profile (works across ALL casino games) ──

/** Player play styles that affect AI decision-making */
export type PlayStyle =
  | 'tight-aggressive'    // Plays few hands, bets aggressively
  | 'tight-passive'       // Plays few hands, calls more than bets
  | 'loose-aggressive'    // Plays many hands, bets aggressively
  | 'loose-passive'       // Plays many hands, calls frequently
  | 'maniac'             // High variance, unpredictable
  | 'rock'               // Very conservative, only premium hands

/** Generic player profile - works across ALL casino games */
export interface PlayerProfile {
  id: string;                      // 'gamba-chan', 'ai-1', 'ai-2', etc.
  name: string;                    // Display name
  isHuman: boolean;                // false for all AI players

  // Core stats that affect ALL games (0-100 scale)
  skill: number;                   // Overall gambling skill (affects decision quality)
  riskTolerance: number;           // 0=conservative, 100=aggressive (bet sizing, bluffing)
  intuition: number;               // Read accuracy (poker), pattern recognition (slots)
  luck: number;                    // RNG favorability (subtle, <5% swing)
  fatigue: number;                 // 0=fresh, 100=exhausted (performance decay over time)

  // Game-specific experience levels (0-10000+ XP)
  experience: Partial<Record<GameType, number>>;

  // Personality/play style (affects AI decisions)
  playStyle: PlayStyle;

  // Current game state (transient)
  currentChips: number;
  totalChips: number;              // Starting chips for the session
}

/** Gamba-Chan specific profile (player character) */
export interface GambaChanProfile extends PlayerProfile {
  isHuman: false;
  level: number;                   // 1-50 (unlocks over time)
  skillPoints: number;             // Points to distribute on level up
  unlockedTraits: string[];        // Special abilities unlocked by level
  friendshipLevel: number;         // Affects story/unlockables
}

/** Poker-specific game state for AI decisions */
export interface PokerAIContext {
  pot: number;
  currentBet: number;
  round: 'pre-flop' | 'flop' | 'turn' | 'river';
  opponentCount: number;
  activePlayers: number;           // Players still in the hand
  position: number;                // 0=dealer, 1=small blind, etc.
  handNumber: number;              // Which hand is being played
}

/** XP gain sources */
export interface XPSource {
  type: 'win' | 'good-play' | 'bluff-success' | 'time-played';
  amount: number;
}