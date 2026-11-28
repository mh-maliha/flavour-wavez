/**
 * Reservation service — the only module the page talks to for submitting
 * reservation requests.
 *
 * DEMONSTRATION MODE: nothing is sent anywhere and nothing is stored. The
 * request only exists in the page's memory so it can be summarised back to
 * the visitor.
 *
 * Firebase milestone: replace the body of submitReservationRequest() with a
 * Firestore write (e.g. addDoc to a `reservations` collection with
 * status "pending") and return { mode: "live", status: "received", id }.
 * The page already handles both modes through the returned `mode`.
 */

const DEMO_DELAY_MS = 900; // simulates network latency so the busy state is visible

/**
 * @param {{
 *   date: string, time: string, guests: number, seating: string,
 *   name: string, email: string, phone: string, notes: string
 * }} request
 * @returns {Promise<{ mode: "demo" | "live", status: string, preparedAt: string }>}
 */
export async function submitReservationRequest(request) {
  if (!request || typeof request !== "object") {
    throw new TypeError("A reservation request object is required.");
  }
  await new Promise((resolve) => setTimeout(resolve, DEMO_DELAY_MS));
  return { mode: "demo", status: "prepared", preparedAt: new Date().toISOString() };
}
