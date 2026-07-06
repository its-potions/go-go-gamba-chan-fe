// ── Play Style Implementations ──
// Each play style has unique decision-making logic for poker

import type { AIDecisionParams } from './decisionEngine'

// ── Helper Functions ──

function isPreFlop(round: string): boolean {
  return round === 'pre-flop'
}

function isPostFlop(round: string): boolean {
  return ['flop', 'turn', 'river'].includes(round)
}

// ── Tight-Aggressive ──
// Plays few hands, bets aggressively

export function tightAggressive(params: AIDecisionParams): string {
  const { handStrength, round, currentBet } = params

  // Pre-flop: Only play premium hands (top 15%)
  if (isPreFlop(round)) {
    if (handStrength >= 0.7) {
      // Premium hand - raise
      return currentBet === 0 ? 'bet' : 'raise'
    }
    if (handStrength >= 0.5) {
      // Good hand - call
      return currentBet === 0 ? 'call' : 'call'
    }
    // Fold weak hands
    return currentBet === 0 ? 'check' : 'fold'
  }

  // Post-flop: Aggressive with strong hands
  if (handStrength >= 0.6) {
    return currentBet === 0 ? 'bet' : 'raise'
  }

  if (handStrength >= 0.4) {
    return currentBet === 0 ? 'check' : 'call'
  }

  return currentBet === 0 ? 'check' : 'fold'
}

// ── Tight-Passive ──
// Plays few hands, calls more than bets

export function tightPassive(params: AIDecisionParams): string {
  const { handStrength, round, currentBet } = params

  // Pre-flop: Premium hands only
  if (isPreFlop(round)) {
    if (handStrength >= 0.7) {
      return currentBet === 0 ? 'call' : 'call' // Call instead of raise
    }
    if (handStrength >= 0.5) {
      return currentBet === 0 ? 'call' : 'call'
    }
    return currentBet === 0 ? 'check' : 'fold'
  }

  // Post-flop: Passive but will call with decent hands
  if (handStrength >= 0.5) {
    return currentBet === 0 ? 'check' : 'call'
  }

  if (handStrength >= 0.3) {
    return currentBet === 0 ? 'check' : 'call'
  }

  return currentBet === 0 ? 'check' : 'fold'
}

// ── Loose-Aggressive ──
// Plays many hands, bets aggressively

export function looseAggressive(params: AIDecisionParams): string {
  const { handStrength, round, currentBet } = params

  // Pre-flop: Play more hands (top 40%)
  if (isPreFlop(round)) {
    if (handStrength >= 0.4) {
      return currentBet === 0 ? 'bet' : 'raise'
    }
    if (handStrength >= 0.2) {
      return currentBet === 0 ? 'call' : 'call'
    }
    // Bluff occasionally
    if (Math.random() < 0.15) return 'raise'
    return currentBet === 0 ? 'check' : 'fold'
  }

  // Post-flop: Very aggressive
  if (handStrength >= 0.4) {
    return currentBet === 0 ? 'bet' : 'raise'
  }

  if (handStrength >= 0.2) {
    return currentBet === 0 ? 'bet' : 'call'
  }

  // Bluff more often
  if (Math.random() < 0.25) return 'bet'
  return currentBet === 0 ? 'check' : 'fold'
}

// ── Loose-Passive ──
// Plays many hands, calls frequently

export function loosePassive(params: AIDecisionParams): string {
  const { handStrength, round, currentBet } = params

  // Pre-flop: Play lots of hands
  if (isPreFlop(round)) {
    if (handStrength >= 0.3) {
      return currentBet === 0 ? 'call' : 'call'
    }
    return currentBet === 0 ? 'call' : 'call' // Call almost everything
  }

  // Post-flop: Call with anything decent
  if (handStrength >= 0.3) {
    return currentBet === 0 ? 'check' : 'call'
  }

  if (handStrength >= 0.15) {
    return currentBet === 0 ? 'check' : 'call'
  }

  return currentBet === 0 ? 'check' : 'fold'
}

// ── Maniac ──
// High variance, unpredictable

export function maniac(params: AIDecisionParams): string {
  const { handStrength, currentBet } = params

  // Random high-variance decisions
  const random = Math.random()

  if (random < 0.3) {
    // 30% chance to raise regardless of hand
    return currentBet === 0 ? 'bet' : 'raise'
  }

  if (random < 0.6) {
    // 30% chance to call
    return currentBet === 0 ? 'call' : 'call'
  }

  if (random < 0.85) {
    // 25% chance to fold
    return currentBet === 0 ? 'check' : 'fold'
  }

  // 15% chance to make skill-based decision
  if (handStrength >= 0.5) return 'raise'
  if (handStrength >= 0.3) return currentBet === 0 ? 'call' : 'call'
  return currentBet === 0 ? 'check' : 'fold'
}

// ── Rock ──
// Very conservative, only premium hands

export function rock(params: AIDecisionParams): string {
  const { handStrength, round, currentBet } = params

  // Pre-flop: Only premium hands (top 10%)
  if (isPreFlop(round)) {
    if (handStrength >= 0.8) {
      return currentBet === 0 ? 'raise' : 'raise'
    }
    if (handStrength >= 0.6) {
      return currentBet === 0 ? 'call' : 'call'
    }
    return currentBet === 0 ? 'check' : 'fold'
  }

  // Post-flop: Only continue with very strong hands
  if (handStrength >= 0.7) {
    return currentBet === 0 ? 'bet' : 'raise'
  }

  if (handStrength >= 0.5) {
    return currentBet === 0 ? 'check' : 'call'
  }

  return currentBet === 0 ? 'check' : 'fold'
}

// ── Route to Play Style ──

export function routeToPlayStyle(params: AIDecisionParams): string {
  const { playStyle } = params

  switch (playStyle) {
    case 'tight-aggressive':
      return tightAggressive(params)
    case 'tight-passive':
      return tightPassive(params)
    case 'loose-aggressive':
      return looseAggressive(params)
    case 'loose-passive':
      return loosePassive(params)
    case 'maniac':
      return maniac(params)
    case 'rock':
      return rock(params)
    default:
      // Default to tight-aggressive
      return tightAggressive(params)
  }
}
