import {
  fetchPremiumStatus,
  openBillingPortal,
  openUpgradeCheckout,
} from "../../lib/upgrade";
import { errorMessage } from "../../lib/utils";
import type { AuthStatus } from "../../providers/auth";
import type { MenuItem } from "./types";

export const MENU_ITEMS: MenuItem[] = [
  {
    id: "local",
    section: "Play",
    title: "Local 1v1",
    icon: "♙",
    description: "Two players sharing one keyboard",
    action(ctx) {
      ctx.navigate("/local");
    },
  },
  {
    id: "online",
    section: "Play",
    title: "Online 1v1",
    icon: "♞",
    description: "Challenge a player over the network",
    action(ctx) {
      ctx.navigate("/online");
    },
  },
  {
    id: "ai",
    section: "Play",
    title: "Play vs AI",
    icon: "♛",
    description: "Test your skill against the engine",
    action(ctx) {
      ctx.navigate("/ai");
    },
  },
  {
    id: "challenges",
    section: "Play",
    title: "Challenges",
    icon: "⚔",
    description: "Challenge a friend, or take one on",
    action(ctx) {
      ctx.navigate("/challenges");
    },
  },
  {
    id: "puzzles",
    section: "Train",
    title: "Puzzles",
    icon: "◈",
    description: "Train tactics, one position at a time",
    action(ctx) {
      ctx.navigate("/puzzles");
    },
  },
  {
    id: "rush",
    section: "Train",
    title: "Puzzle Rush",
    icon: "⏱",
    description: "Race the clock, three mistakes",
    action(ctx) {
      ctx.navigate("/rush");
    },
  },
  {
    id: "collections",
    section: "Train",
    title: "Collections",
    icon: "▣",
    description: "Sets of puzzles, one motif at a time",
    action(ctx) {
      ctx.navigate("/collections");
    },
  },
  {
    id: "analysis",
    section: "Train",
    title: "Analysis",
    icon: "⌕",
    description: "Review a finished game with the engine",
    action(ctx) {
      ctx.navigate("/analysis");
    },
  },
  {
    id: "explorer",
    section: "Train",
    title: "Openings",
    icon: "❖",
    description: "Walk the book, by name or by move",
    action(ctx) {
      ctx.navigate("/explorer");
    },
  },
  {
    id: "repertoire",
    section: "Train",
    title: "Repertoire",
    icon: "⌸",
    description: "Drill the openings you keep",
    action(ctx) {
      ctx.navigate("/repertoire");
    },
  },
  {
    id: "friends",
    section: "Community",
    title: "Friends",
    icon: "◆",
    description: "Who's around, and who's asked",
    action(ctx) {
      ctx.navigate("/friends");
    },
  },
  {
    id: "watch",
    section: "Community",
    title: "Watch",
    icon: "◉",
    description: "Look in on a game in progress",
    action(ctx) {
      ctx.navigate("/watch");
    },
  },
  {
    id: "leaderboard",
    section: "Community",
    title: "Leaderboard",
    icon: "♔",
    description: "See where you rank",
    action(ctx) {
      ctx.navigate("/leaderboard");
    },
  },
  {
    id: "achievements",
    section: "Account",
    title: "Achievements",
    icon: "★",
    description: "Trophies you have earned",
    action(ctx) {
      ctx.navigate("/achievements");
    },
  },
  {
    id: "stats",
    section: "Account",
    title: "Stats",
    icon: "♖",
    description: "Your record, rating and streaks",
    action(ctx) {
      ctx.navigate("/stats");
    },
  },
  {
    id: "store",
    section: "Account",
    title: "Store",
    icon: "¤",
    description: "Spend coins on titles",
    action(ctx) {
      ctx.navigate("/store");
    },
  },
  {
    id: "upgrade",
    section: "Account",
    title: "Go Premium",
    icon: "♕",
    description: "Subscribe, or manage your plan",
    async action(ctx) {
      if (ctx.auth.status !== "signed-in") {
        ctx.toast.show({
          message: "Sign in first to go premium.",
          variant: "info",
        });
        return;
      }

      try {
        if (await fetchPremiumStatus()) {
          await openBillingPortal();
          ctx.toast.show({
            message: "Billing portal opened in your browser.",
            variant: "success",
          });
        } else {
          await openUpgradeCheckout();
          ctx.toast.show({
            message: "Checkout opened in your browser.",
            variant: "success",
          });
        }
      } catch (error) {
        ctx.toast.show({
          message: `Couldn't open billing: ${errorMessage(error)}`,
          variant: "error",
        });
      }
    },
  },
];

export function createAuthMenuItem(status: AuthStatus): MenuItem {
  switch (status) {
    case "signed-in":
      return {
        id: "sign-out",
        icon: "⏻",
        title: "Sign out",
        description: "Forget the token on this machine",
        section: "Account",
        action(ctx) {
          ctx.auth.signOut();
          ctx.toast.show({ message: "Signed out.", variant: "info" });
        },
      };

    case "signed-out":
      return {
        id: "sign-in",
        icon: "⏻",
        title: "Sign in",
        description: "Opens your browser to authorize",
        section: "Account",
        async action(ctx) {
          try {
            const profile = await ctx.auth.signIn();

            ctx.toast.show({
              message: profile
                ? `Signed in as ${profile.username}.`
                : "Signed in.",
              variant: "success",
            });
          } catch (error) {
            ctx.toast.show({
              message: `Sign in failed: ${errorMessage(error)}`,
              variant: "error",
            });
          }
        },
      };

    case "checking":
      return {
        id: "auth-checking",
        icon: "◌",
        title: "Checking session…",
        description: "Verifying your saved token",
        disabled: true,
        section: "Account",
      };

    case "signing-in":
      return {
        id: "auth-signing-in",
        icon: "◌",
        title: "Waiting for your browser…",
        description: "Finish in the tab we opened",
        disabled: true,
        section: "Account",
      };
  }
}
