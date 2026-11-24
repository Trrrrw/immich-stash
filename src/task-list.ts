import { t } from './i18n';
import { isPending, type SaveTask, type TaskState } from './queue';

export function renderTaskList(
  list: HTMLElement,
  tasks: SaveTask[],
  retry: (id: string) => void,
): void {
  const labels: Record<TaskState, string> = {
    queued: t('taskQueued'),
    downloading: t('taskDownloading'),
    uploading: t('taskUploading'),
    success: t('taskSuccess'),
    duplicate: t('taskDuplicate'),
    warning: t('taskWarning'),
    error: t('taskError'),
  };
  list.replaceChildren();
  if (!tasks.length) {
    const empty = document.createElement('li');
    empty.className = 'tasks-empty';
    empty.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m3 15 5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="8.5" r="1.2"/></svg>`;
    const title = document.createElement('strong');
    title.textContent = t('noSaves');
    const hint = document.createElement('span');
    hint.textContent = t('usage');
    empty.append(title, hint);
    list.append(empty);
    return;
  }
  for (const task of [...tasks].reverse()) {
    const row = document.createElement('li');
    row.className = 'save-task';
    row.dataset.state = task.state;

    const heading = document.createElement('div');
    heading.className = 'task-heading';
    const name = document.createElement('strong');
    const image = new URL(task.selection.srcUrl);
    let filename = image.pathname.split('/').pop() || image.hostname;
    try {
      filename = decodeURIComponent(filename);
    } catch {
      /* Preserve literal URL names. */
    }
    name.textContent = filename;
    name.title = filename;

    const status = document.createElement('span');
    status.className = 'task-state';
    status.textContent = labels[task.state];
    heading.append(name, status);

    const meta = document.createElement('div');
    meta.className = 'task-meta';
    const source = URL.canParse(task.selection.pageUrl)
      ? new URL(task.selection.pageUrl)
      : image;
    const link = document.createElement('a');
    link.textContent = source.hostname;
    if (['http:', 'https:'].includes(source.protocol)) {
      link.href = source.href;
      link.target = '_blank';
      link.rel = 'noreferrer';
    }
    const time = document.createElement('time');
    time.dateTime = new Date(task.createdAt).toISOString();
    time.textContent = new Intl.DateTimeFormat(chrome.i18n.getUILanguage(), {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(task.createdAt);
    meta.append(link, time);

    row.append(heading, meta);
    if (task.message && !isPending(task)) {
      const detail = document.createElement('p');
      detail.className = 'task-detail';
      detail.textContent = task.message;
      row.append(detail);
    }
    if (task.state === 'error') {
      const actions = document.createElement('div');
      actions.className = 'task-actions';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'task-retry';
      button.textContent = t('retryTask');
      button.addEventListener('click', () => {
        button.disabled = true;
        retry(task.id);
      });
      actions.append(button);
      row.append(actions);
    }
    list.append(row);
  }
}
