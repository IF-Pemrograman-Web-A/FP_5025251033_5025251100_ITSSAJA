const toggle = document.getElementById('menu-toggle');
const sidebar = document.getElementById('sidebar');
const backdrop = document.getElementById('menu-backdrop');

function setMenu(open) {
    sidebar.classList.toggle('-translate-x-full', !open);
    backdrop.classList.toggle('hidden', !open);
    toggle.setAttribute('aria-expanded', open);
}

toggle.addEventListener('click', () => setMenu(sidebar.classList.contains('-translate-x-full')));
backdrop.addEventListener('click', () => setMenu(false));
window.addEventListener('resize', () => { if (window.innerWidth >= 768) setMenu(false); });