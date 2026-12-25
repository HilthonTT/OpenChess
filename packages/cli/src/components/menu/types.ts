import type { AuthContextValue } from "../../providers/auth";
import type { DialogContextValue } from "../../providers/dialog";
import type { ToastContextValue } from "../../providers/toast";

export type MenuItemContext = {
  exit: () => void;
  navigate: (path: string) => void;
  toast: ToastContextValue;
  dialog: DialogContextValue;
  auth: AuthContextValue;
};

export const MENU_SECTIONS = ["Play", "Train", "Community", "Account"] as const;

export type MenuItem = {
  id: string;
  /** The heading it sits under in the menu. */
  section?: (typeof MENU_SECTIONS)[number];
  icon: string;
  title: string;
  description: string;
  action?: (ctx: MenuItemContext) => void | Promise<void>;
  disabled?: boolean;
};
