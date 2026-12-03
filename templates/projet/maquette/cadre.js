// Habillage de la maquette, fourni par appforge (ne pas modifier) :
// navigation entre écrans, cadre téléphone / ordinateur, remarques à recopier dans la conversation.
// Adresse : index.html#identifiant-ecran ; ajouter ?nu=1 pour l'écran seul (utilisé pour les captures).
(function () {
  'use strict';
  var app = document.getElementById('app');
  if (!app) return;
  var ecrans = Array.prototype.slice.call(app.querySelectorAll('[data-ecran]'));
  var params = new URLSearchParams(location.search);
  var nu = params.get('nu') === '1';
  var cle = 'appforge-maquette-' + location.pathname;
  var etat = { format: params.get('format') || app.getAttribute('data-format') || 'telephone', remarques: [], modeRemarques: false };
  try { etat.remarques = JSON.parse(localStorage.getItem(cle) || '[]'); } catch (e) { etat.remarques = []; }

  function creer(balise, attrs, texte) {
    var el = document.createElement(balise);
    for (var k in attrs || {}) el.setAttribute(k, attrs[k]);
    if (texte) el.textContent = texte;
    return el;
  }
  function titre(ecran) { return ecran.getAttribute('data-titre') || ecran.getAttribute('data-ecran'); }
  function courant() {
    var id = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    return ecrans.filter(function (e) { return e.getAttribute('data-ecran') === id; })[0] || ecrans[0];
  }

  // Structure : barre d'outils + scène (cadre contenant l'application + panneau des remarques).
  document.body.classList.add('af-habille');
  if (nu) document.body.classList.add('af-nu');
  var barre = creer('div', { id: 'af-barre', role: 'toolbar', 'aria-label': 'Outils de la maquette' });
  var scene = creer('div', { id: 'af-scene' });
  var cadre = creer('div', { id: 'af-cadre' });
  var panneau = creer('aside', { id: 'af-panneau', hidden: '' });
  app.parentNode.insertBefore(barre, app);
  app.parentNode.insertBefore(scene, app);
  scene.appendChild(cadre);
  scene.appendChild(panneau);
  cadre.appendChild(app);

  barre.appendChild(creer('strong', {}, 'Maquette'));
  var choix = creer('select', { 'aria-label': 'Écran affiché' });
  ecrans.forEach(function (e) { choix.appendChild(creer('option', { value: e.getAttribute('data-ecran') }, titre(e))); });
  barre.appendChild(choix);
  var bTel = creer('button', { type: 'button' }, 'Téléphone');
  var bOrdi = creer('button', { type: 'button' }, 'Ordinateur');
  var bRem = creer('button', { type: 'button', class: 'af-pousse' }, 'Faire une remarque');
  barre.appendChild(bTel);
  barre.appendChild(bOrdi);
  barre.appendChild(bRem);

  var dialogue = creer('dialog', { id: 'af-dialogue' });
  dialogue.innerHTML = '<form method="dialog"><strong id="af-cible"></strong><textarea aria-label="Ta remarque" placeholder="Qu\'est-ce qui ne va pas, ou que voudrais-tu à la place ?"></textarea><div class="af-actions"><button value="annuler">Annuler</button><button value="ok">Ajouter</button></div></form>';
  document.body.appendChild(dialogue);

  function afficher() {
    var actif = courant();
    ecrans.forEach(function (e) { if (e === actif) e.removeAttribute('hidden'); else e.setAttribute('hidden', ''); });
    if (actif) { choix.value = actif.getAttribute('data-ecran'); document.title = 'Maquette — ' + titre(actif); }
    cadre.className = etat.format === 'ordinateur' ? 'af-ordinateur' : 'af-telephone';
    bTel.setAttribute('aria-pressed', String(etat.format !== 'ordinateur'));
    bOrdi.setAttribute('aria-pressed', String(etat.format === 'ordinateur'));
    bRem.setAttribute('aria-pressed', String(etat.modeRemarques));
    bRem.textContent = etat.modeRemarques ? 'Terminer les remarques' : 'Faire une remarque' + (etat.remarques.length ? ' (' + etat.remarques.length + ')' : '');
    document.body.classList.toggle('af-remarques', etat.modeRemarques);
    if (!nu) cadre.scrollTop = 0;
    afficherPanneau();
  }
  function texteRemarques() {
    if (!etat.remarques.length) return '';
    return 'Mes remarques sur la maquette :\n' + etat.remarques.map(function (r, i) {
      return (i + 1) + '. Écran « ' + r.ecran + ' », sur « ' + r.cible + ' » : ' + r.texte;
    }).join('\n');
  }
  function afficherPanneau() {
    var visible = etat.modeRemarques || etat.remarques.length > 0;
    if (!visible) { panneau.setAttribute('hidden', ''); return; }
    panneau.removeAttribute('hidden');
    panneau.innerHTML = '';
    panneau.appendChild(creer('h2', {}, 'Tes remarques'));
    if (!etat.remarques.length) { panneau.appendChild(creer('p', {}, 'Clique sur un élément de l\'écran pour dire ce qui ne va pas.')); return; }
    var liste = creer('ol');
    etat.remarques.forEach(function (r, i) {
      var li = creer('li', {}, '« ' + r.cible + ' » (' + r.ecran + ') : ' + r.texte);
      var suppr = creer('button', { type: 'button' }, 'retirer');
      suppr.addEventListener('click', function () { etat.remarques.splice(i, 1); sauver(); afficher(); });
      li.appendChild(suppr);
      liste.appendChild(li);
    });
    panneau.appendChild(liste);
    panneau.appendChild(creer('p', {}, 'Quand tu as fini, copie tes remarques et colle-les dans la conversation avec Claude.'));
    var copier = creer('button', { type: 'button', class: 'af-copier' }, 'Copier mes remarques');
    copier.addEventListener('click', function () {
      var t = texteRemarques();
      var fini = function () { copier.textContent = 'Copié ! Colle-les dans la conversation.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(fini, function () { window.prompt('Copie ce texte :', t); });
      else window.prompt('Copie ce texte :', t);
    });
    panneau.appendChild(copier);
  }
  function sauver() { try { localStorage.setItem(cle, JSON.stringify(etat.remarques)); } catch (e) { /* stockage indisponible : les remarques restent en mémoire */ } }
  function decrire(el) {
    var t = (el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!t) t = el.tagName.toLowerCase();
    return t.length > 40 ? t.slice(0, 40) + '…' : t;
  }

  window.addEventListener('hashchange', afficher);
  choix.addEventListener('change', function () { location.hash = choix.value; });
  bTel.addEventListener('click', function () { etat.format = 'telephone'; afficher(); });
  bOrdi.addEventListener('click', function () { etat.format = 'ordinateur'; afficher(); });
  bRem.addEventListener('click', function () { etat.modeRemarques = !etat.modeRemarques; afficher(); });
  // En mode remarques, un clic ouvre la saisie au lieu d'agir ; sinon data-aller change d'écran.
  cadre.addEventListener('click', function (ev) {
    if (etat.modeRemarques) {
      ev.preventDefault();
      ev.stopPropagation();
      var cible = ev.target;
      var ecran = courant();
      dialogue.querySelector('#af-cible').textContent = 'Remarque sur « ' + decrire(cible) + ' »';
      var zone = dialogue.querySelector('textarea');
      zone.value = '';
      dialogue.onclose = function () {
        if (dialogue.returnValue === 'ok' && zone.value.trim()) {
          etat.remarques.push({ ecran: titre(ecran), cible: decrire(cible), texte: zone.value.trim() });
          sauver();
          afficher();
        }
      };
      dialogue.showModal();
      zone.focus();
      return;
    }
    var lien = ev.target.closest('[data-aller]');
    if (lien) { ev.preventDefault(); location.hash = lien.getAttribute('data-aller'); }
  }, true);

  window.appforgeMaquette = { ecrans: ecrans.map(function (e) { return { id: e.getAttribute('data-ecran'), titre: titre(e) }; }), remarques: texteRemarques };
  afficher();
})();
