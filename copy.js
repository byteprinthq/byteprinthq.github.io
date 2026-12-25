for (const button of document.querySelectorAll('.line button')) {
  const word = button.textContent;
  button.hidden = !navigator.clipboard;
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(button.previousElementSibling.textContent);
    button.textContent = button.dataset.done;
    setTimeout(() => (button.textContent = word), 1600);
  });
}
const langs = document.querySelector('.langs');
addEventListener('click', (e) => langs.contains(e.target) || (langs.open = false));
addEventListener('keydown', (e) => e.key === 'Escape' && (langs.open = false));
