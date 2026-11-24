export interface ToastMessage {
  state: 'success' | 'error';
  message: string;
  theme?: 'system' | 'light' | 'dark';
}

/** Runs in the page's isolated world; keep runtime dependencies inside this function. */
export function renderSaveToast(message: ToastMessage): void {
  const id = 'immich-stash-save-toast';
  type ToastHost = HTMLElement & {
    dismissTimer?: number;
    removeTimer?: number;
    cleanupTheme?: () => void;
  };
  let host = document.getElementById(id) as ToastHost | null;
  if (!host) {
    host = document.createElement('immich-stash-toast') as ToastHost;
    host.id = id;
    host.attachShadow({ mode: 'open' }).innerHTML = `
      <style>
        :host {
          all: initial;
          position: fixed;
          top: 16px;
          right: 16px;
          z-index: 2147483647;
          display: block;
          width: max-content;
          max-width: calc(100vw - 32px);
          pointer-events: none;
          --bg: rgba(255, 255, 255, 0.94);
          --fg: #141824;
          --border: rgba(20, 24, 36, 0.1);
          --shadow: 0 10px 30px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.06);
          --badge-bg: rgba(21, 128, 61, 0.12);
          --badge-fg: #15803d;
        }
        :host([data-theme='dark']) {
          --bg: rgba(23, 26, 35, 0.94);
          --fg: #eef1f7;
          --border: rgba(238, 241, 247, 0.12);
          --shadow: 0 12px 34px rgba(0, 0, 0, 0.45), 0 2px 8px rgba(0, 0, 0, 0.3);
          --badge-bg: rgba(74, 222, 128, 0.16);
          --badge-fg: #4ade80;
        }
        :host([data-state='error']) {
          --badge-bg: rgba(185, 28, 28, 0.12);
          --badge-fg: #b91c1c;
        }
        :host([data-theme='dark'][data-state='error']) {
          --badge-bg: rgba(248, 113, 113, 0.16);
          --badge-fg: #f87171;
        }
        .card {
          box-sizing: border-box;
          display: flex;
          align-items: center;
          gap: 10px;
          max-width: min(340px, calc(100vw - 32px));
          padding: 10px 14px 10px 10px;
          border: 1px solid var(--border);
          border-radius: 12px;
          background: var(--bg);
          color: var(--fg);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          box-shadow: var(--shadow);
          font: 500 13px/1.4 system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          opacity: 0;
          transform: translateY(-6px) scale(0.98);
          transition: opacity 160ms ease, transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
        }
        :host([data-visible='true']) .card {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
        .icon {
          display: grid;
          place-items: center;
          flex: 0 0 24px;
          width: 24px;
          height: 24px;
          border-radius: 999px;
          background: var(--badge-bg);
          color: var(--badge-fg);
        }
        svg {
          display: none;
          width: 14px;
          height: 14px;
        }
        :host([data-state='success']) .success,
        :host([data-state='error']) .error {
          display: block;
        }
        p {
          min-width: 0;
          margin: 0;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          overflow-wrap: anywhere;
        }
        @media (prefers-reduced-motion: reduce) {
          .card { transition: none; transform: none; }
        }
      </style>
      <div class="card" role="status" aria-live="polite" aria-atomic="true">
        <span class="icon" aria-hidden="true">
          <svg class="success" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4.5 4.5L19 7"/></svg>
          <svg class="error" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </span>
        <p></p>
      </div>`;
    document.documentElement.append(host);
  }
  if (host.dismissTimer !== undefined) {
    window.clearTimeout(host.dismissTimer);
    delete host.dismissTimer;
  }
  if (host.removeTimer !== undefined) {
    window.clearTimeout(host.removeTimer);
    delete host.removeTimer;
  }
  host.cleanupTheme?.();
  const mode = message.theme || 'system';
  const scheme = window.matchMedia('(prefers-color-scheme: dark)');
  const applyTheme = () => {
    host!.dataset.theme = mode === 'system' ? (scheme.matches ? 'dark' : 'light') : mode;
  };
  applyTheme();
  scheme.addEventListener('change', applyTheme);
  host.cleanupTheme = () => scheme.removeEventListener('change', applyTheme);

  host.dataset.state = message.state;
  host.shadowRoot!.querySelector('p')!.textContent = message.message;
  requestAnimationFrame(() => {
    if (host?.isConnected) host.dataset.visible = 'true';
  });

  const duration = message.state === 'success' ? 3500 : 7500;
  host.dismissTimer = window.setTimeout(() => {
    if (!host) return;
    host.dataset.visible = 'false';
    host.removeTimer = window.setTimeout(() => {
      host?.cleanupTheme?.();
      host?.remove();
    }, 200);
  }, duration);
}
