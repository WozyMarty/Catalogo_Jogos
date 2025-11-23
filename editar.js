// editar.js — carrega um jogo pelo id, preenche o formulário e envia atualização via API
(function(){
	function qs(key){
		return new URLSearchParams(window.location.search).get(key);
	}

	const id = qs('id');
	const statusEl = document.getElementById('status');
	const form = document.getElementById('edit-form');

	if (!id) {
		alert('ID do jogo não informado.');
		window.location.href = 'jogos.html';
	}

	async function fetchGame() {
		try {
			const res = await fetch(`/api/jogos/${id}`);
			if (!res.ok) throw new Error('Jogo não encontrado');
			const game = await res.json();
			populateForm(game);
			statusEl.classList.add('hidden');
			form.classList.remove('hidden');
		} catch (err) {
			statusEl.textContent = 'Erro ao carregar jogo: ' + err.message;
			console.error(err);
		}
	}

	function populateForm(game){
		document.getElementById('titulo').value = game.titulo || '';
		document.getElementById('plataforma').value = game.plataforma || '';
		document.getElementById('ano_lancamento').value = game.ano_lancamento || '';
		document.getElementById('desenvolvedor').value = game.desenvolvedor || '';
		document.getElementById('genre').value = game.genre || '';
		document.getElementById('price').value = game.price || '';
		document.getElementById('image').value = game.image || '';
		document.getElementById('desc').value = game.desc || '';
	}

	async function submit(e){
		e.preventDefault();
		const token = localStorage.getItem('authToken');
		if (!token) {
			alert('Você precisa estar autenticado para editar.');
			window.location.href = 'index.html';
			return;
		}

		const payload = {
			titulo: document.getElementById('titulo').value,
			plataforma: document.getElementById('plataforma').value,
			ano_lancamento: parseInt(document.getElementById('ano_lancamento').value, 10),
			desenvolvedor: document.getElementById('desenvolvedor').value,
			genre: document.getElementById('genre').value,
			price: document.getElementById('price').value,
			image: document.getElementById('image').value,
			desc: document.getElementById('desc').value
		};

		try {
			const res = await fetch(`/api/jogos/${id}`, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
					'Authorization': 'Bearer ' + token
				},
				body: JSON.stringify(payload)
			});

			const data = await res.json();
			if (!res.ok) throw new Error(data.error || 'Erro ao atualizar');

			alert('Jogo atualizado com sucesso!');
			window.location.href = 'jogos.html';
		} catch (err) {
			alert('Falha ao atualizar: ' + err.message);
			console.error(err);
		}
	}

	document.getElementById('edit-form').addEventListener('submit', submit);
	fetchGame();
})();

