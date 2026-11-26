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

let toastContainer = null;

function getToastContainer() {
  if (toastContainer && document.body.contains(toastContainer)) {
    return toastContainer;
  }

  toastContainer = document.createElement('div');
  toastContainer.className = 'toast-container';
  toastContainer.style.cssText = `
    position: fixed;
    bottom: 16px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    gap: 8px;
    z-index: 1000;
    pointer-events: none;
    align-items: center;
  `;
  document.body.appendChild(toastContainer);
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

  node.style.pointerEvents = 'auto';
  container.appendChild(node);

  setTimeout(() => {
    node.remove();
    if (container.children.length === 0) {
      container.remove();
      toastContainer = null;
    }
  }, 4000);
}

export const ERROR_MESSAGES = {
  UNAUTHORIZED: 'Faça login para continuar.',
  VALIDATION_ERROR: 'Confira os campos informados.',
  INVALID_PERIOD: 'A saída deve ser depois da chegada.',
  OUTSIDE_OPENING_HOURS: 'O período está fora do horário de funcionamento.',
  SPACE_UNAVAILABLE: 'Não há vaga disponível nesse horário. Tente outro período.',
  RESERVATION_EXPIRED: 'Esta reserva expirou. Faça uma nova.',
  RESERVATION_NOT_FOUND: 'Reserva não encontrada.',
  INVALID_STATE: 'Ação inválida no estado atual.',
  REFUND_NOT_SUPPORTED: 'Cancelamento não suportado para reservas confirmadas.',
  NETWORK_ERROR: 'Sem conexão com o servidor.',
  INTERNAL_ERROR: 'Algo deu errado. Tente novamente.',
};

export const messageFor = (code) => ERROR_MESSAGES[code] ?? ERROR_MESSAGES.INTERNAL_ERROR;
