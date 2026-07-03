import { useEffect, useRef, useState, useCallback } from 'react'
import { Application } from 'pixi.js'
import { useGameState, usePlayerState } from '../../states'
import { createShoe, handValue, isBlackjack, isBust, canDouble, canSplit, dealerPlay, determineWinner, payout } from '../../rules/blackjack'
import type { Card, Deck } from '../../rules/types'
import { BlackjackTable } from './BlackjackTable'
import { loadCardAssets } from './CardSprite'

type GamePhase = 'idle' | 'playerTurn' | 'dealerTurn' | 'result'

const BET_STEP = 10
const MIN_BET = 10
const QUICK_BETS = [10, 25, 50, 100]

export default function BlackjackScreen() {
  const canvasRef = useRef<HTMLDivElement>(null)
  const tableRef = useRef<BlackjackTable | null>(null)
  const deckRef = useRef<Deck>([])
  const dealerHandRef = useRef<Card[]>([])
  const playerHandsRef = useRef<Card[][]>([[]])  // Can have multiple hands after split
  const currentHandIndexRef = useRef(0)  // Which hand is being played during split

  const [phase, setPhase] = useState<GamePhase>('idle')
  const [loading, setLoading] = useState(true)
  const [currentBet, setCurrentBet] = useState(MIN_BET)
  const [activeHandIndex, setActiveHandIndex] = useState(0)  // For UI updates

  const coins = useGameStore(s => s.coins)
  const spendCoins = useGameStore(s => s.spendCoins)
  const addCoins = useGameStore(s => s.addCoins)
  const recordInput = useGameStore(s => s.recordInput)
  const recordGame = usePlayerStore(s => s.recordGame)
  const setAutoPlaying = useGameStore(s => s.setAutoPlaying)
  const stopGame = useGameStore(s => s.stopGame)
  const setView = useGameStore(s => s.setView)

  // ── Init PixiJS ──
  useEffect(() => {
    let alive = true
    let app: Application | null = null
    let table: BlackjackTable | null = null
    let resizeFn: (() => void) | null = null

    ;(async () => {
      try {
        await loadCardAssets()
        if (!alive) return

        const container = canvasRef.current
        if (!container) { console.warn('canvas ref missing'); setLoading(false); return }

        app = new Application()
        await app.init({
          resizeTo: container,
          background: 0x0d1b0e,
          antialias: true,
          autoDensity: true,
        })
        if (!alive) { app.destroy({ removeView: true }); return }

        container.appendChild(app.canvas)

        table = new BlackjackTable(app.stage)
        tableRef.current = table
        table.setTableSize(app.screen.width, app.screen.height)

        resizeFn = () => {
          if (app && table) table.setTableSize(app.screen.width, app.screen.height)
        }
        window.addEventListener('resize', resizeFn)

        if (alive) setLoading(false)
      } catch (err) {
        console.error('[Blackjack] init error:', err)
        if (alive) setLoading(false)
      }
    })()

    return () => {
      alive = false
      if (resizeFn) window.removeEventListener('resize', resizeFn)
      table?.destroy()
      app?.destroy({ removeView: true })
    }
  }, [])

  // ── Bet controls ──
  const adjustBet = useCallback((delta: number) => {
    setCurrentBet(b => Math.max(MIN_BET, Math.min(b + delta, coins)))
  }, [coins])

  const setBet = useCallback((amount: number) => {
    setCurrentBet(Math.min(amount, coins))
  }, [coins])

  // ── Deal ──
  const deal = useCallback(() => {
    if (coins < currentBet || phase !== 'idle') return
    recordInput()
    setAutoPlaying(false)

    const table = tableRef.current
    if (!table) return

    spendCoins(currentBet)

    const shoe = createShoe(1)
    deckRef.current = shoe

    const pCards = [shoe.pop()!, shoe.pop()!]
    const dCards = [shoe.pop()!, shoe.pop()!]
    playerHandsRef.current = [pCards]  // Initialize with single hand
    currentHandIndexRef.current = 0
    dealerHandRef.current = dCards

    table.clear()
    table.renderPlayerHands(playerHandsRef.current, 0)
    table.renderDealerCards(dCards, false)

    const pv = handValue(pCards)
    table.updateDealerScore('?')

    const pBJ = isBlackjack(pCards)
    const dBJ = isBlackjack(dCards)

    if (pBJ && dBJ) {
      const w = payout('push', currentBet, true)
      addCoins(w)
      table.showResult('Push — both Blackjack!')
      recordGame({ win: false, tie: true, bet: currentBet, payout: w })
      setPhase('result')
    } else if (pBJ) {
      const w = payout('player', currentBet, true)
      addCoins(w)
      table.showResult('Blackjack!')
      recordGame({ win: true, tie: false, bet: currentBet, payout: w })
      setPhase('result')
    } else {
      setPhase('playerTurn')
      setActiveHandIndex(0)
    }
  }, [coins, currentBet, phase, spendCoins, addCoins, recordInput, setAutoPlaying, recordGame])

  // ── Advance to next hand or dealer turn ──
  const advanceHand = useCallback(async (hands: Card[][], currentIndex: number, bet: number) => {
    const table = tableRef.current
    const shoe = deckRef.current
    if (!table || !shoe) return

    // Move to next hand
    const nextIndex = currentIndex + 1
    if (nextIndex < hands.length) {
      // Play next hand
      currentHandIndexRef.current = nextIndex
      setActiveHandIndex(nextIndex)
      table.setActiveHand(nextIndex)
      return
    }

    // All hands done, dealer plays
    setPhase('dealerTurn')

    // Reveal hole card
    table.renderDealerCards(dealerHandRef.current, true)
    await new Promise(resolve => setTimeout(resolve, 300))

    // Draw sequentially
    const dHand = [...dealerHandRef.current]
    while (handValue(dHand).best < 17) {
      await new Promise(resolve => setTimeout(resolve, 500))
      const card = shoe.pop()
      if (!card) break
      dHand.push(card)
      dealerHandRef.current = dHand
      table.renderDealerCards(dHand, true)
      table.updateDealerScore(`${handValue(dHand).best}`)
    }

    // Evaluate each hand
    let totalPayout = 0
    const results: string[] = []
    for (let i = 0; i < hands.length; i++) {
      const result = determineWinner(hands[i], dHand)
      const w = payout(result, bet, false)
      totalPayout += w
      const pv = handValue(hands[i])
      // Only show "Hand N" prefix when split (multiple hands)
      const prefix = hands.length > 1 ? `Hand ${i + 1}: ` : ''
      results.push(`${prefix}${pv.best} - ${result === 'player' ? 'Win' : result === 'dealer' ? 'Lose' : 'Push'}`)
    }

    addCoins(totalPayout)
    table.updateDealerScore(`${handValue(dHand).best}`)
    table.showResult(results.join('\n'))
    setPhase('result')
  }, [addCoins])

  // ── Hit ──
  const hit = useCallback(() => {
    if (phase !== 'playerTurn') return
    recordInput()

    const table = tableRef.current
    const shoe = deckRef.current
    if (!table || !shoe) return

    const hands = playerHandsRef.current
    const idx = currentHandIndexRef.current
    const card = shoe.pop()
    if (!card) return

    hands[idx].push(card)
    table.renderPlayerHands(hands, idx)

    if (isBust(hands[idx])) {
      // This hand busted, move to next
      advanceHand(hands, idx, currentBet)
    }
  }, [phase, currentBet, recordInput, advanceHand])

  // ── Stand ──
  const stand = useCallback(() => {
    if (phase !== 'playerTurn') return
    recordInput()

    const hands = playerHandsRef.current
    const idx = currentHandIndexRef.current
    advanceHand(hands, idx, currentBet)
  }, [phase, currentBet, recordInput, advanceHand])

  // ── Split ──
  const split = useCallback(() => {
    if (phase !== 'playerTurn') return
    const hands = playerHandsRef.current
    const idx = currentHandIndexRef.current
    if (!canSplit(hands[idx]) || coins < currentBet) return

    recordInput()
    const shoe = deckRef.current
    if (!shoe) return

    const card1 = hands[idx][0]
    const card2 = hands[idx][1]
    const newCard1 = shoe.pop()
    const newCard2 = shoe.pop()
    if (!newCard1 || !newCard2) return

    // Replace current hand with two hands
    hands[idx] = [card1, newCard1]
    hands.splice(idx + 1, 0, [card2, newCard2])

    playerHandsRef.current = hands
    spendCoins(currentBet)

    tableRef.current?.renderPlayerHands(hands, idx)
    setActiveHandIndex(idx)
  }, [phase, coins, currentBet, spendCoins, recordInput])

  // ── Double ──
  const double = useCallback(() => {
    if (phase !== 'playerTurn') return
    const hands = playerHandsRef.current
    const idx = currentHandIndexRef.current
    if (!canDouble(hands[idx]) || coins < currentBet) return

    recordInput()
    const shoe = deckRef.current
    if (!shoe) return

    spendCoins(currentBet)
    const card = shoe.pop()
    if (!card) return

    hands[idx].push(card)
    tableRef.current?.renderPlayerHands(hands, idx)

    // After double, auto-stand and move to next hand
    advanceHand(hands, idx, currentBet * 2)
  }, [phase, currentBet, coins, spendCoins, recordInput, advanceHand])

  // ── New hand ──
  const newGame = useCallback(() => {
    recordInput()
    setCurrentBet(MIN_BET)
    setPhase('idle')
    playerHandsRef.current = [[]]
    currentHandIndexRef.current = 0
    setActiveHandIndex(0)
    tableRef.current?.clear()
  }, [recordInput])

  // ── Back to title ──
  const goBack = useCallback(() => {
    stopGame()
    setView('title')
  }, [stopGame, setView])

  const canDeal = phase === 'idle' && coins >= currentBet
  const canDoubleNow = phase === 'playerTurn' && canDouble(playerHandsRef.current[currentHandIndexRef.current]) && coins >= currentBet

  return (
    <div ref={canvasRef} className="blackjack-container">
      {loading && <div className="loading-overlay">Loading...</div>}

      {/* ── Top-right: coins ── */}
      <div className="blackjack-coins">
        <span className="game-coin">🪙{coins.toLocaleString()}</span>
      </div>

      {/* ── Left vertical controls ── */}
      {(phase === 'idle' || phase === 'result') && (
        <div className="blackjack-controls-left">
          <span className="blackjack-bet-label">BET</span>
          <div className="blackjack-bet-grid">
            {QUICK_BETS.map(a => (
              <button key={a} className="glass-btn-xs blackjack-quick-bet" style={{ opacity: a <= coins ? 0.9 : 0.25 }}
                disabled={a > coins || phase === 'result'} onClick={() => setBet(a)}>${a}</button>
            ))}
          </div>
          <div className="blackjack-bet-adjuster">
            <button className="glass-btn-xs blackjack-bet-adj-btn"
              onClick={() => adjustBet(-BET_STEP)} disabled={currentBet <= MIN_BET || phase === 'result'}>−</button>
            <span className="blackjack-current-bet">${currentBet}</span>
            <button className="glass-btn-xs blackjack-bet-adj-btn"
              onClick={() => adjustBet(BET_STEP)} disabled={currentBet >= coins || phase === 'result'}>+</button>
          </div>
          {phase === 'idle' ? (
            <button className="glass-btn-xs blackjack-deal-btn" disabled={!canDeal} onClick={deal}>Deal</button>
          ) : (
            <button className="glass-btn-xs blackjack-deal-btn" onClick={newGame}>New Hand</button>
          )}
        </div>
      )}

      {phase === 'playerTurn' && (
        <div className="blackjack-controls-left">
          <div className="flex-col items-center gap-xs">
            <button className="glass-btn blackjack-action-btn" onClick={hit}>Hit</button>
            <button className="glass-btn blackjack-action-btn" onClick={stand}>Stand</button>
            <button className="glass-btn blackjack-action-btn" style={{ opacity: canDoubleNow ? 1 : 0.4 }}
              disabled={!canDoubleNow} onClick={double}>Double</button>
            <button className="glass-btn blackjack-action-btn" style={{ opacity: canSplit(playerHandsRef.current[currentHandIndexRef.current]) && coins >= currentBet ? 1 : 0.4 }}
              disabled={!canSplit(playerHandsRef.current[currentHandIndexRef.current]) || coins < currentBet} onClick={split}>Split</button>
          </div>
        </div>
      )}

      {/* ── Bottom-left: back button ── */}
      <button className="glass-btn-xs blackjack-back-btn" onClick={goBack}>← Back</button>

      {/* ── Bottom-right: status ── */}
      <div className="blackjack-bottom-right">
        {/* Dealer turn status removed - cards now draw sequentially */}
      </div>
    </div>
  )
}

const useGameStore = useGameState
const usePlayerStore = usePlayerState