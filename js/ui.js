import { escapeHtml } from './utils.js';

export function icon(name, cls = '') {
  return `<span class="mi${cls ? ' ' + cls : ''}" aria-hidden="true">${name}</span>`;
}

export function topbarMain(title) {
  return `<header class="topbar">
    <div class="topbar__text">
      <span class="topbar__eyebrow">AgentlyGo • Offline di HP</span>
      <h1 class="topbar__title">${escapeHtml(title)}</h1>
    </div>
    <div class="topbar__actions">
      <a class="icon-btn" href="#/pengaturan" aria-label="Pengaturan">${icon('settings')}</a>
    </div>
  </header>`;
}

export function topbarSub({ title, subtitle = 'AgentlyGo • Offline di HP', back = '#/beranda', rightHtml = '', backJs = false }) {
  const backEl = backJs
    ? `<button type="button" class="icon-btn js-back" aria-label="Kembali">${icon('arrow_back')}</button>`
    : `<a class="icon-btn" href="${back}" aria-label="Kembali">${icon('arrow_back')}</a>`;
  return `<header class="topbar topbar--sub">
    ${backEl}
    <div class="topbar__text">
      <span class="topbar__eyebrow">${escapeHtml(subtitle)}</span>
      <h1 class="topbar__title">${escapeHtml(title)}</h1>
    </div>
    ${rightHtml ? `<div class="topbar__actions">${rightHtml}</div>` : ''}
  </header>`;
}

const TABS = [
  { id: 'beranda', label: 'Beranda', icon: 'home', href: '#/beranda' },
  { id: 'produk', label: 'Produk', icon: 'inventory_2', href: '#/produk' },
  { id: 'jual', label: 'Jual', icon: 'point_of_sale', href: '#/jual' },
  { id: 'pelanggan', label: 'Pelanggan', icon: 'groups', href: '#/pelanggan' },
  { id: 'laporan', label: 'Laporan', icon: 'bar_chart', href: '#/laporan' },
];

export function bottomNav(active) {
  return `<nav class="bottom-nav" aria-label="Navigasi utama">
    ${TABS.map(
      (t) =>
        `<a href="${t.href}" class="${t.id === active ? 'is-active' : ''}"${t.id === active ? ' aria-current="page"' : ''}>${icon(t.icon)}<span>${t.label}</span></a>`
    ).join('')}
  </nav>`;
}

const BADGE_MAP = {
  lunas: ['LUNAS', 'badge--lunas'],
  bon: ['BON', 'badge--bon'],
  void: ['VOID', 'badge--void'],
  menipis: ['MENIPIS', 'badge--menipis'],
  habis: ['HABIS', 'badge--habis'],
};

export function badge(status) {
  const item = BADGE_MAP[status] || BADGE_MAP.void;
  return `<span class="badge ${item[1]}">${item[0]}</span>`;
}

export function bindBackButtons(root) {
  root.querySelectorAll('.js-back').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (history.length > 1) history.back();
      else location.hash = '#/beranda';
    });
  });
}

let toastTimer = null;
export function toast(message) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  root.innerHTML = `<div class="toast">${escapeHtml(message)}</div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    root.innerHTML = '';
  }, 2800);
}

export function confirmDialog({ title, message, confirmText = 'Ya', cancelText = 'Batal', danger = false }) {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'modal';
    dlg.innerHTML = `<h2 class="modal__title">${escapeHtml(title)}</h2>
      <p class="modal__text">${escapeHtml(message)}</p>
      <div class="modal__actions">
        <button type="button" class="btn btn--outline" data-act="cancel">${escapeHtml(cancelText)}</button>
        <button type="button" class="btn ${danger ? 'btn--danger' : 'btn--primary'}" data-act="ok">${escapeHtml(confirmText)}</button>
      </div>`;
    document.body.appendChild(dlg);
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      try {
        dlg.close();
      } catch {
        // ignore
      }
      dlg.remove();
      resolve(value);
    };
    dlg.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'ok') finish(true);
      else if (act === 'cancel' || e.target === dlg) finish(false);
    });
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      finish(false);
    });
    dlg.showModal();
  });
}

export function openSheet(innerHtml, { onOpen } = {}) {
  const dlg = document.createElement('dialog');
  dlg.className = 'sheet';
  dlg.innerHTML = innerHtml;
  document.body.appendChild(dlg);
  const close = () => {
    try {
      dlg.close();
    } catch {
      // ignore
    }
    dlg.remove();
  };
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  dlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) close();
  });
  dlg.showModal();
  if (onOpen) onOpen(dlg, close);
  return { dialog: dlg, close };
}

export function emptyState({ iconName = 'inbox', title, text = '', actionHtml = '' }) {
  return `<div class="empty">
    <div class="empty__icon">${icon(iconName)}</div>
    <h3 class="empty__title">${escapeHtml(title)}</h3>
    ${text ? `<p class="empty__text">${escapeHtml(text)}</p>` : ''}
    ${actionHtml ? `<div class="empty__action">${actionHtml}</div>` : ''}
  </div>`;
}
