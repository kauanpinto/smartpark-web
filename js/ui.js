export function el(tag, props = {}, ...children) {
  const element = document.createElement(tag);

  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue;

    if (key.startsWith('on') && typeof value === 'function') {
      element.addEventListener(key.slice(2).toLowerCase(), value);
      continue;
    }

    if (key === 'class') {
      element.className = value;
      continue;
    }

    if (key === 'text') {
      element.textContent = value;
      continue;
    }

    if (key === 'hidden' || key === 'disabled') {
      element[key] = value;
      continue;
    }

    element.setAttribute(key, value);
  }

  for (const child of children) {
    if (child === null || child === undefined) continue;

    if (typeof child === 'string' || typeof child === 'number') {
      element.append(document.createTextNode(String(child)));
    } else {
      element.append(child);
    }
  }

  return element;
}

export const formatBRL = (cents) =>
  (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });

export function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');

  return `${minutes}:${seconds}`;
}

let toastContainer = null;

function getToastContainer() {
  if (toastContainer && document.body.contains(toastContainer)) {
    return toastContainer;
  }

  toastContainer = el('div', { class: 'toast-container' });
  document.body.append(toastContainer);

  return toastContainer;
}

export function toast(message, type = 'info') {
  const container = getToastContainer();

  const node = el(
    'div',
    {
      class: `toast toast--${type}`,
      role: 'status',
      'aria-live': 'polite',
    },
    message,
  );

  container.append(node);

  setTimeout(() => {
    node.remove();

    if (container.children.length === 0) {
      container.remove();
      toastContainer = null;
    }
  }, 4000);
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let activeModal = null;
let modalSequence = 0;

export function openModal({ title, content, onClose, dismissible = true }) {
  if (activeModal) activeModal.close();

  const previouslyFocused = document.activeElement;
  const titleId = `modal-title-${++modalSequence}`;
  let closed = false;

  const body = el('div', { class: 'modal__body' });
  const nodes = Array.isArray(content) ? content : [content];

  body.append(...nodes.filter((node) => node !== undefined && node !== null));

  const closeButton = dismissible
    ? el('button', {
        type: 'button',
        class: 'modal__close',
        'aria-label': 'Fechar',
        text: '×',
        onClick: () => close(),
      })
    : null;

  const dialog = el(
    'div',
    {
      class: 'modal__content',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': titleId,
      tabindex: '-1',
    },
    el(
      'div',
      { class: 'modal__header' },
      el('h2', { id: titleId, class: 'modal__title', text: title }),
      closeButton,
    ),
    body,
  );

  const root = el(
    'div',
    { class: 'modal' },
    el('div', { class: 'modal__backdrop', onClick: () => dismissible && close() }),
    dialog,
  );

  function onKeydown(event) {
    if (event.key === 'Escape' && dismissible) {
      event.preventDefault();
      close();
      return;
    }

    if (event.key !== 'Tab') return;

    const items = [...dialog.querySelectorAll(FOCUSABLE)].filter((item) => !item.hidden);

    if (items.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }

    const first = items[0];
    const last = items[items.length - 1];

    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function close() {
    if (closed) return;

    closed = true;
    document.removeEventListener('keydown', onKeydown);
    root.remove();
    document.body.classList.remove('has-modal');

    if (activeModal === handle) activeModal = null;

    if (previouslyFocused instanceof HTMLElement && document.contains(previouslyFocused)) {
      previouslyFocused.focus();
    }

    if (typeof onClose === 'function') onClose();
  }

  const handle = {
    close,
    setBody: (...next) => body.replaceChildren(...next),
  };

  document.addEventListener('keydown', onKeydown);
  document.body.classList.add('has-modal');
  document.body.append(root);
  activeModal = handle;

  (dialog.querySelector(FOCUSABLE) ?? dialog).focus();

  return handle;
}

export const ERROR_MESSAGES = {
  UNAUTHORIZED: 'Faça login para continuar.',
  FORBIDDEN: 'Você não tem permissão para acessar isto.',
  VALIDATION_ERROR: 'Confira os campos informados.',
  INVALID_PERIOD:
    'Período inválido: a saída deve ser depois da chegada e a reserva pode ter até 12 horas.',
  OUTSIDE_OPENING_HOURS: 'O período está fora do horário de funcionamento.',
  SPACE_UNAVAILABLE: 'Não há vaga disponível nesse horário. Tente outro período.',
  PARKING_LOT_NOT_FOUND: 'Estacionamento não encontrado.',
  LOT_ALREADY_EXISTS: 'Já existe um estacionamento com esse nome.',
  RESERVATION_EXPIRED: 'Esta reserva expirou. Faça uma nova.',
  RESERVATION_NOT_FOUND: 'Reserva não encontrada.',
  INVALID_STATE: 'Ação inválida no estado atual.',
  REFUND_NOT_SUPPORTED: 'Cancelamento não suportado para reservas confirmadas.',
  MERCADOPAGO_ERROR: 'Não foi possível abrir o pagamento agora. Tente novamente.',
  MERCADOPAGO_TIMEOUT: 'O Mercado Pago demorou para responder. Tente novamente.',
  NETWORK_ERROR: 'Sem conexão com o servidor.',
  INTERNAL_ERROR: 'Algo deu errado. Tente novamente.',
};

export const messageFor = (code) => ERROR_MESSAGES[code] ?? ERROR_MESSAGES.INTERNAL_ERROR;
