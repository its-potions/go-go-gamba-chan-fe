import { useState, useEffect } from 'react'
import { useGameState } from './states'
import type { GameType } from './states/types'
import BlackjackScreen from './games/blackjack/BlackjackScreen'

// Carousel items (games + stats + future items)
const CAROUSEL_ITEMS = [
  { id: 'blackjack', type: 'game' as const, label: '♠ Blackjack', desc: 'Beat the dealer. Get as close to 21 as possible.' },
  { id: 'poker', type: 'game' as const, label: '♣ Texas Hold\'em', desc: 'Head-to-head against the house. (Coming soon)' },
  { id: 'slots', type: 'game' as const, label: '🎰 Slots', desc: 'Spin to win! (Coming soon)' },
  { id: 'stats', type: 'menu' as const, label: '📊 Stats', desc: 'View your gambling statistics.' },
  { id: 'shop', type: 'menu' as const, label: '🛒 Shop', desc: 'Buy upgrades and cosmetics.' },
  { id: 'leaderboard', type: 'menu' as const, label: '🏆 Leaderboard', desc: 'See who\'s on top.' },
  { id: 'quit', type: 'action' as const, label: '⏻ Quit', desc: 'Exit the application.' },
]

function TitleScreen({ onSelectGame }: { onSelectGame: (game: GameType) => void }) {
  const [carouselIndex, setCarouselIndex] = useState(0)
  const [showQuitModal, setShowQuitModal] = useState(false)
  const totalItems = CAROUSEL_ITEMS.length

  // ESC key handler
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowQuitModal(true)
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [])

  // Infinite carousel - wraps around
  const navigate = (direction: 'left' | 'right') => {
    if (direction === 'left') {
      setCarouselIndex((prev) => (prev === 0 ? totalItems - 1 : prev - 1))
    } else {
      setCarouselIndex((prev) => (prev === totalItems - 1 ? 0 : prev + 1))
    }
  }

  // Get 3 items to display (current + 1 on each side)
  const getVisibleItems = () => {
    const items = []
    for (let i = -1; i <= 1; i++) {
      const idx = (carouselIndex + i + totalItems) % totalItems
      items.push({ ...CAROUSEL_ITEMS[idx], position: i })
    }
    return items
  }

  const visibleItems = getVisibleItems()

  const handleQuit = () => {
    if (window.electron) {
      window.electron.quit()
    } else {
      window.close()
    }
  }

  return (
    <div className="title-screen">
      <h1 className="title-game-name">Go! Go! Gamba-Chan!</h1>

      <div className="carousel-container">
        <button className="carousel-arrow carousel-left" onClick={() => navigate('left')}>←</button>

        <div className="carousel-track">
          {visibleItems.map((item) => {
            // Split emoji from text (emoji is before first space)
            const parts = item.label.split(' ')
            const emoji = parts[0]
            const text = parts.slice(1).join(' ')
            return (
            <div
              key={item.id}
              className={`carousel-card position-${item.position} ${item.position === 0 ? 'active' : ''}`}
              onClick={() => {
                if (item.id === 'quit') {
                  setShowQuitModal(true)
                } else if (item.type === 'game') {
                  onSelectGame(item.id as GameType)
                } else {
                  console.log(`Open ${item.id}`)
                }
              }}
            >
              <div className="carousel-card-title">
                <span className="card-emoji">{emoji}</span>
                <span className="card-text">{text}</span>
              </div>
            </div>
            )
          })}
        </div>

        <button className="carousel-arrow carousel-right" onClick={() => navigate('right')}>→</button>
      </div>

      {/* Quit confirmation modal */}
      {showQuitModal && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h2>Quit Game?</h2>
            <p>Are you sure you want to exit?</p>
            <div className="modal-buttons">
              <button className="glass-btn" onClick={handleQuit}>Yes, Quit</button>
              <button className="glass-btn" onClick={() => setShowQuitModal(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function CasinoScreen() {
  const { activeGame } = useGameState()

  return (
    <div className="casino-screen">
      <div className="flex-1" style={{ minHeight: 0 }}>
        {activeGame === 'blackjack' && <BlackjackScreen />}
        {activeGame === 'poker' && (
          <div style={{ padding: '16px', opacity: 0.5 }}>Texas Hold'em — coming soon</div>
        )}
      </div>
    </div>
  )
}

function PlaceholderScreen({ view }: { view: string }) {
  const { setView } = useGameState()
  return (
    <div style={{ padding: '16px' }}>
      <button className="glass-btn-sm" onClick={() => setView('title')}>← Back</button>
      <p className="text-muted text-sm" style={{ marginTop: '12px' }}>{view} — coming soon</p>
    </div>
  )
}

function App() {
  const { activeView, startGame, recordInput } = useGameState()

  const handleSelectGame = (game: GameType) => {
    recordInput()
    startGame(game)
  }

  return (
    <div className="app-shell">
      <div className="flex-1 flex-row justify-center">
        {activeView === 'title' && <TitleScreen onSelectGame={handleSelectGame} />}
        {activeView === 'casino' && <CasinoScreen />}
        {activeView === 'shop' && <PlaceholderScreen view="Shop" />}
        {activeView === 'leaderboard' && <PlaceholderScreen view="Leaderboard" />}
      </div>
    </div>
  )
}

export default App