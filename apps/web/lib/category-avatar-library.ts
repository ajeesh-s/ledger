/**
 * Everything the avatar picker needs to browse and search, in one module so the picker can load it with
 * a single dynamic import (`import("@/lib/category-avatar-library")`) instead of shipping it on every page.
 */
export { ICON_CATALOGUE, ICON_GROUPS, ICON_CATALOGUE_BY_NAME, type IconEntry } from "./category-icon-catalogue";
export { EMOJI_CATALOGUE, EMOJI_GROUPS, type EmojiEntry } from "./category-emoji";
export { searchEntries, suggestEntries } from "./category-avatar-search";
