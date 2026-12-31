// Synchro « Ma Journée » : envoie les totaux du mois en cours vers la base
// Supabase de My To do (table gls_resume), une ligne par entité.
//
// Aucun nom de locataire ni détail de quittance n'est envoyé : uniquement les
// totaux listés dans CHAMPS. Rien ici ne doit pouvoir bloquer l'application :
// toute erreur est absorbée et résumée dans etat().
window.QfMaJournee = (function () {
  // Adresse et clé PUBLIQUE : la protection vient des règles d'accès (RLS).
  const URL_PROJET = 'https://gokkuhdidebtocaaavla.supabase.co';
  const CLE_PUBLIQUE = 'sb_publishable_MssOpVSFmQqLoiW7t4vpTA_DW0WISKe';
  // tg24130.github.io héberge plusieurs applications qui partagent le même
  // localStorage : la session a donc un nom propre à celle-ci.
  const CLE_SESSION = 'gls_ma_journee_session';
  const CHAMPS = ['entite', 'releve', 'biens', 'locataires_actifs', 'loyers_encaisses_mois',
    'documents_emis_mois', 'loyers_regles', 'loyers_attendus'];

  let client = null;
  let connecte = false;
  let email = '';
  let message = '';
  let dernierEnvoi = '';   // dernier contenu accepté par la base
  let enCours = false;
  let enAttente = null;    // lignes arrivées pendant un envoi : seules les dernières comptent
  let surChangement = () => {};

  function sb() {
    if (!client && window.supabase) {
      client = window.supabase.createClient(URL_PROJET, CLE_PUBLIQUE, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: CLE_SESSION },
      });
    }
    return client;
  }

  function etat() { return { connecte, email, message, test: enTest() }; }
  function publier(msg) { message = msg; surChangement(etat()); }

  // Sur l'environnement de test, les chiffres sont fictifs : ils ne doivent
  // jamais remplacer les vrais. Tant que firebaseInit.js n'a pas dit le
  // contraire, on se considère en test.
  function enTest() { return window.QF_TEST_ENV !== false; }

  async function lireSession() {
    const c = sb();
    if (!c) throw new Error('module Supabase non chargé');
    const { data, error } = await c.auth.getSession();
    if (error) throw error;
    connecte = !!data.session;
    email = connecte ? (data.session.user.email || '') : '';
    return connecte;
  }

  async function demarrer(fn) {
    surChangement = fn;
    try { await lireSession(); publier(''); } catch (e) { publier('Synchro Ma Journée indisponible.'); }
  }

  async function connecter(adresse, motDePasse) {
    const c = sb();
    if (!c) throw new Error('module Supabase non chargé');
    const { error } = await c.auth.signInWithPassword({ email: adresse, password: motDePasse });
    if (error) throw error;
    dernierEnvoi = '';
    await lireSession();
    publier('');
  }

  async function deconnecter() {
    dernierEnvoi = '';
    enAttente = null;
    // « local » : ne ferme pas la session de My To do sur les autres appareils.
    try { if (sb()) await sb().auth.signOut({ scope: 'local' }); } catch (e) { /* session locale effacée ci-dessous */ }
    try { localStorage.removeItem(CLE_SESSION); } catch (e) { /* sans effet */ }
    connecte = false;
    email = '';
    publier('');
  }

  // Ne lève jamais d'erreur.
  async function envoyer(lignes) {
    if (enCours) { enAttente = lignes; return; }
    enCours = true;
    try {
      if (!(await lireSession())) { publier(''); return; }
      const propres = lignes.map((l) => {
        const o = {};
        CHAMPS.forEach((k) => { o[k] = l[k]; });
        return o;
      });
      const empreinte = JSON.stringify(propres);
      if (empreinte === dernierEnvoi) return;
      if (enTest()) {
        console.info('[Ma Journée] environnement de test, rien n\'est envoyé :', propres);
        dernierEnvoi = empreinte;
        publier('Environnement de test : aucun envoi.');
        return;
      }
      const maintenant = new Date().toISOString();
      const { error } = await sb().from('gls_resume')
        .upsert(propres.map((l) => Object.assign({ maj_le: maintenant }, l)), { onConflict: 'entite' });
      if (error) throw error;
      dernierEnvoi = empreinte;
      publier('Dernier envoi : ' + new Date().toLocaleString('fr-FR') + '.');
    } catch (e) {
      console.warn('[Ma Journée] envoi impossible', e);
      publier('Dernier envoi en échec, nouvel essai à la prochaine mise à jour.');
    } finally {
      enCours = false;
      if (enAttente) {
        const suite = enAttente;
        enAttente = null;
        envoyer(suite);
      }
    }
  }

  return { demarrer, connecter, deconnecter, envoyer, etat };
})();
