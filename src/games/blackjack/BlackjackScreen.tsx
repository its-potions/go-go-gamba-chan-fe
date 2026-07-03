import { useEffect, useRef, useState, useCallback } from 'react'
import { Application } from 'pixi.js'
import { useGameState, usePlayerState } from '../../states'
import { createShoe, handValue, isBlackjack, isBust, canDouble, dealerPlay, determineWinner, payout } from '../../rules/blackjack'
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
  const playerHandRef = useRef<Card[]>([])
  const dealerHandRef = useRef<Card[]>([])

  const [phase, setPhase] = useState<GamePhase>('idle')
  const [loading, setLoading] = useState(true)
  const [currentBet, setCurrentBet] = useState(MIN_BET)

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
    playerHandRef.current = pCards
    dealerHandRef.current = dCards

    table.clear()
    table.renderPlayerCards(pCards)
    table.renderDealerCards(dCards, false)

    const pv = handValue(pCards)
    table.updatePlayerScore(`${pv.best}`)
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
    }
  }, [coins, currentBet, phase, spendCoins, addCoins, recordInput, setAutoPlaying, recordGame])

  // ── Hit ──
  const hit = useCallback(() => {
    if (phase !== 'playerTurn') return
    recordInput()

    const table = tableRef.current
    const shoe = deckRef.current
    if (!table) return

    const card = shoe.pop()
    if (!card) return
    playerHandRef.current.push(card)

    table.renderPlayerCards(playerHandRef.current)
    const pv = handValue(playerHandRef.current)
    table.updatePlayerScore(`${pv.best}`)

    if (isBust(playerHandRef.current)) {
      table.showResult('Bust!')
      recordGame({ win: false, tie: false, bet: currentBet, payout: 0 })
      setPhase('result')
    }
  }, [phase, currentBet, recordInput, recordGame])

  // ── Stand ──
  const stand = useCallback(() => {
    if (phase !== 'playerTurn') return
    recordInput()

    const table = tableRef.current
    const shoe = deckRef.current
    if (!table) return

    setPhase('dealerTurn')

    table.renderDealerCards(dealerHandRef.current, true)
    const dHand = dealerPlay(dealerHandRef.current, shoe)
    dealerHandRef.current = dHand
    table.renderDealerCards(dHand, true)

    const result = determineWinner(playerHandRef.current, dHand)
    const w = payout(result, currentBet, false)
    addCoins(w)

    const pv = handValue(playerHandRef.current)
    const dv = handValue(dHand)
    table.updatePlayerScore(`${pv.best}`)
    table.updateDealerScore(`${dv.best}`)

    const msg = result === 'player' ? 'You Win!' : result === 'dealer' ? 'Dealer Wins' : 'Push!'
    table.showResult(msg)
    recordGame({ win: result === 'player', tie: result === 'push', bet: currentBet, payout: w })
    setPhase('result')
  }, [phase, currentBet, addCoins, recordInput, recordGame])

  // ── Double ──
  const double = useCallback(() => {
    if (phase !== 'playerTurn' || !canDouble(playerHandRef.current) || coins < currentBet) return
    recordInput()

    const table = tableRef.current
    const shoe = deckRef.current
    if (!table) return

    const doubledBet = currentBet * 2

    spendCoins(currentBet)
    setCurrentBet(doubledBet)

    const card = shoe.pop()
    if (!card) return
    playerHandRef.current.push(card)
    table.renderPlayerCards(playerHandRef.current)

    const pv = handValue(playerHandRef.current)
    table.updatePlayerScore(`${pv.best}`)

    setPhase('dealerTurn')
    table.renderDealerCards(dealerHandRef.current, true)
    const dHand = dealerPlay(dealerHandRef.current, shoe)
    dealerHandRef.current = dHand
    table.renderDealerCards(dHand, true)

    const result = determineWinner(playerHandRef.current, dHand)
    const w = payout(result, doubledBet, false)
    addCoins(w)

    const dv = handValue(dHand)
    table.updatePlayerScore(`${pv.best}`)
    table.updateDealerScore(`${dv.best}`)
    const msg = result === 'player' ? 'You Win!' : result === 'dealer' ? 'Dealer Wins' : 'Push!'
    table.showResult(msg)
    recordGame({ win: result === 'player', tie: result === 'push', bet: doubledBet, payout: w })
    setPhase('result')
  }, [phase, currentBet, coins, spendCoins, addCoins, recordInput, recordGame])

  // ── New hand ──
  const newGame = useCallback(() => {
    recordInput()
    setCurrentBet(MIN_BET)
    setPhase('idle')
    tableRef.current?.clear()
  }, [recordInput])

  // ── Back to title ──
  const goBack = useCallback(() => {
    stopGame()
    setView('title')
  }, [stopGame, setView])

  const canDeal = phase === 'idle' && coins >= currentBet
  const canDoubleNow = phase === 'playerTurn' && canDouble(playerHandRef.current) && coins >= currentBet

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
          </div>
        </div>
      )}

      {/* ── Bottom-left: back button ── */}
      <button className="glass-btn-xs blackjack-back-btn" onClick={goBack}>← Back</button>

      {/* ── Bottom-right: status ── */}
      <div className="blackjack-bottom-right">
        {phase === 'dealerTurn' && <span className="text-sm text-muted">Dealer playing...</span>}
      </div>
    </div>
  )
}

const useGameStore = useGameState
const usePlayerStore = usePlayerState