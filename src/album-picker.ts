import type { Album } from './immich';

export interface PickerOptions {
  requestId: string;
  selectedAlbumId?: string;
  theme: 'system' | 'light' | 'dark';
  labels: {
    title: string;
    search: string;
    library: string;
    save: string;
    cancel: string;
    loading: string;
    empty: string;
  };
}

/** Injected in the page's isolated world; do not reference runtime imports here. */
export function renderAlbumPicker(options: PickerOptions): void {
  type PickerHost = HTMLElement & { cleanup?: () => void };
  const existing = document.getElementById('immich-stash-album-picker') as PickerHost | null;
  if (existing) {
    existing.cleanup?.();
    existing.remove();
  }

  const host = document.createElement('immich-stash-album-picker') as PickerHost;
  host.id = 'immich-stash-album-picker';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `
    <style>
      :host {
        all: initial;
        --bg: #ffffff;
        --surface: #f6f7fb;
        --surface-hover: #eceff7;
        --fg: #141824;
        --muted: #5b6478;
        --border: #e1e6f0;
        --border-strong: #c9d1e2;
        --accent: #4250af;
        --accent-hover: #354196;
        --accent-soft: rgba(66, 80, 175, 0.11);
        --on-accent: #ffffff;
        --error: #b91c1c;
        --error-soft: rgba(185, 28, 28, 0.1);
      }
      :host([data-theme='dark']) {
        color-scheme: dark;
        --bg: #171a23;
        --surface: #1f2431;
        --surface-hover: #272d3d;
        --fg: #eef1f7;
        --muted: #939db4;
        --border: #252b3b;
        --border-strong: #374057;
        --accent: #95a8ff;
        --accent-hover: #aebdff;
        --accent-soft: rgba(149, 168, 255, 0.16);
        --on-accent: #0f142b;
        --error: #f87171;
        --error-soft: rgba(248, 113, 113, 0.15);
      }
      * { box-sizing: border-box; }
      dialog {
        margin: auto;
        width: 376px;
        max-width: calc(100vw - 32px);
        height: min(468px, calc(100dvh - 48px));
        max-height: calc(100dvh - 48px);
        padding: 0;
        border: 1px solid var(--border);
        border-radius: 14px;
        background: var(--bg);
        color: var(--fg);
        box-shadow: 0 24px 64px rgba(15, 23, 42, 0.28), 0 4px 16px rgba(15, 23, 42, 0.12);
        font: 13.5px/1.45 system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        overflow: hidden;
        animation: dialog-in 160ms cubic-bezier(0.2, 0.8, 0.2, 1);
      }
      @keyframes dialog-in {
        from { opacity: 0; transform: translateY(6px) scale(0.985); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      dialog[open] { display: flex; flex-direction: column; }
      dialog::backdrop {
        background: rgba(15, 17, 23, 0.52);
        backdrop-filter: blur(3px);
        -webkit-backdrop-filter: blur(3px);
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-shrink: 0;
        padding: 14px 14px 12px 18px;
      }
      h2 {
        margin: 0;
        font-size: 15.5px;
        font-weight: 650;
        letter-spacing: -0.02em;
      }
      .close-btn {
        display: inline-grid;
        place-items: center;
        width: 30px;
        height: 30px;
        padding: 0;
        border: 0;
        border-radius: 8px;
        background: transparent;
        color: var(--muted);
        cursor: pointer;
        flex: none;
      }
      .close-btn:hover { background: var(--surface-hover); color: var(--fg); }
      form { display: flex; flex: 1; flex-direction: column; min-height: 0; }
      .search {
        position: relative;
        padding: 0 16px 10px;
      }
      .search svg {
        position: absolute;
        left: 27px;
        top: 11px;
        width: 15px;
        height: 15px;
        color: var(--muted);
        pointer-events: none;
      }
      input[type='search'] {
        width: 100%;
        min-height: 38px;
        padding: 8px 11px 8px 34px;
        border: 1px solid var(--border);
        border-radius: 9px;
        background: var(--surface);
        color: inherit;
        font: inherit;
        font-size: 13px;
        transition: border-color 140ms ease, box-shadow 140ms ease;
      }
      input[type='search']:focus {
        outline: none;
        border-color: var(--accent);
        box-shadow: 0 0 0 3px var(--accent-soft);
      }
      input::placeholder { color: var(--muted); }
      fieldset {
        flex: 1;
        min-width: 0;
        min-height: 0;
        margin: 0;
        border: 0;
        padding: 2px 12px 10px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      label {
        display: flex;
        align-items: center;
        gap: 11px;
        min-height: 44px;
        padding: 8px 10px;
        border: 1px solid transparent;
        border-radius: 9px;
        cursor: pointer;
        transition: background-color 120ms ease, border-color 120ms ease;
      }
      label:hover { background: var(--surface); }
      label:has(:checked) {
        background: var(--accent-soft);
        border-color: var(--accent);
      }
      label svg {
        width: 18px;
        height: 18px;
        flex-shrink: 0;
        color: var(--muted);
      }
      label:has(:checked) svg { color: var(--accent); }
      label span {
        flex: 1;
        min-width: 0;
        overflow-wrap: anywhere;
        font-weight: 500;
      }
      input[type='radio'] {
        flex-shrink: 0;
        width: 16px;
        height: 16px;
        margin: 0;
        accent-color: var(--accent);
      }
      .skeleton {
        display: flex;
        align-items: center;
        gap: 11px;
        padding: 10px;
        border-radius: 9px;
      }
      .skel-dot {
        width: 18px;
        height: 18px;
        border-radius: 5px;
        background: var(--surface-hover);
      }
      .skel-bar {
        height: 12px;
        border-radius: 6px;
        background: var(--surface-hover);
        animation: shimmer 1.2s ease-in-out infinite;
      }
      @keyframes shimmer {
        0%, 100% { opacity: 0.45; }
        50% { opacity: 0.95; }
      }
      .status {
        flex-shrink: 0;
        margin: 0 16px 10px;
        font-size: 12.5px;
        color: var(--muted);
      }
      .status:empty { display: none; }
      .status[data-error] {
        padding: 8px 10px;
        border-radius: 9px;
        background: var(--error-soft);
        color: var(--error);
      }
      footer {
        display: flex;
        flex-shrink: 0;
        gap: 8px;
        border-top: 1px solid var(--border);
        padding: 12px 16px;
        background: var(--surface);
      }
      footer button {
        flex: 1;
        min-height: 38px;
        padding: 8px 14px;
        border: 1px solid var(--border-strong);
        border-radius: 9px;
        background: var(--bg);
        color: inherit;
        font: inherit;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 140ms ease, opacity 140ms ease;
      }
      footer button:hover:not(:disabled) { background: var(--surface-hover); }
      footer button[type='submit'] {
        border-color: transparent;
        background: var(--accent);
        color: var(--on-accent);
      }
      footer button[type='submit']:hover:not(:disabled) { background: var(--accent-hover); }
      button:disabled { opacity: 0.5; cursor: default; }
      button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
      label:focus-within { outline: 2px solid var(--accent); outline-offset: -2px; }
      @media (prefers-reduced-motion: reduce) {
        dialog, .skel-bar { animation: none; }
      }
    </style>
    <dialog aria-labelledby="title">
      <header>
        <h2 id="title"></h2>
        <button class="close-btn" type="button">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </header>
      <form>
        <div class="search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
          <input type="search" autocomplete="off" />
        </div>
        <fieldset aria-labelledby="title" disabled>
          <div class="skeleton" aria-hidden="true"><span class="skel-dot"></span><span class="skel-bar" style="width:48%"></span></div>
          <div class="skeleton" aria-hidden="true"><span class="skel-dot"></span><span class="skel-bar" style="width:66%"></span></div>
          <div class="skeleton" aria-hidden="true"><span class="skel-dot"></span><span class="skel-bar" style="width:54%"></span></div>
        </fieldset>
        <p class="status" role="status" aria-live="polite"></p>
        <footer>
          <button class="cancel-btn" type="button"></button>
          <button type="submit" disabled></button>
        </footer>
      </form>
    </dialog>`;

  const dialog = root.querySelector('dialog')!;
  const form = root.querySelector('form')!;
  const search = root.querySelector<HTMLInputElement>('input[type="search"]')!;
  const list = root.querySelector('fieldset')!;
  const status = root.querySelector<HTMLElement>('.status')!;
  const confirm = root.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const cancel = root.querySelector<HTMLButtonElement>('.cancel-btn')!;
  const closeBtn = root.querySelector<HTMLButtonElement>('.close-btn')!;

  root.querySelector('h2')!.textContent = options.labels.title;
  search.placeholder = options.labels.search;
  search.setAttribute('aria-label', options.labels.search);
  confirm.textContent = options.labels.save;
  cancel.textContent = options.labels.cancel;
  closeBtn.setAttribute('aria-label', options.labels.cancel);
  closeBtn.title = options.labels.cancel;
  status.textContent = options.labels.loading;

  const scheme = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme(): void {
    host.dataset.theme =
      options.theme === 'system'
        ? scheme.matches
          ? 'dark'
          : 'light'
        : options.theme;
  }
  applyTheme();
  scheme.addEventListener('change', applyTheme);
  host.cleanup = () => {
    scheme.removeEventListener('change', applyTheme);
    if (dialog.open) dialog.close();
  };

  function remove(): void {
    host.cleanup?.();
    host.remove();
  }
  function dismiss(): void {
    if (submitting) return;
    remove();
    void chrome.runtime
      .sendMessage({ type: 'cancelAlbumChoice', requestId: options.requestId })
      .catch((error) => console.warn('Could not cancel album choice:', error));
  }

  cancel.addEventListener('click', dismiss);
  closeBtn.addEventListener('click', dismiss);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dismiss();
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    dismiss();
  });

  let albums: Album[] = [];
  let selected = options.selectedAlbumId || '';
  let ready = false;
  let submitting = false;

  dialog.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }
    },
    { capture: true },
  );

  const libraryIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/><path d="M4 15h16M10 4v11"/></svg>`;
  const albumIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m3 15 5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="8.5" r="1.2"/></svg>`;

  function submitChoice(): void {
    if (!ready || submitting || confirm.disabled) return;
    submitting = true;
    confirm.disabled = true;
    list.disabled = true;
    search.disabled = true;
    cancel.disabled = true;
    closeBtn.disabled = true;
    void chrome.runtime
      .sendMessage({
        type: 'saveToAlbum',
        requestId: options.requestId,
        albumId: selected,
      })
      .then((result: { ok: boolean; error?: string }) => {
        if (!result.ok) throw new Error(result.error);
        remove();
      })
      .catch((error) => {
        submitting = false;
        confirm.disabled = false;
        list.disabled = false;
        search.disabled = false;
        cancel.disabled = false;
        closeBtn.disabled = false;
        showError(error);
      });
  }

  function render(): void {
    list.replaceChildren();
    const query = search.value.trim().toLocaleLowerCase();
    const matches = [
      { id: '', albumName: options.labels.library },
      ...albums,
    ].filter((album) => album.albumName.toLocaleLowerCase().includes(query));

    for (const album of matches) {
      const row = document.createElement('label');
      row.innerHTML = album.id === '' ? libraryIcon : albumIcon;
      const name = document.createElement('span');
      name.textContent = album.albumName;
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'album';
      radio.value = album.id;
      radio.checked = album.id === selected;
      radio.addEventListener('change', () => {
        selected = album.id;
        confirm.disabled = false;
      });
      row.addEventListener('dblclick', () => {
        selected = album.id;
        radio.checked = true;
        confirm.disabled = false;
        submitChoice();
      });
      row.append(name, radio);
      list.append(row);
    }
    confirm.disabled = !matches.some((album) => album.id === selected);
    status.textContent = matches.length ? '' : options.labels.empty;
    delete status.dataset.error;
  }

  function showError(error: unknown): void {
    list.replaceChildren();
    status.textContent = error instanceof Error ? error.message : String(error);
    status.dataset.error = '';
  }

  search.addEventListener('input', () => {
    if (ready && !submitting) render();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitChoice();
  });

  document.documentElement.append(host);
  dialog.showModal();
  search.focus();

  void chrome.runtime
    .sendMessage({ type: 'getAlbumChoices', requestId: options.requestId })
    .then((result: { ok: boolean; albums: Album[]; error?: string }) => {
      if (!result.ok) throw new Error(result.error);
      albums = result.albums.sort((a, b) =>
        a.albumName.localeCompare(b.albumName),
      );
      if (!albums.some((album) => album.id === selected)) selected = '';
      ready = true;
      list.disabled = false;
      render();
    })
    .catch(showError);
}
