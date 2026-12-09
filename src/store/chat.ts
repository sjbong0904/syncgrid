import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { TwitchAuth } from "@/lib/twitch-auth";

/** Chat panel width in pixels, before the user drags it. */
export const DEFAULT_CHAT_WIDTH = 320;

type ChatState = {
  /** Twitch logins left out of the merged feed. Their own chat tab still works. */
  hiddenLogins: string[];
  toggleInFeed: (login: string) => void;
  /** Signed-in Twitch account for sending chat; null reads anonymously. */
  twitchAuth: TwitchAuth | null;
  setTwitchAuth: (auth: TwitchAuth | null) => void;
  chatWidth: number;
  setChatWidth: (width: number) => void;
  /** Last sign-in problem to show in the chat panel (not saved). */
  authNotice: string | null;
  setAuthNotice: (notice: string | null) => void;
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
      twitchAuth: null,
      setTwitchAuth: (twitchAuth) => set({ twitchAuth }),
      chatWidth: DEFAULT_CHAT_WIDTH,
      setChatWidth: (chatWidth) => set({ chatWidth }),
      authNotice: null,
      setAuthNotice: (authNotice) => set({ authNotice }),
    }),
    {
      name: "syncgrid-chat",
      storage: createJSONStorage(() => localStorage),
      partialize: ({ hiddenLogins, twitchAuth, chatWidth }) => ({ hiddenLogins, twitchAuth, chatWidth }),
    },
  ),
);
