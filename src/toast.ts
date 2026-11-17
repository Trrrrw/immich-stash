export interface ToastMessage {
  state: 'success' | 'error';
  message: string;
}

/** Runs in the page's isolated world; keep runtime dependencies inside this function. */
export function renderSaveToast(message: ToastMessage): void {
  const id = 'immich-stash-save-toast';
  type ToastHost = HTMLElement & { dismissTimer?: number };
  let host = document.getElementById(id) as ToastHost | null;
  if (!host) {
    host = document.createElement('immich-stash-toast');
    host.id = id;
    host.attachShadow({ mode: 'open' }).innerHTML = `
      <style>
        :host { all: initial; position: fixed; top: 16px; right: 16px; z-index: 2147483647; display: block; width: max-content; max-width: calc(100vw - 32px); pointer-events: none; --icon: #666; }
        :host([data-state='success']) { --icon: #238545; }
        :host([data-state='error']) { --icon: #d0302f; }
        .card { box-sizing: border-box; display: flex; align-items: center; gap: 8px; max-width: min(280px, calc(100vw - 32px)); padding: 10px 12px; border: 1px solid #e5e5e5; border-radius: 8px; background: #fff; color: #262626; box-shadow: 0 3px 12px #0002; font: 13px/20px system-ui, -apple-system, sans-serif; }
        .icon { display: flex; align-items: center; flex: 0 0 16px; width: 16px; height: 16px; color: var(--icon); }
        svg { display: none; width: 16px; height: 16px; }
        :host([data-state='success']) .success, :host([data-state='error']) .error { display: block; }
        p { min-width: 0; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      </style>
      <div class="card" role="status" aria-live="polite" aria-atomic="true">
        <span class="icon" aria-hidden="true">
          <svg class="success" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg>
          <svg class="error" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/></svg>
        </span>
        <p></p>
      </div>`;
    document.documentElement.append(host);
  }
  if (host.dismissTimer !== undefined) {
    window.clearTimeout(host.dismissTimer);
    delete host.dismissTimer;
  }
  host.dataset.state = message.state;
  host.shadowRoot!.querySelector('p')!.textContent = message.message;
  host.dismissTimer = window.setTimeout(() => host.remove(), message.state === 'success' ? 4000 : 8000);
}
