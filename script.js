var firebaseConfig = {
  apiKey: "AIzaSyAjcs-WFT-goacyXrakgsTcVk79RCMlXmY",
  authDomain: "gestaoobras-adc.firebaseapp.com",
  projectId: "gestaoobras-adc",
  storageBucket: "gestaoobras-adc.firebasestorage.app",
  messagingSenderId: "542190420475",
  appId: "1:542190420475:web:2f23b87ed81b8bacb40b5e"
};
firebase.initializeApp(firebaseConfig);
var db = firebase.firestore();

var usuariosApp     = [];
var usuarioAtual    = null;
var custos          = [];
var clientes        = [];
var tabelaMateriais = [];
var funcionarios    = [];
var lancamentos     = [];
var obras           = [];
var materiais       = [];
var maoDeObra       = [];
var diario          = [];
var registros       = [];
var reunioes        = [];

function salvar(chave, dados) {
  window[chave] = dados;
  db.collection("dados").doc(chave)
    .set({ lista: JSON.parse(JSON.stringify(dados)) })
    .catch(function(e){ console.error("Erro ao salvar "+chave+":", e); });
}

function carregarTodosDados(callback) {
  var chaves = ["custos","clientes","tabelaMateriais","funcionarios","obras","usuariosApp","lancamentos","diario","registros","reunioes"];
  var total = chaves.length, concluidos = 0;
  chaves.forEach(function(chave){
    db.collection("dados").doc(chave).get()
      .then(function(doc){
        if(doc.exists && doc.data().lista) window[chave] = doc.data().lista;
        concluidos++;
        if(concluidos === total) callback();
      })
      .catch(function(){
        concluidos++;
        if(concluidos === total) callback();
      });
  });
}

function criarUsuarioMasterSeNaoExistir() {
  db.collection("dados").doc("usuariosApp").get().then(function(doc) {
    var lista = (doc.exists && doc.data().lista) ? doc.data().lista : [];
    var masterExiste = lista.find(function(u){ return u.perfil === "master"; });
    if (!masterExiste) {
      lista.push({ usuario:"adc", senha:"242723", perfil:"master", nome:"A.D.C" });
      db.collection("dados").doc("usuariosApp").set({ lista: lista });
    }
  });
}

function fazerLogin() {
  var u = document.getElementById("inputUsuario").value.trim();
  var s = document.getElementById("inputSenha").value.trim();
  document.getElementById("erroLogin").style.display = "none";
  db.collection("dados").doc("usuariosApp").get().then(function(doc) {
    var lista = (doc.exists && doc.data().lista) ? doc.data().lista : [];
    if (!lista.length) {
      lista.push({ usuario:"adc", senha:"242723", perfil:"master", nome:"A.D.C" });
      db.collection("dados").doc("usuariosApp").set({ lista: lista });
    }
    var encontrado = lista.find(function(x){ return x.usuario===u && x.senha===s; });
    if (!encontrado) {
      document.getElementById("erroLogin").style.display = "block";
      return;
    }
    usuarioAtual = encontrado;
    usuariosApp  = lista;
    carregarTodosDados(function() {
      document.getElementById("telaLogin").style.display = "none";
      document.getElementById("barraUsuario").style.display = "flex";
      document.getElementById("nomeUsuarioLogado").textContent = usuarioAtual.nome+" ("+usuarioAtual.perfil+")";
      if (usuarioAtual.perfil === "master") {
        document.getElementById("btnGerenciarUsuarios").style.display = "block";
      }
      abrirModulo("dashboard");
    });
  }).catch(function(e) {
    console.error("Erro login:", e);
    document.getElementById("erroLogin").style.display = "block";
  });
}

function fazerLogout() {
  usuarioAtual = null;
  document.getElementById("telaLogin").style.display = "flex";
  document.getElementById("barraUsuario").style.display = "none";
  document.getElementById("inputUsuario").value = "";
  document.getElementById("inputSenha").value = "";
  document.getElementById("erroLogin").style.display = "none";
  document.getElementById("conteudo").innerHTML = "";
  document.getElementById("aba-dashboard").style.display = "none";
}

function verificarPermissao(modulo) {
  if(!usuarioAtual) return false;
  if(usuarioAtual.perfil==="master" || usuarioAtual.perfil==="rh") return true;
  var bloqueadosDono = ["financeiro","prolabore","gerenciarUsuarios"];
  if(usuarioAtual.perfil==="dono" && bloqueadosDono.includes(modulo)) return "somente-leitura";
  return true;
}

function telaGerenciarUsuarios() {
  if(usuarioAtual.perfil !== "master"){ return '<p style="color:red;padding:16px">Acesso negado.</p>'; }
  var donos = usuariosApp.filter(function(u){ return u.perfil==="dono"; }).length;
  var rhs   = usuariosApp.filter(function(u){ return u.perfil==="rh"; }).length;
  return '<h2>Gerenciar Usuarios</h2>'
  +'<div class="card" style="background:#e8f0fe;margin-bottom:12px">'
  +'<p style="font-size:0.85rem">👑 <strong>Master:</strong> 1/1 | 👷 <strong>Donos:</strong> '+donos+'/2 | 👩‍💼 <strong>RH:</strong> '+rhs+'/8</p>'
  +'</div>'
  +'<div class="card">'
  +'<label>Nome completo</label><input type="text" id="nomeNovoUser" placeholder="Ex: Maria Silva"/>'
  +'<label>Usuario (login)</label><input type="text" id="loginNovoUser" placeholder="Ex: maria.silva"/>'
  +'<label>Senha</label><input type="password" id="senhaNovoUser" placeholder="Minimo 6 caracteres"/>'
  +'<label>Perfil</label>'
  +'<select id="perfilNovoUser">'
  +'<option value="dono">👷 Dono</option>'
  +'<option value="rh">👩‍💼 RH</option>'
  +'</select>'
  +'<button onclick="criarUsuario()">+ Criar Usuario</button>'
  +'</div>'
  +'<div id="listaUsuarios"></div>';
}

function criarUsuario() {
  var nome   = document.getElementById("nomeNovoUser").value.trim();
  var login  = document.getElementById("loginNovoUser").value.trim();
  var senha  = document.getElementById("senhaNovoUser").value.trim();
  var perfil = document.getElementById("perfilNovoUser").value;
  if(!nome||!login||senha.length<6){ alert("Preencha todos os campos! Senha minimo 6 caracteres."); return; }
  var donos = usuariosApp.filter(function(u){ return u.perfil==="dono"; }).length;
  var rhs   = usuariosApp.filter(function(u){ return u.perfil==="rh"; }).length;
  if(perfil==="dono" && donos>=2){ alert("Limite de 2 donos atingido!"); return; }
  if(perfil==="rh" && rhs>=8){ alert("Limite de 8 usuarios RH atingido!"); return; }
  if(usuariosApp.find(function(u){ return u.usuario===login; })){ alert("Usuario ja existe!"); return; }
  usuariosApp.push({ usuario:login, senha:senha, perfil:perfil, nome:nome });
  salvar("usuariosApp", usuariosApp);
  renderListaUsuarios();
  document.getElementById("nomeNovoUser").value="";
  document.getElementById("loginNovoUser").value="";
  document.getElementById("senhaNovoUser").value="";
}

function renderListaUsuarios() {
  var el = document.getElementById("listaUsuarios");
  if(!el) return;
  var html="";
  usuariosApp.forEach(function(u, idx){
    var corPerfil   = u.perfil==="master"?"#1a73e8": u.perfil==="dono"?"#fb8c00":"#43a047";
    var labelPerfil = u.perfil==="master"?"👑 Master": u.perfil==="dono"?"👷 Dono":"👩‍💼 RH";
    html += '<div style="background:white;border-radius:12px;padding:14px;margin-bottom:8px;box-shadow:0 2px 6px rgba(0,0,0,0.07);display:flex;justify-content:space-between;align-items:center">'
      +'<div><div style="font-weight:bold">'+u.nome+'</div>'
      +'<div style="font-size:0.8rem;color:#888">@'+u.usuario+'</div></div>'
      +'<div style="display:flex;align-items:center;gap:8px">'
      +'<span style="background:'+corPerfil+';color:white;border-radius:12px;padding:3px 10px;font-size:0.78rem">'+labelPerfil+'</span>'
      +(u.perfil!=="master"?'<span onclick="removerUsuario('+idx+')" style="color:red;cursor:pointer">🗑️</span>':'')
      +'</div></div>';
  });
  el.innerHTML = '<div class="card">'+html+'</div>';
}

function removerUsuario(idx) {
  if(!confirm("Remover usuario "+usuariosApp[idx].nome+"?")) return;
  usuariosApp.splice(idx,1);
  salvar("usuariosApp", usuariosApp);
  renderListaUsuarios();
}

function abrirModulo(modulo) {
  var dash = document.getElementById("aba-dashboard");
  if(dash) dash.style.display = "none";
  if(modulo === "dashboard") {
    document.getElementById("conteudo").innerHTML = "";
    if(dash) dash.style.display = "block";
    atualizarDashboard();
    return;
  }
  var html = "";
  if(modulo === "diario")            html = telaDiario();
  if(modulo === "registros")         html = telaRegistros();
  if(modulo === "relatorio")         html = telaRelatorio();
  if(modulo === "gerenciarUsuarios") html = telaGerenciarUsuarios();
  if(modulo === "materiais")         html = telaTabelaMateriais();
  if(modulo === "clientes")          html = telaClientes();
  if(modulo === "orcamentos")        html = telaOrcamentos();
  if(modulo === "custos")            html = telaCustos();
  if(modulo === "funcionarios")      html = telaFuncionarios();
  if(modulo === "financeiro")        html = telaFinanceiro();
  if(modulo === "prolabore")         html = telaProlabore();
  if(modulo === "obras")             html = telaObras();
  if(modulo === "agenda")            html = telaAgenda();
  document.getElementById("conteudo").innerHTML = html;
  if(modulo === "orcamentos") {
    materiais = [{desc:"",unid:"m",qtd:0,unit:0}];
    maoDeObra = [{desc:"",unid:"h",qtd:0,unit:0}];
    renderMateriais(); renderMaoDeObra();
  }
  if(modulo === "custos")            renderCustos();
  if(modulo === "funcionarios")      renderFuncionarios();
  if(modulo === "financeiro")        renderFinanceiro();
  if(modulo === "clientes")          renderClientes();
  if(modulo === "materiais")         renderTabelaMateriais();
  if(modulo === "gerenciarUsuarios") renderListaUsuarios();
  if(modulo === "relatorio")         renderRelatorio();
  if(modulo === "diario")            renderDiarioHoje();
  if(modulo === "registros")         renderRegistros();
  if(modulo === "obras")             renderObras();
  if(modulo === "agenda")            renderAgenda();
}

function telaOrcamentos() {
  return '<h2>Orcamentos</h2>'
  +'<div class="card">'
  +'<label>No do Orcamento</label><input type="text" id="numOrc" placeholder="Ex: ORC-001"/>'
  +'<label>Cliente</label><input type="text" id="cliente" placeholder="Nome do cliente"/>'
  +'<label>Endereco da Obra</label><input type="text" id="enderecoObra" placeholder="Endereco"/>'
  +'<label>Descricao</label><input type="text" id="descServico" placeholder="Escopo"/>'
  +'</div>'
  +'<div class="card"><h3>Materiais</h3><div id="listaMateriais"></div>'
  +'<button onclick="adicionarMaterial()" style="background:#28a745;">+ Adicionar Material</button></div>'
  +'<div class="card"><h3>Mao de Obra</h3><div id="listaMaoDeObra"></div>'
  +'<button onclick="adicionarMaoDeObra()" style="background:#28a745;">+ Adicionar Servico</button></div>'
  +'<div class="card"><h3>Custos Extras</h3>'
  +'<label>Frete (R$)</label><input type="number" id="frete" placeholder="0.00" oninput="calcularOrcamento()"/>'
  +'<label>EPI e Ferramentas (R$)</label><input type="number" id="epi" placeholder="0.00" oninput="calcularOrcamento()"/>'
  +'<label>Outros (R$)</label><input type="number" id="outros" placeholder="0.00" oninput="calcularOrcamento()"/>'
  +'<p style="color:#888;font-size:0.8rem;margin-top:8px">Taxa adm. materiais 10% automatica</p></div>'
  +'<div class="card"><h3>Resumo</h3>'
  +'<label>Margem de Lucro (%)</label><input type="number" id="margem" value="25" oninput="calcularOrcamento()"/>'
  +'<label>Entrada (%)</label><input type="number" id="percEntrada" value="50" oninput="calcularOrcamento()"/>'
  +'<label>Prazo</label><input type="text" id="prazo" placeholder="Ex: 10 dias uteis"/>'
  +'<label>Garantia</label><input type="text" id="garantia" placeholder="Ex: 6 meses"/></div>'
  +'<button onclick="calcularOrcamento()">Gerar Orcamento</button>'
  +'<div id="resultadoOrcamento"></div>';
}

function adicionarMaterial()  { materiais.push({desc:"",unid:"un",qtd:0,unit:0}); renderMateriais(); }
function adicionarMaoDeObra() { maoDeObra.push({desc:"",unid:"h",qtd:0,unit:0});  renderMaoDeObra(); }

function renderMateriais() {
  var el = document.getElementById("listaMateriais");
  if(!el) return;
  var html = "";
  for(var i=0;i<materiais.length;i++){
    var m = materiais[i];
    html += '<div style="border:1px solid #eee;border-radius:8px;padding:10px;margin-top:8px;">'
    +'<input type="text" placeholder="Descricao" value="'+m.desc+'" oninput="materiais['+i+'].desc=this.value" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:6px;margin-bottom:6px;font-size:0.9rem"/>'
    +'<div style="display:flex;gap:6px;">'
    +'<input type="text" placeholder="Unid" value="'+m.unid+'" oninput="materiais['+i+'].unid=this.value" style="width:55px;padding:8px;border:1px solid #ddd;border-radius:6px;font-size:0.9rem"/>'
    +'<input type="number" placeholder="Qtd" value="'+(m.qtd||"")+'" oninput="materiais['+i+'].qtd=parseFloat(this.value)||0;calcularOrcamento()" style="flex:1;padding:8px;border:1px solid #ddd;border-radius:6px;font-size:0.9rem"/>'
    +'<input type="number" placeholder="R$ Unit" value="'+(m.unit||"")+'" oninput="materiais['+i+'].unit=parseFloat(this.value)||0;calcularOrcamento()" style="flex:1;padding:8px;border:1px solid #ddd;border-radius:6px;font-size:0.9rem"/>'
    +'</div>'
    +'<div style="display:flex;justify-content:space-between;margin-top:6px;">'
    +'<span style="color:#1a73e8;font-weight:bold;font-size:0.9rem">Total: R$ '+((m.qtd||0)*(m.unit||0)).toFixed(2)+'</span>'
    +'<span onclick="materiais.splice('+i+',1);renderMateriais();calcularOrcamento()" style="color:red;font-size:0.8rem;cursor:pointer">remover</span>'
    +'</div></div>';
  }
  el.innerHTML = html;
}

function renderMaoDeObra() {
  var el = document.getElementById("listaMaoDeObra");
  if(!el) return;
  var html = "";
  for(var i=0;i<maoDeObra.length;i++){
    var s = maoDeObra[i];
    html += '<div style="border:1px solid #eee;border-radius:8px;padding:10px;margin-top:8px;">'
    +'<input type="text" placeholder="Servico" value="'+s.desc+'" oninput="maoDeObra['+i+'].desc=this.value" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:6px;margin-bottom:6px;font-size:0.9rem"/>'
    +'<div style="display:flex;gap:6px;">'
    +'<input type="text" placeholder="Unid" value="'+s.unid+'" oninput="maoDeObra['+i+'].unid=this.value" style="width:55px;padding:8px;border:1px solid #ddd;border-radius:6px;font-size:0.9rem"/>'
    +'<input type="number" placeholder="Qtd" value="'+(s.qtd||"")+'" oninput="maoDeObra['+i+'].qtd=parseFloat(this.value)||0;calcularOrcamento()" style="flex:1;padding:8px;border:1px solid #ddd;border-radius:6px;font-size:0.9rem"/>'
    +'<input type="number" placeholder="R$ Unit" value="'+(s.unit||"")+'" oninput="maoDeObra['+i+'].unit=parseFloat(this.value)||0;calcularOrcamento()" style="flex:1;padding:8px;border:1px solid #ddd;border-radius:6px;font-size:0.9rem"/>'
    +'</div>'
    +'<div style="display:flex;justify-content:space-between;margin-top:6px;">'
    +'<span style="color:#1a73e8;font-weight:bold;font-size:0.9rem">Total: R$ '+((s.qtd||0)*(s.unit||0)).toFixed(2)+'</span>'
    +'<span onclick="maoDeObra.splice('+i+',1);renderMaoDeObra();calcularOrcamento()" style="color:red;font-size:0.8rem;cursor:pointer">remover</span>'
    +'</div></div>';
  }
  el.innerHTML = html;
}

function calcularOrcamento() {
  if(!document.getElementById("listaMateriais")) return;
  renderMateriais(); renderMaoDeObra();
  var subMat=0; for(var i=0;i<materiais.length;i++) subMat+=materiais[i].qtd*materiais[i].unit;
  var subMao=0; for(var i=0;i<maoDeObra.length;i++) subMao+=maoDeObra[i].qtd*maoDeObra[i].unit;
  var taxaAdm=subMat*0.10;
  var frete=parseFloat(document.getElementById("frete").value)||0;
  var epi=parseFloat(document.getElementById("epi").value)||0;
  var outros=parseFloat(document.getElementById("outros").value)||0;
  var extras=frete+epi+outros;
  var base=subMat+subMao+taxaAdm+extras;
  var margem=parseFloat(document.getElementById("margem").value)||25;
  var total=base*(1+margem/100);
  var percEnt=parseFloat(document.getElementById("percEntrada").value)||50;
  var entrada=total*(percEnt/100);
  var numOrc=document.getElementById("numOrc").value||"ORC-001";
  var cliente=document.getElementById("cliente").value||"";
  var prazo=document.getElementById("prazo").value||"__ dias uteis";
  var garantia=document.getElementById("garantia").value||"__ meses";
  window._orcAtual={numOrc:numOrc,subMat:subMat,subMao:subMao,taxaAdm:taxaAdm,extras:extras};
  document.getElementById("resultadoOrcamento").innerHTML=
    '<div class="card resultado" style="margin-top:12px;">'
    +'<h3>'+numOrc+' - '+cliente+'</h3><hr/>'
    +'<p><strong>Materiais:</strong> R$ '+subMat.toFixed(2)+'</p>'
    +'<p><strong>Mao de Obra:</strong> R$ '+subMao.toFixed(2)+'</p>'
    +'<p><strong>Taxa Adm. (10%):</strong> R$ '+taxaAdm.toFixed(2)+'</p>'
    +'<p><strong>Extras:</strong> R$ '+extras.toFixed(2)+'</p>'
    +'<p><strong>Base:</strong> R$ '+base.toFixed(2)+'</p>'
    +'<p><strong>Lucro ('+margem+'%):</strong> R$ '+(total-base).toFixed(2)+'</p><hr/>'
    +'<p style="font-size:1.1rem;color:#1a73e8"><strong>OPCAO 1 - Com Materiais: R$ '+total.toFixed(2)+'</strong></p>'
    +'<p><strong>OPCAO 2 - So Mao de Obra: R$ '+subMao.toFixed(2)+'</strong></p><hr/>'
    +'<p><strong>Entrada ('+percEnt+'%):</strong> R$ '+entrada.toFixed(2)+'</p>'
    +'<p><strong>Restante:</strong> R$ '+(total-entrada).toFixed(2)+'</p>'
    +'<p><strong>Prazo:</strong> '+prazo+' | <strong>Garantia:</strong> '+garantia+'</p><hr/>'
    +'<button onclick="enviarParaCustos()" style="background:#ff6d00;">Enviar para Custos de Obra</button>'
    +'<button onclick="gerarPDF()" style="background:#28a745;margin-top:8px;">Gerar PDF / WhatsApp</button>'
    +'</div>';
}

function enviarParaCustos() {
  var o=window._orcAtual;
  if(!o){alert("Gere um orcamento primeiro!");return;}
  var itens=[
    {obra:o.numOrc,tipo:"Material",   desc:"Materiais do orcamento",  valor:o.subMat,  data:new Date().toISOString().split("T")[0]},
    {obra:o.numOrc,tipo:"Mao de Obra",desc:"Mao de obra do orcamento",valor:o.subMao,  data:new Date().toISOString().split("T")[0]},
    {obra:o.numOrc,tipo:"Outro",      desc:"Taxa adm. 10%",           valor:o.taxaAdm, data:new Date().toISOString().split("T")[0]},
    {obra:o.numOrc,tipo:"Outro",      desc:"Extras",                  valor:o.extras,  data:new Date().toISOString().split("T")[0]}
  ];
  for(var i=0;i<itens.length;i++) if(itens[i].valor>0) custos.push(itens[i]);
  salvar("custos",custos);
  alert("Itens enviados para Custos de Obra!");
}

function telaCustos() {
  return '<h2>Custos de Obra</h2>'
  +'<div class="card">'
  +'<label>Nome da Obra</label><input type="text" id="nomeObra" placeholder="Ex: Casa Joao"/>'
  +'<label>Tipo</label>'
  +'<select id="tipoDespesa"><option>Material</option><option>Mao de Obra</option><option>Transporte</option><option>Equipamento</option><option>Outro</option></select>'
  +'<label>Descricao</label><input type="text" id="descDespesa" placeholder="Ex: Fio 2.5mm"/>'
  +'<label>Valor (R$)</label><input type="number" id="valorDespesa" placeholder="0.00"/>'
  +'<label>Data da Despesa</label><input type="date" id="dataDespesa"/>'
  +'<button onclick="adicionarCusto()">Adicionar Despesa</button>'
  +'</div><div id="listaCustos"></div><div id="totalCustos"></div>';
}

function adicionarCusto() {
  var obra  = document.getElementById("nomeObra").value;
  var tipo  = document.getElementById("tipoDespesa").value;
  var desc  = document.getElementById("descDespesa").value;
  var valor = parseFloat(document.getElementById("valorDespesa").value)||0;
  var data  = document.getElementById("dataDespesa").value||new Date().toISOString().split("T")[0];
  if(!obra||!desc||valor<=0){alert("Preencha todos os campos!");return;}
  custos.push({obra:obra,tipo:tipo,desc:desc,valor:valor,data:data});
  salvar("custos",custos); renderCustos();
  document.getElementById("descDespesa").value="";
  document.getElementById("valorDespesa").value="";
}

function renderCustos() {
  var total=0;
  for(var i=0;i<custos.length;i++) total+=custos[i].valor;
  var html="";
  for(var i=0;i<custos.length;i++){
    var c=custos[i];
    var dataFormatada=c.data?c.data.split("-").reverse().join("/"):"—";
    html+='<div style="padding:8px 0;border-bottom:1px solid #eee;">'
      +'<strong>'+c.tipo+'</strong> - '+c.desc+' ('+c.obra+')<br/>'
      +'<span style="font-size:0.78rem;color:#888">📅 '+dataFormatada+'</span><br/>'
      +'<span style="color:#1a73e8;font-weight:bold">R$ '+c.valor.toFixed(2)+'</span> '
      +'<span onclick="custos.splice('+i+',1);salvar(\'custos\',custos);renderCustos()" style="color:red;cursor:pointer;font-size:0.8rem">remover</span>'
      +'</div>';
  }
  document.getElementById("listaCustos").innerHTML='<div class="card">'+(html||"<p>Nenhuma despesa.</p>")+'</div>';
  document.getElementById("totalCustos").innerHTML='<div class="card" style="background:#1a73e8;color:white;text-align:center;"><strong>Total: R$ '+total.toFixed(2)+'</strong></div>';
}

function telaFuncionarios() {
  return '<h2>Funcionarios</h2>'
  +'<div class="card">'
  +'<label>Nome</label><input type="text" id="nomeFuncionario" placeholder="Ex: Carlos"/>'
  +'<label>Funcao</label><input type="text" id="funcaoFuncionario" placeholder="Ex: Eletricista"/>'
  +'<label>Salario (R$)</label><input type="number" id="salarioFuncionario" placeholder="0.00"/>'
  +'<label>Encargos (%)</label><input type="number" id="encargosFuncionario" placeholder="Ex: 70"/>'
  +'<button onclick="adicionarFuncionario()">Adicionar Funcionario</button>'
  +'</div><div id="listaFuncionarios"></div><div id="totalFolha"></div>';
}

function adicionarFuncionario() {
  var nome  =document.getElementById("nomeFuncionario").value;
  var funcao=document.getElementById("funcaoFuncionario").value;
  var sal   =parseFloat(document.getElementById("salarioFuncionario").value)||0;
  var enc   =parseFloat(document.getElementById("encargosFuncionario").value)||0;
  if(!nome||!funcao||sal<=0){alert("Preencha todos os campos!");return;}
  funcionarios.push({nome:nome,funcao:funcao,salario:sal,encargos:enc,custoTotal:sal*(1+enc/100)});
  salvar("funcionarios",funcionarios); renderFuncionarios();
  document.getElementById("nomeFuncionario").value="";
  document.getElementById("funcaoFuncionario").value="";
  document.getElementById("salarioFuncionario").value="";
  document.getElementById("encargosFuncionario").value="";
}

function renderFuncionarios() {
  var total=0; for(var i=0;i<funcionarios.length;i++) total+=funcionarios[i].custoTotal;
  var html="";
  for(var i=0;i<funcionarios.length;i++){
    var f=funcionarios[i];
    html+='<div style="padding:8px 0;border-bottom:1px solid #eee;">'
    +'<strong>'+f.nome+'</strong> - '+f.funcao+'<br/>'
    +'<span style="color:#1a73e8;font-weight:bold">R$ '+f.salario.toFixed(2)+' +'+f.encargos+'% = R$ '+f.custoTotal.toFixed(2)+'</span> '
    +'<span onclick="funcionarios.splice('+i+',1);salvar(\'funcionarios\',funcionarios);renderFuncionarios()" style="color:red;cursor:pointer;font-size:0.8rem">remover</span>'
    +'</div>';
  }
  document.getElementById("listaFuncionarios").innerHTML='<div class="card">'+(html||"<p>Nenhum funcionario.</p>")+'</div>';
  document.getElementById("totalFolha").innerHTML='<div class="card" style="background:#1a73e8;color:white;text-align:center;"><strong>Folha: R$ '+total.toFixed(2)+'</strong></div>';
}

function telaFinanceiro() {
  return '<h2>Financeiro</h2>'
  +'<div class="card">'
  +'<label>Tipo</label>'
  +'<select id="tipoLanc"><option value="entrada">Entrada</option><option value="saida">Saida</option></select>'
  +'<label>Descricao</label><input type="text" id="descLanc" placeholder="Ex: Pagamento obra"/>'
  +'<label>Valor (R$)</label><input type="number" id="valorLanc" placeholder="0.00"/>'
  +'<button onclick="adicionarLancamento()">Adicionar Lancamento</button>'
  +'</div><div id="listaLancamentos"></div><div id="resumoFinanceiro"></div>';
}

function adicionarLancamento() {
  var tipo =document.getElementById("tipoLanc").value;
  var desc =document.getElementById("descLanc").value;
  var valor=parseFloat(document.getElementById("valorLanc").value)||0;
  if(!desc||valor<=0){alert("Preencha todos os campos!");return;}
  lancamentos.push({tipo:tipo,desc:desc,valor:valor});
  salvar("lancamentos",lancamentos); renderFinanceiro();
  document.getElementById("descLanc").value="";
  document.getElementById("valorLanc").value="";
}

function renderFinanceiro() {
  var entradas=0,saidas=0;
  for(var i=0;i<lancamentos.length;i++){
    if(lancamentos[i].tipo==="entrada") entradas+=lancamentos[i].valor;
    else saidas+=lancamentos[i].valor;
  }
  var saldo=entradas-saidas;
  var html="";
  for(var i=0;i<lancamentos.length;i++){
    var l=lancamentos[i];
    html+='<div style="padding:8px 0;border-bottom:1px solid #eee;">'
    +'<strong>'+(l.tipo==="entrada"?"(+)":"(-)")+' '+l.desc+'</strong><br/>'
    +'<span style="color:'+(l.tipo==="entrada"?"green":"red")+';font-weight:bold">R$ '+l.valor.toFixed(2)+'</span> '
    +'<span onclick="lancamentos.splice('+i+',1);salvar(\'lancamentos\',lancamentos);renderFinanceiro()" style="color:red;cursor:pointer;font-size:0.8rem">remover</span>'
    +'</div>';
  }
  document.getElementById("listaLancamentos").innerHTML='<div class="card">'+(html||"<p>Nenhum lancamento.</p>")+'</div>';
  document.getElementById("resumoFinanceiro").innerHTML='<div class="card">'
    +'<p style="color:green"><strong>Entradas: R$ '+entradas.toFixed(2)+'</strong></p>'
    +'<p style="color:red;margin-top:8px"><strong>Saidas: R$ '+saidas.toFixed(2)+'</strong></p>'
    +'<hr/><p style="font-size:1.3rem;color:'+(saldo>=0?"#1a73e8":"red")+'"><strong>Saldo: R$ '+saldo.toFixed(2)+'</strong></p>'
    +'</div>';
}

function telaProlabore() {
  var entradas=0,saidas=0,totalCustosP=0,totalFolha=0;
  for(var i=0;i<lancamentos.length;i++){
    if(lancamentos[i].tipo==="entrada") entradas+=lancamentos[i].valor;
    else saidas+=lancamentos[i].valor;
  }
  for(var i=0;i<custos.length;i++) totalCustosP+=custos[i].valor;
  for(var i=0;i<funcionarios.length;i++) totalFolha+=funcionarios[i].custoTotal;
  var outras=saidas-totalCustosP-totalFolha; if(outras<0) outras=0;
  return '<h2>Lucro e Pro-labore</h2>'
  +'<div class="card" style="background:#f0f7ff;">'
  +'<h3>Dados Automaticos</h3><hr/>'
  +'<p>Faturamento: <strong style="color:green">R$ '+entradas.toFixed(2)+'</strong></p>'
  +'<p>Custos de Obra: <strong style="color:red">R$ '+totalCustosP.toFixed(2)+'</strong></p>'
  +'<p>Folha: <strong style="color:red">R$ '+totalFolha.toFixed(2)+'</strong></p>'
  +'<p>Outras Saidas: <strong style="color:red">R$ '+outras.toFixed(2)+'</strong></p>'
  +'</div>'
  +'<div class="card">'
  +'<h3>Socios</h3>'
  +'<label>Nome do Socio 1</label><input type="text" id="socio1" placeholder="Ex: Joao"/>'
  +'<label>Nome do Socio 2</label><input type="text" id="socio2" placeholder="Ex: Pedro"/>'
  +'<label>Participacao do Socio 1 (%)</label><input type="number" id="percSocio1" placeholder="Ex: 60"/>'
  +'<button onclick="calcularProlabore()">Calcular Lucro e Pro-labore</button>'
  +'</div><div id="resultadoProlabore"></div>';
}

function calcularProlabore() {
  var entradas=0,saidas=0,totalCustosP=0,totalFolha=0;
  for(var i=0;i<lancamentos.length;i++){
    if(lancamentos[i].tipo==="entrada") entradas+=lancamentos[i].valor;
    else saidas+=lancamentos[i].valor;
  }
  for(var i=0;i<custos.length;i++) totalCustosP+=custos[i].valor;
  for(var i=0;i<funcionarios.length;i++) totalFolha+=funcionarios[i].custoTotal;
  var outras=saidas-totalCustosP-totalFolha; if(outras<0) outras=0;
  var lucro=entradas-(totalCustosP+totalFolha+outras);
  var s1=document.getElementById("socio1").value||"Socio 1";
  var s2=document.getElementById("socio2").value||"Socio 2";
  var p1=parseFloat(document.getElementById("percSocio1").value)||50;
  var p2=100-p1;
  var cor=lucro>=0?"#1a73e8":"red";
  document.getElementById("resultadoProlabore").innerHTML=
    '<div class="card resultado">'
    +'<h3>Resultado</h3>'
    +'<p><strong>Faturamento:</strong> R$ '+entradas.toFixed(2)+'</p><hr/>'
    +'<p style="color:red"><strong>(-) Custos:</strong> R$ '+totalCustosP.toFixed(2)+'</p>'
    +'<p style="color:red"><strong>(-) Folha:</strong> R$ '+totalFolha.toFixed(2)+'</p>'
    +'<p style="color:red"><strong>(-) Outras Saidas:</strong> R$ '+outras.toFixed(2)+'</p><hr/>'
    +'<p style="fron-size:1.2rem;color:'+cor+'"><strong>Lucro Liquido: R$ '+lucro.toFixed(2)+'</strong> </p>'
    +'<hr/><h3>Pro-labore</h3>'
    +'<div style="background:#f0f7ff;border-radius:8px;padding:12px;margin-top:10px">'
    +'<p><strong>'+s1+' ('+p1+'%): </strong> <span style="color:#1a73e8;font- weight:bold;font-size:1.1rem">R$ '+(lucro*p1/100).toFixed(2)+'</span></p>'
    +'<p style="margin-top:10px"><strong>'+s2+' ('+p2+'%):</strong> <span style="color:#1a73e8;font-weight:bold;font-size:1.1rem">R$ '+(lucro*p2/100).toFixed(2)+'</span></p>'
    +'</div></div>';

}

function gerarPDF() {
  var o = window._orcAtual;
  if(!o){alert("Gere um orcamento primeiro!");return;}
  var numOrc   = document.getElementById("numOrc").value||"PC-001";
  var cliente  = document.getElementById("cliente").value||"";
  var endereco = document.getElementById("enderecoObra").value||"";
  var descServ = document.getElementById("descServico").value||"";
  var prazo    = document.getElementById("prazo").value||"__ dias uteis";
  var garantia = document.getElementById("garantia").value||"__ meses";
  var margem   = parseFloat(document.getElementById("margem").value)||25;
  var percEnt  = parseFloat(document.getElementById("percEntrada").value)||50;
  var base     = o.subMat+o.subMao+o.taxaAdm+o.extras;
  var total    = base*(1+margem/100);
  var entrada  = total*(percEnt/100);
  var hoje     = new Date().toLocaleDateString("pt-BR");
  var linhasMat="";
  for(var i=0;i<materiais.length;i++){
    var m=materiais[i];
    if(m.desc) linhasMat+='<tr><td>'+m.desc+'</td><td style="text-align:center">'+m.unid+'</td><td style="text-align:center">'+m.qtd+'</td><td style="text-align:right">R$ '+m.unit.toFixed(2)+'</td><td style="text-align:right">R$ '+(m.qtd*m.unit).toFixed(2)+'</td></tr>';
  }
  var linhasMao="";
  for(var i=0;i<maoDeObra.length;i++){
    var s=maoDeObra[i];
    if(s.desc) linhasMao+='<tr><td>'+s.desc+'</td><td style="text-align:center">'+s.unid+'</td><td style="text-align:center">'+s.qtd+'</td><td style="text-align:right">R$ '+s.unit.toFixed(2)+'</td><td style="text-align:right">R$ '+(s.qtd*s.unit).toFixed(2)+'</td></tr>';
  }
  var html='<!DOCTYPE html><html><head><meta charset="UTF-8"/><title>Proposta '+numOrc+'</title>'
  +'<style>*{box-sizing:border-box;margin:0;padding:0;font-family:Arial,sans-serif}body{padding:24px;color:#222;font-size:0.85rem}.topo{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #1a73e8;padding-bottom:12px;margin-bottom:16px}.empresa{font-size:1.3rem;font-weight:bold;color:#1a73e8}.subtitulo{font-size:0.8rem;color:#555}.titulo-proposta{text-align:center;font-size:1.1rem;font-weight:bold;background:#1a73e8;color:white;padding:8px;margin-bottom:16px}.secao{background:#1a73e8;color:white;padding:6px 10px;font-weight:bold;margin:14px 0 6px 0;font-size:0.85rem}.bloco{border:1px solid #ddd;padding:10px;margin-bottom:4px}.linha{display:flex;gap:20px;margin-bottom:4px}.campo label{font-size:0.75rem;color:#888}.campo p{font-weight:bold;border-bottom:1px solid #ddd;min-width:150px;padding-bottom:2px}table{width:100%;border-collapse:collapse;margin-bottom:4px}th{background:#1a73e8;color:white;padding:7px;text-align:left;font-size:0.8rem}td{padding:6px 7px;border-bottom:1px solid #eee;font-size:0.8rem}.subtotal td{background:#e8f0fe;font-weight:bold}.opcao1 td{background:#1a73e8;color:white;font-weight:bold;padding:8px}.opcao2 td{background:#e8f0fe;font-weight:bold;padding:8px}.cond{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}.cond div{border:1px solid #ddd;padding:8px}.cond label{font-size:0.75rem;color:#888;display:block}.cond p{font-weight:bold}.obs{border:1px solid #ddd;padding:10px;font-size:0.8rem;color:#555;margin-bottom:12px}.assinatura{display:flex;justify-content:space-between;margin-top:20px}.assinatura div{text-align:center;width:45%}.assinatura .linha-ass{border-top:1px solid #333;margin-bottom:6px}.rodape{text-align:center;font-size:0.75rem;color:#888;margin-top:16px;border-top:1px solid #eee;padding-top:8px}@media print{.btn-print{display:none}}</style></head><body>'
  +'<div class="topo"><div><div class="empresa">A.D.C. INSTALACOES</div><div class="subtitulo">Servicos Eletricos e Construcao Civil</div></div><div style="text-align:right"><div style="font-size:0.8rem;color:#555">Nr da Proposta: <strong>'+numOrc+'</strong></div><div style="font-size:0.8rem;color:#555">Data: <strong>'+hoje+'</strong></div></div></div>'
  +'<div class="titulo-proposta">PROPOSTA COMERCIAL — SERVICOS ELETRICOS</div>'
  +'<div class="secao">DADOS DO CLIENTE</div><div class="bloco"><div class="linha"><div class="campo"><label>Cliente/Empresa</label><p>'+cliente+'</p></div><div class="campo"><label>Endereco da Obra</label><p>'+endereco+'</p></div></div></div>'
  +'<div class="secao">DESCRICAO DO SERVICO</div><div class="bloco"><p style="font-size:0.85rem">'+(descServ||"—")+'</p></div>'
  +'<div class="secao">MATERIAIS</div><table><tr><th>Descricao</th><th style="text-align:center">Unid.</th><th style="text-align:center">Qtd.</th><th style="text-align:right">Unit. (R$)</th><th style="text-align:right">Total (R$)</th></tr>'+linhasMat+'<tr class="subtotal"><td colspan="4">SUBTOTAL — MATERIAIS</td><td style="text-align:right">R$ '+o.subMat.toFixed(2)+'</td></tr><tr class="subtotal"><td colspan="4">Taxa Adm. (10%)</td><td style="text-align:right">R$ '+o.taxaAdm.toFixed(2)+'</td></tr></table>'
  +'<div class="secao">MAO DE OBRA</div><table><tr><th>Descricao</th><th style="text-align:center">Unid.</th><th style="text-align:center">Qtd.</th><th style="text-align:right">Unit. (R$)</th><th style="text-align:right">Total (R$)</th></tr>'+linhasMao+'<tr class="subtotal"><td colspan="4">SUBTOTAL — MAO DE OBRA</td><td style="text-align:right">R$ '+o.subMao.toFixed(2)+'</td></tr></table>'
  +'<div class="secao">OPCOES DE CONTRATACAO</div><table><tr><th>Opcao</th><th>Incluso</th><th style="text-align:right">Valor (R$)</th></tr><tr class="opcao1"><td>OPCAO 1 — COM MATERIAIS</td><td>Materiais + Mao de obra</td><td style="text-align:right">R$ '+total.toFixed(2)+'</td></tr><tr class="opcao2"><td>OPCAO 2 — SO MAO DE OBRA</td><td>Cliente fornece material</td><td style="text-align:right">R$ '+o.subMao.toFixed(2)+'</td></tr></table>'
  +'<div class="secao">CONDICOES COMERCIAIS</div><div class="cond"><div><label>Pagamento</label><p>'+percEnt+'% entrada + restante na conclusao</p></div><div><label>Entrada</label><p>R$ '+entrada.toFixed(2)+'</p></div><div><label>Prazo</label><p>'+prazo+'</p></div><div><label>Garantia</label><p>'+garantia+'</p></div><div><label>Validade</label><p>15 dias</p></div><div><label>Normas</label><p>NR-10 | NR-12 | ABNT NBR 5410</p></div></div>'
  +'<div class="secao">OBSERVACOES</div><div class="obs">• Este orcamento nao inclui obras civis ou servicos nao descritos acima.<br/>• Eventuais alteracoes no escopo serao objeto de aditivo contratual.</div>'
  +'<div class="assinatura"><div><div class="linha-ass"></div><p>A.D.C. Instalacoes — Responsavel Tecnico</p></div><div><div class="linha-ass"></div><p>Cliente / Contratante</p><p style="margin-top:6px;font-size:0.8rem;color:#888">Data: ___/___/______</p></div></div>'
  +'<div class="rodape">A.D.C. Instalacoes | Proposta gerada em '+hoje+' | Valida por 15 dias</div>'
  +'<div style="text-align:center;margin-top:16px"><button class="btn-print" onclick="window.print()" style="padding:12px 30px;background:#1a73e8;color:white;border:none;border-radius:8px;font-size:1rem;cursor:pointer;margin-right:10px">Imprimir / Salvar PDF</button><button class="btn-print" onclick="window.close()" style="padding:12px 20px;background:#888;color:white;border:none;border-radius:8px;font-size:1rem;cursor:pointer">Fechar</button></div>'
  +'</body></html>';
  var win=window.open("","_blank");
  win.document.write(html);
  win.document.close();
}

var graficoObrasInstance = null;

function atualizarDashboard() {
  var faturamento = 0, totalCustosGeral = 0, totalRecebido = 0;
  obras.forEach(function(o){
    faturamento      += parseFloat(o.valorContrato||0);
    totalRecebido    += parseFloat(o.valorFinal||0);
    // calcula custos reais vinculados pelo nome da obra
    var custoObra = custos.filter(function(c){ return c.obra===o.nome; })
                          .reduce(function(s,c){ return s+c.valor; },0);
    totalCustosGeral += custoObra;
  });
  var lucro        = faturamento - totalCustosGeral;
  var obrasAtivas  = obras.filter(function(o){ return o.status==="andamento"; }).length;
  var obrasConcl   = obras.filter(function(o){ return o.status==="concluida"; }).length;
  var obrasAguard  = obras.filter(function(o){ return o.status==="aguardando"; }).length;

  var dadosCards = [
    {icon:"💰", label:"Faturamento Total",  valor:"R$ "+faturamento.toFixed(2),      cor:"#1a73e8"},
    {icon:"📦", label:"Custos Totais",       valor:"R$ "+totalCustosGeral.toFixed(2), cor:"#e53935"},
    {icon:"📈", label:"Lucro Liquido",        valor:"R$ "+lucro.toFixed(2),            cor:"#43a047"},
    {icon:"🏗️", label:"Obras Ativas",         valor:obrasAtivas+" obra(s)",            cor:"#fb8c00"}
  ];

  var htmlCards="";
  dadosCards.forEach(function(c){
    htmlCards+='<div style="background:white;border-radius:12px;padding:16px;box-shadow:0 2px 8px rgba(0,0,0,0.08);border-left:4px solid '+c.cor+'">'
      +'<div style="font-size:1.4rem">'+c.icon+'</div>'
      +'<div style="font-size:0.8rem;color:#888;margin:4px 0">'+c.label+'</div>'
      +'<div style="font-size:1.2rem;font-weight:bold;color:'+c.cor+'">'+c.valor+'</div>'
      +'</div>';
  });
  document.getElementById("cards-financeiros").innerHTML = htmlCards;

  // cards de status de obras
  document.getElementById("cards-obras").innerHTML =
    '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:16px">'
    +'<div style="background:#fff8e1;border-radius:10px;padding:12px;text-align:center"><div style="font-size:0.72rem;color:#888">Aguardando</div><div style="font-weight:bold;color:#fb8c00;font-size:1.3rem">'+obrasAguard+'</div></div>'
    +'<div style="background:#e8f0fe;border-radius:10px;padding:12px;text-align:center"><div style="font-size:0.72rem;color:#888">Em Andamento</div><div style="font-weight:bold;color:#1a73e8;font-size:1.3rem">'+obrasAtivas+'</div></div>'
    +'<div style="background:#e6f4ea;border-radius:10px;padding:12px;text-align:center"><div style="font-size:0.72rem;color:#888">Concluidas</div><div style="font-weight:bold;color:#43a047;font-size:1.3rem">'+obrasConcl+'</div></div>'
    +'</div>'
    + renderObrasResumoDash();

  // grafico
  var nomesObras   = obras.map(function(o){ return o.nome; });
  var valoresObras = obras.map(function(o){ return parseFloat(o.valorContrato||0); });
  var custosObras  = obras.map(function(o){
    return custos.filter(function(c){ return c.obra===o.nome; })
                 .reduce(function(s,c){ return s+c.valor; },0);
  });

  if(graficoObrasInstance) graficoObrasInstance.destroy();
  var ctx = document.getElementById("graficoObras").getContext("2d");
  graficoObrasInstance = new Chart(ctx,{
    type:"bar",
    data:{
      labels: nomesObras.length ? nomesObras : ["Nenhuma obra"],
      datasets:[
        {label:"Contrato (R$)", data:valoresObras, backgroundColor:"#1a73e8"},
        {label:"Custos (R$)",   data:custosObras,  backgroundColor:"#e53935"}
      ]
    },
    options:{responsive:true,plugins:{legend:{position:"top"}},scales:{y:{beginAtZero:true}}}
  });
}

function renderObrasResumoDash() {
  if(!obras.length) return '<p style="color:#aaa;text-align:center;padding:10px">Nenhuma obra cadastrada.</p>';
  var cores  = {aguardando:"#fb8c00", andamento:"#1a73e8", concluida:"#43a047", cancelada:"#e53935"};
  var labels = {aguardando:"⏳ Aguardando", andamento:"🔄 Em Andamento", concluida:"✅ Concluida", cancelada:"❌ Cancelada"};
  var html="";
  obras.forEach(function(o){
    var cor       = cores[o.status]||"#888";
    var label     = labels[o.status]||o.status;
    var custoObra = custos.filter(function(c){ return c.obra===o.nome; })
                          .reduce(function(s,c){ return s+c.valor; },0);
    var lucro     = (o.valorFinal>0?o.valorFinal:o.valorContrato) - custoObra;
    html+='<div style="background:white;border-radius:12px;padding:14px;box-shadow:0 2px 8px rgba(0,0,0,0.08);margin-bottom:10px;border-top:3px solid '+cor+'">'
      +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'
      +'<strong style="font-size:0.95rem">'+o.nome+'</strong>'
      +'<span style="background:'+cor+';color:white;border-radius:10px;padding:2px 10px;font-size:0.75rem">'+label+'</span>'
      +'</div>'
      +'<div style="font-size:0.8rem;color:#888;margin-bottom:8px">👤 '+o.cliente+' | 📋 '+o.orc+'</div>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;text-align:center">'
      +'<div style="background:#e8f0fe;border-radius:8px;padding:6px"><div style="font-size:0.68rem;color:#888">Contrato</div><div style="font-weight:bold;color:#1a73e8;font-size:0.82rem">R$ '+parseFloat(o.valorContrato||0).toFixed(2)+'</div></div>'
      +'<div style="background:#fce8e6;border-radius:8px;padding:6px"><div style="font-size:0.68rem;color:#888">Custos</div><div style="font-weight:bold;color:#e53935;font-size:0.82rem">R$ '+custoObra.toFixed(2)+'</div></div>'
      +'<div style="background:#e6f4ea;border-radius:8px;padding:6px"><div style="font-size:0.68rem;color:#888">Lucro</div><div style="font-weight:bold;color:#43a047;font-size:0.82rem">R$ '+lucro.toFixed(2)+'</div></div>'
      +'</div></div>';
  });
  return html;
}

function telaClientes() {
  return '<h2>Clientes</h2>'
  +'<div class="card">'
  +'<label>Nome / Empresa</label><input type="text" id="nomeCliente" placeholder="Ex: Joao Silva"/>'
  +'<label>CPF / CNPJ</label><input type="text" id="docCliente" placeholder="Ex: 000.000.000-00"/>'
  +'<label>Telefone</label><input type="text" id="telCliente" placeholder="Ex: (11) 99999-9999"/>'
  +'<label>Endereco</label><input type="text" id="endCliente" placeholder="Ex: Rua das Flores, 123"/>'
  +'<label>E-mail</label><input type="text" id="emailCliente" placeholder="Ex: joao@email.com"/>'
  +'<button onclick="adicionarCliente()">Cadastrar Cliente</button>'
  +'</div>'
  +'<div class="card" style="margin-bottom:8px"><input type="text" id="buscaCliente" placeholder="🔍 Buscar cliente..." oninput="renderClientes()" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:8px;font-size:0.95rem"/></div>'
  +'<div id="listaClientes"></div>';
}

function adicionarCliente() {
  var nome =document.getElementById("nomeCliente").value;
  var doc  =document.getElementById("docCliente").value;
  var tel  =document.getElementById("telCliente").value;
  var end  =document.getElementById("endCliente").value;
  var email=document.getElementById("emailCliente").value;
  if(!nome){alert("Informe o nome do cliente!");return;}
  clientes.push({nome:nome,doc:doc,tel:tel,end:end,email:email,orcamentos:[]});
  salvar("clientes",clientes); renderClientes();
  document.getElementById("nomeCliente").value="";
  document.getElementById("docCliente").value="";
  document.getElementById("telCliente").value="";
  document.getElementById("endCliente").value="";
  document.getElementById("emailCliente").value="";
}

function renderClientes() {
  var el=document.getElementById("listaClientes");
  if(!el) return;
  var busca=(document.getElementById("buscaCliente").value||"").toLowerCase();
  var lista=clientes.filter(function(c){ return c.nome.toLowerCase().includes(busca); });
  if(!lista.length){el.innerHTML='<p style="color:#888;padding:12px">Nenhum cliente encontrado.</p>';return;}
  var html="";
  lista.forEach(function(c,idx){
    var totalFat=0,totalCusto=0,totalLucro=0,linhasOrc="";
    if(c.orcamentos&&c.orcamentos.length){
      c.orcamentos.forEach(function(o){
        totalFat+=parseFloat(o.valorTotal||0);
        totalCusto+=parseFloat(o.custoObra||0);
        totalLucro+=parseFloat(o.lucro||0);
        var sCor=o.status==="aprovado"?"#43a047":o.status==="recusado"?"#e53935":"#fb8c00";
        var sLbl=o.status==="aprovado"?"Aprovado":o.status==="recusado"?"Recusado":"Pendente";
        linhasOrc+='<tr><td>'+o.numOrc+'</td><td>R$ '+parseFloat(o.valorTotal||0).toFixed(2)+'</td><td>R$ '+parseFloat(o.custoObra||0).toFixed(2)+'</td><td style="color:#43a047;font-weight:bold">R$ '+parseFloat(o.lucro||0).toFixed(2)+'</td><td><span style="background:'+sCor+';color:white;border-radius:12px;padding:2px 8px;font-size:0.75rem">'+sLbl+'</span> <span onclick="removerOrcamentoCliente('+idx+',\''+o.numOrc+'\')" style="color:red;cursor:pointer;font-size:0.75rem">✕</span></td></tr>';
      });
    }
    html+='<div style="background:white;border-radius:12px;padding:16px;box-shadow:0 2px 8px rgba(0,0,0,0.08);margin-bottom:12px;border-left:4px solid #1a73e8">'
      +'<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px"><div><strong style="font-size:1rem">'+c.nome+'</strong><br/><span style="font-size:0.8rem;color:#888">'+(c.doc||"")+'</span></div><span onclick="removerCliente('+idx+')" style="color:red;cursor:pointer">🗑️</span></div>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:0.82rem;color:#555;margin-bottom:10px"><div>📞 '+(c.tel||"—")+'</div><div>✉️ '+(c.email||"—")+'</div><div>📍 '+(c.end||"—")+'</div></div>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;text-align:center;margin-bottom:10px"><div style="background:#e8f0fe;border-radius:8px;padding:8px"><div style="font-size:0.7rem;color:#888">Faturado</div><div style="font-weight:bold;color:#1a73e8;font-size:0.9rem">R$ '+totalFat.toFixed(2)+'</div></div><div style="background:#fce8e6;border-radius:8px;padding:8px"><div style="font-size:0.7rem;color:#888">Custo</div><div style="font-weight:bold;color:#e53935;font-size:0.9rem">R$ '+totalCusto.toFixed(2)+'</div></div><div style="background:#e6f4ea;border-radius:8px;padding:8px"><div style="font-size:0.7rem;color:#888">Lucro</div><div style="font-weight:bold;color:#43a047;font-size:0.9rem">R$ '+totalLucro.toFixed(2)+'</div></div></div>'
      +(c.orcamentos&&c.orcamentos.length?'<table style="width:100%;border-collapse:collapse;font-size:0.8rem"><tr style="background:#f5f5f5"><th style="padding:6px;text-align:left">Orcamento</th><th>Valor</th><th>Custo</th><th>Lucro</th><th>Status</th></tr>'+linhasOrc+'</table>':'<p style="font-size:0.8rem;color:#aaa">Nenhum orcamento vinculado.</p>')
      +'<button onclick="abrirVincularOrcamento('+idx+')" style="margin-top:10px;background:#1a73e8;font-size:0.82rem;padding:6px 14px">+ Vincular Orcamento</button></div>';
  });
  el.innerHTML = html;
}

function abrirVincularOrcamento(idx) {
  var numOrc    =prompt("Numero do Orcamento (Ex: ORC-001):");
  if(!numOrc) return;
  var valorTotal=parseFloat(prompt("Valor total do orcamento (R$):")||0);
  var custoObra =parseFloat(prompt("Custo da obra (R$):")||0);
  var lucro     =valorTotal-custoObra;
  var status    =prompt("Status: aprovado / recusado / pendente")||"pendente";
  clientes[idx].orcamentos=clientes[idx].orcamentos||[];
  clientes[idx].orcamentos.push({numOrc:numOrc,valorTotal:valorTotal,custoObra:custoObra,lucro:lucro,status:status});
  salvar("clientes",clientes); renderClientes();
}

function removerOrcamentoCliente(idxCliente, numOrc) {
  clientes[idxCliente].orcamentos=clientes[idxCliente].orcamentos.filter(function(o){ return o.numOrc!==numOrc; });
  salvar("clientes",clientes); renderClientes();
}

function removerCliente(idx) {
  if(!confirm("Remover cliente "+clientes[idx].nome+"?")) return;
  clientes.splice(idx,1);
  salvar("clientes",clientes); renderClientes();
}

function telaTabelaMateriais() {
  return '<h2>Materiais</h2>'
  +'<div class="card">'
  +'<label>Descricao</label><input type="text" id="descTabMat" placeholder="Ex: Cabo 2.5mm"/>'
  +'<label>Unidade</label><select id="unidTabMat"><option>m</option><option>un</option><option>vb</option><option>kg</option><option>cx</option><option>rolo</option><option>pc</option></select>'
  +'<label>Preco Unitario (R$)</label><input type="number" id="precoTabMat" placeholder="0.00"/>'
  +'<label>Categoria</label><select id="catTabMat"><option>Cabos e Fios</option><option>Eletrodutos</option><option>Quadros e Paineis</option><option>Disjuntores</option><option>Tomadas e Interruptores</option><option>Iluminacao</option><option>Ferragens</option><option>EPI</option><option>Outros</option></select>'
  +'<button onclick="adicionarTabMat()">+ Adicionar Material</button>'
  +'</div>'
  +'<div class="card" style="margin-bottom:8px"><input type="text" id="buscaTabMat" placeholder="🔍 Buscar material..." oninput="renderTabelaMateriais()" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:8px;font-size:0.95rem"/></div>'
  +'<div id="listaTabelaMateriais"></div>';
}

function adicionarTabMat() {
  var desc =document.getElementById("descTabMat").value;
  var unid =document.getElementById("unidTabMat").value;
  var preco=parseFloat(document.getElementById("precoTabMat").value)||0;
  var cat  =document.getElementById("catTabMat").value;
  if(!desc||preco<=0){alert("Preencha descricao e preco!");return;}
  tabelaMateriais.push({desc:desc,unid:unid,preco:preco,cat:cat});
  salvar("tabelaMateriais",tabelaMateriais); renderTabelaMateriais();
  document.getElementById("descTabMat").value="";
  document.getElementById("precoTabMat").value="";
}

function renderTabelaMateriais() {
  var el=document.getElementById("listaTabelaMateriais");
  if(!el) return;
  var busca=(document.getElementById("buscaTabMat").value||"").toLowerCase();
  var lista=tabelaMateriais.filter(function(m){ return m.desc.toLowerCase().includes(busca); });
  if(!lista.length){el.innerHTML='<p style="color:#888;padding:12px">Nenhum material cadastrado.</p>';return;}
  var categorias={};
  lista.forEach(function(m){
    if(!categorias[m.cat]) categorias[m.cat]=[];
    categorias[m.cat].push({m:m,idx:tabelaMateriais.indexOf(m)});
  });
  var html="";
  Object.keys(categorias).forEach(function(cat){
        html+='<div style="background:white;border-radius:12px;padding:16px;box-shadow:0 2px 8px rgba(0,0,0,0.08);margin-bottom:12px"><div style="background:#1a73e8;color:white;border-radius:8px;padding:6px 12px;font-weight:bold;font-size:0.85rem;margin-bottom:10px">📦 '+cat+'</div>';
    categorias[cat].forEach(function(item){
      var m=item.m; var idx=item.idx;
      html+='<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f0f0f0"><div style="flex:1"><div style="font-weight:bold;font-size:0.9rem">'+m.desc+'</div><div style="font-size:0.78rem;color:#888">'+m.unid+' | R$ '+m.preco.toFixed(2)+'</div></div><div style="display:flex;gap:8px;align-items:center"><input type="number" value="'+m.preco+'" onchange="editarPrecoMat('+idx+',this.value)" style="width:70px;padding:4px;border:1px solid #ddd;border-radius:6px;font-size:0.85rem;text-align:right"/><span onclick="removerTabMat('+idx+')" style="color:red;cursor:pointer;font-size:1rem">🗑️</span></div></div>';
    });
    html+='</div>';
  });
  el.innerHTML = html;
}

function editarPrecoMat(idx, novoPreco) {
  tabelaMateriais[idx].preco=parseFloat(novoPreco)||0;
  salvar("tabelaMateriais",tabelaMateriais);
}

function removerTabMat(idx) {
  if(!confirm("Remover "+tabelaMateriais[idx].desc+"?")) return;
  tabelaMateriais.splice(idx,1);
  salvar("tabelaMateriais",tabelaMateriais); renderTabelaMateriais();
}

function telaRelatorio() {
  var hoje=new Date();
  var mesAtual=hoje.getFullYear()+"-"+(String(hoje.getMonth()+1).padStart(2,"0"));
  return '<h2>Relatorio Mensal</h2>'
  +'<div class="card"><label>Selecionar Mes</label><input type="month" id="mesSelecionado" value="'+mesAtual+'" onchange="renderRelatorio()"/></div>'
  +'<div id="conteudoRelatorio"></div>';
}

function renderRelatorio() {
  var el=document.getElementById("conteudoRelatorio");
  if(!el) return;
  var mes=document.getElementById("mesSelecionado").value;
  if(!mes) return;
  var custosMes=custos.filter(function(c){ return c.data&&c.data.startsWith(mes); });
  var totalCustoMes=custosMes.reduce(function(s,c){ return s+c.valor; },0);
  var obrasLista=window.obras||[];
  var obrasMes=obrasLista.filter(function(o){ return o.data&&o.data.startsWith(mes); });
  var totalFatMes=obrasMes.reduce(function(s,o){ return s+parseFloat(o.valorContrato||0); },0);
  var lucroMes=totalFatMes-totalCustoMes;
  var abertas   =obrasMes.filter(function(o){ return o.status==="andamento"; }).length;
  var concluidas=obrasMes.filter(function(o){ return o.status==="concluida"; }).length;
  var canceladas=obrasMes.filter(function(o){ return o.status==="cancelada"; }).length;
  var mesFormatado=new Date(mes+"-02").toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
  var html='<div style="background:#1a73e8;color:white;border-radius:12px;padding:12px 16px;margin-bottom:16px;text-align:center"><div style="font-size:0.85rem;opacity:0.85">Periodo</div><div style="font-size:1.1rem;font-weight:bold;text-transform:capitalize">'+mesFormatado+'</div></div>'
  +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px">'
  +'<div style="background:white;border-radius:12px;padding:14px;box-shadow:0 2px 8px rgba(0,0,0,0.08);border-left:4px solid #1a73e8"><div style="font-size:0.75rem;color:#888">Faturamento</div><div style="font-weight:bold;color:#1a73e8;font-size:1rem">R$ '+totalFatMes.toFixed(2)+'</div></div>'
  +'<div style="background:white;border-radius:12px;padding:14px;box-shadow:0 2px 8px rgba(0,0,0,0.08);border-left:4px solid #e53935"><div style="font-size:0.75rem;color:#888">Custos</div><div style="font-weight:bold;color:#e53935;font-size:1rem">R$ '+totalCustoMes.toFixed(2)+'</div></div>'
  +'<div style="background:white;border-radius:12px;padding:14px;box-shadow:0 2px 8px rgba(0,0,0,0.08);border-left:4px solid #43a047"><div style="font-size:0.75rem;color:#888">Lucro Liquido</div><div style="font-weight:bold;color:#43a047;font-size:1rem">R$ '+lucroMes.toFixed(2)+'</div></div>'
  +'<div style="background:white;border-radius:12px;padding:14px;box-shadow:0 2px 8px rgba(0,0,0,0.08);border-left:4px solid #fb8c00"><div style="font-size:0.75rem;color:#888">Obras no Mes</div><div style="font-weight:bold;color:#fb8c00;font-size:1rem">'+obrasMes.length+' obras</div></div>'
  +'</div>'
  +'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:16px">'
  +'<div style="background:#fff8e1;border-radius:10px;padding:10px;text-align:center"><div style="font-size:0.72rem;color:#888">Em Andamento</div><div style="font-weight:bold;color:#fb8c00;font-size:1.1rem">'+abertas+'</div></div>'
  +'<div style="background:#e6f4ea;border-radius:10px;padding:10px;text-align:center"><div style="font-size:0.72rem;color:#888">Concluidas</div><div style="font-weight:bold;color:#43a047;font-size:1.1rem">'+concluidas+'</div></div>'
  +'<div style="background:#fce8e6;border-radius:10px;padding:10px;text-align:center"><div style="font-size:0.72rem;color:#888">Canceladas</div><div style="font-weight:bold;color:#e53935;font-size:1.1rem">'+canceladas+'</div></div>'
  +'</div>';
  var grupos={};
  custosMes.forEach(function(c){ if(!grupos[c.tipo]) grupos[c.tipo]=[]; grupos[c.tipo].push(c); });
  var htmlCustos="";
  if(!custosMes.length){
    htmlCustos='<p style="color:#aaa;font-size:0.85rem">Nenhuma despesa neste mes.</p>';
  } else {
    Object.keys(grupos).forEach(function(tipo){
      var subtotal=grupos[tipo].reduce(function(s,c){ return s+c.valor; },0);
      htmlCustos+='<div style="margin-bottom:8px"><div style="background:#f5f5f5;padding:6px 10px;border-radius:6px;font-size:0.82rem;font-weight:bold;display:flex;justify-content:space-between"><span>'+tipo+'</span><span>R$ '+subtotal.toFixed(2)+'</span></div>';
      grupos[tipo].forEach(function(c){
        htmlCustos+='<div style="padding:4px 10px;font-size:0.8rem;color:#555;display:flex;justify-content:space-between"><span>'+c.desc+' ('+c.obra+')</span><span style="color:#e53935">R$ '+c.valor.toFixed(2)+'</span></div>';
      });
      htmlCustos+='</div>';
    });
  }
  html+='<div style="background:white;border-radius:12px;padding:16px;box-shadow:0 2px 8px rgba(0,0,0,0.08)"><div style="font-weight:bold;color:#1a73e8;margin-bottom:10px">📋 Despesas do Mes</div>'+htmlCustos+'</div>';
  el.innerHTML = html;
}

function telaDiario() {
  var hoje = new Date().toISOString().split("T")[0];
  var clientesOpts = '<option value="">Selecione o cliente...</option>';
  clientes.forEach(function(c){
    clientesOpts += '<option value="'+c.nome+'">'+c.nome+'</option>';
  });
  return '<h2>📓 Diario de Obra</h2>'
  +'<div class="card" style="background:#fff8e1;border-left:4px solid #fb8c00">'
  +'<p style="font-size:0.85rem;color:#fb8c00;font-weight:bold">📅 Registro do dia: '+new Date().toLocaleDateString("pt-BR")+'</p>'
  +'</div>'
  +'<div class="card">'
  +'<label>Cliente</label>'
  +'<select id="clienteDiario" onchange="preencherOrcsDiario()">'+clientesOpts+'</select>'
  +'<label>Orcamento</label>'
  +'<select id="orcDiario"><option value="">Selecione o cliente primeiro...</option></select>'
  +'<label>Anotacoes do Dia</label>'
  +'<textarea id="textoDiario" placeholder="O que foi feito hoje?" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:8px;font-size:0.95rem;min-height:120px;resize:vertical;font-family:inherit"></textarea>'
  +'<label style="margin-top:10px">Fotos do Dia</label>'
  +'<div style="display:flex;gap:10px;margin-bottom:10px">'
  +'<button onclick="document.getElementById(\'fotoCamera\').click()" style="flex:1;background:#1a73e8">📷 Camera</button>'
  +'<button onclick="document.getElementById(\'fotoGaleria\').click()" style="flex:1;background:#43a047">🖼️ Galeria</button>'
  +'</div>'
  +'<input type="file" id="fotoCamera" accept="image/*" capture="environment" multiple style="display:none" onchange="previewFotos(this)"/>'
  +'<input type="file" id="fotoGaleria" accept="image/*" multiple style="display:none" onchange="previewFotos(this)"/>'
  +'<div id="previewFotos" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px"></div>'
  +'</div>'
  +'<div style="display:flex;gap:10px">'
  +'<button onclick="salvarDiarioHoje()" style="flex:1;background:#1a73e8">💾 Salvar</button>'
  +'<button onclick="fecharExpediente()" style="flex:1;background:#e53935">✅ Fechar Expediente</button>'
  +'</div>'
  +'<div id="avisoFechamento" style="display:none;background:#e6f4ea;border-radius:10px;padding:12px;margin-top:10px;text-align:center;color:#43a047;font-weight:bold">✅ Expediente fechado! Registro salvo.</div>'
  +'<div id="diarioHojeVer" style="margin-top:16px"></div>';
}

var fotosDiarioBase64 = [];

function previewFotos(input) {
  var files = Array.from(input.files);
  files.forEach(function(file){
    var reader = new FileReader();
    reader.onload = function(e){
      fotosDiarioBase64.push(e.target.result);
      renderPreviewFotos();
    };
    reader.readAsDataURL(file);
  });
}

function renderPreviewFotos() {
  var el = document.getElementById("previewFotos");
  if(!el) return;
  var html="";
  fotosDiarioBase64.forEach(function(src,i){
    html+='<div style="position:relative;display:inline-block">'
      +'<img src="'+src+'" style="width:80px;height:80px;object-fit:cover;border-radius:8px;border:2px solid #1a73e8"/>'
      +'<span onclick="removerFotoPreview('+i+')" style="position:absolute;top:-6px;right:-6px;background:red;color:white;border-radius:50%;width:20px;height:20px;display:flex;align-items:center;justify-content:center;font-size:0.75rem;cursor:pointer">✕</span>'
      +'</div>';
  });
  el.innerHTML = html||'<p style="font-size:0.8rem;color:#aaa">Nenhuma foto.</p>';
}

function removerFotoPreview(idx) {
  fotosDiarioBase64.splice(idx,1);
  renderPreviewFotos();
}

function preencherOrcsDiario() {
  var nome = document.getElementById("clienteDiario").value;
  var el   = document.getElementById("orcDiario");
  var c    = clientes.find(function(x){ return x.nome===nome; });
  if(!c||!c.orcamentos||!c.orcamentos.length){
    el.innerHTML='<option value="">Nenhum orcamento vinculado</option>'; return;
  }
  var opts='<option value="">Selecione...</option>';
  c.orcamentos.forEach(function(o){
    opts+='<option value="'+o.numOrc+'">'+o.numOrc+'</option>';
  });
  el.innerHTML=opts;
}

function salvarDiarioHoje() {
  var cliente = document.getElementById("clienteDiario").value;
  var orc     = document.getElementById("orcDiario").value;
  var texto   = document.getElementById("textoDiario").value.trim();
  if(!cliente||!orc){alert("Selecione cliente e orcamento!");return;}
  if(!texto&&!fotosDiarioBase64.length){alert("Adicione anotacao ou foto!");return;}
  var hoje = new Date().toISOString().split("T")[0];
  var reg  = {cliente:cliente,orc:orc,data:hoje,texto:texto,fotos:fotosDiarioBase64.slice(),fechado:false};
  var idx  = diario.findIndex(function(d){ return d.data===hoje&&d.orc===orc; });
  if(idx>=0) diario[idx]=reg; else diario.push(reg);
  salvar("diario",diario);
  alert("Anotacao salva!");
  renderDiarioHoje();
}

function fecharExpediente() {
  var cliente = document.getElementById("clienteDiario").value;
  var orc     = document.getElementById("orcDiario").value;
  var texto   = document.getElementById("textoDiario").value.trim();
  if(!cliente||!orc){alert("Selecione cliente e orcamento!");return;}
  if(!confirm("Fechar expediente de hoje para "+orc+" - "+cliente+"?")) return;
  var hoje = new Date().toISOString().split("T")[0];
  var reg  = {cliente:cliente,orc:orc,data:hoje,texto:texto,fotos:fotosDiarioBase64.slice(),fechado:true};
  var idx  = diario.findIndex(function(d){ return d.data===hoje&&d.orc===orc; });
  if(idx>=0) diario[idx]=reg; else diario.push(reg);
  var idxR = registros.findIndex(function(r){ return r.orc===orc; });
  if(idxR<0){
    registros.push({cliente:cliente,orc:orc,dias:[reg]});
  } else {
    var dIdx=registros[idxR].dias.findIndex(function(d){ return d.data===hoje; });
    if(dIdx>=0) registros[idxR].dias[dIdx]=reg; else registros[idxR].dias.push(reg);
  }
  salvar("diario",diario);
  salvar("registros",registros);
  fotosDiarioBase64=[];
  document.getElementById("avisoFechamento").style.display="block";
  renderDiarioHoje();
}

function renderDiarioHoje() {
  var el = document.getElementById("diarioHojeVer");
  if(!el) return;
  var hoje = new Date().toISOString().split("T")[0];
  var lista = diario.filter(function(d){ return d.data===hoje; });
  if(!lista.length){el.innerHTML='<p style="color:#aaa;font-size:0.85rem;text-align:center">Nenhum registro hoje ainda.</p>';return;}
  var html='<h3 style="color:#1a73e8;margin-bottom:10px">📋 Registros de Hoje</h3>';
  lista.forEach(function(d){
    var cor=d.fechado?"#43a047":"#fb8c00";
    html+='<div style="background:white;border-radius:12px;padding:14px;box-shadow:0 2px 8px rgba(0,0,0,0.08);margin-bottom:10px;border-left:4px solid '+cor+'">'
      +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'
      +'<strong style="color:#1a73e8">'+d.orc+' | '+d.cliente+'</strong>'
      +'<span style="background:'+cor+';color:white;border-radius:10px;padding:2px 10px;font-size:0.75rem">'+(d.fechado?"✅ Fechado":"🔄 Aberto")+'</span>'
      +'</div>'
      +(d.texto?'<p style="font-size:0.85rem;color:#444;margin-bottom:8px">'+d.texto+'</p>':'')
      +(d.fotos&&d.fotos.length?'<div style="display:flex;flex-wrap:wrap;gap:6px">'+d.fotos.map(function(f){return '<img src="'+f+'" style="width:70px;height:70px;object-fit:cover;border-radius:8px"/>';}).join('')+'</div>':'')
      +'</div>';
  });
  el.innerHTML=html;
}

function fecharDiarioMeiaNoite() {
  var hoje = new Date().toISOString().split("T")[0];
  diario.forEach(function(d){
    if(d.data===hoje&&!d.fechado){
      d.fechado=true;
      var idxR=registros.findIndex(function(r){ return r.orc===d.orc; });
      if(idxR<0){ registros.push({cliente:d.cliente,orc:d.orc,dias:[d]}); }
      else {
        var dIdx=registros[idxR].dias.findIndex(function(x){ return x.data===hoje; });
        if(dIdx>=0) registros[idxR].dias[dIdx]=d; else registros[idxR].dias.push(d);
      }
    }
  });
  salvar("diario",diario);
  salvar("registros",registros);
}

setInterval(function(){
  var agora=new Date();
  if(agora.getHours()===0&&agora.getMinutes()===0){ fecharDiarioMeiaNoite(); }
},60000);

function telaRegistros() {
  return '<h2>📁 Registros de Obras</h2>'
  +'<div class="card" style="margin-bottom:8px">'
  +'<input type="text" id="buscaRegistro" placeholder="🔍 Buscar por obra ou cliente..." oninput="renderRegistros()" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:8px;font-size:0.95rem"/>'
  +'</div>'
  +'<div id="listaRegistros"></div>';
}

function renderRegistros() {
  var el=document.getElementById("listaRegistros");
  if(!el) return;
  var busca=(document.getElementById("buscaRegistro")?document.getElementById("buscaRegistro").value:"").toLowerCase();
  var lista=registros.filter(function(r){ return r.orc.toLowerCase().includes(busca)||r.cliente.toLowerCase().includes(busca); });
  if(!lista.length){el.innerHTML='<p style="color:#aaa;padding:12px">Nenhum registro encontrado.</p>';return;}
  var html="";
  lista.forEach(function(r){
    html+='<div style="background:white;border-radius:12px;padding:16px;box-shadow:0 2px 8px rgba(0,0,0,0.08);margin-bottom:14px;border-left:4px solid #1a73e8">'
      +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">'
      +'<div>'
      +'<div style="font-weight:bold;font-size:1rem;color:#1a73e8">📁 '+r.orc+'</div>'
      +'<div style="font-size:0.82rem;color:#888">👤 '+r.cliente+' | '+r.dias.length+' dia(s)</div>'
      +'</div>'
      +'<span style="background:#e8f0fe;color:#1a73e8;border-radius:10px;padding:4px 10px;font-size:0.78rem;font-weight:bold">'+r.dias.length+' dias</span>'
      +'</div>';
    var diasOrdenados=r.dias.slice().sort(function(a,b){ return b.data.localeCompare(a.data); });
    diasOrdenados.forEach(function(d){
      var dataFmt=d.data.split("-").reverse().join("/");
      var cor=d.fechado?"#43a047":"#fb8c00";
      html+='<div style="border-top:1px solid #f0f0f0;padding:10px 0">'
        +'<div style="display:flex;justify-content:space-between;margin-bottom:6px">'
        +'<span style="background:#e8f0fe;color:#1a73e8;border-radius:8px;padding:3px 10px;font-size:0.8rem;font-weight:bold">📅 '+dataFmt+'</span>'
        +'<span style="background:'+cor+';color:white;border-radius:8px;padding:2px 8px;font-size:0.75rem">'+(d.fechado?"✅ Fechado":"🔄 Aberto")+'</span>'
        +'</div>'
        +(d.texto?'<p style="font-size:0.85rem;color:#444;margin-bottom:8px;line-height:1.5">'+d.texto+'</p>':'<p style="font-size:0.8rem;color:#aaa">Sem anotacoes.</p>')
        +(d.fotos&&d.fotos.length
          ?'<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">'+d.fotos.map(function(f){ return '<img src="'+f+'" onclick="abrirFotoZoom(\''+f+'\')" style="width:70px;height:70px;object-fit:cover;border-radius:8px;cursor:pointer;border:2px solid #ddd"/>'; }).join('')+'</div>'
          :'')
        +'</div>';
    });
    html+='</div>';
  });
  el.innerHTML=html;
}

function abrirFotoZoom(src) {
  var overlay=document.createElement("div");
  overlay.style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.92);z-index:9999;display:flex;align-items:center;justify-content:center;flex-direction:column";
  overlay.innerHTML='<img src="'+src+'" style="max-width:95%;max-height:80vh;border-radius:10px"/>'
    +'<button onclick="this.parentElement.remove()" style="margin-top:16px;background:#e53935;padding:10px 30px;border-radius:20px;color:white;border:none;font-size:1rem;cursor:pointer">✕ Fechar</button>';
  document.body.appendChild(overlay);
}

function abrirAreaMenu(area) {
  document.getElementById("menuPrincipal").style.display = "none";
  document.getElementById("menuGestao").style.display    = "none";
  document.getElementById("menuFinanceiro").style.display= "none";
  if(area === "gestao")     document.getElementById("menuGestao").style.display     = "block";
  if(area === "financeiro") document.getElementById("menuFinanceiro").style.display = "block";
}

function voltarMenuPrincipal() {
  document.getElementById("menuGestao").style.display    = "none";
  document.getElementById("menuFinanceiro").style.display= "none";
  document.getElementById("menuPrincipal").style.display = "block";
  document.getElementById("conteudo").innerHTML = "";
  document.getElementById("aba-dashboard").style.display = "none";
  abrirModulo("dashboard");
}

function telaObras() {
  var hoje = new Date().toISOString().split("T")[0];
  var clientesOpts = '<option value="">Selecione o cliente...</option>';
  clientes.forEach(function(c){
    clientesOpts += '<option value="'+c.nome+'">'+c.nome+'</option>';
  });
  return '<h2>🏗️ Obras</h2>'
  +'<div class="card">'
  +'<label>Nome da Obra</label>'
  +'<input type="text" id="nomeObra" placeholder="Ex: Residencia Joao Silva"/>'
  +'<label>Cliente</label>'
  +'<select id="clienteObra" onchange="preencherOrcsObra()">'+clientesOpts+'</select>'
  +'<label>Orcamento Vinculado</label>'
  +'<select id="orcObra"><option value="">Selecione o cliente primeiro...</option></select>'
  +'<label>Valor do Contrato (R$)</label>'
  +'<input type="number" id="valorObra" placeholder="0.00"/>'
  +'<label>Data de Inicio</label>'
  +'<input type="date" id="inicioObra" value="'+hoje+'"/>'
  +'<label>Previsao de Termino</label>'
  +'<input type="date" id="terminoObra"/>'
  +'<label>Status</label>'
  +'<select id="statusObra">'
  +'<option value="aguardando">⏳ Aguardando</option>'
  +'<option value="andamento">🔄 Em Andamento</option>'
  +'<option value="concluida">✅ Concluida</option>'
  +'<option value="cancelada">❌ Cancelada</option>'
  +'</select>'
  +'<button onclick="adicionarObra()">+ Cadastrar Obra</button>'
  +'</div>'
  +'<div class="card" style="margin-bottom:8px">'
  +'<input type="text" id="buscaObra" placeholder="🔍 Buscar obra..." oninput="renderObras()" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:8px;font-size:0.95rem"/>'
  +'</div>'
  +'<div id="listaObras"></div>';
}

function preencherOrcsObra() {
  var nome = document.getElementById("clienteObra").value;
  var el   = document.getElementById("orcObra");
  var c    = clientes.find(function(x){ return x.nome===nome; });
  if(!c||!c.orcamentos||!c.orcamentos.length){
    el.innerHTML='<option value="">Nenhum orcamento vinculado</option>'; return;
  }
  var opts='<option value="">Selecione...</option>';
  c.orcamentos.forEach(function(o){
    opts+='<option value="'+o.numOrc+'">'+o.numOrc+'</option>';
  });
  el.innerHTML=opts;
}

function adicionarObra() {
  var nome    = document.getElementById("nomeObra").value.trim();
  var cliente = document.getElementById("clienteObra").value;
  var orc     = document.getElementById("orcObra").value;
  var valor   = parseFloat(document.getElementById("valorObra").value)||0;
  var inicio  = document.getElementById("inicioObra").value;
  var termino = document.getElementById("terminoObra").value;
  var status  = document.getElementById("statusObra").value;
  if(!nome||!cliente||!orc||valor<=0||!inicio){
    alert("Preencha todos os campos obrigatorios!"); return;
  }
  obras.push({
    id: Date.now(),
    nome:nome, cliente:cliente, orc:orc,
    valorContrato:valor, inicio:inicio,
    termino:termino, status:status,
    valorFinal:0, totalCustos:0
  });
  salvar("obras", obras);
  renderObras();
  document.getElementById("nomeObra").value="";
  document.getElementById("valorObra").value="";
  document.getElementById("terminoObra").value="";
}

function renderObras() {
  var el = document.getElementById("listaObras");
  if(!el) return;
  var busca=(document.getElementById("buscaObra").value||"").toLowerCase();
  var lista=obras.filter(function(o){ return o.nome.toLowerCase().includes(busca)||o.cliente.toLowerCase().includes(busca); });
  if(!lista.length){el.innerHTML='<p style="color:#888;padding:12px">Nenhuma obra cadastrada.</p>';return;}
  var cores  ={aguardando:"#fb8c00",andamento:"#1a73e8",concluida:"#43a047",cancelada:"#e53935"};
  var labels ={aguardando:"⏳ Aguardando",andamento:"🔄 Em Andamento",concluida:"✅ Concluida",cancelada:"❌ Cancelada"};
  var html="";
  lista.forEach(function(o, idx){
    var cor    = cores[o.status]||"#888";
    var label  = labels[o.status]||o.status;
    var custoObra = custos.filter(function(c){ return c.obra===o.nome; }).reduce(function(s,c){ return s+c.valor; },0);
    var lucro  = (o.valorFinal>0?o.valorFinal:o.valorContrato) - custoObra;
    var iniF   = o.inicio?o.inicio.split("-").reverse().join("/"):"—";
    var terF   = o.termino?o.termino.split("-").reverse().join("/"):"—";
    html+='<div style="background:white;border-radius:14px;padding:16px;box-shadow:0 2px 8px rgba(0,0,0,0.08);margin-bottom:14px;border-top:4px solid '+cor+'">'
      +'<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px">'
      +'<div>'
      +'<div style="font-weight:bold;font-size:1rem">'+o.nome+'</div>'
      +'<div style="font-size:0.8rem;color:#888">👤 '+o.cliente+' | 📋 '+o.orc+'</div>'
      +'</div>'
      +'<span style="background:'+cor+';color:white;border-radius:12px;padding:3px 10px;font-size:0.75rem;white-space:nowrap">'+label+'</span>'
      +'</div>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:0.8rem;color:#666;margin-bottom:10px">'
      +'<div>📅 Inicio: <strong>'+iniF+'</strong></div>'
      +'<div>🏁 Termino: <strong>'+terF+'</strong></div>'
      +'</div>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;text-align:center;margin-bottom:10px">'
      +'<div style="background:#e8f0fe;border-radius:8px;padding:8px">'
      +'<div style="font-size:0.7rem;color:#888">Contrato</div>'
      +'<div style="font-weight:bold;color:#1a73e8;font-size:0.85rem">R$ '+parseFloat(o.valorContrato).toFixed(2)+'</div>'
      +'</div>'
      +'<div style="background:#fce8e6;border-radius:8px;padding:8px">'
      +'<div style="font-size:0.7rem;color:#888">Custos</div>'
      +'<div style="font-weight:bold;color:#e53935;font-size:0.85rem">R$ '+custoObra.toFixed(2)+'</div>'
      +'</div>'
      +'<div style="background:#e6f4ea;border-radius:8px;padding:8px">'
      +'<div style="font-size:0.7rem;color:#888">Lucro</div>'
      +'<div style="font-weight:bold;color:#43a047;font-size:0.85rem">R$ '+lucro.toFixed(2)+'</div>'
      +'</div>'
      +'</div>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap">'
      +'<select onchange="atualizarStatusObra('+idx+',this.value)" style="flex:1;padding:8px;border:1px solid #ddd;border-radius:8px;font-size:0.85rem">'
      +'<option value="aguardando"'+(o.status==="aguardando"?" selected":"")+'>⏳ Aguardando</option>'
      +'<option value="andamento"'+(o.status==="andamento"?" selected":"")+'>🔄 Em Andamento</option>'
      +'<option value="concluida"'+(o.status==="concluida"?" selected":"")+'>✅ Concluida</option>'
      +'<option value="cancelada"'+(o.status==="cancelada"?" selected":"")+'>❌ Cancelada</option>'
      +'</select>'
      +'<span onclick="removerObra('+idx+')" style="background:#fce8e6;color:#e53935;border-radius:8px;padding:8px 12px;cursor:pointer;font-size:0.85rem">🗑️</span>'
      +'</div>'
      +(o.status==="concluida"?
        '<div style="margin-top:10px;background:#e6f4ea;border-radius:10px;padding:10px">'
        +'<label style="font-size:0.8rem;color:#43a047;font-weight:bold">💰 Valor Final Recebido (R$)</label>'
        +'<div style="display:flex;gap:8px;margin-top:6px">'
        +'<input type="number" id="valorFinal_'+idx+'" value="'+(o.valorFinal||"")+'" placeholder="0.00" style="flex:1;padding:8px;border:1px solid #43a047;border-radius:8px;font-size:0.9rem"/>'
        +'<button onclick="salvarValorFinal('+idx+')" style="background:#43a047;padding:8px 14px;font-size:0.85rem">Salvar</button>'
        +'</div></div>'
        :'')
      +'</div>';
  });
  el.innerHTML=html;
}

function atualizarStatusObra(idx, novoStatus) {
  obras[idx].status = novoStatus;
  salvar("obras", obras);
  renderObras();
  atualizarDashboard();
}

function salvarValorFinal(idx) {
  var val = parseFloat(document.getElementById("valorFinal_"+idx).value)||0;
  obras[idx].valorFinal = val;
  salvar("obras", obras);
  renderObras();
  atualizarDashboard();{
      var lembrete = document.getElementById("lembrete-agenda");
if(lembrete) lembrete.innerHTML = lembreteAgendaDashboard();
  }
  alert("Valor final salvo!");
}

function removerObra(idx) {
  if(!confirm("Remover a obra "+obras[idx].nome+"?")) return;
  obras.splice(idx,1);
  salvar("obras", obras);
  renderObras();
  atualizarDashboard();
}

var agendaMesAtual = new Date().getMonth();
var agendaAnoAtual = new Date().getFullYear();

function telaAgenda() {
  var hoje = new Date().toISOString().split("T")[0];
  var obrasOpts = '<option value="">Compromisso Geral</option>';
  obras.forEach(function(o){
    obrasOpts += '<option value="'+o.nome+'">🏗️ '+o.nome+'</option>';
  });
  return '<h2>📅 Agenda de Obras</h2>'
  +'<div id="calendarioContainer"></div>'
  +'<div id="eventosDia" style="margin-top:12px"></div>'
  +'<div class="card" style="margin-top:12px">'
  +'<h3 style="color:#1a73e8;margin-bottom:12px">➕ Nova Reuniao / Compromisso</h3>'
  +'<label>Data</label>'
  +'<input type="date" id="dataReuniao" value="'+hoje+'"/>'
  +'<label>Hora</label>'
  +'<input type="time" id="horaReuniao" value="08:00"/>'
  +'<label>Assunto</label>'
  +'<input type="text" id="assuntoReuniao" placeholder="Ex: Visita tecnica, Reuniao cliente..."/>'
  +'<label>Participantes</label>'
  +'<input type="text" id="participantesReuniao" placeholder="Ex: Joao, Maria, Pedro..."/>'
  +'<label>Vincular a Obra (opcional)</label>'
  +'<select id="obraReuniao">'+obrasOpts+'</select>'
  +'<button onclick="adicionarReuniao()">💾 Salvar Compromisso</button>'
  +'</div>';
}

function renderAgenda() {
  var container = document.getElementById("calendarioContainer");
  if(!container) return;
  var meses = ["Janeiro","Fevereiro","Marco","Abril","Maio","Junho",
               "Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  var primeiroDia = new Date(agendaAnoAtual, agendaMesAtual, 1).getDay();
  var diasNoMes   = new Date(agendaAnoAtual, agendaMesAtual+1, 0).getDate();
  var hoje        = new Date().toISOString().split("T")[0];
  var cores       = {aguardando:"#fb8c00",andamento:"#1a73e8",concluida:"#43a047",cancelada:"#e53935"};
  var diasComEvento = {};

  obras.forEach(function(o){
    if(o.inicio && o.termino){
      var d   = new Date(o.inicio);
      var fim = new Date(o.termino);
      while(d <= fim){
        var key = d.toISOString().split("T")[0];
        diasComEvento[key] = diasComEvento[key]||[];
        diasComEvento[key].push({tipo:"obra", status:o.status, nome:o.nome});
        d.setDate(d.getDate()+1);
      }
    }
  });

  reunioes.forEach(function(r){
    diasComEvento[r.data] = diasComEvento[r.data]||[];
    diasComEvento[r.data].push({tipo:"reuniao"});
  });

  var html = '<div class="card" style="padding:12px">'
    +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">'
    +'<button onclick="mudarMesAgenda(-1)" style="background:#e8f0fe;color:#1a73e8;padding:8px 16px;border-radius:20px;border:none;font-size:1rem;cursor:pointer">◀</button>'
    +'<strong style="font-size:1rem;color:#1a73e8">'+meses[agendaMesAtual]+' '+agendaAnoAtual+'</strong>'
    +'<button onclick="mudarMesAgenda(1)" style="background:#e8f0fe;color:#1a73e8;padding:8px 16px;border-radius:20px;border:none;font-size:1rem;cursor:pointer">▶</button>'
    +'</div>'
    +'<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;text-align:center;margin-bottom:6px">'
    +'<div style="font-size:0.7rem;color:#e53935;font-weight:bold">Dom</div>'
    +'<div style="font-size:0.7rem;color:#666;font-weight:bold">Seg</div>'
    +'<div style="font-size:0.7rem;color:#666;font-weight:bold">Ter</div>'
    +'<div style="font-size:0.7rem;color:#666;font-weight:bold">Qua</div>'
    +'<div style="font-size:0.7rem;color:#666;font-weight:bold">Qui</div>'
    +'<div style="font-size:0.7rem;color:#666;font-weight:bold">Sex</div>'
    +'<div style="font-size:0.7rem;color:#888;font-weight:bold">Sab</div>'
    +'</div>'
    +'<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;text-align:center">';

  for(var i=0; i<primeiroDia; i++) html += '<div></div>';

  for(var dia=1; dia<=diasNoMes; dia++){
    var dataStr = agendaAnoAtual+"-"
      +String(agendaMesAtual+1).padStart(2,"0")+"-"
      +String(dia).padStart(2,"0");
    var isHoje     = dataStr===hoje;
    var eventos    = diasComEvento[dataStr]||[];
    var temObra    = eventos.find(function(e){ return e.tipo==="obra"; });
    var temReuniao = eventos.find(function(e){ return e.tipo==="reuniao"; });
    var corFundo   = isHoje?"#1a73e8":(temObra?(cores[temObra.status]||"#888")+"33":"transparent");
    var corTexto   = isHoje?"white":"#333";
    var borda      = isHoje?"2px solid #1a73e8":(temObra?"1px solid "+(cores[temObra.status]||"#ddd"):"1px solid #f0f0f0");

    html += '<div onclick="verEventosDia(\''+dataStr+'\')" style="'
      +'background:'+corFundo+';color:'+corTexto+';border:'+borda+';'
      +'border-radius:8px;padding:6px 2px;cursor:pointer;min-height:36px">'
      +'<div style="font-size:0.82rem;font-weight:'+(isHoje?"bold":"normal")+'">'+dia+'</div>'
      +(temReuniao?'<div style="width:6px;height:6px;background:#fb8c00;border-radius:50%;margin:0 auto"></div>':'')
      +'</div>';
  }

  html += '</div></div>';
  container.innerHTML = html;
}

function mudarMesAgenda(dir) {
  agendaMesAtual += dir;
  if(agendaMesAtual>11){ agendaMesAtual=0; agendaAnoAtual++; }
  if(agendaMesAtual<0) { agendaMesAtual=11; agendaAnoAtual--; }
  renderAgenda();
}

function verEventosDia(data) {
  var el = document.getElementById("eventosDia");
  if(!el) return;
  var dataFmt = data.split("-").reverse().join("/");
  var cores   = {aguardando:"#fb8c00",andamento:"#1a73e8",concluida:"#43a047",cancelada:"#e53935"};
  var labels  = {aguardando:"⏳ Aguardando",andamento:"🔄 Em Andamento",concluida:"✅ Concluida",cancelada:"❌ Cancelada"};
  var obrasNoDia    = obras.filter(function(o){ return o.inicio<=data && o.termino>=data; });
  var reunioesNoDia = reunioes.filter(function(r){ return r.data===data; });
  if(!obrasNoDia.length&&!reunioesNoDia.length){
    el.innerHTML='<div class="card" style="text-align:center;color:#aaa">📅 '+dataFmt+' — Nenhum evento.</div>'; return;
  }
  var html='<div class="card"><h3 style="color:#1a73e8;margin-bottom:12px">📅 '+dataFmt+'</h3>';
  obrasNoDia.forEach(function(o){
    var cor  = cores[o.status]||"#888";
    var tipo = o.inicio===data?"🚀 Inicio":(o.termino===data?"🏁 Termino":"🔄 Em Execucao");
    html+='<div style="background:white;border-radius:10px;padding:12px;margin-bottom:8px;border-left:4px solid '+cor+'">'
      +'<div style="display:flex;justify-content:space-between">'
      +'<strong>🏗️ '+o.nome+'</strong>'
      +'<span style="background:'+cor+';color:white;border-radius:10px;padding:2px 8px;font-size:0.72rem">'+labels[o.status]+'</span>'
      +'</div>'
      +'<div style="font-size:0.8rem;color:#888;margin-top:4px">'+tipo+' | 👤 '+o.cliente+'</div>'
      +'</div>';
  });
  reunioesNoDia.forEach(function(r){
    html+='<div style="background:#fff8e1;border-radius:10px;padding:12px;margin-bottom:8px;border-left:4px solid #fb8c00">'
      +'<div style="display:flex;justify-content:space-between">'
      +'<strong>👥 '+r.assunto+'</strong>'
      +'<span style="background:#fb8c00;color:white;border-radius:10px;padding:2px 8px;font-size:0.72rem">⏰ '+r.hora+'</span>'
      +'</div>'
      +(r.participantes?'<div style="font-size:0.8rem;color:#888;margin-top:4px">👤 '+r.participantes+'</div>':'')
      +(r.obra?'<div style="font-size:0.8rem;color:#1a73e8;margin-top:2px">🏗️ '+r.obra+'</div>':'')
      +'<span onclick="removerReuniao(\''+r.id+'\')" style="color:red;font-size:0.78rem;cursor:pointer;margin-top:6px;display:inline-block">🗑️ Remover</span>'
      +'</div>';
  });
  html+='</div>';
  el.innerHTML=html;
}

function adicionarReuniao() {
  var data          = document.getElementById("dataReuniao").value;
  var hora          = document.getElementById("horaReuniao").value;
  var assunto       = document.getElementById("assuntoReuniao").value.trim();
  var participantes = document.getElementById("participantesReuniao").value.trim();
  var obra          = document.getElementById("obraReuniao").value;
  if(!data||!hora||!assunto){alert("Preencha data, hora e assunto!");return;}
  reunioes.push({id:Date.now(),data:data,hora:hora,assunto:assunto,participantes:participantes,obra:obra});
  salvar("reunioes",reunioes);
  renderAgenda();
  verEventosDia(data);
  document.getElementById("assuntoReuniao").value="";
  document.getElementById("participantesReuniao").value="";
  alert("Compromisso salvo!");
}

function removerReuniao(id) {
  id=parseInt(id);
  var r=reunioes.find(function(x){ return x.id===id; });
  if(!confirm("Remover este compromisso?")) return;
  reunioes=reunioes.filter(function(x){ return x.id!==id; });
  salvar("reunioes",reunioes);
  renderAgenda();
  if(r) verEventosDia(r.data);
}

function lembreteAgendaDashboard() {
  var hoje=new Date().toISOString().split("T")[0];
  var reunioesHoje=reunioes.filter(function(r){ return r.data===hoje; });
  var obrasHoje=obras.filter(function(o){ return o.inicio===hoje||o.termino===hoje; });
  if(!reunioesHoje.length&&!obrasHoje.length) return "";
  var html='<div style="background:#fff8e1;border-radius:12px;padding:14px;margin-bottom:14px;border-left:4px solid #fb8c00">'
    +'<div style="font-weight:bold;color:#fb8c00;margin-bottom:8px">📅 Agenda de Hoje</div>';
  obrasHoje.forEach(function(o){
    var tipo=o.inicio===hoje?"🚀 Inicio":"🏁 Termino";
    html+='<div style="font-size:0.85rem;color:#444;margin-bottom:4px">🏗️ '+tipo+': <strong>'+o.nome+'</strong></div>';
  });
  reunioesHoje.forEach(function(r){
    html+='<div style="font-size:0.85rem;color:#444;margin-bottom:4px">👥 '+r.hora+' — <strong>'+r.assunto+'</strong>'+(r.obra?' ('+r.obra+')':"")+'</div>';
  });
  return html+'</div>';
}

window.onload = function() {
  firebase.auth().signInAnonymously()
    .then(function() {
      criarUsuarioMasterSeNaoExistir();
      document.getElementById("telaLogin").style.display = "flex";
      document.getElementById("barraUsuario").style.display = "none";
    })
    .catch(function(e) {
      console.error("Erro ao conectar Firebase:", e);
    });
};

if("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}