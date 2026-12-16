/** Saving a file to the player's device, in one object so tests can replace it. */
export const files = {
  download(name: string, text: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    // Some browsers only follow a link that's in the page.
    document.body.append(link);
    link.click();
    link.remove();
    // After the click has been handled: some browsers cancel the download otherwise.
    setTimeout(() => URL.revokeObjectURL(url));
  },
};
