const toggle = document.getElementById('menu-toggle');
const sidebar = document.getElementById('sidebar');
const backdrop = document.getElementById('menu-backdrop');
const loginButton = document.getElementById('login-button');
const homeButton = document.getElementById('home-button');
const aboutButton = document.getElementById('about-button');
const cartButton = document.getElementById('cart-button');

function navigateToLogin() {
    window.location.href = 'login.html';
}
function navigateToHome() {
    window.location.href = 'index.html';
}
function navigateToAbout() {
    window.location.href = 'about.html';
}
function navigateToCart() {
    window.location.href = 'cart.html';
}

function setMenu(open) {
    sidebar.classList.toggle('-translate-x-full', !open);
    backdrop.classList.toggle('hidden', !open);
    toggle.setAttribute('aria-expanded', open);
}

toggle.addEventListener('click', () => setMenu(sidebar.classList.contains('-translate-x-full')));
backdrop.addEventListener('click', () => setMenu(false));
window.addEventListener('resize', () => { if (window.innerWidth >= 768) setMenu(false); });

loginButton.addEventListener('click', navigateToLogin);
homeButton.addEventListener('click', navigateToHome);
aboutButton.addEventListener('click', navigateToAbout);
cartButton.addEventListener('click', navigateToCart);