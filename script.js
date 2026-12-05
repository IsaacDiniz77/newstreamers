const CONFIG = {
  chavePix: 'newstreamers@gmail.com',
  nomeRecebedor: 'NEWSTREAMERS',
  cidade: 'CAJAZEIRAS',
  apiMoedas: 'https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL',
  urlQrCode: 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
  valorVaga: 25,
  valorKit: 300,
  
  ong: { nome: 'NEWSTREAMERS', lat: -6.8897, lng: -38.5603 },
  leafletCss: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  leafletJs: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  leafletImg: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/'
};

const $ = (id) => document.getElementById(id);
const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

let cotacao = null;
let valorAtual = 0;


async function carregarCotacao() {
  try {
    const resp = await fetch(CONFIG.apiMoedas);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const d = await resp.json();
    cotacao = { usd: parseFloat(d.USDBRL.bid), eur: parseFloat(d.EURBRL.bid), hora: d.USDBRL.create_date };
    $('cotacao-info').textContent = `Cotação AwesomeAPI (${cotacao.hora}): US$ 1 = ${brl(cotacao.usd)} · € 1 = ${brl(cotacao.eur)}`;
  } catch (erro) {
    $('cotacao-info').textContent = 'Não foi possível buscar a cotação agora. Tente recarregar a página.';
  }
  atualizarValor();
}

function atualizarValor() {
  valorAtual = parseFloat($('valor-doacao').value) || 0;

  if (cotacao && valorAtual > 0) {
    $('conv-usd').textContent = (valorAtual / cotacao.usd).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
    $('conv-eur').textContent = (valorAtual / cotacao.eur).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  } else {
    $('conv-usd').textContent = '—';
    $('conv-eur').textContent = '—';
  }

  const vagas = Math.floor(valorAtual / CONFIG.valorVaga);
  const kit = Math.min(100, Math.round((valorAtual / CONFIG.valorKit) * 100));
  $('impacto-texto').textContent = valorAtual > 0
    ? `Com ${brl(valorAtual)} você financia ${vagas} vaga(s) em oficina e ${kit}% de um kit de gravação.`
    : 'Digite um valor para ver o impacto da sua doação.';
  $('impacto-barra').style.width = kit + '%';

  if (!$('painel-pix').hidden) gerarPix();
}

function tlv(id, valor) { return id + String(valor.length).padStart(2, '0') + valor; }

function limparTexto(txt, max) {
  return txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().slice(0, max);
}

function crc16(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function montarPix(valor) {
  let p = tlv('00', '01') + tlv('01', '12') +
    tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', CONFIG.chavePix)) +
    tlv('52', '0000') + tlv('53', '986');
  if (valor > 0) p += tlv('54', valor.toFixed(2));
  p += tlv('58', 'BR') + tlv('59', limparTexto(CONFIG.nomeRecebedor, 25)) + tlv('60', limparTexto(CONFIG.cidade, 15)) +
       tlv('62', tlv('05', '***')) + '6304';
  return p + crc16(p);
}

function gerarPix() {
  const codigo = montarPix(valorAtual);
  $('pix-codigo').value = codigo;
  const alvo = $('pix-qr');
  alvo.innerHTML = '';
  if (window.QRCode) new QRCode(alvo, { text: codigo, width: 170, height: 170, correctLevel: QRCode.CorrectLevel.M });
  else {
    const img = document.createElement('img');
    img.alt = 'QR Code Pix';
    img.width = img.height = 170;
    img.src = 'https://api.qrserver.com/v1/create-qr-code/?size=170x170&data=' + encodeURIComponent(codigo);
    alvo.appendChild(img);
  }
}

function carregarBibliotecaQr() {
  const s = document.createElement('script');
  s.src = CONFIG.urlQrCode;
  s.onload = gerarPix;
  document.head.appendChild(s);
}


function gerarBoleto() {
  if (valorAtual <= 0) return mostrarAviso('Informe um valor para gerar o boleto.', true);
  const aleatorio = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');
  const valor = String(Math.round(valorAtual * 100)).padStart(10, '0');
  const linha = `${aleatorio(5)}.${aleatorio(5)} ${aleatorio(5)}.${aleatorio(6)} ${aleatorio(5)}.${aleatorio(6)} ${aleatorio(1)} ${aleatorio(4)}${valor}`;
  const venc = new Date(Date.now() + 3 * 864e5).toLocaleDateString('pt-BR');
  $('boleto-linha').value = linha;
  $('boleto-info').textContent = `Valor ${brl(valorAtual)} · vencimento ${venc} · boleto fictício, não pode ser pago.`;
  $('boleto-resultado').hidden = false;
}


function luhn(num) {
  let soma = 0, dobra = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let d = +num[i];
    if (dobra) { d *= 2; if (d > 9) d -= 9; }
    soma += d; dobra = !dobra;
  }
  return num.length >= 13 && soma % 10 === 0;
}

const validadores = {
  'cartao-numero': (v) => luhn(v.replace(/\D/g, '')),
  'cartao-nome': (v) => v.trim().split(/\s+/).length >= 2,
  'cartao-validade': (v) => {
    const m = v.match(/^(\d{2})\/(\d{2})$/);
    if (!m || +m[1] < 1 || +m[1] > 12) return false;
    return new Date(2000 + +m[2], +m[1], 0) >= new Date();
  },
  'cartao-cvv': (v) => /^\d{3,4}$/.test(v)
};

function validarCampo(id) {
  const campo = $(id), ok = validadores[id](campo.value);
  campo.classList.toggle('campo-ok', ok);
  campo.classList.toggle('campo-erro', !ok && campo.value !== '');
  return ok;
}

function aplicarMascaras() {
  $('cartao-numero').addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
  });
  $('cartao-validade').addEventListener('input', (e) => {
    let v = e.target.value.replace(/\D/g, '').slice(0, 4);
    if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2);
    e.target.value = v;
  });
  $('cartao-cvv').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); });
}

function pagarCartao(ev) {
  ev.preventDefault();
  if (valorAtual <= 0) return mostrarAviso('Informe um valor para doar.', true);
  const tudoOk = Object.keys(validadores).map(validarCampo).every(Boolean);
  if (!tudoOk) return mostrarAviso('Confira os campos destacados do cartão.', true);
  const btn = $('btn-cartao');
  btn.disabled = true; btn.textContent = 'Processando…';
  setTimeout(() => {
    mostrarAviso(`Doação de ${brl(valorAtual)} aprovada (simulação). Obrigado por apoiar novos criadores!`);
    $('form-cartao').reset();
    Object.keys(validadores).forEach((id) => $(id).classList.remove('campo-ok', 'campo-erro'));
    btn.disabled = false; btn.textContent = 'Doar com cartão';
  }, 1500);
}

function mostrarAviso(msg, erro = false) {
  const el = $('aviso-doacao');
  el.textContent = msg;
  el.className = 'aviso-doacao ' + (erro ? 'aviso-erro' : 'aviso-ok');
  el.hidden = false;
}

function trocarMetodo(metodo) {
  document.querySelectorAll('.aba-pagamento').forEach((b) => {
    const ativo = b.dataset.metodo === metodo;
    b.classList.toggle('ativa', ativo);
    b.setAttribute('aria-selected', ativo);
  });
  ['pix', 'boleto', 'cartao'].forEach((m) => { $('painel-' + m).hidden = m !== metodo; });
  $('aviso-doacao').hidden = true;
  if (metodo === 'pix') gerarPix();
}

async function copiar(id, botao) {
  try { await navigator.clipboard.writeText($(id).value); }
  catch { $(id).select(); document.execCommand('copy'); }
  const antes = botao.textContent;
  botao.textContent = 'Copiado!';
  setTimeout(() => (botao.textContent = antes), 1500);
}

function mostrarPainel(mostrar) {
  const painel = $('doacao-painel');
  painel.hidden = !mostrar;
  const opcao = $('opcao-dinheiro');
  if (opcao) {
    opcao.classList.toggle('ativa', mostrar);
    opcao.setAttribute('aria-expanded', mostrar);
  }
  if (mostrar) {
    atualizarValor();
    gerarPix();
    painel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function escolheuDoarDinheiro() {
  const sel = $('assunto');
  const opt = sel.options[sel.selectedIndex];
  if (!opt) return false;
  const txt = (opt.value + ' ' + opt.text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return txt.includes('dinheiro');
}

function modoSelecionado() {
  const sel = $('assunto');
  const opt = sel.options[sel.selectedIndex];
  if (!opt) return null;
  const txt = (opt.value + ' ' + opt.text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (txt.includes('dinheiro')) return 'dinheiro';
  if (txt.includes('voluntario')) return 'voluntario';
  return null;
}

function sincronizarSelect() {
  const modo = modoSelecionado();
  mostrarPainel(modo === 'dinheiro');
  mostrarVoluntario(modo === 'voluntario');
}

function irParaDoacao() {
  const sel = $('assunto');
  const idx = [...sel.options].findIndex((o) => (o.value + o.text).toLowerCase().includes('dinheiro'));
  if (idx >= 0) sel.selectedIndex = idx;
  sincronizarSelect();
  $('contato').scrollIntoView({ behavior: 'smooth' });
}

let mapa = null, marcadorVoluntario = null, leafletPromessa = null, cepValido = false;

function mostrarVoluntario(mostrar) {
  const painel = $('painel-voluntario');
  if (!painel) return;
  painel.hidden = !mostrar;
  const opcao = $('opcao-voluntario');
  if (opcao) {
    opcao.classList.toggle('ativa', mostrar);
    opcao.setAttribute('aria-expanded', mostrar);
  }
  if (mostrar) {
    iniciarMapa();
    painel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function carregarLeaflet() {
  if (window.L) return Promise.resolve();
  if (leafletPromessa) return leafletPromessa;
  leafletPromessa = new Promise((ok, falha) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = CONFIG.leafletCss;
    document.head.appendChild(css);
    const js = document.createElement('script');
    js.src = CONFIG.leafletJs;
    js.onload = ok;
    js.onerror = () => { leafletPromessa = null; falha(new Error('Leaflet')); };
    document.head.appendChild(js);
  });
  return leafletPromessa;
}

let mapaIniciando = false;

async function iniciarMapa() {
  if (mapa) { setTimeout(() => mapa.invalidateSize(), 50); return; }
  if (mapaIniciando) return;
  mapaIniciando = true;
  try {
    await carregarLeaflet();
    L.Icon.Default.imagePath = CONFIG.leafletImg;
    const { lat, lng, nome } = CONFIG.ong;
    mapa = L.map('mapa-ong').setView([lat, lng], 5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(mapa);
    L.marker([lat, lng]).addTo(mapa).bindPopup(nome).openPopup();
    $('mapa-info').textContent = 'Informe seu CEP para ver o seu endereço no mapa.';
    setTimeout(() => mapa.invalidateSize(), 100);
  } catch (e) {
    $('mapa-info').textContent = 'Não foi possível carregar o mapa agora. Verifique sua internet.';
  } finally {
    mapaIniciando = false;
  }
}

async function marcarEndereco(d) {
  if (!mapa) return;
  const buscar = async (q) => {
    const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=' + encodeURIComponent(q);
    return (await fetch(url)).json();
  };
  try {
    let r = await buscar(`${d.logradouro || ''}, ${d.localidade}, ${d.uf}, Brasil`);
    if (!r.length) r = await buscar(`${d.localidade}, ${d.uf}, Brasil`);
    if (!r.length) return;
    const pos = [parseFloat(r[0].lat), parseFloat(r[0].lon)];
    if (marcadorVoluntario) marcadorVoluntario.remove();
    marcadorVoluntario = L.marker(pos).addTo(mapa).bindPopup('Seu endereço (aproximado)').openPopup();
    mapa.fitBounds([[CONFIG.ong.lat, CONFIG.ong.lng], pos], { padding: [40, 40], maxZoom: 15 });
    $('mapa-info').textContent = `Seu endereço aproximado: ${d.localidade} - ${d.uf}.`;
  } catch (e) { }
}

function mensagemCampo(id, texto, tipo) {
  const el = $('msg-' + id);
  if (!el) return;
  el.textContent = texto;
  el.className = 'msg-campo' + (tipo ? ' ' + tipo : '');
}

async function buscarCep() {
  const cep = $('vol-cep').value.replace(/\D/g, '');
  cepValido = false;
  if (cep.length !== 8) return;
  mensagemCampo('vol-cep', 'Buscando endereço…');
  try {
    const resp = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const d = await resp.json();
    if (d.erro) throw new Error('CEP inexistente');
    $('vol-rua').value = d.logradouro || '';
    $('vol-bairro').value = d.bairro || '';
    $('vol-cidade').value = d.localidade || '';
    $('vol-uf').value = d.uf || '';
    cepValido = true;
    mensagemCampo('vol-cep', `Endereço encontrado: ${d.localidade} - ${d.uf}.`, 'ok');
    $('vol-cep').classList.add('campo-ok'); $('vol-cep').classList.remove('campo-erro');
    $('vol-numero').focus();
    marcarEndereco(d);
  } catch (e) {
    ['vol-rua', 'vol-bairro', 'vol-cidade', 'vol-uf'].forEach((id) => { $(id).value = ''; });
    mensagemCampo('vol-cep', 'CEP não encontrado. Confira os números.', 'erro');
    $('vol-cep').classList.add('campo-erro'); $('vol-cep').classList.remove('campo-ok');
  }
}

const regrasVoluntario = {
  'vol-nome': (v) => (v.trim().length >= 5 && v.trim().split(/\s+/).length >= 2) ? '' : 'Digite nome e sobrenome.',
  'vol-email': (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'E-mail inválido (ex.: voce@exemplo.com).',
  'vol-telefone': (v) => /^\d{10,11}$/.test(v.replace(/\D/g, '')) ? '' : 'Telefone com DDD (10 ou 11 dígitos).',
  'vol-cep': (v) => cepValido ? '' : (v.replace(/\D/g, '').length === 8 ? 'CEP não encontrado.' : 'O CEP tem 8 dígitos.'),
  'vol-numero': (v) => v.trim() ? '' : 'Informe o número.',
  'vol-area': (v) => v ? '' : 'Escolha uma área.'
};

function validarVoluntario(id, forcar = false) {
  const campo = $(id);
  const erro = regrasVoluntario[id](campo.value);
  const vazio = campo.value === '';
  if (id === 'vol-cep' && !forcar) return !erro;
  campo.classList.toggle('campo-ok', !erro);
  campo.classList.toggle('campo-erro', !!erro && (forcar || !vazio));
  mensagemCampo(id, erro && (forcar || !vazio) ? erro : '', erro && (forcar || !vazio) ? 'erro' : '');
  return !erro;
}

function iniciarVoluntario() {
  const form = $('form-voluntario');
  if (!form) return;

  const opcao = $('opcao-voluntario');
  if (opcao) {
    opcao.addEventListener('click', irParaVoluntario);
    opcao.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); irParaVoluntario(); }
    });
  }

  $('vol-telefone').addEventListener('input', (e) => {
    const n = e.target.value.replace(/\D/g, '').slice(0, 11);
    e.target.value = n.length > 10 ? n.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3')
      : n.length > 6 ? n.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3')
      : n.length > 2 ? n.replace(/(\d{2})(\d{0,5})/, '($1) $2') : n;
  });
  $('vol-cep').addEventListener('input', (e) => {
    const n = e.target.value.replace(/\D/g, '').slice(0, 8);
    e.target.value = n.length > 5 ? n.slice(0, 5) + '-' + n.slice(5) : n;
    cepValido = false;
    e.target.classList.remove('campo-ok', 'campo-erro');
    if (n.length === 8) buscarCep();
    else mensagemCampo('vol-cep', n.length ? 'O CEP tem 8 dígitos.' : 'Digite o CEP e o endereço é preenchido sozinho.', n.length ? 'erro' : '');
  });
  $('vol-uf').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase(); });

  Object.keys(regrasVoluntario).filter((id) => id !== 'vol-cep').forEach((id) => {
    $(id).addEventListener('input', () => validarVoluntario(id));
    $(id).addEventListener('change', () => validarVoluntario(id));
  });

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();                      
    const resultados = Object.keys(regrasVoluntario).map((id) => {
      const ok = validarVoluntario(id, true);
      if (id === 'vol-cep' && !ok) { $('vol-cep').classList.add('campo-erro'); }
      return ok;
    });
    const aviso = $('aviso-voluntario');
    aviso.hidden = false;
    if (!resultados.every(Boolean)) {
      aviso.className = 'aviso-doacao aviso-erro';
      aviso.textContent = 'Confira os campos destacados.';
      return;
    }
    const nome = $('vol-nome').value.trim().split(/\s+/)[0];
    aviso.className = 'aviso-doacao aviso-ok';
    aviso.textContent = `Obrigado, ${nome}! Seu cadastro de voluntário foi recebido em ${$('vol-cidade').value} - ${$('vol-uf').value} (demonstração).`;
    form.reset();
    cepValido = false;
    document.querySelectorAll('#form-voluntario input, #form-voluntario select').forEach((c) => c.classList.remove('campo-ok', 'campo-erro'));
    document.querySelectorAll('#form-voluntario .msg-campo').forEach((m) => { m.textContent = ''; m.className = 'msg-campo'; });
    if (marcadorVoluntario) { marcadorVoluntario.remove(); marcadorVoluntario = null; }
    if (mapa) mapa.setView([CONFIG.ong.lat, CONFIG.ong.lng], 5);
  });
}

function iniciarContato() {
  const form = $('form-contato');
  if (!form) return;
  const aviso = $('aviso-contato');
  const regras = {
    nome: (v) => v.trim().length >= 3,
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
  };

  Object.keys(regras).forEach((id) => {
    $(id).addEventListener('input', () => {
      const ok = regras[id]($(id).value);
      $(id).classList.toggle('campo-ok', ok);
      $(id).classList.toggle('campo-erro', !ok && $(id).value !== '');
    });
  });

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();               
    const ok = Object.keys(regras).every((id) => regras[id]($(id).value));
    aviso.hidden = false;
    aviso.className = 'aviso-doacao ' + (ok ? 'aviso-ok' : 'aviso-erro');
    if (!ok) {
      aviso.textContent = 'Preencha seu nome (mín. 3 letras) e um e-mail válido.';
      return;
    }
    const nome = $('nome').value.trim().split(/\s+/)[0];
    const modo = modoSelecionado();
    aviso.textContent = modo === 'dinheiro'
      ? `Obrigado, ${nome}! Escolha a forma de pagamento no painel abaixo para concluir sua doação.`
      : modo === 'voluntario'
        ? `Obrigado, ${nome}! Complete o cadastro de voluntário no painel abaixo.`
        : `Obrigado, ${nome}! Recebemos seu interesse (demonstração).`;
    const interesse = $('assunto').selectedIndex;
    form.reset();
    $('assunto').selectedIndex = interesse;   
    Object.keys(regras).forEach((id) => $(id).classList.remove('campo-ok', 'campo-erro'));
    sincronizarSelect();
  });
}

function irParaVoluntario() {
  const sel = $('assunto');
  const idx = [...sel.options].findIndex((o) => (o.value + o.text).toLowerCase().includes('volunt'));
  if (idx >= 0) sel.selectedIndex = idx;
  sincronizarSelect();
  $('contato').scrollIntoView({ behavior: 'smooth' });
}

function iniciar() {
  iniciarVoluntario();
  iniciarContato();
  if (!$('doacao-painel') || !$('assunto')) {
    console.error('NEWSTREAMERS: faltam #doacao-painel e/ou #assunto no index.html. Use o index.html novo.');
    return;
  }

  $('assunto').addEventListener('change', sincronizarSelect);
  const opcao = $('opcao-dinheiro');
  if (opcao) {
    opcao.addEventListener('click', irParaDoacao);
    opcao.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); irParaDoacao(); }
    });
  }

  $('valor-doacao').addEventListener('input', atualizarValor);
  document.querySelectorAll('.valor-rapido').forEach((b) =>
    b.addEventListener('click', () => { $('valor-doacao').value = b.dataset.valor; atualizarValor(); }));
  document.querySelectorAll('.aba-pagamento').forEach((b) =>
    b.addEventListener('click', () => trocarMetodo(b.dataset.metodo)));
  $('btn-copiar-pix').addEventListener('click', (e) => copiar('pix-codigo', e.currentTarget));
  $('btn-copiar-boleto').addEventListener('click', (e) => copiar('boleto-linha', e.currentTarget));
  $('btn-gerar-boleto').addEventListener('click', gerarBoleto);
  $('form-cartao').addEventListener('submit', pagarCartao);
  Object.keys(validadores).forEach((id) => $(id).addEventListener('input', () => validarCampo(id)));
  aplicarMascaras();

  carregarBibliotecaQr();
  carregarCotacao();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
else iniciar();
