/**
 * Lightweight YouTube IFrame API controller for audio playback inside Record Wall.
 * Mounts an active low-opacity iframe (not display:none) with playsinline and
 * Media Session compatibility so desktop and mobile browsers keep controls responsive.
 */

interface YTPlayerInstance {
  loadVideoById(videoId: string): void;
  cueVideoById(videoId: string): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  getPlayerState(): number;
  getIframe?: () => HTMLIFrameElement;
  destroy(): void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      width?: number | string;
      height?: number | string;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface YouTubeCallbacks {
  onEnded?: () => void;
  onPlaying?: () => void;
  onPaused?: () => void;
  onError?: (code: number) => void;
}

const YT_ENDED = 0;
const YT_PLAYING = 1;
const YT_PAUSED = 2;

class YouTubeAudioController {
  private player: YTPlayerInstance | null = null;
  private container: HTMLDivElement | null = null;
  private apiLoading = false;
  private ready = false;
  private loadedVideoId: string | null = null;
  private pendingVideoId: string | null = null;
  private shouldPlay = false;
  private userInitiatedPause = false;
  private callbacks: YouTubeCallbacks = {};
  private visibilityBound = false;

  private bindVisibilityListener(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      // If browser pauses when switching away while user wants playback, retry gently
      if (this.shouldPlay && !this.userInitiatedPause && this.player && this.ready) {
        if (document.visibilityState === 'visible') {
          try {
            const st = this.player.getPlayerState();
            if (st === YT_PAUSED) {
              this.player.playVideo();
            }
          } catch {
            // ignore player busy states
          }
        }
      }
    });
  }

  private ensureContainer(): HTMLDivElement {
    if (this.container && document.body.contains(this.container)) {
      return this.container;
    }
    const wrapper = document.createElement('div');
    wrapper.setAttribute('aria-hidden', 'true');
    wrapper.style.position = 'fixed';
    wrapper.style.right = '0';
    wrapper.style.bottom = '0';
    wrapper.style.width = '200px';
    wrapper.style.height = '200px';
    wrapper.style.opacity = '0.001';
    wrapper.style.pointerEvents = 'none';
    wrapper.style.overflow = 'hidden';
    wrapper.style.zIndex = '0';

    const mount = document.createElement('div');
    wrapper.appendChild(mount);
    document.body.appendChild(wrapper);
    this.container = wrapper;
    return wrapper;
  }

  private patchIframeAttributes(): void {
    try {
      const iframe = this.player?.getIframe?.();
      if (!iframe) return;
      iframe.setAttribute(
        'allow',
        'autoplay; encrypted-media; picture-in-picture; fullscreen',
      );
      iframe.setAttribute('playsinline', '1');
      iframe.setAttribute('tabindex', '-1');
    } catch {
      // ignore if iframe unavailable
    }
  }

  private createPlayer(initialVideoId: string): void {
    if (!window.YT || !window.YT.Player || this.player) return;
    const wrapper = this.ensureContainer();
    const mount = wrapper.firstElementChild as HTMLElement;
    this.bindVisibilityListener();

    this.player = new window.YT.Player(mount, {
      width: 200,
      height: 200,
      videoId: initialVideoId,
      playerVars: {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
        origin: window.location.origin,
      },
      events: {
        onReady: () => {
          this.ready = true;
          this.loadedVideoId = initialVideoId;
          this.patchIframeAttributes();
          if (this.shouldPlay && this.pendingVideoId) {
            const target = this.pendingVideoId;
            if (target !== initialVideoId) {
              this.loadedVideoId = target;
              this.player?.loadVideoById(target);
            } else {
              this.player?.playVideo();
            }
          }
        },
        onStateChange: (event) => {
          if (event.data === YT_ENDED) {
            this.shouldPlay = false;
            this.callbacks.onEnded?.();
          } else if (event.data === YT_PLAYING) {
            this.userInitiatedPause = false;
            this.callbacks.onPlaying?.();
          } else if (event.data === YT_PAUSED && !this.userInitiatedPause) {
            // Browser/OS paused playback externally (e.g. mobile lock screen / background)
            this.callbacks.onPaused?.();
          }
        },
        onError: (event) => {
          this.shouldPlay = false;
          this.callbacks.onError?.(event.data);
        },
      },
    });
  }

  private loadApi(initialVideoId: string): void {
    if (typeof window === 'undefined') return;
    if (window.YT && window.YT.Player) {
      this.createPlayer(initialVideoId);
      return;
    }
    if (this.apiLoading) return;
    this.apiLoading = true;

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      this.createPlayer(this.pendingVideoId ?? initialVideoId);
    };

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        this.apiLoading = false;
        this.callbacks.onError?.(-1);
      };
      document.head.appendChild(script);
    }
  }

  public play(videoId: string, callbacks: YouTubeCallbacks = {}): void {
    this.callbacks = callbacks;
    this.pendingVideoId = videoId;
    this.shouldPlay = true;
    this.userInitiatedPause = false;

    if (!this.player) {
      this.loadApi(videoId);
      return;
    }
    if (!this.ready) {
      return;
    }
    if (this.loadedVideoId === videoId) {
      this.player.playVideo();
    } else {
      this.loadedVideoId = videoId;
      this.player.loadVideoById(videoId);
    }
  }

  public pause(): void {
    this.shouldPlay = false;
    this.userInitiatedPause = true;
    if (this.player && this.ready) {
      try {
        this.player.pauseVideo();
      } catch {
        // ignore if player busy
      }
    }
  }

  public stop(): void {
    this.shouldPlay = false;
    this.userInitiatedPause = true;
    if (this.player && this.ready) {
      try {
        this.player.stopVideo();
      } catch {
        // ignore if player busy
      }
    }
  }

  public destroy(): void {
    this.shouldPlay = false;
    this.userInitiatedPause = true;
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // ignore
      }
      this.player = null;
      this.ready = false;
      this.loadedVideoId = null;
    }
    if (this.container) {
      this.container.remove();
      this.container = null;
    }
  }
}

export const youtubeAudio = new YouTubeAudioController();
