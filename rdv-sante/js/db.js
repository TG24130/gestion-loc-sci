/*
 * Stockage des données sur le téléphone (IndexedDB).
 * Rien n'est envoyé sur Internet.
 *
 * Deux « tiroirs » (object stores) :
 *   - rdv      : les rendez-vous
 *   - contacts : les médecins et professionnels (étape 4)
 *
 * Si le navigateur refuse IndexedDB (navigation privée, aperçu...),
 * on garde les données en mémoire et on affiche un avertissement.
 */
(function () {
  'use strict';

  var NOM_BASE = 'mes-rdv-sante';
  var VERSION = 1;
  var TIROIRS = ['rdv', 'contacts'];

  var memoire = { rdv: {}, contacts: {} };
  var basePromesse = null;
  var enMemoire = false;

  function ouvrir() {
    if (basePromesse) return basePromesse;
    basePromesse = new Promise(function (resolve, reject) {
      var req;
      try {
        req = indexedDB.open(NOM_BASE, VERSION);
      } catch (e) {
        reject(e);
        return;
      }
      req.onupgradeneeded = function () {
        var base = req.result;
        TIROIRS.forEach(function (nom) {
          if (!base.objectStoreNames.contains(nom)) base.createObjectStore(nom, { keyPath: 'id' });
        });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
      req.onblocked = function () { reject(new Error('Base bloquée')); };
    }).catch(function () {
      enMemoire = true;
      return null;
    });
    return basePromesse;
  }

  function operation(tiroir, mode, action) {
    return ouvrir().then(function (base) {
      if (!base) return action(null);
      return new Promise(function (resolve, reject) {
        var tx = base.transaction(tiroir, mode);
        var magasin = tx.objectStore(tiroir);
        var resultat;
        var req = action(magasin);
        if (req) req.onsuccess = function () { resultat = req.result; };
        tx.oncomplete = function () { resolve(resultat); };
        tx.onerror = function () { reject(tx.error); };
        tx.onabort = function () { reject(tx.error); };
      });
    });
  }

  function copie(objet) { return JSON.parse(JSON.stringify(objet)); }

  var DB = {
    pret: function () { return ouvrir().then(function () { return !enMemoire; }); },

    tout: function (tiroir) {
      return operation(tiroir, 'readonly', function (m) {
        if (!m) return null;
        return m.getAll();
      }).then(function (liste) {
        if (enMemoire) return Object.keys(memoire[tiroir]).map(function (k) { return copie(memoire[tiroir][k]); });
        return liste || [];
      });
    },

    lire: function (tiroir, id) {
      return operation(tiroir, 'readonly', function (m) {
        if (!m) return null;
        return m.get(id);
      }).then(function (objet) {
        if (enMemoire) return memoire[tiroir][id] ? copie(memoire[tiroir][id]) : undefined;
        return objet;
      });
    },

    enregistrer: function (tiroir, objet) {
      return operation(tiroir, 'readwrite', function (m) {
        if (!m) { memoire[tiroir][objet.id] = copie(objet); return null; }
        return m.put(objet);
      }).then(function () { return objet; });
    },

    supprimer: function (tiroir, id) {
      return operation(tiroir, 'readwrite', function (m) {
        if (!m) { delete memoire[tiroir][id]; return null; }
        return m.delete(id);
      });
    },

    nouvelId: function () {
      return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }
  };

  window.DB = DB;
})();
