// ── Poker Game State Machine Hook ──
// Manages the poker game state and phase transitions

import { useState, useCallback, useRef, useEffect } from 'react'
import type { Card, Deck } from '../../rules/types'
import { createDeck, shuffle, dealCard } from '../../rules/blackjack'
import {
  evaluateHand,
  determinePokerWinner,
  startNewHand,
  executeAction,
  advanceRound,
  getValidActions as getPokerValidActions,
  type PokerPlayer,
  type PokerGameState,
  type BettingRound,
  type HoldemAction,
} from '../../rules/poker'
import { DEFAULT_AI_ROSTER } from '../../states/playerState'

// ── Game Phases ──
export type PokerGamePhase =
  | 'setup'       // Player selection, buy-in
  | 'pre-flop'    // First betting round
  | 'flop'        // Deal 3 community cards + bet
  | 'turn'        // Deal 1 community card + bet
  | 'river'       // Deal 1 community card + bet
  | 'showdown'    // Reveal hands, determine winner
  | 'payout'      // Award chips
  | 'game-over'   // All but one player eliminated

// ── Hook Return Type ──
export interface UsePokerGameReturn {
  phase: PokerGamePhase
  players: PokerPlayer[]
  communityCards: Card[]
  pot: number
  currentBet: number
  activePlayerIndex: number
  round: BettingRound
  gameState: PokerGameState | null
  initGame: (playerCount: number) => void
  executePlayerAction: (playerIndex: number, action: HoldemAction) => void
  getValidActions: (playerIndex: number) => HoldemAction[]
  resetGame: () => void
}

// ── Create Initial Players ──
function createPlayers(count: number): PokerPlayer[] {
  const players: PokerPlayer[] = []

  // Add Gamba-Chan as first player
  players.push({
    id: 'gamba-chan',
    holeCards: [],
    chips: 1000,
    currentBet: 0,
    totalBetThisRound: 0,
    isFolded: false,
    isAllIn: false,
  })

  // Add AI opponents
  const aiProfiles = Object.values(DEFAULT_AI_ROSTER).slice(1)
  for (let i = 0; i < count - 1 && i < aiProfiles.length; i++) {
    players.push({
      id: aiProfiles[i].id,
      holeCards: [],
      chips: 1000,
      currentBet: 0,
      totalBetThisRound: 0,
      isFolded: false,
      isAllIn: false,
    })
  }

  return players
}

// ── Main Hook ──
export function usePokerGame(): UsePokerGameReturn {
  const [phase, setPhase] = useState<PokerGamePhase>('setup')
  const [gameState, setGameState] = useState<PokerGameState | null>(null)

  // Ref to track current phase (avoids stale closures)
  const phaseRef = useRef(phase)
  useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  // Refs
  const deckRef = useRef<Deck>([])

  // Derived values
  const players = gameState?.players ?? []
  const communityCards = gameState?.communityCards ?? []
  const pot = gameState?.pot ?? 0
  const currentBet = gameState?.currentBet ?? 0
  const activePlayerIndex = gameState?.activePlayerIndex ?? 0
  const round = gameState?.round ?? 'pre-flop'

  // Ref to track if we're advancing rounds (prevent double-advance)
  const isAdvancingRef = useRef(false)

  // ── Initialize Game ──
  const initGame = useCallback((playerCount: number) => {
    console.log('[usePokerGame] initGame START')

    try {
      // Create deck
      console.log('[usePokerGame] Creating deck...')
      const deck = createDeck()
      console.log('[usePokerGame] Deck created, length:', deck.length)

      console.log('[usePokerGame] Shuffling deck...')
      shuffle(deck)
      deckRef.current = deck
      console.log('[usePokerGame] Deck shuffled')

      // Create players
      console.log('[usePokerGame] Creating players...')
      const newPlayers = createPlayers(playerCount)
      console.log('[usePokerGame] Players created:', newPlayers.length)

      // Start new hand (posts blinds, deals hole cards)
      console.log('[usePokerGame] Calling startNewHand...')
      const newGameState = startNewHand(newPlayers, deck, 0, 10, 20)
      console.log('[usePokerGame] startNewHand returned:', newGameState ? 'success' : 'null')

      if (!newGameState) {
        console.error('[usePokerGame] startNewHand returned null/undefined!')
        return
      }

      console.log('[usePokerGame] Setting game state...')
      setGameState(newGameState)

      console.log('[usePokerGame] Setting phase to pre-flop...')
      setPhase('pre-flop')

      console.log('[usePokerGame] initGame END')
    } catch (error) {
      console.error('[usePokerGame] Error in initGame:', error)
    }
  }, [])

  // ── Get Valid Actions for a Player ──
  const getValidActions = useCallback((playerIndex: number): HoldemAction[] => {
    if (!gameState) return []
    return getPokerValidActions(playerIndex, gameState)
  }, [gameState])

  // ── Advance to Next Round (delayed) ──
  const advanceToNextRound = useCallback((currentState: PokerGameState) => {
    if (isAdvancingRef.current) {
      console.log('[usePokerGame] Already advancing, skipping...')
      return
    }
    isAdvancingRef.current = true

    console.log('[usePokerGame] Advancing to next round from:', currentState.round)

    const newState = { ...currentState }

    switch (currentState.round) {
      case 'pre-flop':
        // Deal flop (3 cards)
        console.log('[usePokerGame] Dealing flop...')
        newState.communityCards = [
          dealCard(deckRef.current)!,
          dealCard(deckRef.current)!,
          dealCard(deckRef.current)!,
        ].filter(Boolean) as Card[]
        newState.round = 'flop'
        setPhase('flop')
        break

      case 'flop':
        // Deal turn (1 card)
        console.log('[usePokerGame] Dealing turn...')
        const turnCard = dealCard(deckRef.current)
        if (turnCard) {
          newState.communityCards = [...newState.communityCards, turnCard]
        }
        newState.round = 'turn'
        setPhase('turn')
        break

      case 'turn':
        // Deal river (1 card)
        console.log('[usePokerGame] Dealing river...')
        const riverCard = dealCard(deckRef.current)
        if (riverCard) {
          newState.communityCards = [...newState.communityCards, riverCard]
        }
        newState.round = 'river'
        setPhase('river')
        break

      case 'river':
        // Go to showdown
        console.log('[usePokerGame] Going to showdown...')
        setPhase('showdown')
        isAdvancingRef.current = false
        return
    }

    // Advance betting round (reset bets, set first player to act)
    console.log('[usePokerGame] Advancing betting round...')
    const advancedState = advanceRound(newState)
    setGameState(advancedState)
    isAdvancingRef.current = false
  }, [])

  // ── Execute Player Action ──
  const executePlayerAction = useCallback((playerIndex: number, action: HoldemAction) => {
    if (!gameState) return

    console.log('[usePokerGame] executePlayerAction:', playerIndex, action)

    setGameState(prevState => {
      if (!prevState) return prevState

      try {
        // Execute action
        const result = executeAction(action, playerIndex, prevState)

        console.log('[usePokerGame] Action result:', result)

        // Check if hand ended
        if (result.handEnded) {
          // Hand ended (only 1 player left)
          // Use setTimeout to avoid calling setPhase inside setGameState callback
          setTimeout(() => {
            setPhase('showdown')
            setGameState(result.gameState)
          }, 0)
          return prevState
        }

        // Check if betting round ended
        if (result.roundEnded) {
          // Use setTimeout to avoid calling setPhase/setGameState inside callback
          setTimeout(() => {
            advanceToNextRound(result.gameState)
          }, 1000)
        }

        return result.gameState
      } catch (error) {
        console.error('[usePokerGame] Error executing action:', error)
        return prevState
      }
    })
  }, [gameState, advanceToNextRound])

  // ── Showdown Logic ──
  useEffect(() => {
    if (phase === 'showdown' && gameState) {
      console.log('[usePokerGame] Showdown triggered')

      // Determine winner
      const winners = determinePokerWinner(gameState.players, gameState.communityCards)
      console.log('[usePokerGame] Winners:', winners)

      if (winners.length > 0) {
        // Award pot to winner(s)
        const chipsPerWinner = Math.floor(gameState.pot / winners.length)
        for (const { winner } of winners) {
          winner.chips += chipsPerWinner
        }
      }

      // Move to payout phase
      setTimeout(() => setPhase('payout'), 2000)
    }
  }, [phase])

  // ── Payout Logic ──
  useEffect(() => {
    if (phase === 'payout') {
      console.log('[usePokerGame] Payout phase')

      // Start new hand after delay
      setTimeout(() => {
        if (!gameState) return

        console.log('[usePokerGame] Starting new hand after payout')

        // Move dealer button
        const newDealerIndex = (gameState.dealerIndex + 1) % gameState.players.length

        // Start new hand
        const newGameState = startNewHand(
          gameState.players,
          deckRef.current,
          newDealerIndex,
          10,
          20
        )

        setGameState(newGameState)
        setPhase('pre-flop')
      }, 1500)
    }
  }, [phase])

  return {
    phase,
    players,
    communityCards,
    pot,
    currentBet,
    activePlayerIndex,
    round,
    gameState,
    initGame,
    executePlayerAction,
    getValidActions,
  }
}
