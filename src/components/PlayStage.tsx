import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Maximize2, Minimize2, RotateCcw, Star } from 'lucide-react';
import type { Game } from '../types/game';

interface PlayStageProps {
  game: Game;
  isFavorite: boolean;
  onExit: () => void;
  onToggleFavorite: (id: string) => void;
}

export function PlayStage({
  game,
  isFavorite,
  onExit,
  onToggleFavorite,
}: PlayStageProps) {
  const [reloadKey, setReloadKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () =>
      document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen permission errors inside embedded frames.
    }
  };

  const handleExit = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    onExit();
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 flex flex-col bg-[#080A0D]"
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#0E1116] px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#171B22] px-3 py-1.5 text-xs font-medium text-[#E2E5EB] transition-colors hover:bg-[#222834] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate font-display text-sm font-semibold text-[#F4F5F7]">
              {game.title}
            </h1>
            <span className="hidden text-xs text-[#7E8694] sm:inline whitespace-nowrap">
              {game.category}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(game.id)}
            aria-label={
              isFavorite ? 'Remove from favorites' : 'Add to favorites'
            }
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#171B22] text-[#C8CDD6] transition-colors hover:bg-[#222834]"
          >
            <Star
              className={`h-4 w-4 ${
                isFavorite ? 'fill-[#F59E0B] text-[#F59E0B]' : ''
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            aria-label="Reload game"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#171B22] text-[#C8CDD6] transition-colors hover:bg-[#222834]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#171B22] text-[#C8CDD6] transition-colors hover:bg-[#222834]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      <div className="flex-1 bg-black">
        <iframe
          key={`${game.id}-${reloadKey}`}
          ref={iframeRef}
          src={game.url}
          title={game.title}
          allow="fullscreen; gamepad; pointer-lock; autoplay"
          sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups"
          onLoad={() => iframeRef.current?.focus()}
          className="h-full w-full border-0 bg-black"
        />
      </div>
    </div>
  );
}
