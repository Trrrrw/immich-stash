export const askAlbumId = '$ask';

export interface Settings {
  serverUrl: string;
  apiKey: string;
  albumId: string;
  saveSource: boolean;
}
export const defaults: Settings = {
  serverUrl: '',
  apiKey: '',
  albumId: '',
  saveSource: false,
};
export async function getSettings(): Promise<Settings> {
  const { settings } = await chrome.storage.local.get<{ settings?: Settings }>(
    'settings',
  );
  return { ...defaults, ...settings };
}
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export const taskRetentionHours = [1, 24, 168, 720, 0] as const;
export const defaultTaskRetentionHours = 168;
export async function getTaskRetentionHours(): Promise<number> {
  const { taskRetentionHours: stored } = await chrome.storage.local.get<{ taskRetentionHours?: number }>('taskRetentionHours');
  return taskRetentionHours.some(hours => hours === stored) ? stored! : defaultTaskRetentionHours;
}
