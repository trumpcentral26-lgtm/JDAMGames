import { useState } from 'react';
import { Play, Star } from 'lucide-react';
import type { Game } from '../types/game';

interface GameCardProps {
  game: Game;
  isFavorite: boolean;
  onPlay: (game: Game) => void;
  onToggleFavorite: (id: string) => void;
}

export function GameCard({
  game,
  isFavorite,
  onPlay,
  onToggleFavorite,
}: GameCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#13161C] transition-colors hover:border-white/[0.18]">
      <button
        type="button"
        onClick={() => onPlay(game)}
        aria-label={`Play ${game.title}`}
        className="relative aspect-16/10 w-full overflow-hidden bg-[#181C24] text-left focus-visible:outline-none"
      >
        {game.thumbnail && !imgFailed ? (
          <img
            src={game.thumbnail}
            alt={game.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1B2029] to-[#11141A]">
            <span className="font-display text-2xl font-semibold text-[#5E6674]">
              {game.title.slice(0, 2).toUpperCase()}
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all duration-150 group-hover:bg-black/45 group-hover:opacity-100">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F59E0B] px-3.5 py-1.5 text-xs font-semibold text-[#0B0D10]">
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Play</span>
          </span>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onToggleFavorite(game.id)}
        aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B0D10]/70 text-[#C8CDD6] backdrop-blur-xs transition-colors hover:bg-[#0B0D10]/90 hover:text-white"
      >
        <Star
          className={`h-4 w-4 ${
            isFavorite ? 'fill-[#F59E0B] text-[#F59E0B]' : ''
          }`}
        />
      </button>

      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-sm font-semibold text-[#F4F5F7]">
            {game.title}
          </h3>
          <p className="mt-0.5 text-xs text-[#858D9B]">{game.category}</p>
        </div>
      </div>
    </article>
  );
}
