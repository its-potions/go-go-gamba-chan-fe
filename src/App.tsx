import { useGameState } from './states'
import type { GameType } from './states/types'
import BlackjackScreen from './games/blackjack/BlackjackScreen'

const GAME_LIST: { type: GameType; label: string; desc: string }[] = [
  { type: 'blackjack', label: '♠ Blackjack', desc: 'Beat the dealer. Get as close to 21 as possible without going over.' },
  { type: 'poker', label: '♣ Texas Hold\'em', desc: 'Go head-to-head against the house in Texas Hold\'em Poker.' },
]

function TitleScreen({ onSelectGame }: { onSelectGame: (game: GameType) => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '16px' }}>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 700, textAlign: 'center', marginTop: '8px' }}>
        Go! Go! Gamba-Chan!
      </h1>
      <p style={{ fontSize: '0.85rem', opacity: 0.6, marginBottom: '8px' }}>
        Pick a game to play
      </p>
      {GAME_LIST.map((game) => (
        <button
          key={game.type}
          onClick={() => onSelectGame(game.type)}
          style={{
            width: '100%',
            maxWidth: '300px',
            padding: '14px 20px',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: '10px',
            background: 'rgba(255,255,255,0.06)',
            color: '#fff',
            fontSize: '1rem',
            cursor: 'pointer',
            textAlign: 'left' as const,
            transition: 'background 0.15s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.12)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')}
        >
          <div style={{ fontWeight: 600, marginBottom: '4px' }}>{game.label}</div>
          <div style={{ fontSize: '0.75rem', opacity: 0.6 }}>{game.desc}</div>
        </button>
      ))}
    </div>
  )
}

function CasinoScreen() {
  const { activeGame, stopGame, setView } = useGameState()

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Back bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px' }}>
        <button
          onClick={() => { stopGame(); setView('title') }}
          style={{
            padding: '4px 12px',
            border: '1px solid rgba(255,255,255,0.2)',
            borderRadius: '6px',
            background: 'transparent',
            color: '#fff',
            fontSize: '0.8rem',
            cursor: 'pointer',
          }}
        >
          ← Back
        </button>
        <span style={{ fontSize: '0.8rem', opacity: 0.6 }}>
          {activeGame === 'blackjack' ? '♠ Blackjack' : '♣ Texas Hold\'em'}
        </span>
      </div>

      {/* Game content */}
      <div style={{ flex: 1, minHeight: 0 }}>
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
      <button
        onClick={() => setView('title')}
        style={{
          padding: '6px 14px',
          border: '1px solid rgba(255,255,255,0.2)',
          borderRadius: '6px',
          background: 'transparent',
          color: '#fff',
          fontSize: '0.8rem',
          cursor: 'pointer',
          marginBottom: '12px',
        }}
      >
        ← Back
      </button>
      <p style={{ opacity: 0.5 }}>{view} — coming soon</p>
    </div>
  )
}

function App() {
  const { activeView, coins, startGame, recordInput } = useGameState()

  const handleSelectGame = (game: GameType) => {
    recordInput()
    startGame(game)
  }

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Top bar */}
      <div style={{
        display: 'flex',
        justifyContent: 'flex-end',
        padding: '8px 12px',
        fontSize: '0.8rem',
        opacity: 0.5,
      }}>
        <span>🪙 {coins.toLocaleString()}</span>
      </div>

      {/* Main content */}
      <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
        {activeView === 'title' && <TitleScreen onSelectGame={handleSelectGame} />}
        {activeView === 'casino' && <CasinoScreen />}
        {activeView === 'shop' && <PlaceholderScreen view="Shop" />}
        {activeView === 'leaderboard' && <PlaceholderScreen view="Leaderboard" />}
      </div>
    </div>
  )
}

export default App