import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

type ChatState = {
  /** Twitch logins left out of the merged feed. Their own chat tab still works. */
  hiddenLogins: string[];
  toggleInFeed: (login: string) => void;
};

/** Kept per browser, not in share links: it is how this viewer reads chat. */
export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      hiddenLogins: [],
      toggleInFeed: (login) =>
        set(({ hiddenLogins }) => ({
          hiddenLogins: hiddenLogins.includes(login)
            ? hiddenLogins.filter((hidden) => hidden !== login)
            : [...hiddenLogins, login],
        })),
    }),
    {
      name: "syncgrid-chat",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
