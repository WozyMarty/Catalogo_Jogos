const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const SECRET = 'chave';

// Middleware
app.use(cors());
app.use(express.json());

const dataPath = path.join(__dirname, 'data', 'games.json');
const sectionsPath = path.join(__dirname, 'data', 'sections.json');

function readGames() {
  try {
    const data = fs.readFileSync(dataPath, 'utf8');
    return JSON.parse(data).jogos || [];
  } catch (err) {
    console.error('Erro ao ler dados:', err);
    return [];
  }
}

function writeGames(games) {
  try {
    fs.writeFileSync(dataPath, JSON.stringify({ jogos: games }, null, 2), 'utf8');
  } catch (err) {
    console.error('Erro ao escrever dados:', err);
  }
}

function readSections() {
  try {
    if (!fs.existsSync(sectionsPath)) return null;
    const data = fs.readFileSync(sectionsPath, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Erro ao ler sections:', err);
    return null;
  }
}

function writeSections(obj) {
  try {
    fs.writeFileSync(sectionsPath, JSON.stringify(obj, null, 2), 'utf8');
  } catch (err) {
    console.error('Erro ao escrever sections:', err);
  }
}

// Middleware de autenticação
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; 

  if (!token) {
    return res.status(401).json({ error: 'Token não fornecido' });
  }

  jwt.verify(token, SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Token inválido ou expirado' });
    }
    req.user = user;
    next();
  });
}

// Middleware de autorização (apenas admin)
function authorizeAdmin(req, res, next) {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({ error: 'Acesso negado. Privilégios de admin necessários.' });
  }
  next();
}

// ===== ENDPOINTS PÚBLICOS =====

// GET /api/jogos 
app.get('/api/jogos', (req, res) => {
  const games = readGames();
  res.json(games);
});

// GET /api/jogos/:id 
app.get('/api/jogos/:id', (req, res) => {
  const games = readGames();
  const game = games.find(g => g.id === parseInt(req.params.id));
  
  if (!game) {
    return res.status(404).json({ error: 'Jogo não encontrado' });
  }
  
  res.json(game);
});

// POST /api/login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;

  // Credenciais de teste 
  if (username === 'admin' && password === 'admin123') {
    const token = jwt.sign(
      { username: 'admin', isAdmin: true },
      SECRET,
      { expiresIn: '1h' }
    );
    return res.json({ token, message: 'Login bem-sucedido' });
  }

  res.status(401).json({ error: 'Credenciais inválidas' });
});

// GET /api/sections 
app.get('/api/sections', (req, res) => {
  const sections = readSections();
  if (!sections) {
    // fallback padrão (emAlta: primeiros 6, novidades: próximos 3, recomendados: resto)
    const games = readGames();
    const emAlta = games.slice(0, 6).map(g => g.id);
    const novidades = games.slice(6, 9).map(g => g.id);
    const recomendados = games.slice(9).map(g => g.id);
    return res.json({ emAlta, novidades, recomendados });
  }
  res.json(sections);
});

// ===== ENDPOINTS PROTEGIDOS (requerem autenticação + admin) =====

// POST /api/jogos
app.post('/api/jogos', authenticateToken, authorizeAdmin, (req, res) => {
  const games = readGames();
  const { titulo, plataforma, ano_lancamento, desenvolvedor, genre, price, desc, image } = req.body;

  // Validação básica
  if (!titulo || !plataforma || !ano_lancamento || !desenvolvedor) {
    return res.status(400).json({ error: 'Campos obrigatórios: titulo, plataforma, ano_lancamento, desenvolvedor' });
  }

  const newGame = {
    id: games.length > 0 ? Math.max(...games.map(g => g.id)) + 1 : 1,
    titulo,
    plataforma,
    ano_lancamento,
    desenvolvedor,
    genre: genre || '',
    price: price || 'N/A',
    desc: desc || '',
    image: image || 'https://picsum.photos/640/360'
  };

  games.push(newGame);
  writeGames(games);
  
  res.status(201).json(newGame);
});

// PUT /api/jogos/:id 
app.put('/api/jogos/:id', authenticateToken, authorizeAdmin, (req, res) => {
  const games = readGames();
  const gameIndex = games.findIndex(g => g.id === parseInt(req.params.id));

  if (gameIndex === -1) {
    return res.status(404).json({ error: 'Jogo não encontrado' });
  }

  const { titulo, plataforma, ano_lancamento, desenvolvedor, genre, price, desc, image } = req.body;
  
  // Atualizar campos fornecidos
  if (titulo) games[gameIndex].titulo = titulo;
  if (plataforma) games[gameIndex].plataforma = plataforma;
  if (ano_lancamento) games[gameIndex].ano_lancamento = ano_lancamento;
  if (desenvolvedor) games[gameIndex].desenvolvedor = desenvolvedor;
  if (genre !== undefined) games[gameIndex].genre = genre;
  if (price !== undefined) games[gameIndex].price = price;
  if (desc !== undefined) games[gameIndex].desc = desc;
  if (image !== undefined) games[gameIndex].image = image;

  writeGames(games);
  res.json(games[gameIndex]);
});

// DELETE /api/jogos/:id
app.delete('/api/jogos/:id', authenticateToken, authorizeAdmin, (req, res) => {
  const games = readGames();
  const gameIndex = games.findIndex(g => g.id === parseInt(req.params.id));

  if (gameIndex === -1) {
    return res.status(404).json({ error: 'Jogo não encontrado' });
  }

  const deletedGame = games.splice(gameIndex, 1);
  writeGames(games);
  
  res.json({ message: 'Jogo deletado com sucesso', game: deletedGame[0] });
});

// PUT /api/sections (apenas admin)
app.put('/api/sections', authenticateToken, authorizeAdmin, (req, res) => {
  const { emAlta, novidades, recomendados } = req.body || {};
  // Validação simples
  if (!Array.isArray(emAlta) || !Array.isArray(novidades) || !Array.isArray(recomendados)) {
    return res.status(400).json({ error: 'Formato inválido. Campos esperados: emAlta, novidades, recomendados (arrays de ids).' });
  }

  const obj = { emAlta, novidades, recomendados };
  writeSections(obj);
  res.json({ message: 'Seções atualizadas com sucesso', sections: obj });
});

// ===== SERVIR ARQUIVOS ESTÁTICOS =====
app.use(express.static(path.join(__dirname)));

app.get('/jogo/:id', (req, res) => {
  res.sendFile(path.join(__dirname, 'jogo.html'));
});

// Fallback para index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
  console.log(`\n📖 Teste o login com: username='admin', password='admin123'`);
});
