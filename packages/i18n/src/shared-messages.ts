import type { MessageCatalog } from "./react";

/**
 * The `shared` namespace duplicated by web-lang and web-music: shared error
 * pages, language switcher labels and mobile-menu labels.
 */
export const SHARED_MESSAGES: MessageCatalog = {
  "en-US": {
    shared: {
      Errors: {
        title: "Something went wrong!",
        unexpected: "An unexpected error occurred",
        tryAgain: "Try again",
        notFoundTitle: "404 - Page Not Found",
        notFoundDesc: "The page you are looking for does not exist.",
        goHome: "Go Home",
      },
      LanguageSwitcher: {
        switchLanguage: "Switch language",
      },
      MobileMenu: {
        openMenu: "Open menu",
      },
    },
  },
  "zh-CN": {
    shared: {
      Errors: {
        title: "出错了！",
        unexpected: "发生了意外错误",
        tryAgain: "重试",
        notFoundTitle: "404 - 页面未找到",
        notFoundDesc: "您要查找的页面不存在。",
        goHome: "返回首页",
      },
      LanguageSwitcher: {
        switchLanguage: "切换语言",
      },
      MobileMenu: {
        openMenu: "打开菜单",
      },
    },
  },
};
