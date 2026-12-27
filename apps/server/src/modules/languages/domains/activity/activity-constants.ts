export const ACTIVITY_ACTIONS = {
  AUTH: {
    DELETE_ACCOUNT: "auth.delete_account",
    PROFILE_UPDATE: "auth.profile_update",
  },
  DECK: {
    CREATE: "deck.create",
    UPDATE: "deck.update",
    DELETE: "deck.delete",
    FAVORITE_TOGGLE: "deck.favorite_toggle",
    REORDER: "deck.reorder",
  },
  COURSE: {
    ENROLL: "course.enroll",
    UNENROLL: "course.unenroll",
  },
  CARD: {
    CREATE: "card.create",
    UPDATE: "card.update",
    DELETE: "card.delete",
    REORDER: "card.reorder",
  },
  FOLLOW: {
    CREATE: "follow.create",
    DELETE: "follow.delete",
  },
} as const;
