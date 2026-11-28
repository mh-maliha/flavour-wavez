/**
 * SAMPLE GALLERY DATA — stock photography used as placeholders.
 * Replace with the café's own photos before launch.
 *
 * Shape (Firestore-ready — one document per photo in a `galleryImages` collection):
 * {
 *   id:          string  unique slug
 *   title:       string  short caption shown in the grid and lightbox
 *   category:    string  matches a GALLERY_CATEGORIES id
 *   image:       string  base image URL (Unsplash now, Firebase Storage later)
 *   alt:         string  descriptive alt text
 *   orientation: "portrait" | "landscape"  — guides the editorial grid layout
 * }
 */

const unsplash = (photoId) => `https://images.unsplash.com/photo-${photoId}`;

/** Display order of filters. "All" is added by the UI. */
export const GALLERY_CATEGORIES = [
  { id: "coffee-drinks", label: "Coffee & Drinks" },
  { id: "food-desserts", label: "Food & Desserts" },
  { id: "interiors", label: "Café Interiors" },
  { id: "moments", label: "Moments" },
];

export const GALLERY_IMAGES = [
  {
    id: "plant-filled-cafe",
    title: "Green corners",
    category: "interiors",
    image: unsplash("1600093463592-8e36ae95ef56"),
    alt: "A light-filled café under a glass roof with wooden tables, hanging baskets and lush green plants.",
    orientation: "landscape",
  },
  {
    id: "latte-pour",
    title: "The slow pour",
    category: "coffee-drinks",
    image: unsplash("1541167760496-1628856ab772"),
    alt: "Steamed milk being poured into a cup of coffee to form latte art.",
    orientation: "landscape",
  },
  {
    id: "fruit-tarts",
    title: "Fresh fruit tarts",
    category: "food-desserts",
    image: unsplash("1495147466023-ac5c588e2e94"),
    alt: "Rows of small tarts topped with cream, fresh berries, kiwi, peach and edible flowers.",
    orientation: "portrait",
  },
  {
    id: "friends-catching-up",
    title: "Catching up",
    category: "moments",
    image: unsplash("1543269865-cbf427effbad"),
    alt: "Four friends laughing together around a café table with coffee cups and a tablet.",
    orientation: "landscape",
  },
  {
    id: "chemex-brew",
    title: "Brewed by hand",
    category: "coffee-drinks",
    image: unsplash("1504627298434-2119d6928e93"),
    alt: "Hot water being poured from a kettle into a glass pour-over coffee maker.",
    orientation: "portrait",
  },
  {
    id: "bright-counter",
    title: "Morning light",
    category: "interiors",
    image: unsplash("1567880905822-56f8e06fe630"),
    alt: "A bright, airy café with arched windows, a wooden counter and a menu letterboard on a white wall.",
    orientation: "portrait",
  },
  {
    id: "butter-croissants",
    title: "Golden croissants",
    category: "food-desserts",
    image: unsplash("1555507036-ab1f4038808a"),
    alt: "Two golden croissants on a dark slate being dusted with sugar.",
    orientation: "landscape",
  },
  {
    id: "cheers",
    title: "Cheers to that",
    category: "moments",
    image: unsplash("1495474472287-4d71bcdd2085"),
    alt: "Friends bringing their lattes and an iced coffee together over a wooden table.",
    orientation: "landscape",
  },
  {
    id: "matcha-latte",
    title: "Matcha moment",
    category: "coffee-drinks",
    image: unsplash("1515823064-d6e0c04616a7"),
    alt: "A bright green matcha latte with leaf latte art in a white cup.",
    orientation: "landscape",
  },
  {
    id: "long-tables",
    title: "Room to gather",
    category: "interiors",
    image: unsplash("1521017432531-fbd92d768814"),
    alt: "A spacious café interior with long wooden tables, black chairs and a counter at the back.",
    orientation: "landscape",
  },
  {
    id: "tiramisu",
    title: "Tiramisu",
    category: "food-desserts",
    image: unsplash("1571877227200-a0d98ea607e9"),
    alt: "A slice of tiramisu dusted with cocoa powder on a plate.",
    orientation: "landscape",
  },
  {
    id: "espresso-pour",
    title: "Fresh from the machine",
    category: "coffee-drinks",
    image: unsplash("1522992319-0365e5f11656"),
    alt: "A stream of freshly brewed coffee pouring into a white cup on a metal tray.",
    orientation: "portrait",
  },
  {
    id: "little-things",
    title: "Enjoy the little things",
    category: "moments",
    image: unsplash("1501747315-124a0eaca060"),
    alt: "A cup of black coffee and pastel macarons on a wooden board with green leaves and a handwritten card reading “enjoy the little things”.",
    orientation: "portrait",
  },
  {
    id: "window-table",
    title: "A table by the window",
    category: "interiors",
    image: unsplash("1445116572660-236099ec97a0"),
    alt: "A sunlit café table by a tall window, set with a French press, cups and a small potted plant.",
    orientation: "landscape",
  },
  {
    id: "french-toast",
    title: "Weekend brunch",
    category: "food-desserts",
    image: unsplash("1484723091739-30a097e8f929"),
    alt: "A stack of French toast topped with sliced banana and fresh blueberries.",
    orientation: "landscape",
  },
  {
    id: "iced-lattes",
    title: "Over ice",
    category: "coffee-drinks",
    image: unsplash("1592663527359-cf6642f54cff"),
    alt: "Milk being poured into glasses of iced coffee, creating creamy swirls.",
    orientation: "landscape",
  },
  {
    id: "busy-afternoon",
    title: "A busy afternoon",
    category: "moments",
    image: unsplash("1525610553991-2bede1a236e2"),
    alt: "A lively café with guests chatting at the counter beneath pendant lights and chalkboard menus.",
    orientation: "landscape",
  },
  {
    id: "espresso-bar",
    title: "Behind the bar",
    category: "interiors",
    image: unsplash("1453614512568-c4024d13c247"),
    alt: "A bright café counter with an espresso machine, glowing pendant bulbs and wooden shelves against white brick.",
    orientation: "landscape",
  },
  {
    id: "cheesecake",
    title: "Blueberry cheesecake",
    category: "food-desserts",
    image: unsplash("1533134242443-d4fd215305ad"),
    alt: "A slice of cheesecake topped with glossy blueberry compote on a plate.",
    orientation: "landscape",
  },
  {
    id: "green-juice",
    title: "Garden green",
    category: "coffee-drinks",
    image: unsplash("1610970881699-44a5587cabec"),
    alt: "A tall green juice topped with mint, surrounded by green apples and kiwi.",
    orientation: "portrait",
  },
  {
    id: "pour-over-ritual",
    title: "The morning ritual",
    category: "moments",
    image: unsplash("1442512595331-e89e73853f31"),
    alt: "A barista slowly pouring hot water from a gooseneck kettle into a pour-over coffee brewer.",
    orientation: "landscape",
  },
];
