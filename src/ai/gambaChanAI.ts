// ── Gamba-Chan Specific AI ──
// Handles Gamba-Chan's AI decisions and leveling system

import type { Card } from '../rules/types'
import type { GambaChanProfile, PokerAIContext } from '../states/types'
import { makePokerDecision } from './decisionEngine'
import { evaluateHand } from '../rules/poker'

// ── Level Configuration ──

interface LevelConfig {
  minLevel: number
  maxLevel: number
  playStyle: string
  description: string
  unlockedTraits: string[]
}

const LEVEL_CONFIGS: LevelConfig[] = [
  { minLevel: 1, maxLevel: 10, playStyle: 'tight-passive', description: 'Beginner - playing it safe', unlockedTraits: [] },
  { minLevel: 11, maxLevel: 20, playStyle: 'tight-aggressive', description: 'Learning fundamentals', unlockedTraits: ['basic-bluff'] },
  { minLevel: 21, maxLevel: 30, playStyle: 'loose-aggressive', description: 'More confident', unlockedTraits: ['position-awareness', 'pot-odds-calculation'] },
  { minLevel: 31, maxLevel: 40, playStyle: 'tight-aggressive', description: 'Refined player', unlockedTraits: ['opponent-modeling', 'advanced-bluff'] },
  { minLevel: 41, maxLevel: 50, playStyle: 'balanced', description: 'Master level', unlockedTraits: ['balanced-range', 'icm-awareness', 'gto-approx'] },
]

// ── Gamba-Chan Profile Management ──

/**
 * Get Gamba-Chan's profile adjusted by her level
 */
export function getGambaChanProfile(level: number, currentChips: number = 1000): GambaChanProfile {
  // Calculate stats based on level
  const skill = Math.min(30 + level * 1.2, 90) // Caps at 90
  const riskTolerance = 50 + Math.sin(level * 0.1) * 20 // Oscillates as she "learns"
  const intuition = Math.min(20 + level * 1.5, 85) // Caps at 85
  const luck = Math.min(level * 0.5, 10) // Max 10 luck (subtle)

  // Determine play style based on level
  const config = LEVEL_CONFIGS.find(c => level >= c.minLevel && level <= c.maxLevel)
    ?? LEVEL_CONFIGS[LEVEL_CONFIGS.length - 1]

  return {
    id: 'gamba-chan',
    name: 'Gamba-Chan',
    isHuman: false,
    skill,
    riskTolerance,
    intuition,
    luck,
    fatigue: 0, // Reset each game
    experience: { poker: level * 100, blackjack: 0, slots: 0, roulette: 0 },
    playStyle: config.playStyle as any,
    currentChips,
    totalChips: 1000,
    level,
    skillPoints: level * 3,
    unlockedTraits: config.unlockedTraits,
    friendshipLevel: Math.floor(level / 5),
  }
}

/**
 * Get the play style for Gamba-Chan's current level
 */
export function getPlayStyleForLevel(level: number): string {
  const config = LEVEL_CONFIGS.find(c => level >= c.minLevel && level <= c.maxLevel)
  return config?.playStyle ?? 'tight-passive'
}

/**
 * Get unlocked traits for a given level
 */
export function getUnlockedTraits(level: number): string[] {
  const traits: string[] = []

  for (const config of LEVEL_CONFIGS) {
    if (level >= config.minLevel) {
      traits.push(...config.unlockedTraits)
    }
  }

  return [...new Set(traits)] // Remove duplicates
}

// ── Gamba-Chan Poker Decision ──

/**
 * Make a poker decision as Gamba-Chan
 * Takes into account her level, unlocked traits, and current game state
 */
export function gambaChanPokerDecision(
  level: number,
  hand: Card[],
  community: Card[],
  gameState: PokerAIContext,
  currentChips: number = 1000,
): string {
  // Get base profile adjusted by level
  const profile = getGambaChanProfile(level, currentChips)

  // Get base decision from generic AI engine
  const baseDecision = makePokerDecision(profile, hand, community, gameState)

  // Apply level-specific adjustments
  let finalDecision = baseDecision

  // Level 5+: Basic bluffing
  if (level >= 5 && profile.unlockedTraits.includes('basic-bluff')) {
    finalDecision = maybeBluff(profile, hand, community, gameState, baseDecision)
  }

  // Level 10+: Position awareness
  if (level >= 10 && profile.unlockedTraits.includes('position-awareness')) {
    finalDecision = adjustForPosition(finalDecision, gameState.position, profile)
  }

  // Level 15+: Pot odds calculation
  if (level >= 15 && profile.unlockedTraits.includes('pot-odds-calculation')) {
    finalDecision = adjustForPotOdds(finalDecision, gameState, profile)
  }

  // Level 20+: Opponent modeling
  if (level >= 20 && profile.unlockedTraits.includes('opponent-modeling')) {
    // TODO: Implement opponent modeling adjustments
  }

  // Level 25+: Advanced bluffing
  if (level >= 25 && profile.unlockedTraits.includes('advanced-bluff')) {
    finalDecision = maybeAdvancedBluff(profile, hand, community, gameState, finalDecision)
  }

  return finalDecision
}

// ── Decision Modifiers ──

/**
 * Maybe bluff based on hand strength and game state
 */
function maybeBluff(
  profile: GambaChanProfile,
  hand: Card[],
  community: Card[],
  gameState: PokerAIContext,
  baseDecision: string,
): string {
  const handEval = evaluateHand(hand, community)
  const handStrength = handEval.rank / 9

  // Bluff more when hand is weak
  if (handStrength < 0.3 && gameState.currentBet === 0) {
    const bluffChance = 0.1 + (profile.riskTolerance / 100) * 0.15
    if (Math.random() < bluffChance) {
      return 'bet'
    }
  }

  return baseDecision
}

/**
 * Adjust decision based on table position
 */
function adjustForPosition(
  decision: string,
  position: number,
  profile: GambaChanProfile,
): string {
  // Late position (closer to dealer) = can play more hands
  if (position <= 1) { // Dealer or button
    if (decision === 'fold') return 'call' // Play more hands in late position
  }

  return decision
}

/**
 * Adjust decision based on pot odds
 */
function adjustForPotOdds(
  decision: string,
  gameState: PokerAIContext,
  profile: GambaChanProfile,
): string {
  // Simple pot odds: if pot is large compared to bet, more likely to call
  const potOdds = gameState.pot / (gameState.currentBet + 1)

  if (potOdds > 3 && decision === 'fold') {
    return 'call' // Pot is too good to fold
  }

  return decision
}

/**
 * Advanced bluffing for higher levels
 */
function maybeAdvancedBluff(
  profile: GambaChanProfile,
  hand: Card[],
  community: Card[],
  gameState: PokerAIContext,
  baseDecision: string,
): string {
  const handEval = evaluateHand(hand, community)
  const handStrength = handEval.rank / 9

  // Semi-bluff: bet with drawing hands
  if (handStrength >= 0.2 && handStrength < 0.5 && gameState.currentBet === 0) {
    const bluffChance = 0.15 + (profile.riskTolerance / 100) * 0.2
    if (Math.random() < bluffChance) {
      return 'raise'
    }
  }

  return baseDecision
}

// ── XP and Leveling ──

/**
 * Calculate XP gain for Gamba-Chan
 */
export function calculatePokerXP(
  won: boolean,
  handRank: number,
  bluffed: boolean,
  actionsCount: number,
): number {
  let xp = 0

  // Base XP for playing
  xp += 10

  // Win bonus
  if (won) xp += 100

  // Hand strength bonus
  xp += handRank * 10

  // Bluff bonus
  if (bluffed && won) xp += 50

  // Participation (per action)
  xp += actionsCount * 2

  return xp
}

/**
 * Check if Gamba-Chan should level up
 */
export function shouldLevelUp(currentXP: number, currentLevel: number): boolean {
  const xpForNextLevel = (currentLevel + 1) * 1000
  return currentXP >= xpForNextLevel
}
