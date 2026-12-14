document.documentElement.classList.add('js');

const menuToggle = document.querySelector('.menu-toggle');
const siteNav = document.querySelector('.site-nav');

if (menuToggle && siteNav) {
  const closeMenu = () => {
    siteNav.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
  };
  menuToggle.addEventListener('click', () => {
    const isOpen = siteNav.classList.toggle('is-open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
  });
  siteNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && siteNav.classList.contains('is-open')) {
      closeMenu();
      menuToggle.focus();
    }
  });
}

const year = document.querySelector('#current-year');
if (year) year.textContent = new Date().getFullYear();

const copyButton = document.querySelector('#copy-mcp');
const endpoint = document.querySelector('#mcp-url');
const copyStatus = document.querySelector('#copy-status');

if (copyButton && endpoint && copyStatus) {
  copyButton.hidden = false;
  copyStatus.textContent = '';
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(endpoint.value);
      copyStatus.textContent = 'Copied';
    } catch {
      endpoint.focus();
      endpoint.select();
      copyStatus.textContent = 'Copy unavailable. Copy the selected URL manually.';
    }
  });
}

// Copy only the visible instruction. Saving happens when the visitor sends it in chat.
document.querySelectorAll('.skill-detail').forEach((card) => {
  const button = card.querySelector('.copy-prompt');
  const text = card.querySelector('.prompt-text');
  const status = card.querySelector('.prompt-status');
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text.textContent);
      status.textContent = 'Copied. Paste into ChatGPT with Datavyx selected, edit and send.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(text);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Copy the selected instructions manually, then paste them into ChatGPT.';
    }
  });
  card.closest('details').addEventListener('toggle', () => { status.textContent = ''; });
});

// Keep the example self-contained. Without JavaScript all three scenes are readable.
const steps = document.querySelector('.steps');
const advance = document.querySelector('.next-step');
if (steps && advance) {
  const choices = [...steps.querySelectorAll('button')];
  const panels = choices.map((choice) => document.getElementById(choice.getAttribute('aria-controls')));
  let active = 0;
  const selectStep = (index) => {
    active = index;
    choices.forEach((choice, i) => {
      choice.setAttribute('aria-pressed', String(i === active));
      panels[i].hidden = i !== active;
    });
    advance.querySelector('span').textContent = ['Show saved preferences', 'Show a new chat', 'Replay example'][active];
  };
  choices.forEach((choice, index) => choice.addEventListener('click', () => selectStep(index)));
  advance.addEventListener('click', () => selectStep((active + 1) % panels.length));
  selectStep(0);
  steps.hidden = false;
  advance.hidden = false;
}
