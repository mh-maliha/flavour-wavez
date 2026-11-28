/**
 * Contact service — the only module the page talks to for sending messages.
 *
 * DEMONSTRATION MODE: nothing is sent anywhere and nothing is stored. The
 * message only exists in the page's memory so it can be summarised back to
 * the visitor.
 *
 * Firebase milestone: replace the body of submitContactMessage() with a
 * Firestore write (e.g. addDoc to a `messages` collection, read by the admin
 * dashboard) and return { mode: "live", status: "received", id }.
 */

const DEMO_DELAY_MS = 800; // simulates network latency so the busy state is visible

/**
 * @param {{ name: string, email: string, subject: string, message: string }} message
 * @returns {Promise<{ mode: "demo" | "live", status: string, preparedAt: string }>}
 */
export async function submitContactMessage(message) {
  if (!message || typeof message !== "object") {
    throw new TypeError("A contact message object is required.");
  }
  await new Promise((resolve) => setTimeout(resolve, DEMO_DELAY_MS));
  return { mode: "demo", status: "prepared", preparedAt: new Date().toISOString() };
}
