/*
 * Mes rendez-vous santé — logique de l'application.
 *
 * Chaque écran correspond à une « adresse » après le # :
 *   #rdv            liste des rendez-vous (écran d'accueil)
 *   #nouveau        formulaire d'ajout
 *   #modifier-ID    formulaire de modification
 *   #calendrier     calendrier (étape 3)
 *   #contacts       contacts (étape 4)
 * Le bouton « retour » du téléphone fonctionne donc naturellement.
 */
(function () {
  'use strict';

  var ecran = document.getElementById('ecran');
  var titre = document.getElementById('titre');

  /* ---------- Petits outils ---------- */

  function echapper(texte) {
    return String(texte == null ? '' : texte)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function deuxChiffres(n) { return (n < 10 ? '0' : '') + n; }

  // Date du jour au format AAAA-MM-JJ, à l'heure locale du téléphone.
  function aujourdhui() {
    var d = new Date();
    return d.getFullYear() + '-' + deuxChiffres(d.getMonth() + 1) + '-' + deuxChiffres(d.getDate());
  }

  // Transforme « 2026-12-08 » en objet Date local (sans décalage horaire).
  function versDate(iso) {
    var p = iso.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function decaler(iso, jours) {
    var d = versDate(iso);
    d.setDate(d.getDate() + jours);
    return d.getFullYear() + '-' + deuxChiffres(d.getMonth() + 1) + '-' + deuxChiffres(d.getDate());
  }

  function ecartJours(isoA, isoB) {
    return Math.round((versDate(isoB) - versDate(isoA)) / 86400000);
  }

  var fmtJourComplet = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  var fmtJourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });
  var fmtMois = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

  function jourComplet(iso) { return fmtJourComplet.format(versDate(iso)); }
  function heureLisible(h) { return h ? h.replace(':', ' h ') : ''; }

  function quandRelatif(iso) {
    var n = ecartJours(aujourdhui(), iso);
    if (n === 0) return "Aujourd'hui";
    if (n === 1) return 'Demain';
    if (n === 2) return 'Après-demain';
    return 'Dans ' + n + ' jours';
  }

  function trierParDate(a, b) {
    return (a.date + (a.heure || '99:99')).localeCompare(b.date + (b.heure || '99:99'));
  }

  var dejaNavigue = false; // vrai dès qu'on a changé d'écran dans l'appli
  var minuteur;
  function message(texte) {
    var m = document.getElementById('message');
    m.textContent = texte;
    m.classList.add('visible');
    clearTimeout(minuteur);
    minuteur = setTimeout(function () { m.classList.remove('visible'); }, 2600);
  }

  var ICONE_RETOUR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var ICONE_PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

  function entete(texte, avecRetour) {
    titre.textContent = texte;
    var ancien = document.querySelector('.entete .retour');
    if (ancien) ancien.remove();
    if (avecRetour) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'retour';
      b.innerHTML = ICONE_RETOUR + 'Retour';
      b.addEventListener('click', retour);
      titre.parentNode.insertBefore(b, titre);
    }
  }

  function retour() {
    if (dejaNavigue) history.back();
    else location.hash = 'rdv';
  }

  function ongletActif(nom) {
    document.querySelectorAll('.barre a').forEach(function (a) {
      if (a.dataset.onglet === nom) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  /* ---------- Écran : liste des rendez-vous ---------- */

  function carteRdv(r, passe) {
    var d = versDate(r.date);
    return '<li><button type="button" class="carte' + (passe ? ' passe' : '') + '" data-id="' + echapper(r.id) + '">' +
      '<span class="date-bloc"><span class="j">' + echapper(fmtJourCourt.format(d).replace('.', '')) + '</span>' +
      '<span class="n">' + d.getDate() + '</span></span>' +
      '<span><span class="heure">' + echapper(heureLisible(r.heure) || 'Heure à préciser') + '</span>' +
      '<span class="qui" style="display:block">' + echapper(r.medecin) + '</span>' +
      (r.specialite ? '<span class="sp" style="display:block">' + echapper(r.specialite) + '</span>' : '') +
      '</span></button></li>';
  }

  function grouperParMois(liste, passe) {
    var html = '';
    var moisCourant = '';
    liste.forEach(function (r) {
      var m = r.date.slice(0, 7);
      if (m !== moisCourant) {
        if (moisCourant) html += '</ul>';
        moisCourant = m;
        html += '<h3 class="mois">' + echapper(fmtMois.format(versDate(r.date))) + '</h3><ul class="liste">';
      }
      html += carteRdv(r, passe);
    });
    if (moisCourant) html += '</ul>';
    return html;
  }

  function ecranListe() {
    entete('Mes rendez-vous', false);
    ongletActif('rdv');
    return DB.tout('rdv').then(function (tous) {
      var jour = aujourdhui();
      var avenir = tous.filter(function (r) { return r.date >= jour; }).sort(trierParDate);
      var passes = tous.filter(function (r) { return r.date < jour; }).sort(trierParDate).reverse();

      if (!tous.length) {
        ecran.innerHTML =
          '<div class="vide">' +
          '<svg viewBox="0 0 120 120" aria-hidden="true"><rect x="18" y="24" width="84" height="80" rx="12" fill="#e3ecf7"/>' +
          '<rect x="18" y="24" width="84" height="22" rx="12" fill="#1d4f91"/><rect x="18" y="36" width="84" height="10" fill="#1d4f91"/>' +
          '<rect x="36" y="14" width="8" height="20" rx="4" fill="#143a6c"/><rect x="76" y="14" width="8" height="20" rx="4" fill="#143a6c"/>' +
          '<path d="M60 60v30M45 75h30" stroke="#b8401e" stroke-width="9" stroke-linecap="round"/></svg>' +
          '<h2>Aucun rendez-vous pour l\'instant</h2>' +
          '<p>Ajoutez votre premier rendez-vous médical.</p>' +
          '<button type="button" class="btn large" id="ajouter">' + ICONE_PLUS + 'Ajouter un rendez-vous</button>' +
          '<button type="button" class="btn secondaire large" id="exemples">Essayer avec des exemples</button>' +
          '</div>';
        document.getElementById('ajouter').addEventListener('click', function () { location.hash = 'nouveau'; });
        document.getElementById('exemples').addEventListener('click', chargerExemples);
        return;
      }

      var html = '<button type="button" class="btn large" id="ajouter">' + ICONE_PLUS + 'Ajouter un rendez-vous</button>';

      if (avenir.length) {
        var p = avenir[0];
        html += '<h2 class="mois" style="text-transform:none">Prochain rendez-vous</h2>' +
          '<button type="button" class="prochain" data-id="' + echapper(p.id) + '">' +
          '<span class="etiquette">' + echapper(quandRelatif(p.date)) + '</span>' +
          '<div class="jour">' + echapper(jourComplet(p.date)) + '</div>' +
          '<div class="heure">' + echapper(heureLisible(p.heure) || 'Heure à préciser') + '</div>' +
          '<div class="qui">' + echapper(p.medecin) + (p.specialite ? ' · ' + echapper(p.specialite) : '') + '</div>' +
          (p.adresse ? '<div class="ou">' + echapper(p.adresse) + '</div>' : '') +
          '</button>';
        if (avenir.length > 1) {
          html += '<h2 class="mois" style="text-transform:none;margin-top:8px">Ensuite</h2>' + grouperParMois(avenir.slice(1), false);
        }
      } else {
        html += '<p class="bientot" style="padding:24px 0">Aucun rendez-vous à venir.</p>';
      }

      if (passes.length) {
        html += '<details class="passes"><summary>Rendez-vous passés (' + passes.length + ')</summary>' +
          grouperParMois(passes, true) + '</details>';
      }

      ecran.innerHTML = html;
      document.getElementById('ajouter').addEventListener('click', function () { location.hash = 'nouveau'; });
      ecran.querySelectorAll('[data-id]').forEach(function (b) {
        // Étape 2 : ouvrira la fiche. Pour l'instant : modification.
        b.addEventListener('click', function () { location.hash = 'modifier-' + b.dataset.id; });
      });
    });
  }

  /* ---------- Écran : formulaire d'ajout / modification ---------- */

  function ecranFormulaire(id) {
    entete(id ? 'Modifier' : 'Nouveau rendez-vous', true);
    ongletActif('rdv');
    var charge = id ? DB.lire('rdv', id) : Promise.resolve(null);
    return charge.then(function (r) {
      if (id && !r) { location.replace('#rdv'); return; }
      r = r || { date: '', heure: '', medecin: '', specialite: '', adresse: '', motif: '', documents: [], questions: '', compteRendu: '' };
      var docsTexte = (r.documents || []).map(function (d) { return d.texte; }).join('\n');

      ecran.innerHTML =
        '<form id="form" novalidate>' +
        '<div class="duo">' +
          '<div class="champ" id="c-date"><label for="date">Date</label>' +
          '<input type="date" id="date" name="date" required value="' + echapper(r.date) + '"></div>' +
          '<div class="champ"><label for="heure">Heure</label>' +
          '<input type="time" id="heure" name="heure" value="' + echapper(r.heure) + '"></div>' +
        '</div>' +
        '<div class="champ" id="c-medecin"><label for="medecin">Médecin ou professionnel</label>' +
          '<input type="text" id="medecin" name="medecin" required autocomplete="off" placeholder="Ex. : Dr Martin" value="' + echapper(r.medecin) + '"></div>' +
        '<div class="champ"><label for="specialite">Spécialité</label>' +
          '<input type="text" id="specialite" name="specialite" list="specialites" autocomplete="off" placeholder="Ex. : Cardiologue" value="' + echapper(r.specialite) + '">' +
          '<datalist id="specialites">' + ['Médecin généraliste', 'Cardiologue', 'Ophtalmologue', 'Dentiste', 'Dermatologue', 'Kinésithérapeute', 'Laboratoire d\'analyses', 'Radiologie', 'Rhumatologue', 'ORL', 'Pharmacie']
            .map(function (s) { return '<option value="' + echapper(s) + '">'; }).join('') + '</datalist></div>' +
        '<div class="champ"><label for="adresse">Adresse</label>' +
          '<textarea id="adresse" name="adresse" rows="2" style="min-height:80px" placeholder="Numéro, rue, ville">' + echapper(r.adresse) + '</textarea></div>' +
        '<div class="champ"><label for="motif">Motif</label>' +
          '<input type="text" id="motif" name="motif" autocomplete="off" placeholder="Ex. : contrôle annuel" value="' + echapper(r.motif) + '"></div>' +
        '<div class="champ"><label for="documents">Documents à apporter</label>' +
          '<span class="aide" id="aide-docs">Un document par ligne. Vous pourrez les cocher sur la fiche.</span>' +
          '<textarea id="documents" name="documents" aria-describedby="aide-docs" placeholder="Carte Vitale&#10;Ordonnance">' + echapper(docsTexte) + '</textarea></div>' +
        '<div class="champ"><label for="questions">Questions à poser</label>' +
          '<textarea id="questions" name="questions">' + echapper(r.questions) + '</textarea></div>' +
        '<div class="champ"><label for="compteRendu">Compte rendu</label>' +
          '<span class="aide" id="aide-cr">À remplir après le rendez-vous : ce qui a été dit, traitement…</span>' +
          '<textarea id="compteRendu" name="compteRendu" aria-describedby="aide-cr">' + echapper(r.compteRendu) + '</textarea></div>' +
        '<div class="actions">' +
          '<button type="submit" class="btn large">Enregistrer</button>' +
          '<button type="button" class="btn secondaire large" id="annuler">Annuler</button>' +
        '</div>' +
        '</form>';

      document.getElementById('annuler').addEventListener('click', retour);
      document.getElementById('form').addEventListener('submit', function (e) {
        e.preventDefault();
        enregistrerFormulaire(id, r);
      });
      if (!id) document.getElementById('date').focus();
    });
  }

  function signalerErreur(idChamp, texte) {
    var c = document.getElementById('c-' + idChamp);
    c.classList.add('invalide');
    var span = document.createElement('span');
    span.className = 'erreur';
    span.textContent = texte;
    c.appendChild(span);
  }

  function enregistrerFormulaire(id, ancien) {
    var f = document.getElementById('form');
    f.querySelectorAll('.erreur').forEach(function (e) { e.remove(); });
    f.querySelectorAll('.invalide').forEach(function (e) { e.classList.remove('invalide'); });

    var v = function (nom) { return f.elements[nom].value.trim(); };
    var ok = true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v('date'))) { signalerErreur('date', 'Indiquez la date.'); ok = false; }
    if (!v('medecin')) { signalerErreur('medecin', 'Indiquez le nom du médecin.'); ok = false; }
    if (!ok) { f.querySelector('.invalide input').focus(); return; }

    // On garde les cases déjà cochées pour les documents inchangés.
    var dejaFaits = {};
    (ancien.documents || []).forEach(function (d) { if (d.fait) dejaFaits[d.texte] = true; });
    var documents = v('documents').split('\n').map(function (l) { return l.trim(); }).filter(Boolean)
      .map(function (t) { return { texte: t, fait: !!dejaFaits[t] }; });

    var maintenant = new Date().toISOString();
    var rdv = {
      id: id || DB.nouvelId(),
      date: v('date'),
      heure: v('heure'),
      medecin: v('medecin'),
      specialite: v('specialite'),
      adresse: v('adresse'),
      motif: v('motif'),
      documents: documents,
      questions: v('questions'),
      compteRendu: v('compteRendu'),
      creeLe: ancien.creeLe || maintenant,
      modifieLe: maintenant
    };
    DB.enregistrer('rdv', rdv).then(function () {
      message(id ? 'Rendez-vous modifié' : 'Rendez-vous ajouté');
      location.hash = 'rdv';
    }).catch(function () {
      message("Désolé, l'enregistrement a échoué.");
    });
  }

  /* ---------- Exemples fictifs (pour essayer) ---------- */

  function chargerExemples() {
    var j = aujourdhui();
    var exemples = [
      { date: decaler(j, 3), heure: '10:30', medecin: 'Dr Sophie Lambert', specialite: 'Médecin généraliste', adresse: '12 rue des Tilleuls, 69003 Lyon', motif: 'Renouvellement d\'ordonnance', documents: ['Carte Vitale', 'Ordonnance en cours'], questions: 'Vaccin contre la grippe cette année ?' },
      { date: decaler(j, 12), heure: '14:15', medecin: 'Dr Karim Benali', specialite: 'Ophtalmologue', adresse: 'Clinique du Parc, 155 boulevard Stalingrad, 69006 Lyon', motif: 'Contrôle de la vue', documents: ['Carte Vitale', 'Lunettes actuelles', 'Carte de mutuelle'], questions: '' },
      { date: decaler(j, 26), heure: '09:00', medecin: 'Cabinet dentaire Morel', specialite: 'Dentiste', adresse: '4 place Bellecour, 69002 Lyon', motif: 'Détartrage', documents: ['Carte Vitale'], questions: '' },
      { date: decaler(j, 47), heure: '', medecin: 'Laboratoire Bioanalyse', specialite: 'Laboratoire d\'analyses', adresse: '30 avenue Jean Jaurès, 69007 Lyon', motif: 'Prise de sang à jeun', documents: ['Ordonnance du Dr Lambert'], questions: '' },
      { date: decaler(j, -18), heure: '11:00', medecin: 'Dr Anne Rousseau', specialite: 'Cardiologue', adresse: 'Hôpital Saint-Joseph, 20 quai Claude Bernard, 69007 Lyon', motif: 'Bilan annuel', documents: ['Électrocardiogramme 2025'], questions: 'Faut-il continuer le traitement ?', compteRendu: 'Tension correcte. Continuer le traitement. Revoir dans un an.' },
      { date: decaler(j, -64), heure: '16:45', medecin: 'Marc Dubois', specialite: 'Kinésithérapeute', adresse: '8 rue Paul Bert, 69003 Lyon', motif: 'Séance genou', documents: [], questions: '' }
    ];
    var maintenant = new Date().toISOString();
    Promise.all(exemples.map(function (e, i) {
      return DB.enregistrer('rdv', {
        id: 'exemple' + i + DB.nouvelId(), date: e.date, heure: e.heure, medecin: e.medecin, specialite: e.specialite,
        adresse: e.adresse, motif: e.motif,
        documents: e.documents.map(function (t) { return { texte: t, fait: false }; }),
        questions: e.questions, compteRendu: e.compteRendu || '', creeLe: maintenant, modifieLe: maintenant
      });
    })).then(function () {
      message('Exemples ajoutés');
      router();
    });
  }

  /* ---------- Écrans à venir ---------- */

  function ecranBientot(nom, texte) {
    entete(nom, false);
    ongletActif(nom.toLowerCase());
    ecran.innerHTML = '<div class="bientot"><h2>' + echapper(nom) + '</h2><p>' + echapper(texte) + '</p></div>';
    return Promise.resolve();
  }

  /* ---------- Aiguillage entre écrans ---------- */

  function router() {
    var h = location.hash.replace('#', '') || 'rdv';
    var rendu;
    if (h === 'nouveau') rendu = ecranFormulaire(null);
    else if (h.indexOf('modifier-') === 0) rendu = ecranFormulaire(h.slice(9));
    else if (h === 'calendrier') rendu = ecranBientot('Calendrier', 'Cet écran arrivera à l\'étape 3.');
    else if (h === 'contacts') rendu = ecranBientot('Contacts', 'Cet écran arrivera à l\'étape 4.');
    else rendu = ecranListe();
    window.scrollTo(0, 0);
    return rendu;
  }

  window.addEventListener('hashchange', function () {
    dejaNavigue = true;
    router();
  });

  DB.pret().then(function (persistant) {
    if (!persistant) document.getElementById('avertissement').hidden = false;
    // Demande au navigateur de ne pas effacer les données de lui-même.
    if (persistant && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    router();
  });
})();
