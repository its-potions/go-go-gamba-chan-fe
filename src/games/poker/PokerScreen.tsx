// ── Poker Screen (Main Game Component) ──
// Texas Hold'em poker game screen

import { useState, useEffect, useRef, useCallback } from 'react'
import * as PIXI from 'pixi.js'
import { useGameState } from '../../states'
import { usePokerGame, type HoldemAction } from './usePokerGame'
import { PokerTable, type PokerPlayerRenderInfo } from './PokerTable'
import { loadCardAssets } from '../shared/CardSprite'

export default function PokerScreen() {
  const canvasRef = useRef<HTMLDivElement>(null)
  const appRef = useRef<PIXI.Application | null>(null)
  const tableRef = useRef<PokerTable | null>(null)
  const aliveRef = useRef(true)

  // Game state from hook
  const {
    phase,
    players,
    communityCards,
    pot,
    currentBet,
    activePlayerIndex,
    initGame,
    executePlayerAction,
    getValidActions,
  } = usePokerGame()

  // UI state
  const [showControls, setShowControls] = useState(false)
  const [gameMessage, setGameMessage] = useState('')
  const [validActions, setValidActions] = useState<HoldemAction[]>([])
  const [pixiReady, setPixiReady] = useState(false)
  const [betAmount, setBetAmount] = useState(0)
  const [raiseAmount, setRaiseAmount] = useState(0)

  // Track if we're waiting for human input
  const waitingForHumanRef = useRef(false)

  // ── Initialize PixiJS ──
  useEffect(() => {
    if (!canvasRef.current || pixiReady) return
    aliveRef.current = true

    const initPixi = async () => {
      if (!canvasRef.current || !aliveRef.current) return

      try {
        console.log('[PokerScreen] Starting PixiJS initialization...')

        // Load card assets first
        console.log('[PokerScreen] Loading card assets...')
        await loadCardAssets()
        console.log('[PokerScreen] Card assets loaded')

        const app = new PIXI.Application()
        await app.init({
          width: canvasRef.current.clientWidth,
          height: canvasRef.current.clientHeight,
          backgroundColor: 0x0d1b0e,
        })

        if (!aliveRef.current) {
          app.destroy()
          return
        }

        // Clear any existing canvas children first
        while (canvasRef.current.firstChild) {
          canvasRef.current.removeChild(canvasRef.current.firstChild)
        }

        canvasRef.current.appendChild(app.canvas)
        appRef.current = app

        // Create poker table
        console.log('[PokerScreen] Creating poker table...')
        const table = new PokerTable()
        await table.init(app)
        tableRef.current = table
        app.stage.addChild(table.getContainer())
        console.log('[PokerScreen] Poker table created')

        // Signal that PixiJS is ready
        setPixiReady(true)
        console.log('[PokerScreen] PixiJS ready, signaling game init...')
      } catch (error) {
        console.error('[PokerScreen] Initialization error:', error)
        setGameMessage(`Error: ${error}`)
      }
    }

    initPixi()

    // Cleanup
    return () => {
      aliveRef.current = false
      if (tableRef.current) {
        tableRef.current.destroy()
        tableRef.current = null
      }
      if (appRef.current) {
        appRef.current.destroy()
        appRef.current = null
      }
    }
  }, [])

  // ── Initialize Game (after PixiJS is ready) ──
  useEffect(() => {
    if (!pixiReady || phase !== 'setup') return

    console.log('[PokerScreen] PixiJS ready, initializing game...')
    try {
      initGame(2)
      console.log('[PokerScreen] Game initialized')
    } catch (error) {
      console.error('[PokerScreen] Game init error:', error)
      setGameMessage(`Game init error: ${error}`)
    }
  }, [pixiReady])

  // ── Update Valid Actions ──
  useEffect(() => {
    if (activePlayerIndex >= 0 && activePlayerIndex < players.length) {
      const actions = getValidActions(activePlayerIndex)
      setValidActions(actions)
      console.log(`[PokerScreen] Valid actions for player ${activePlayerIndex}:`, actions)
    }
  }, [activePlayerIndex, currentBet, getValidActions])

  // ── Render Table ──
  const renderTable = useCallback(() => {
    if (!tableRef.current) {
      console.warn('[PokerScreen] Table not ready yet')
      return
    }

    console.log(`[PokerScreen] Rendering table - players: ${players.length}, cards: ${communityCards.length}`)

    // Set players
    const playerInfos: PokerPlayerRenderInfo[] = players.map((p, i) => ({
      id: p.id,
      name: p.id === 'gamba-chan' ? 'Gamba-Chan' : `Player ${i + 1}`,
      chips: p.chips,
      isActive: i === activePlayerIndex,
      isFolded: p.isFolded,
      position: i,
      holeCards: p.holeCards, // Pass hole cards for rendering
    }))
    tableRef.current.setPlayers(playerInfos)

    // Render community cards (only if we have cards)
    if (communityCards.length > 0) {
      console.log(`[PokerScreen] Rendering ${communityCards.length} community cards`)
      tableRef.current.renderCommunityCards(communityCards)
    }

    // Update pot
    tableRef.current.updatePot(pot)

    // Update active player
    if (players[activePlayerIndex]) {
      tableRef.current.updateActivePlayer(players[activePlayerIndex].id)
    }
  }, [players, communityCards, pot, activePlayerIndex])

  // ── Game Phase Effects ──
  useEffect(() => {
    console.log('[PokerScreen] Phase changed to:', phase)

    if (phase === 'setup') {
      setGameMessage('Loading...')
    }
      setGameMessage("")  // Removed center phase message
    if (phase === 'pre-flop' || phase === 'flop' || phase === 'turn' || phase === 'river') {
      // Don't show phase message in center - it's intrusive
      setGameMessage('')
      // ONLY show controls if it's the HUMAN's turn (player 0)
      const isHumansTurn = players[activePlayerIndex]?.id === 'gamba-chan'
      setShowControls(isHumansTurn)
      console.log(`[PokerScreen] ShowControls: ${isHumansTurn} (active: ${players[activePlayerIndex]?.id})`)
      renderTable()
    }

    if (phase === 'showdown') {
      setGameMessage('Showdown - Revealing hands...')
      setShowControls(false)
      renderTable()
    }

    if (phase === 'payout') {
      setGameMessage('Payout - Awarding chips')
      setShowControls(false)
    }
  }, [phase, activePlayerIndex, players])

  // ── Player Action Handler ──
  // ── Poker-Specific Action Handlers ──
  // These handlers can accept extra parameters (e.g., bet amounts)

  const handleCheck = useCallback(() => {
    if (activePlayerIndex < 0) return
    console.log('[PokerScreen] Human action: check')
    waitingForHumanRef.current = false
    executePlayerAction(activePlayerIndex, 'check')
  }, [activePlayerIndex, executePlayerAction])

  const handleCall = useCallback(() => {
    if (activePlayerIndex < 0) return
    console.log('[PokerScreen] Human action: call')
    waitingForHumanRef.current = false
    executePlayerAction(activePlayerIndex, 'call')
  }, [activePlayerIndex, executePlayerAction])

  const handleBet = useCallback((amount?: number) => {
    if (activePlayerIndex < 0) return
    const betAmount = amount ?? currentBet + 20 // Default bet logic
    console.log(`[PokerScreen] Human action: bet (amount: ${betAmount})`)
    waitingForHumanRef.current = false
    executePlayerAction(activePlayerIndex, 'bet')
  }, [activePlayerIndex, executePlayerAction, currentBet])

  const handleRaise = useCallback((amount?: number) => {
    if (activePlayerIndex < 0) return
    const raiseAmount = amount ?? currentBet + 40 // Default raise logic
    console.log(`[PokerScreen] Human action: raise (amount: ${raiseAmount})`)
    waitingForHumanRef.current = false
    executePlayerAction(activePlayerIndex, 'raise')
  }, [activePlayerIndex, executePlayerAction, currentBet])

  const handleFold = useCallback(() => {
    if (activePlayerIndex < 0) return
    console.log('[PokerScreen] Human action: fold')
    waitingForHumanRef.current = false
    executePlayerAction(activePlayerIndex, 'fold')
  }, [activePlayerIndex, executePlayerAction])

  // ── AI Turn Simulation ──
  useEffect(() => {
    // Only run during betting phases
    if (!['pre-flop', 'flop', 'turn', 'river'].includes(phase)) {
      return
    }

    const currentPlayer = players[activePlayerIndex]
    if (!currentPlayer) return

    // Skip if it's the human player's turn
    if (currentPlayer.id === 'gamba-chan') {
      console.log('[PokerScreen] Human turn - waiting for input')
      waitingForHumanRef.current = true
      return
    }

    // AI player's turn
    console.log(`[PokerScreen] AI turn: ${currentPlayer.id}`)
    const aiActions = getValidActions(activePlayerIndex)
    if (aiActions.length === 0) return

    // Pick a random valid action after a delay
    const timer = setTimeout(() => {
      // Check if it's still the AI's turn (human might have acted)
      const stillAI = players[activePlayerIndex] && players[activePlayerIndex].id !== 'gamba-chan'
      if (!stillAI) {
        console.log('[PokerScreen] Turn changed before AI acted, skipping')
        return
      }

      const randomAction = aiActions[Math.floor(Math.random() * aiActions.length)]
      console.log(`[PokerScreen] AI choosing: ${randomAction}`)
      executePlayerAction(activePlayerIndex, randomAction)
    }, 1500)

    return () => clearTimeout(timer)
  }, [activePlayerIndex, phase])

  // ── Go Back to Menu ──
  const goBack = () => {
    useGameState.getState().stopGame()
    useGameState.getState().setView('title')
  }

  // ── Render ──
  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {/* PixiJS Canvas */}
      <div
        ref={canvasRef}
        style={{ width: '100%', height: '100%', position: 'absolute', top: 0, left: 0 }}
      />

      {/* Game Message */}
      {gameMessage && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          color: '#f0e6d3',
          fontSize: '24px',
          fontWeight: 'bold',
          textShadow: '2px 2px 4px rgba(0,0,0,0.8)',
        }}>
          {gameMessage}
        </div>
      )}

      {/* Betting Controls - Top Left (Vertical) */}
      {showControls && (
        <div style={{
          position: 'absolute',
          top: 10,
          left: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}>
          {validActions.includes('check') && (
            <button className="glass-btn" onClick={handleCheck}>Check</button>
          )}
          {validActions.includes('call') && (
            <button className="glass-btn" onClick={handleCall}>Call</button>
          )}
          {validActions.includes('bet') && (
            <div style={{ display: 'flex', gap: '4px' }}>
              <input
                type="number"
                defaultValue={currentBet + 20}
                style={{ width: '60px' }}
                onChange={(e) => setBetAmount(parseInt(e.target.value) || currentBet + 20)}
              />
              <button className="glass-btn" onClick={() => handleBet(betAmount)}>Bet</button>
            </div>
          )}
          {validActions.includes('raise') && (
            <div style={{ display: 'flex', gap: '4px' }}>
              <input
                type="number"
                defaultValue={currentBet + 40}
                style={{ width: '60px' }}
                onChange={(e) => setRaiseAmount(parseInt(e.target.value) || currentBet + 40)}
              />
              <button className="glass-btn" onClick={() => handleRaise(raiseAmount)}>Raise</button>
            </div>
          )}
          {validActions.includes('fold') && (
            <button className="glass-btn" onClick={handleFold}>Fold</button>
          )}
        </div>
      )}

      {/* Back Button */}
      <button
        className="glass-btn-sm"
        style={{ position: 'absolute', top: 10, right: 10 }}
        onClick={goBack}
      >
        ← Back
      </button>

      {/* Pot Display */}
      <div style={{
        position: 'absolute',
        top: 50,
        right: 10,
        color: '#ffd700',
        fontSize: '16px',
        fontWeight: 'bold',
      }}>
        Pot: ${pot}
      </div>
    </div>
  )
}
