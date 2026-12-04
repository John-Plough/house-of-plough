for (const link of document.querySelectorAll('.site-header nav a[aria-current="page"]')) {
  link.addEventListener('click', event => {
    // Keep the native focusable link and preserve explicit new-tab actions.
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
    }
  });
}

const mobileMenu = document.querySelector('.mobile-menu');
window.addEventListener('pagehide', () => { mobileMenu.open = false; });
