
const app = {
  token: localStorage.getItem('authToken') || null,
  isAdmin: !!localStorage.getItem('authToken'),
  allGames: [],
  filteredGames: []
};

let _heroIntervalId = null;
let _heroIndex = 0;
let _heroBgToggle = 0;

function ensureHeroBgLayers() {
  const heroEl = document.getElementById('hero');
  if (!heroEl) return null;
  if (!heroEl._bgA) {
    const a = document.createElement('div');
    a.className = 'hero-bg';
    const b = document.createElement('div');
    b.className = 'hero-bg';
    heroEl.insertBefore(a, heroEl.firstChild);
    heroEl.insertBefore(b, heroEl.firstChild);
    heroEl._bgA = a;
    heroEl._bgB = b;
  }
  return { a: heroEl._bgA, b: heroEl._bgB };
}

function setHero(game) {
  const heroTitle = document.getElementById('hero-title');
  const heroDesc = document.getElementById('hero-desc');
  const heroEl = document.getElementById('hero');
  if (!heroTitle || !heroDesc || !heroEl) return;

  heroTitle.textContent = game.titulo || 'Sem título';
  heroDesc.textContent = game.desc || '';

  const layers = ensureHeroBgLayers();
  if (layers && game.image) {
    const showEl = _heroBgToggle ? layers.b : layers.a;
    const hideEl = _heroBgToggle ? layers.a : layers.b;
    showEl.style.backgroundImage = `url('${game.image}')`;
    showEl.style.backgroundBlendMode = 'overlay';
    showEl.classList.add('show');
    hideEl.classList.remove('show');
    _heroBgToggle = 1 - _heroBgToggle;
  } else if (layers) {
    layers.a.classList.remove('show');
    layers.b.classList.remove('show');
  }

  const detailBtn = document.querySelector('#hero .hero-actions .btn.primary');
  const addBtn = document.querySelector('#hero .hero-actions .btn.ghost');
  if (detailBtn) {
    detailBtn.onclick = () => { window.location.href = `/jogo/${game.id}`; };
  }
  if (addBtn) {
    addBtn.onclick = () => addToList(game.id);
  }
}

function startHeroRotator(games, interval = 6000) {
  if (!Array.isArray(games) || games.length === 0) return;
  stopHeroRotator();
  _heroIndex = 0;
  setHero(games[_heroIndex]);

  _heroIntervalId = setInterval(() => {
    _heroIndex = (_heroIndex + 1) % games.length;
    setHero(games[_heroIndex]);
  }, interval);

  const heroEl = document.getElementById('hero');
  if (heroEl) {
    heroEl.addEventListener('mouseenter', () => { if (_heroIntervalId) clearInterval(_heroIntervalId); });
    heroEl.addEventListener('mouseleave', () => { if (!_heroIntervalId) _heroIntervalId = setInterval(() => { _heroIndex = (_heroIndex + 1) % games.length; setHero(games[_heroIndex]); }, interval); });
  }
}

function stopHeroRotator() {
  if (_heroIntervalId) {
    clearInterval(_heroIntervalId);
    _heroIntervalId = null;
  }
}

function addToList(gameId) {
  try {
    const key = 'tela_wishlist';
    const raw = localStorage.getItem(key);
    const list = raw ? JSON.parse(raw) : [];
    if (!list.includes(gameId)) {
      list.push(gameId);
      localStorage.setItem(key, JSON.stringify(list));
      alert('Jogo adicionado à sua lista!');
    } else {
      alert('Jogo já está na sua lista.');
    }
  } catch (err) {
    console.error('Erro ao adicionar à lista', err);
    alert('Não foi possível adicionar à lista.');
  }
}

// ===== FUNÇÕES DE API =====
async function apiCall(method, endpoint, body = null) {
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json'
    }
  };

  if (app.token) {
    options.headers['Authorization'] = `Bearer ${app.token}`;
  }

  if (body) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`/api${endpoint}`, options);
  let data = {};
  try {
    data = await response.json();
  } catch (err) {
    data = {};
  }

  if (response.status === 401 || response.status === 403) {
    app.token = null;
    app.isAdmin = false;
    localStorage.removeItem('authToken');
    throw new Error(data.error || 'Token inválido ou expirado. Faça login novamente.');
  }

  if (!response.ok) {
    throw new Error(data.error || 'Erro na requisição');
  }

  return data;
}

async function loginAdmin(username, password) {
  try {
    const response = await apiCall('POST', '/login', { username, password });
    app.token = response.token;
    app.isAdmin = true;
    localStorage.setItem('authToken', app.token);
    return response;
  } catch (err) {
    console.error('Erro no login:', err);
    throw err;
  }
}

async function getAllGames() {
  try {
    const games = await apiCall('GET', '/jogos');
    app.allGames = games;
    app.filteredGames = games;
    return games;
  } catch (err) {
    console.error('Erro ao buscar jogos:', err);
    return [];
  }
}

async function getGameById(id) {
  try {
    return await apiCall('GET', `/jogos/${id}`);
  } catch (err) {
    console.error('Erro ao buscar jogo:', err);
    return null;
  }
}

async function createGame(gameData) {
  try {
    return await apiCall('POST', '/jogos', gameData);
  } catch (err) {
    console.error('Erro ao criar jogo:', err);
    throw err;
  }
}

async function updateGame(id, gameData) {
  try {
    return await apiCall('PUT', `/jogos/${id}`, gameData);
  } catch (err) {
    console.error('Erro ao atualizar jogo:', err);
    throw err;
  }
}

async function deleteGame(id) {
  try {
    return await apiCall('DELETE', `/jogos/${id}`);
  } catch (err) {
    console.error('Erro ao deletar jogo:', err);
    throw err;
  }
}

// ===== FUNÇÕES DE UI =====
function createCard(game) {
  const el = document.createElement('div');
  el.className = 'card';
  el.tabIndex = 0;
  el.dataset.title = (game.titulo || '').toLowerCase();
  el.dataset.id = game.id;
  el.innerHTML = `
    <div class="card-cover">
      <img src="${game.image || 'https://picsum.photos/400/220'}" loading="lazy" alt="Capa de ${game.titulo}" />
    </div>
    <div class="card-body">
      <div class="card-title">${game.titulo}</div>
      <div class="card-sub">${game.genre}</div>
      <div class="price">${game.price}</div>
    </div>
  `;
  el.addEventListener('click', (e) => { e.stopPropagation(); openCardMenu(game, e); });
  el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); openCardMenu(game, ev); } });
  return el;
}

function openCardMenu(game, ev) {
  closeCardMenu();

  const menu = document.createElement('div');
  menu.id = 'card-menu';
  menu.className = 'card-menu';
  menu.style.position = 'absolute';
  menu.style.zIndex = 2000;

  const btnPreview = document.createElement('button');
  btnPreview.textContent = 'Preview';
  btnPreview.className = 'menu-btn primary';
  btnPreview.addEventListener('click', (e) => { e.stopPropagation(); closeCardMenu(); openModal(game); });

  const btnDetails = document.createElement('button');
  btnDetails.textContent = 'Details';
  btnDetails.className = 'menu-btn';
  btnDetails.addEventListener('click', (e) => { e.stopPropagation(); closeCardMenu(); window.location.href = `/jogo/${game.id}`; });

    if (app.isAdmin) {
    const btnEdit = document.createElement('a');
    btnEdit.textContent = 'Editar';
    btnEdit.className = 'menu-btn';
    btnEdit.href = `/editar.html?id=${game.id}`;
    btnEdit.target = '_blank';
    btnEdit.rel = 'noopener noreferrer';
    btnEdit.addEventListener('click', (e) => { e.stopPropagation(); closeCardMenu(); });
    menu.appendChild(btnEdit);
  }

  menu.appendChild(btnPreview);
  menu.appendChild(btnDetails);
  document.body.appendChild(menu);

  let x = 0, y = 0;
  if (ev && ev.clientX !== undefined) {
    x = ev.clientX;
    y = ev.clientY;
  } else if (ev && ev.target) {
    const rect = ev.target.getBoundingClientRect();
    x = rect.left + 20;
    y = rect.top + 20;
  } else {
    x = window.innerWidth / 2 - 80;
    y = window.innerHeight / 2 - 20;
  }

  const pad = 8;
  const menuRect = menu.getBoundingClientRect();
  let left = x + window.scrollX;
  let top = y + window.scrollY;
  if (left + menuRect.width + pad > window.scrollX + window.innerWidth) left = window.scrollX + window.innerWidth - menuRect.width - pad;
  if (top + menuRect.height + pad > window.scrollY + window.innerHeight) top = window.scrollY + window.innerHeight - menuRect.height - pad;

  menu.style.left = `${Math.max(pad, left)}px`;
  menu.style.top = `${Math.max(pad, top)}px`;

  setTimeout(() => {
    window.addEventListener('click', closeCardMenu);
    window.addEventListener('keydown', onKeyDownClose);
  }, 0);
}

function closeCardMenu() {
  const existing = document.getElementById('card-menu');
  if (existing) existing.remove();
  window.removeEventListener('click', closeCardMenu);
  window.removeEventListener('keydown', onKeyDownClose);
}

function onKeyDownClose(e) { if (e.key === 'Escape') closeCardMenu(); }


function showSkeleton(container, count = 5) {
  container.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const s = document.createElement('div');
    s.className = 'card skeleton';
    s.innerHTML = `<div class="card-cover"></div><div class="card-body"></div>`;
    container.appendChild(s);
  }
}

function renderSection(id, data) {
  const container = document.getElementById(id);
  container.innerHTML = '';
  data.forEach(game => container.appendChild(createCard(game)));
}

function renderSectionWithSkeleton(id, data, delay = 400) {
  const container = document.getElementById(id);
  showSkeleton(container, Math.min(6, data.length));
  setTimeout(() => renderSection(id, data), delay);
}

function wireNavButtons() {
  document.querySelectorAll('.carousel-wrap').forEach(wrap => {
    const prev = wrap.querySelector('.nav.prev');
    const next = wrap.querySelector('.nav.next');
    const carousel = wrap.querySelector('.carousel');
    prev && prev.addEventListener('click', () => carousel.scrollBy({ left: -520, behavior: 'smooth' }));
    next && next.addEventListener('click', () => carousel.scrollBy({ left: 520, behavior: 'smooth' }));
    carousel && (carousel.tabIndex = 0) && carousel.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') carousel.scrollBy({ left: -260, behavior: 'smooth' });
      if (e.key === 'ArrowRight') carousel.scrollBy({ left: 260, behavior: 'smooth' });
    });
  });
}


function openModal(game) {
  const modal = document.getElementById('modal');
  const content = document.getElementById('modal-content');
  
  let html = `
    <h2 id="modal-title">${game.titulo}</h2>
    <img src="${game.image}" alt="Capa de ${game.titulo}" style="width:100%;max-height:320px;object-fit:cover;border-radius:6px;margin-top:8px" loading="lazy" />
    <p style="color:var(--muted);margin-top:8px">${game.genre} • ${game.price}</p>
    <p style="margin-top:8px"><strong>Plataforma:</strong> ${game.plataforma}</p>
    <p style="margin-top:4px"><strong>Ano:</strong> ${game.ano_lancamento}</p>
    <p style="margin-top:4px"><strong>Desenvolvedor:</strong> ${game.desenvolvedor}</p>
    <p style="margin-top:12px">${game.desc}</p>
  `;

  if (app.isAdmin) {
    html += `
      <div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn primary" id="modal-edit-btn">✏️ Editar</button>
        <button class="btn ghost" id="modal-delete-btn" style="background:#f0484c;color:white">🗑️ Deletar</button>
      </div>
    `;
  }

  content.innerHTML = html;
  modal.classList.remove('hidden');
  
  if (app.isAdmin) {
    document.getElementById('modal-edit-btn').addEventListener('click', () => {
      window.open(`/editar.html?id=${game.id}`, '_blank');
      closeModal();
    });
    document.getElementById('modal-delete-btn').addEventListener('click', () => deleteGameHandler(game.id));
  }
}

function closeModal() {
  document.getElementById('modal').classList.add('hidden');
}

// ===== HANDLERS PARA OPERAÇÕES ADMIN =====
async function deleteGameHandler(id) {
  if (!app.isAdmin) {
    alert('Você não tem permissão para deletar jogos');
    return;
  }

  if (!confirm('Tem certeza que deseja deletar este jogo?')) {
    return;
  }

  try {
    await deleteGame(id);
    alert('Jogo deletado com sucesso!');
    closeModal();
    await loadAllGames();
  } catch (err) {
    alert('Erro ao deletar jogo: ' + err.message);
  }
}

function openEditForm(game) {
  const modal = document.getElementById('modal');
  const content = document.getElementById('modal-content');

  const form = `
    <h2>Editar Jogo</h2>
    <form id="edit-form" style="display:flex;flex-direction:column;gap:10px;margin-top:15px">
      <input type="text" id="titulo" placeholder="Título" value="${game.titulo}" required />
      <input type="text" id="plataforma" placeholder="Plataforma" value="${game.plataforma}" required />
      <input type="number" id="ano_lancamento" placeholder="Ano de Lançamento" value="${game.ano_lancamento}" required />
      <input type="text" id="desenvolvedor" placeholder="Desenvolvedor" value="${game.desenvolvedor}" required />
      <input type="text" id="genre" placeholder="Gênero" value="${game.genre}" />
      <input type="text" id="price" placeholder="Preço" value="${game.price}" />
      <input type="text" id="image" placeholder="URL da Imagem" value="${game.image}" />
      <textarea id="desc" placeholder="Descrição" style="min-height:60px">${game.desc}</textarea>
      <div style="display:flex;gap:10px">
        <button type="submit" class="btn primary">Salvar</button>
        <button type="button" class="btn ghost" onclick="openModal(app.allGames.find(g => g.id === ${game.id}))">Cancelar</button>
      </div>
    </form>
  `;

  content.innerHTML = form;
  document.getElementById('edit-form').addEventListener('submit', (e) => submitEditForm(e, game.id));
}

async function submitEditForm(e, gameId) {
  e.preventDefault();

  const gameData = {
    titulo: document.getElementById('titulo').value,
    plataforma: document.getElementById('plataforma').value,
    ano_lancamento: parseInt(document.getElementById('ano_lancamento').value),
    desenvolvedor: document.getElementById('desenvolvedor').value,
    genre: document.getElementById('genre').value,
    price: document.getElementById('price').value,
    image: document.getElementById('image').value,
    desc: document.getElementById('desc').value
  };

  try {
    await updateGame(gameId, gameData);
    alert('Jogo atualizado com sucesso!');
    closeModal();
    await loadAllGames();
  } catch (err) {
    alert('Erro ao atualizar jogo: ' + err.message);
  }
}

function openCreateForm() {
  const modal = document.getElementById('modal');
  const content = document.getElementById('modal-content');

  const form = `
    <h2>Criar Novo Jogo</h2>
    <form id="create-form" style="display:flex;flex-direction:column;gap:10px;margin-top:15px">
      <input type="text" id="titulo" placeholder="Título" required />
      <input type="text" id="plataforma" placeholder="Plataforma" required />
      <input type="number" id="ano_lancamento" placeholder="Ano de Lançamento" required />
      <input type="text" id="desenvolvedor" placeholder="Desenvolvedor" required />
      <input type="text" id="genre" placeholder="Gênero" />
      <input type="text" id="price" placeholder="Preço" />
      <input type="text" id="image" placeholder="URL da Imagem" />
      <textarea id="desc" placeholder="Descrição" style="min-height:60px"></textarea>
      <div style="display:flex;gap:10px">
        <button type="submit" class="btn primary">Criar Jogo</button>
        <button type="button" class="btn ghost" onclick="location.reload()">Cancelar</button>
      </div>
    </form>
  `;

  content.innerHTML = form;
  modal.classList.remove('hidden');
  document.getElementById('create-form').addEventListener('submit', submitCreateForm);
}

async function submitCreateForm(e) {
  e.preventDefault();

  const gameData = {
    titulo: document.getElementById('titulo').value,
    plataforma: document.getElementById('plataforma').value,
    ano_lancamento: parseInt(document.getElementById('ano_lancamento').value),
    desenvolvedor: document.getElementById('desenvolvedor').value,
    genre: document.getElementById('genre').value,
    price: document.getElementById('price').value,
    image: document.getElementById('image').value,
    desc: document.getElementById('desc').value
  };

  try {
    await createGame(gameData);
    alert('Jogo criado com sucesso!');
    closeModal();
    await loadAllGames();
  } catch (err) {
    alert('Erro ao criar jogo: ' + err.message);
  }
}

document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

// ===== INICIALIZAÇÃO E CARREGAMENTO DE DADOS =====
async function loadAllGames() {
  const games = await getAllGames();
  let emAlta = [];
  let novidades = [];
  let recomendados = [];
  try {
    const sections = await apiCall('GET', '/sections');
    const byId = new Map(games.map(g => [g.id, g]));
    emAlta = (sections.emAlta || []).map(id => byId.get(id)).filter(Boolean);
    novidades = (sections.novidades || []).map(id => byId.get(id)).filter(Boolean);
    recomendados = (sections.recomendados || []).map(id => byId.get(id)).filter(Boolean);
  } catch (err) {
    emAlta = games.slice(0, 6);
    novidades = games.slice(6, 9);
    recomendados = games.slice(9);
  }

  renderSectionWithSkeleton('carousel-em-alta', emAlta);
  renderSectionWithSkeleton('carousel-novidades', novidades);
  renderSectionWithSkeleton('carousel-recomendados', recomendados);
  wireNavButtons();

  startHeroRotator(games);
}

async function handleLogin() {
  openLoginModal();
}

function openLoginModal() {
  const modal = document.getElementById('modal');
  const content = document.getElementById('modal-content');

  content.innerHTML = `
    <h2>Login Admin</h2>
    <form id="login-form" style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
      <input id="login-username" type="text" placeholder="Usuário" required />
      <input id="login-password" type="password" placeholder="Senha" required />
      <div style="display:flex;gap:10px">
        <button type="submit" class="btn primary">Entrar</button>
        <button type="button" class="btn ghost" id="login-cancel">Cancelar</button>
      </div>
    </form>
  `;

  modal.classList.remove('hidden');

  const form = document.getElementById('login-form');
  form.addEventListener('submit', submitLoginForm);
  document.getElementById('login-cancel').addEventListener('click', closeModal);
}

async function submitLoginForm(e) {
  e.preventDefault();
  const username = document.getElementById('login-username').value;
  const password = document.getElementById('login-password').value;
  try {
    await loginAdmin(username, password);
    alert('Login bem-sucedido! Você é agora um admin.');
    closeModal();
    updateAccountButton();
  } catch (err) {
    alert('Erro no login: ' + err.message);
  }
}

function handleLogout() {
  app.token = null;
  app.isAdmin = false;
  localStorage.removeItem('authToken');
  alert('Logout realizado!');
  updateAccountButton();
}

function updateAccountButton() {
  const accountBtn = document.querySelector('[aria-label="Conta"]');
  if (app.isAdmin) {
    accountBtn.textContent = '👤 Admin';
    accountBtn.style.background = '#4CAF50';
    accountBtn.style.color = 'white';
  } else {
    accountBtn.textContent = '👤 Conta';
    accountBtn.style.background = '';
    accountBtn.style.color = '';
  }
  // Mostrar/ocultar botão de adicionar jogo
  const addBtn = document.getElementById('add-game-btn');
  if (addBtn) addBtn.style.display = app.isAdmin ? '' : 'none';
  // Mostrar/ocultar botão de personalizar (apenas para admins)
  const customBtn = document.getElementById('customize-btn');
  if (customBtn) customBtn.style.display = app.isAdmin ? '' : 'none';
}

// Adicionar listener ao botão Conta
document.querySelector('[aria-label="Conta"]').addEventListener('click', (e) => {
  e.preventDefault();
  if (app.isAdmin) {
    handleLogout();
  } else {
    handleLogin();
  }
});

function debounce(fn, wait = 250) {
  let t;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), wait);
  };
}

// Busca simples: filtra por título
const handleSearch = debounce(function (e) {
  const q = e.target.value.trim().toLowerCase();
  document.querySelectorAll('.card').forEach(card => {
    const t = card.dataset.title || '';
    card.style.display = q && !t.includes(q) ? 'none' : '';
  });
}, 220);

document.getElementById('search').addEventListener('input', handleSearch);

// Carregar jogos ao iniciar
loadAllGames();
updateAccountButton();

// Adicionar botão para criar novo jogo (só aparece para admins)
window.addEventListener('load', () => {
});

