/** A language without all of the words does not compile. */
export const WORDS = {
  en: {
    code: "Your sign-in code",
    isYourCode: (code: string) => `${code} is your code`,
    openTheApp: "Open the app",
    newMessages: (count: number) => `${count} new messages`,
    open: "Open",
    leave: "Not interested?",
  },
  uk: {
    code: "Ваш код для входу",
    isYourCode: (code: string) => `${code} це ваш код`,
    openTheApp: "Відкрийте застосунок",
    newMessages: (count: number) => `Нових повідомлень: ${count}`,
    open: "Відкрити",
    leave: "Не цікаво?",
  },
};
