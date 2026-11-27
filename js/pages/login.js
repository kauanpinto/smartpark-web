import { renderHeader } from '../header.js';
import { login, register, authReady } from '../auth.js';

const VALID_NEXT = ['index.html', 'reservations.html', 'admin.html', 'payment.html'];
const DEFAULT_NEXT = 'index.html';

let mode = 'login';

const form = document.getElementById('login-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const submitBtn = document.getElementById('login-submit');
const errorP = document.getElementById('login-error');
const title = document.getElementById('login-title');
const subtitle = document.getElementById('login-subtitle');
const toggleBtn = document.getElementById('toggle-mode');
const toggleText = document.getElementById('toggle-text');

function setMode(newMode) {
  mode = newMode;

  const isLogin = mode === 'login';

  title.textContent = isLogin ? 'Entrar' : 'Criar conta';
  subtitle.textContent = isLogin
    ? 'Acesse sua conta para reservar.'
    : 'Crie uma conta para começar.';
  submitBtn.textContent = isLogin ? 'Entrar' : 'Criar conta';
  toggleText.textContent = isLogin ? 'Não tem conta?' : 'Já tem conta?';
  toggleBtn.textContent = isLogin ? 'Criar conta' : 'Entrar';
  passwordInput.autocomplete = isLogin ? 'current-password' : 'new-password';

  clearError();
}

function showError(msg) {
  errorP.textContent = msg;
  errorP.hidden = false;
}

function clearError() {
  errorP.textContent = '';
  errorP.hidden = true;
}

function getRedirectTarget() {
  const raw = new URLSearchParams(window.location.search).get('next');

  if (!raw) return DEFAULT_NEXT;

  try {
    const url = new URL(raw, window.location.href);
    const page = url.pathname.split('/').pop();

    if (url.origin !== window.location.origin || !VALID_NEXT.includes(page)) {
      return DEFAULT_NEXT;
    }

    return `${page}${url.search}`;
  } catch {
    return DEFAULT_NEXT;
  }
}

function translateFirebaseError(code) {
  const map = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/invalid-email': 'E-mail inválido.',
    'auth/email-already-in-use': 'Este e-mail já está em uso.',
    'auth/weak-password': 'A senha deve ter pelo menos 8 caracteres.',
    'auth/too-many-requests': 'Muitas tentativas. Tente novamente em alguns minutos.',
    'auth/network-request-failed': 'Sem conexão com o servidor.',
  };

  return map[code] ?? 'Algo deu errado. Tente novamente.';
}

function validateForm(email, password) {
  if (!email || !email.includes('@')) {
    return 'Informe um e-mail válido.';
  }

  if (password.length < 8) {
    return 'A senha deve ter pelo menos 8 caracteres.';
  }

  return null;
}

toggleBtn.addEventListener('click', () => {
  setMode(mode === 'login' ? 'register' : 'login');
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const validationError = validateForm(email, password);

  if (validationError) {
    showError(validationError);
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = mode === 'login' ? 'Entrando...' : 'Criando conta...';

  try {
    if (mode === 'login') {
      await login(email, password);
    } else {
      await register(email, password);
    }

    window.location.href = getRedirectTarget();
  } catch (error) {
    showError(translateFirebaseError(error.code));

    submitBtn.disabled = false;
    submitBtn.textContent = mode === 'login' ? 'Entrar' : 'Criar conta';
  }
});

renderHeader();

authReady.then((user) => {
  if (user) {
    window.location.href = getRedirectTarget();
  }
});
