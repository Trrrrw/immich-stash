import type { ImageSelection } from './images';
import type { Feedback } from './save';
import { errorMessage, type Settings } from './settings';

export type TaskState = 'queued' | 'downloading' | 'uploading' | Exclude<Feedback['state'], 'working'>;
export interface SaveTask {
  id: string;
  selection: ImageSelection;
  settings: Omit<Settings, 'apiKey'>;
  state: TaskState;
  createdAt: number;
  finishedAt?: number;
  message: string;
}
export function isPending(task: SaveTask): boolean {
  return ['queued', 'downloading', 'uploading'].includes(task.state);
}
interface TaskStore {
  read(): Promise<SaveTask[]>;
  write(tasks: SaveTask[]): Promise<void>;
}
type Progress = (state: 'uploading') => Promise<void>;

/** One durable list owns both pending work and completed history. */
export class TaskQueue {
  private mutations: Promise<unknown> = Promise.resolve();
  private running?: Promise<void>;
  constructor(
    private store: TaskStore,
    private process: (task: SaveTask, progress: Progress) => Promise<Feedback>,
  ) {}

  private exclusive<R>(operation: () => Promise<R>): Promise<R> {
    const result = this.mutations.then(operation);
    this.mutations = result.catch(() => {});
    return result;
  }

  add(input: Pick<SaveTask, 'selection' | 'settings'>): Promise<SaveTask> {
    return this.exclusive(async () => {
      const task: SaveTask = { ...input, id: crypto.randomUUID(), state: 'queued', createdAt: Date.now(), message: '' };
      await this.store.write([...(await this.store.read()), task]);
      return task;
    });
  }

  retry(id: string): Promise<void> {
    return this.exclusive(async () => {
      const tasks = await this.store.read();
      const task = tasks.find(task => task.id === id);
      if (!task || task.state !== 'error') return;
      task.state = 'queued';
      delete task.finishedAt;
      task.message = '';
      await this.store.write(tasks);
    });
  }

  clearCompleted(): Promise<void> {
    return this.exclusive(async () => {
      await this.store.write((await this.store.read()).filter(isPending));
    });
  }

  prune(retentionMs: number, now = Date.now()): Promise<void> {
    return this.exclusive(async () => {
      if (retentionMs <= 0) return;
      const tasks = await this.store.read();
      const retained = tasks.filter(task =>
        isPending(task) || now - (task.finishedAt ?? task.createdAt) < retentionMs,
      );
      if (retained.length !== tasks.length) await this.store.write(retained);
    });
  }

  private update(id: string, state: TaskState, message = ''): Promise<void> {
    return this.exclusive(async () => {
      const tasks = await this.store.read();
      const task = tasks.find(task => task.id === id);
      if (!task) return;
      task.state = state;
      task.message = message;
      if (!isPending(task)) task.finishedAt = Date.now();
      await this.store.write(tasks);
    });
  }

  drain(): Promise<void> {
    return this.running ??= this.work().catch(error => {
      this.running = undefined;
      throw error;
    });
  }

  private async work(): Promise<void> {
    while (true) {
      const task = await this.exclusive(async () => {
        const next = (await this.store.read()).find(isPending);
        if (!next) this.running = undefined;
        return next;
      });
      if (!task) return;
      await this.update(task.id, 'downloading');
      let result: Feedback;
      try {
        result = await this.process(task, state => this.update(task.id, state));
      } catch (error) {
        result = { state: 'error', message: errorMessage(error) };
      }
      await this.update(task.id, result.state === 'working' ? 'error' : result.state, result.message);
    }
  }
}
