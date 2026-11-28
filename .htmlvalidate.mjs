/**
 * html-validate configuration (used by `npm run test:html`).
 */
export default {
  extends: ["html-validate:recommended"],
  rules: {
    // Intentional: lists styled with `list-style: none` lose their list
    // semantics in Safari/VoiceOver, so we add role="list" explicitly.
    "no-redundant-role": "off",
  },
};
