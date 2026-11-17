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
  document.getElementById('immich-stash-album-picker')?.remove();
  const host = document.createElement('immich-stash-album-picker');
  host.id = 'immich-stash-album-picker';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `
    <style>
      :host { all:initial; --bg:#fff; --fg:#262626; --muted:#666; --surface:#f5f5f5; --border:#e5e5e5; --button:#262626; --on-button:#fff; --error:#a3261e; }
      :host([data-theme='dark']) { color-scheme:dark; --bg:#171717; --fg:#e5e7eb; --muted:#a3a3a3; --surface:#262626; --border:#404040; --button:#e5e7eb; --on-button:#171717; --error:#ffb4aa; }
      * { box-sizing:border-box; }
      dialog { margin:auto; width:360px; max-width:calc(100vw - 32px); height:min(480px,calc(100dvh - 48px)); max-height:calc(100dvh - 48px); padding:0; border:1px solid var(--border); border-radius:12px; background:var(--bg); color:var(--fg); box-shadow:0 16px 56px #0003; font:14px/1.5 system-ui,-apple-system,sans-serif; overflow:hidden; }
      dialog[open] { display:flex; flex-direction:column; }
      dialog::backdrop { background:#0006; }
      h2 { flex-shrink:0; margin:0; padding:18px 20px 14px; font-size:16px; font-weight:600; text-align:center; }
      form { display:flex; flex:1; flex-direction:column; min-height:0; }
      .search { padding:0 20px 12px; }
      input[type='search'] { width:100%; min-height:40px; padding:8px 10px; border:1px solid var(--border); border-radius:8px; background:var(--surface); color:inherit; font:inherit; }
      input::placeholder { color:var(--muted); }
      fieldset { flex:1; min-width:0; min-height:0; margin:0; border:0; padding:0 12px 8px; overflow-y:auto; }
      label { display:flex; align-items:center; gap:12px; min-height:48px; padding:10px 12px; border:1px solid transparent; border-radius:8px; cursor:pointer; }
      label:hover, label:has(:checked) { background:var(--surface); }
      label:has(:checked) { border-color:var(--border); }
      svg { width:20px; height:20px; flex-shrink:0; color:var(--muted); }
      label span { flex:1; min-width:0; overflow-wrap:anywhere; }
      input[type='radio'] { flex-shrink:0; width:16px; height:16px; margin:0; accent-color:var(--button); }
      .status { flex-shrink:0; margin:0; padding:0 20px 12px; font-size:12px; color:var(--muted); }
      .status:empty { display:none; }
      .status[data-error] { color:var(--error); }
      footer { display:flex; flex-shrink:0; gap:10px; border-top:1px solid var(--border); padding:12px 20px 16px; }
      button { flex:1; min-height:40px; padding:8px 12px; border:1px solid var(--border); border-radius:8px; background:var(--surface); color:inherit; font:inherit; font-weight:550; cursor:pointer; }
      button[type='submit'] { border-color:transparent; background:var(--button); color:var(--on-button); }
      button:hover { filter:brightness(.93); }
      button:disabled { opacity:.5; cursor:default; }
      input:focus-visible, button:focus-visible { outline:2px solid var(--button); outline-offset:2px; }
      label:focus-within { outline:2px solid var(--button); outline-offset:-2px; }
    </style>
    <dialog aria-labelledby="title">
      <h2 id="title"></h2>
      <form>
        <div class="search"><input type="search" autocomplete="off" /></div>
        <fieldset aria-labelledby="title" disabled></fieldset>
        <p class="status" role="status" aria-live="polite"></p>
        <footer><button type="button"></button><button type="submit" disabled></button></footer>
      </form>
    </dialog>`;
  const dialog = root.querySelector('dialog')!;
  const form = root.querySelector('form')!;
  const search = root.querySelector<HTMLInputElement>('input[type="search"]')!;
  const list = root.querySelector('fieldset')!;
  const status = root.querySelector<HTMLElement>('.status')!;
  const confirm = root.querySelector<HTMLButtonElement>(
    'button[type="submit"]',
  )!;
  const cancel = root.querySelector<HTMLButtonElement>(
    'button[type="button"]',
  )!;
  root.querySelector('h2')!.textContent = options.labels.title;
  search.placeholder = options.labels.search;
  search.setAttribute('aria-label', options.labels.search);
  confirm.textContent = options.labels.save;
  cancel.textContent = options.labels.cancel;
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
  function remove(): void {
    scheme.removeEventListener('change', applyTheme);
    dialog.close();
    host.remove();
  }
  function dismiss(): void {
    remove();
    void chrome.runtime
      .sendMessage({ type: 'cancelAlbumChoice', requestId: options.requestId })
      .catch((error) => console.warn('Could not cancel album choice:', error));
  }
  cancel.addEventListener('click', dismiss);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (!submitting) dismiss();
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
        if (!submitting) dismiss();
      }
    },
    { capture: true },
  );
  function render(): void {
    list.replaceChildren();
    const query = search.value.trim().toLocaleLowerCase();
    const matches = [
      { id: '', albumName: options.labels.library },
      ...albums,
    ].filter((album) => album.albumName.toLocaleLowerCase().includes(query));
    for (const album of matches) {
      const row = document.createElement('label');
      row.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="m3 16 5-5 5 5 3-3 5 5"/><circle cx="16" cy="8" r="1"/></svg>`;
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
      row.append(name, radio);
      list.append(row);
    }
    confirm.disabled = !matches.some((album) => album.id === selected);
    status.textContent = matches.length ? '' : options.labels.empty;
    delete status.dataset.error;
  }
  function showError(error: unknown): void {
    status.textContent = error instanceof Error ? error.message : String(error);
    status.dataset.error = '';
  }
  search.addEventListener('input', () => {
    if (ready && !submitting) render();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!ready || submitting || confirm.disabled) return;
    submitting = true;
    confirm.disabled = true;
    list.disabled = true;
    search.disabled = true;
    cancel.disabled = true;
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
        showError(error);
      });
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
