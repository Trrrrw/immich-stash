import en from '../public/_locales/en/messages.json';
import zh from '../public/_locales/zh_CN/messages.json';
let locale = 'zh-CN';
export function setTestLocale(value: string): void {
  locale = value;
}
Object.assign(globalThis, {
  chrome: {
    i18n: {
      getUILanguage: () => locale,
      getMessage: (
        key: keyof typeof en,
        substitutions: string | string[] = [],
      ) => {
        const entry = (locale.startsWith('zh') ? zh : en)[key] as {
          message: string;
          placeholders?: Record<string, { content: string }>;
        };
        if (!entry) return '';
        const values =
          typeof substitutions === 'string' ? [substitutions] : substitutions;
        return entry.message.replace(/\$([a-z0-9_]+)\$/gi, (_, name: string) =>
          entry.placeholders![name.toLowerCase()].content.replace(
            /\$(\d)/g,
            (_: string, n: string) => values[Number(n) - 1] || '',
          ),
        );
      },
    },
  },
});
