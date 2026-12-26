/** What the router of an app does with a link. */
export const navigate = (link: string) => {
  window.history.pushState(null, "", link);
};
