// ── Core AI Decision Engine ──
// Generic interface for AI decision-making across all casino games

import type { Card } from '../rules/types'
import type { PlayerProfile, PokerAIContext } from '../states/types'
import { evaluateHand, type HandEvaluation } from '../rules/poker'
import { routeToPlayStyle, type AIDecisionParams as PlayStyleParams } from './playStyles'

// ── Hand Strength Evaluation (0-1 scale) ──

/**
 * Evaluate hand strength for poker (0-1 scale, where 1 is royal flush)
 * Uses the existing evaluateHand function and normalizes to 0-1
 */
export function evaluateHandStrength(hand: Card[], community: Card[]): number {
  const evaluation = evaluateHand(hand, community)

  // Normalize HandRank to 0-1 scale (RoyalFlush = 9, HighCard = 0)
  // Add kicker consideration for more granular strength
  const baseStrength = evaluation.rank / 9 // 0-1

  // Add kicker bonus (up to 0.05 per kicker, max 0.2)
  const kickerBonus = evaluation.kickers.slice(0, 3).reduce((bonus, kicker) => {
    return bonus + (kicker / 14) * 0.05
  }, 0)

  return Math.min(1, baseStrength + kickerBonus)
}

// ── Player Stat Modifiers ──

/**
 * Apply skill modifier to hand strength evaluation
 * Higher skill = more accurate assessment
 */
export function applySkillModifier(strength: number, skill: number): number {
  // Skill affects decision quality, not the actual hand strength
  // At low skill, decisions are more random (skill = 0: 50% random)
  // At high skill, decisions are optimal (skill = 100: 100% accurate)
  const accuracy = skill / 100

  // Add noise based on lack of skill
  const noise = (1 - accuracy) * (Math.random() - 0.5) * 0.3

  return Math.max(0, Math.min(1, strength + noise))
}

/**
 * Calculate position multiplier for poker
 * Late position (closer to dealer) is advantageous
 */
export function getPositionMultiplier(position: number, totalPlayers: number, intuition: number): number {
  // position: 0 = dealer (best), totalPlayers-1 = small blind (worst)
  const normalizedPosition = position / (totalPlayers - 1) // 0-1, where 0 is best

  // Base multiplier: late position allows slightly looser play
  const baseMultiplier = 1 + (1 - normalizedPosition) * 0.2

  // Intuition improves position awareness
  const intuitionBonus = (intuition / 100) * 0.1

  return baseMultiplier + intuitionBonus
}

// ── Pot Odds Calculation ──

/**
 * Calculate pot odds for poker betting decisions
 * Returns the ratio of call amount to potential winnings
 */
export function calculatePotOdds(pot: number, currentBet: number, playerChips: number): number {
  if (pot === 0) return 0

  const callAmount = currentBet // Simplified: assume currentBet is what we need to call
  const potentialWinnings = pot + callAmount

  return callAmount / potentialWinnings // 0-1, lower is better
}

// ── Opponent Modeling ──

/**
 * Simple opponent modeling based on their playing history
 * Only used when intuition is high enough
 */
export interface OpponentModel {
  id: string
  aggression: number // 0-1, how often they raise vs call
  tightness: number // 0-1, how often they fold vs play
  bluffFrequency: number // 0-1, estimated bluff frequency
}

export function modelOpponents(
  opponentHistory: Map<string, { actions: string[]; wins: number }>,
  intuition: number
): Map<string, OpponentModel> {
  if (intuition < 60) return new Map() // Not good enough to model opponents

  const models = new Map<string, OpponentModel>()

  for (const [id, history] of opponentHistory.entries()) {
    const totalActions = history.actions.length
    if (totalActions < 5) continue // Not enough data

    const raises = history.actions.filter(a => a === 'raise' || a === 'bet').length
    const calls = history.actions.filter(a => a === 'call' || a === 'check').length
    const folds = history.actions.filter(a => a === 'fold').length

    models.set(id, {
      id,
      aggression: raises / totalActions,
      tightness: 1 - (folds / totalActions),
      bluffFrequency: history.wins > 0 ? 0.1 : 0.2, // Simplified
    })
  }

  return models
}

// ── Core Decision Interface ──

export interface AIDecisionParams {
  handStrength: number
  riskTolerance: number
  playStyle: string
  position: number
  opponents: Map<string, OpponentModel> | null
  round: 'pre-flop' | 'flop' | 'turn' | 'river'
  potOdds: number
  stackRatio: number // playerChips / totalChips
  currentBet: number
  bigBlind: number
}

/**
 * Generic AI decision function for poker
 * Routes to play-style specific implementation
 */
export function makePokerDecision(
  profile: PlayerProfile,
  hand: Card[],
  community: Card[],
  gameState: PokerAIContext,
): string {
  // 1. Evaluate hand strength (0-1)
  const handStrength = evaluateHandStrength(hand, community)

  // 2. Apply player stats as modifiers
  const effectiveStrength = applySkillModifier(handStrength, profile.skill)

  // 3. Position-aware decision making
  const position = getPositionMultiplier(
    gameState.position,
    gameState.opponentCount + 1,
    profile.intuition
  )

  // 4. Calculate pot odds
  const potOdds = calculatePotOdds(
    gameState.pot,
    gameState.currentBet,
    profile.currentChips
  )

  // 5. Opponent modeling (if intuition > threshold)
  const opponentHistory = new Map() // TODO: pass actual history
  const opponentModels = profile.intuition > 60
    ? modelOpponents(opponentHistory, profile.intuition)
    : null

  // 6. Build decision params
  const params: AIDecisionParams = {
    handStrength: effectiveStrength,
    riskTolerance: profile.riskTolerance,
    playStyle: profile.playStyle,
    position,
    opponents: opponentModels,
    round: gameState.round,
    potOdds,
    stackRatio: profile.currentChips / profile.totalChips,
    currentBet: gameState.currentBet,
    bigBlind: 10, // TODO: get from game state
  }

  // 7. Route to play-style specific decision (from playStyles.ts)
  return routeToPlayStyle(params)
}
