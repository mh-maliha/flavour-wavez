/**
 * Gallery service — the only module the UI talks to for gallery photos.
 *
 * Backed by local sample data for now. In the Firebase milestone, swap these
 * bodies for Firestore/Storage queries; signatures and shapes stay the same.
 */
import { GALLERY_CATEGORIES, GALLERY_IMAGES } from "../data/gallery-data.js";

/** @returns {Promise<Array<object>>} Copies of all gallery images. */
export async function getGalleryImages() {
  return GALLERY_IMAGES.map((image) => ({ ...image }));
}

/** @returns {Promise<Array<{id: string, label: string}>>} Ordered categories. */
export async function getGalleryCategories() {
  return GALLERY_CATEGORIES.map((category) => ({ ...category }));
}
