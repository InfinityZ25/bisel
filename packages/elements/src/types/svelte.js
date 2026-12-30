/** The warnings Svelte has for an element that can't be pressed, said of one that can. */
export const warningFilter = ({ code, message }) => !(/^a11y_(?:click_events_have_key_events|no_(?:non)?interactive_element|no_static_element)/.test(code) && /<bisel-/.test(message));
