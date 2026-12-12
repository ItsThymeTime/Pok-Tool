/** Page actions, in one object so tests can replace them (jsdom can't reload). */
export const page = {
  reload(): void {
    window.location.reload();
  },
};
