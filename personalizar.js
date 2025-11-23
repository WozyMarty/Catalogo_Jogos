async function getAuthToken() {
  return localStorage.getItem('authToken');
}

function showNotice(msg, danger = false) {
  const n = document.getElementById('notice');
  n.textContent = msg;
  n.style.color = danger ? '#b00020' : 'var(--muted)';
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const t = await res.text();
    throw new Error(t || 'Erro na requisição');
  }
  return res.json();
}

async function load() {
  try {
    showNotice('Carregando jogos e configuração...');
    const [games, sections] = await Promise.all([
      fetchJson('/api/jogos'),
      fetchJson('/api/sections')
    ]);

    renderGames(games, sections);
    showNotice('Edite as caixas e clique em Salvar (é necessário ser admin).');
  } catch (err) {
    console.error(err);
    showNotice('Erro ao carregar dados: ' + err.message, true);
  }
}

function renderGames(games, sections) {
  const container = document.getElementById('games-list');
  container.innerHTML = '';

  const emAltaSet = new Set((sections && sections.emAlta) || []);
  const novidadesSet = new Set((sections && sections.novidades) || []);
  const recomSet = new Set((sections && sections.recomendados) || []);

  games.forEach(g => {
    const row = document.createElement('div');
    row.className = 'personalize-row';
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.justifyContent = 'space-between';
    row.style.padding = '10px 8px';
    row.style.borderBottom = '1px solid #eee';

    const left = document.createElement('div');
    left.style.display = 'flex';
    left.style.alignItems = 'center';
    left.style.gap = '10px';

    const img = document.createElement('img');
    img.src = g.image || 'https://picsum.photos/seed/' + g.id + '/80/48';
    img.alt = g.titulo;
    img.style.width = '80px';
    img.style.height = '48px';
    img.style.objectFit = 'cover';
    img.style.borderRadius = '6px';

    const title = document.createElement('div');
    title.innerHTML = `<strong>${g.titulo}</strong><div style="color:var(--muted);font-size:13px">${g.genre} • ${g.plataforma}</div>`;

    left.appendChild(img);
    left.appendChild(title);

    const controls = document.createElement('div');
    controls.style.display = 'flex';
    controls.style.gap = '12px';
    controls.style.alignItems = 'center';

    const chk1 = document.createElement('label');
    chk1.innerHTML = `<input type="checkbox" data-id="${g.id}" data-section="emAlta" ${emAltaSet.has(g.id) ? 'checked' : ''}> Em alta`;

    const chk2 = document.createElement('label');
    chk2.innerHTML = `<input type="checkbox" data-id="${g.id}" data-section="novidades" ${novidadesSet.has(g.id) ? 'checked' : ''}> Novidades`;

    const chk3 = document.createElement('label');
    chk3.innerHTML = `<input type="checkbox" data-id="${g.id}" data-section="recomendados" ${recomSet.has(g.id) ? 'checked' : ''}> Recomendados`;

    controls.appendChild(chk1);
    controls.appendChild(chk2);
    controls.appendChild(chk3);

    row.appendChild(left);
    row.appendChild(controls);

    container.appendChild(row);
  });
}

async function saveSections() {
  const token = await getAuthToken();
  if (!token) {
    alert('Você precisa estar logado como admin para salvar. Clique em "Login Admin".');
    return;
  }

  const checkboxes = Array.from(document.querySelectorAll('[data-section]'));
  const emAlta = [];
  const novidades = [];
  const recomendados = [];
  checkboxes.forEach(cb => {
    const id = parseInt(cb.dataset.id);
    const section = cb.dataset.section;
    if (cb.checked) {
      if (section === 'emAlta') emAlta.push(id);
      if (section === 'novidades') novidades.push(id);
      if (section === 'recomendados') recomendados.push(id);
    }
  });

  try {
    const res = await fetch('/api/sections', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      },
      body: JSON.stringify({ emAlta, novidades, recomendados })
    });

    if (!res.ok) {
      const t = await res.text();
      throw new Error(t || 'Erro ao salvar');
    }

    alert('Seções salvas com sucesso!');
    window.location.href = '/';
  } catch (err) {
    console.error(err);
    alert('Erro ao salvar: ' + err.message);
    if (err.message.includes('Token')) {
      // token possivelmente inválido
      localStorage.removeItem('authToken');
      showNotice('Token inválido. Faça login novamente.', true);
    }
  }
}

async function promptLogin() {
  const username = prompt('Usuário (teste: admin)');
  if (!username) return;
  const password = prompt('Senha (teste: admin123)');
  if (!password) return;

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    if (!res.ok) {
      const t = await res.text();
      throw new Error(t || 'Falha no login');
    }

    const data = await res.json();
    if (data && data.token) {
      localStorage.setItem('authToken', data.token);
      showNotice('Login realizado. Agora você pode salvar as alterações.');
    }
  } catch (err) {
    console.error(err);
    showNotice('Erro no login: ' + err.message, true);
  }
}

document.getElementById('save-btn').addEventListener('click', saveSections);
document.getElementById('login-btn').addEventListener('click', promptLogin);

load();
