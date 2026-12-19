const nomesCurtos = new Map([
  ['Itaú Unibanco', 'Itaú'], ['Banco Inter', 'Inter'], ['Banco do Brasil', 'BB'],
  ['XP Investimentos', 'XP'], ['Banco Safra', 'Safra'], ['Banco Sofisa', 'Sofisa']
]);

function marcaBanco(nome) {
  const banco = BANCOS.find(b => b.n === nome || nomesCurtos.get(b.n) === nome);
  const icone = banco?.icone;
  const texto = icone ? '' : esc(sigla(nome));
  return `<span class="marca-banco ${icone || 'iniciais'}" aria-hidden="true">${texto}</span>`;
}

function alocacao(dados, porBanco = agruparPorBanco(dados)) {
  const secao = $('secAlloc');
  const grupos = porBanco.filter(g => g.liq > 0);
  if (grupos.length < 2) {
    secao.style.display = 'none';
    ALLOC_SEL = null;
    return;
  }

  secao.style.display = 'block';
  $('allocN').textContent = `${grupos.length} instituições`;
  const total = grupos.reduce((soma, g) => soma + g.liq, 0);
  const fatias = grupos.map(g => ({
    nome: g.banco, titulo: nomesCurtos.get(g.banco) || g.banco,
    valor: g.liq, percentual: g.liq / total * 100, cor: cor(g.banco)
  }));
  const grafico = $('donut');
  const centro = $('donutC');
  const legenda = $('allocLegend');
  grafico.setAttribute('viewBox', '0 0 150 150');
  grafico.setAttribute('aria-hidden', 'true');
  centro.setAttribute('aria-live', 'polite');

  // O espaço entre os arcos acompanha a menor posição sem aumentar seu peso.
  const raio = 64;
  const espessura = 13;
  const ponta = Math.asin(espessura / (2 * raio)) * 180 / Math.PI;
  const menorAngulo = fatias[fatias.length - 1].percentual * 3.6;
  const arredondar = menorAngulo > 2 * ponta + 4;
  const margem = arredondar ? ponta + 1.4 : Math.min(1.25, menorAngulo / 5);
  let angulo = 0;
  grafico.innerHTML = fatias.map((f, i) => {
    const inicio = angulo + margem;
    angulo += f.percentual * 3.6;
    const caminho = arco(75, 75, raio, inicio, angulo - margem);
    return `<path class="fatia" d="${caminho}" fill="none" stroke="${f.cor}"
      stroke-width="${espessura}" stroke-linecap="${arredondar ? 'round' : 'butt'}"
      pathLength="100" style="--i:${Math.min(i, 5)}"/>`;
  }).join('');
  legenda.innerHTML = fatias.map(f => `
    <button type="button" class="lg" title="${esc(f.nome)}">
      <i style="background:${f.cor}"></i>
      <span class="nm">${esc(f.titulo)}</span>
      <span class="lg-v"><b class="pc">${fmtC(f.percentual)}%</b>
        <em class="money hideable">${fmtC(f.valor)}</em></span>
    </button>`).join('');

  function selecionar(nome) {
    const selecionada = fatias.find(f => f.nome === nome);
    ALLOC_SEL = selecionada?.nome ?? null;
    fatias.forEach((f, i) => {
      const ativa = selecionada === f;
      const botao = legenda.children[i];
      botao.setAttribute('aria-pressed', String(ativa));
      botao.classList.toggle('on', ativa);
      grafico.children[i].classList.toggle('apag', !!selecionada && !ativa);
    });
    const valor = selecionada ? selecionada.valor : total;
    const titulo = selecionada ? selecionada.titulo : 'Saldo líquido';
    const valorFormatado = fmt(valor);
    const detalhe = selecionada ? fmtC(selecionada.percentual) + '%' : '';
    centro.innerHTML = `<span class="dc-k">${esc(titulo)}</span>
      <span class="dc-v money hideable" style="--digitos:${valorFormatado.length}">${valorFormatado}</span>
      <span class="dc-s ${selecionada ? 'hideable' : ''}">${detalhe}</span>`;
  }

  fatias.forEach((f, i) => {
    const alternar = () => selecionar(ALLOC_SEL === f.nome ? null : f.nome);
    legenda.children[i].onclick = alternar;
    grafico.children[i].onclick = alternar;
  });
  grafico.onclick = evento => {
    if (evento.target === grafico) selecionar(null);
  };
  selecionar(ALLOC_SEL);
  if (!secao.dataset.animou) setTimeout(() => { secao.dataset.animou = '1'; }, 1300);
}
