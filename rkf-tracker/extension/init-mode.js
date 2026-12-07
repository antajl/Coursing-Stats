if (window.innerWidth > 800 || new URLSearchParams(window.location.search).get('mode') === 'tab') {
  document.documentElement.classList.add('is-tab-mode');
}
