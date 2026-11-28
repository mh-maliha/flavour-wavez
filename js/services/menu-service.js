/**
 * Menu service — the only module the UI talks to for menu data.
 *
 * Currently backed by local sample data. In the Firebase milestone, replace
 * the bodies of these functions with Firestore queries (e.g. getDocs on a
 * `menuItems` collection); the async signatures and returned shapes stay the
 * same, so js/pages/menu.js will not need to change.
 */
import { MENU_CATEGORIES, MENU_ITEMS, SIGNATURE_ITEM_ID } from "../data/menu-data.js";

/** @returns {Promise<Array<object>>} Copies of all menu items. */
export async function getMenuItems() {
  return MENU_ITEMS.map((item) => ({ ...item }));
}

/** @returns {Promise<Array<{id: string, label: string}>>} Ordered categories. */
export async function getMenuCategories() {
  return MENU_CATEGORIES.map((category) => ({ ...category }));
}

/** @returns {Promise<string>} ID of the item shown in the signature spotlight. */
export async function getSignatureItemId() {
  return SIGNATURE_ITEM_ID;
}
