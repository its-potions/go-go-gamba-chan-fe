// ── Texas Hold'em Poker Rules ──
// WSOP-standard betting rules

import type { Card, Deck } from './types'
import { createDeck, shuffle, dealCard } from './blackjack'
import {
  evaluateHand,
  compareEvaluations,
  handRankName,
  type HandEvaluation,
} from './poker-eval'

// ── Types ──

export interface PokerPlayer {
  id: string
  holeCards: Card[]
  chips: number
  currentBet: number      // Chips committed this betting round
  totalBetThisRound: number
  isFolded: boolean
  isAllIn: boolean
  hasActed: boolean      // Whether this player has made a voluntary decision this round
}

export interface PokerGameState {
  pot: number
  currentBet: number      // Highest bet this round (what others must match)
  deck: Deck
  communityCards: Card[]
  players: PokerPlayer[]
  dealerIndex: number      // Index of dealer button
  activePlayerIndex: number
  round: BettingRound
  smallBlind: number
  bigBlind: number
  // ── Betting round tracking ──
  lastRaiser: number        // Index of last player who bet/raised
  actedPlayers: number[]   // Track which players have voluntarily acted
}

export type BettingRound = 'pre-flop' | 'flop' | 'turn' | 'river'
export type HoldemAction = 'check' | 'call' | 'bet' | 'raise' | 'fold'

// ── Initialize a New Poker Hand ──
export function startNewHand(
  players: PokerPlayer[],
  deck: Deck,
  dealerIndex: number,
  smallBlind: number,
  bigBlind: number,
): PokerGameState {
  const numPlayers = players.length

  // Reset player states
  for (const player of players) {
    player.holeCards = []
    player.currentBet = 0
    player.totalBetThisRound = 0
    player.isFolded = false
    player.isAllIn = false
    player.hasActed = false
  }

  // Post blinds
  const smallBlindIndex = (dealerIndex + 1) % numPlayers
  const bigBlindIndex = (dealerIndex + 2) % numPlayers

  // Deduct blinds (these are MANDATORY, not "actions")
  players[smallBlindIndex].chips -= smallBlind
  players[smallBlindIndex].currentBet = smallBlind
  players[smallBlindIndex].totalBetThisRound = smallBlind

  players[bigBlindIndex].chips -= bigBlind
  players[bigBlindIndex].currentBet = bigBlind
  players[bigBlindIndex].totalBetThisRound = bigBlind

  // Deal hole cards (2 per player)
  for (let i = 0; i < 2; i++) {
    for (const player of players) {
      const card = dealCard(deck)
      if (card) player.holeCards.push(card)
    }
  }

  // Determine first player to act (UTG = player after big blind)
  const firstToAct = (bigBlindIndex + 1) % numPlayers

  return {
    pot: smallBlind + bigBlind,
    currentBet: bigBlind,
    deck,
    communityCards: [],
    players,
    dealerIndex,
    activePlayerIndex: firstToAct,
    round: 'pre-flop',
    smallBlind,
    bigBlind,
    // IMPORTANT: Don't set lastRaiser yet - no one has "acted" (blinds are mandatory)
    lastRaiser: -1,
    actedPlayers: [],
  }
}

// ── Get Valid Actions for a Player ──
export function getValidActions(
  playerIndex: number,
  gameState: PokerGameState,
): HoldemAction[] {
  const player = gameState.players[playerIndex]
  if (!player || player.isFolded) return []

  const actions: HoldemAction[] = []

  if (gameState.currentBet === player.currentBet) {
    // No bet to match - can check or bet
    actions.push('check')

    // Can bet (open betting) if no bet yet this round
    if (gameState.currentBet === 0) {
      actions.push('bet')
    }
  } else {
    // There's a bet to match - can call or fold
    actions.push('call')
    actions.push('fold')
  }

  // Can raise if there's already a bet (and player has chips)
  if (gameState.currentBet > 0 && player.chips > gameState.currentBet - player.currentBet) {
    actions.push('raise')
  }

  return actions
}

// ── Execute a Player Action ──
export function executeAction(
  action: HoldemAction,
  playerIndex: number,
  gameState: PokerGameState,
): { gameState: PokerGameState; roundEnded: boolean; handEnded: boolean } {
  const player = gameState.players[playerIndex]
  if (!player || player.isFolded) {
    return { gameState, roundEnded: false, handEnded: false }
  }

  const newState = { ...gameState }

  // Mark this player as having acted voluntarily
  if (!newState.actedPlayers.includes(playerIndex)) {
    newState.actedPlayers.push(playerIndex)
  }
  player.hasActed = true

  // Track if this action was a bet/raise (changes the lastRaiser)
  let betOrRaiseMade = false

  switch (action) {
    case 'check': {
      // Can only check if no bet to match
      if (gameState.currentBet !== player.currentBet) {
        console.warn(`[poker.ts] Invalid check by player ${playerIndex}`)
        break
      }
      // Valid check - player chooses not to bet
      break
    }

    case 'call': {
      // Match the current bet
      const callAmount = gameState.currentBet - player.currentBet
      if (callAmount > 0 && player.chips >= callAmount) {
        player.chips -= callAmount
        player.currentBet += callAmount
        player.totalBetThisRound += callAmount
        newState.pot += callAmount
      } else {
        console.warn(`[poker.ts] Invalid call by player ${playerIndex}: callAmount=${callAmount}, chips=${player.chips}`)
      }
      break
    }

    case 'bet': {
      // Open betting (only if no bet yet this round)
      if (gameState.currentBet === 0) {
        const betAmount = gameState.bigBlind
        if (player.chips >= betAmount) {
          player.chips -= betAmount
          player.currentBet += betAmount
          player.totalBetThisRound += betAmount
          newState.pot += betAmount
          newState.currentBet = player.currentBet
          newState.lastRaiser = playerIndex
          betOrRaiseMade = true
          // Reset acted players - everyone must act on this bet
          newState.actedPlayers = [playerIndex]
        }
      } else {
        console.warn(`[poker.ts] Invalid bet by player ${playerIndex}: currentBet=${gameState.currentBet}`)
      }
      break
    }

    case 'raise': {
      // Increase the current bet (WSOP standard: raise by at least big blind)
      const minRaise = gameState.currentBet + gameState.bigBlind
      const additional = minRaise - player.currentBet
      if (additional > 0 && player.chips >= additional) {
        player.chips -= additional
        player.currentBet = minRaise
        player.totalBetThisRound += additional
        newState.pot += additional
        newState.currentBet = minRaise
        newState.lastRaiser = playerIndex
        betOrRaiseMade = true
        // Reset acted players - everyone must act on this raise
        newState.actedPlayers = [playerIndex]
      } else {
        console.warn(`[poker.ts] Invalid raise by player ${playerIndex}: additional=${additional}, chips=${player.chips}`)
      }
      break
    }

    case 'fold': {
      player.isFolded = true
      break
    }
  }

  // Check if hand is over (only 1 player left)
  const activePlayers = newState.players.filter(p => !p.isFolded)
  if (activePlayers.length <= 1) {
    return { gameState: newState, roundEnded: true, handEnded: true }
  }

  // Move to next player
  newState.activePlayerIndex = getNextActivePlayer(newState)

  // ── Check if betting round is over ──
  // Round ends when:
  // 1. A bet/raise was made, and action returns to the last raiser, AND that player has already acted
  // 2. No bet/raise was made (everyone checked), and all players have acted

  let roundEnded = false

  if (betOrRaiseMade) {
    // If this player just bet/raised, the round continues until it returns to them
    // Don't end the round yet - wait for action to return to lastRaiser
  } else {
    // No bet/raise was made in this action
    // Check if all active players have acted
    const allActed = newState.actedPlayers.length >= getActivePlayerCount(newState.players)

    if (allActed) {
      if (newState.currentBet === 0) {
        // Everyone checked - round ends
        roundEnded = true
      } else {
        // Check if everyone matched the current bet
        const allMatched = newState.players
          .filter(p => !p.isFolded)
          .every(p => p.currentBet === newState.currentBet)
        if (allMatched) {
          roundEnded = true
        }
      }
    }
  }

  // Additional check: if action returns to the last raiser and everyone has matched, round ends
  if (!roundEnded && newState.lastRaiser >= 0 && newState.activePlayerIndex === newState.lastRaiser) {
    const allMatched = newState.players
      .filter(p => !p.isFolded)
      .every(p => p.currentBet === newState.currentBet)
    if (allMatched) {
      roundEnded = true
    }
  }

  return { gameState: newState, roundEnded, handEnded: false }
}

// ── Get Next Active Player ──
function getNextActivePlayer(gameState: PokerGameState): number {
  const { players, activePlayerIndex } = gameState
  let nextIndex = (activePlayerIndex + 1) % players.length
  let attempts = 0

  while (players[nextIndex].isFolded && attempts < players.length) {
    nextIndex = (nextIndex + 1) % players.length
    attempts++
  }

  return nextIndex
}

// ── Count Active Players ──
function getActivePlayerCount(players: PokerPlayer[]): number {
  return players.filter(p => !p.isFolded).length
}

// ── Advance to Next Betting Round ──
export function advanceRound(gameState: PokerGameState): PokerGameState {
  const newState = { ...gameState }

  // Reset betting for new round
  newState.currentBet = 0
  newState.lastRaiser = -1
  newState.actedPlayers = []

  // Reset player bets for new round
  for (const player of newState.players) {
    if (!player.isFolded) {
      player.currentBet = 0
      player.hasActed = false
    }
  }

  // Determine first player to act (small blind position, or next active after dealer)
  const firstToAct = getFirstToAct(newState)
  newState.activePlayerIndex = firstToAct
  newState.lastRaiser = firstToAct // If everyone checks, round ends when it returns here

  return newState
}

// ── Get First Player to Act in Post-Flop Rounds ──
function getFirstToAct(gameState: PokerGameState): number {
  const { players, dealerIndex } = gameState
  // Start with player after dealer
  let index = (dealerIndex + 1) % players.length
  let attempts = 0

  while (players[index].isFolded && attempts < players.length) {
    index = (index + 1) % players.length
    attempts++
  }

  return index
}

// ── Winner Determination ──
export function determinePokerWinner(
  players: PokerPlayer[],
  communityCards: Card[],
): { winner: PokerPlayer; handRank: string; evaluation: HandEvaluation }[] {
  const activePlayers = players.filter(p => !p.isFolded)

  // If only one player remains, they win
  if (activePlayers.length === 1) {
    const winner = activePlayers[0]
    return [{
      winner,
      handRank: 'Fold',
      evaluation: { rank: 0, kickers: [] },
    }]
  }

  // Evaluate all active players' hands
  const evaluations = activePlayers.map(player => ({
    player,
    evaluation: evaluateHand(player.holeCards, communityCards),
  }))

  // Find the best evaluation
  let bestEvaluation = evaluations[0].evaluation
  for (const { evaluation } of evaluations) {
    if (compareEvaluations(evaluation, bestEvaluation) > 0) {
      bestEvaluation = evaluation
    }
  }

  // Get all players with the best evaluation (can be multiple in case of tie)
  const winners = evaluations.filter(
    ({ evaluation }) => compareEvaluations(evaluation, bestEvaluation) === 0
  )

  return winners.map(({ player, evaluation }) => ({
    winner: player,
    handRank: handRankName(evaluation),
    evaluation,
  }))
}

// ── Re-export Evaluation Functions ──
export {
  evaluateHand,
  compareEvaluations,
  handRankName,
} from './poker-eval'
