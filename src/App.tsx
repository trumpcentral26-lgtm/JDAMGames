import { useEffect, useMemo, useRef, useState } from 'react';
import { Gamepad2, Search } from 'lucide-react';
import catalogData from './data/catalog.json';
import {
  GAME_CATEGORIES,
  type Game,
  type GameCategory,
  type NavTab,
} from './types/game';
import { GameCard } from './components/GameCard';
import { PlayStage } from './components/PlayStage';

const FAVORITES_KEY = 'arcadedeck_favorites';
const RECENT_KEY = 'arcadedeck_recent';

const GAMES: Game[] = Array.isArray(catalogData) ? (catalogData as Game[]) : [];

function readIdList(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('all');
  const [selectedCategory, setSelectedCategory] = useState<
    GameCategory | 'All'
  >('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    readIdList(FAVORITES_KEY)
  );
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    readIdList(RECENT_KEY)
  );
  const [activeGame, setActiveGame] = useState<Game | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoriteIds));
    } catch {
      // Ignore storage write errors.
    }
  }, [favoriteIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds));
    } catch {
      // Ignore storage write errors.
    }
  }, [recentIds]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const visibleGames = useMemo(() => {
    let list = GAMES;

    if (activeTab === 'favorites') {
      list = list.filter((game) => favoriteSet.has(game.id));
    } else if (activeTab === 'recent') {
      const recentOrder = new Map(recentIds.map((id, i) => [id, i]));
      list = list
        .filter((game) => recentOrder.has(game.id))
        .sort(
          (a, b) =>
            (recentOrder.get(a.id) ?? 0) - (recentOrder.get(b.id) ?? 0)
        );
    }

    if (selectedCategory !== 'All') {
      list = list.filter((game) => game.category === selectedCategory);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (game) =>
          game.title.toLowerCase().includes(q) ||
          game.category.toLowerCase().includes(q)
      );
    }

    return list;
  }, [activeTab, selectedCategory, searchQuery, favoriteSet, recentIds]);

  const handleToggleFavorite = (id: string) => {
    setFavoriteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev]
    );
  };

  const handlePlayGame = (game: Game) => {
    setRecentIds((prev) => [game.id, ...prev.filter((id) => id !== game.id)]);
    setActiveGame(game);
  };

  const handleFocusSearch = () => {
    searchInputRef.current?.focus();
  };

  const navItems: { id: NavTab; label: string }[] = [
    { id: 'all', label: 'All Games' },
    { id: 'categories', label: 'Categories' },
    { id: 'favorites', label: 'Favorites' },
    { id: 'recent', label: 'Recent' },
  ];

  const sectionTitle =
    activeTab === 'favorites'
      ? 'Favorites'
      : activeTab === 'recent'
        ? 'Recently Played'
        : activeTab === 'categories'
          ? selectedCategory === 'All'
            ? 'Categories'
            : selectedCategory
          : 'All Games';

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D10] text-[#F4F5F7]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0D10]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <button
            type="button"
            onClick={() => {
              setActiveTab('all');
              setSelectedCategory('All');
              setSearchQuery('');
            }}
            className="font-display text-lg font-bold tracking-tight text-[#F4F5F7] transition-colors hover:text-[#F59E0B] whitespace-nowrap shrink-0"
          >
            ArcadeDeck
          </button>

          <nav
            aria-label="Primary"
            className="flex items-center gap-6 overflow-x-auto text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-[#F4F5F7]'
                      : 'text-[#8C94A2] hover:text-[#F4F5F7]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[21px] h-0.5 bg-[#F59E0B]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleFocusSearch}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#141820] px-3.5 py-2 text-xs font-medium text-[#D1D5DE] transition-colors hover:bg-[#1C222D] hover:text-[#F4F5F7] whitespace-nowrap shrink-0"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Search</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-8">
        {/* Search & Category Bar */}
        <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-baseline gap-3">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F4F5F7]">
              {sectionTitle}
            </h1>
            <span className="font-mono text-xs text-[#7E8694] tabular-nums">
              {visibleGames.length}{' '}
              {visibleGames.length === 1 ? 'game' : 'games'}
            </span>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6F7785]" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search games..."
              aria-label="Search games"
              className="w-full rounded-lg border border-white/10 bg-[#13161C] py-2 pr-3.5 pl-10 text-sm text-[#F4F5F7] placeholder:text-[#636B78] focus:border-[#F59E0B] focus:outline-none"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="group"
          aria-label="Filter by category"
          className="mt-5 flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'All'
                ? 'bg-[#F59E0B] text-[#0B0D10] font-semibold'
                : 'bg-[#13161C] text-[#949BA6] hover:bg-[#1B2029] hover:text-[#F4F5F7]'
            }`}
          >
            All
          </button>
          {GAME_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === category
                  ? 'bg-[#F59E0B] text-[#0B0D10] font-semibold'
                  : 'bg-[#13161C] text-[#949BA6] hover:bg-[#1B2029] hover:text-[#F4F5F7]'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* Game Grid / Empty State */}
        {visibleGames.length === 0 ? (
          <div className="mt-10 flex flex-1 flex-col items-center justify-center rounded-xl border border-white/[0.07] bg-[#101318] px-6 py-20 text-center">
            <Gamepad2 className="mb-3 h-7 w-7 text-[#5A6270]" />
            <p className="font-display text-base font-medium text-[#D1D5DE]">
              No games available
            </p>
            <p className="mt-1 text-xs text-[#7E8694]">
              {searchQuery || selectedCategory !== 'All'
                ? 'No games match the current filter.'
                : 'Games added to your catalog will appear here.'}
            </p>
            {(searchQuery || selectedCategory !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="mt-4 rounded-lg border border-white/10 px-3.5 py-1.5 text-xs font-medium text-[#D1D5DE] transition-colors hover:bg-white/[0.05]"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleGames.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                isFavorite={favoriteSet.has(game.id)}
                onPlay={handlePlayGame}
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] py-5">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 text-xs text-[#6F7785]">
          <span>ArcadeDeck</span>
          <span className="font-mono tabular-nums">{GAMES.length} titles</span>
        </div>
      </footer>

      {activeGame && (
        <PlayStage
          game={activeGame}
          isFavorite={favoriteSet.has(activeGame.id)}
          onExit={() => setActiveGame(null)}
          onToggleFavorite={handleToggleFavorite}
        />
      )}
    </div>
  );
}
