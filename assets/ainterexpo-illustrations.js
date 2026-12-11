// FLORE QG · Illustrations des options Ainterexpo (trait fin, une teinte par rayon). Une vraie photo les remplace toujours.
// window.FLORE_AX_ILLU(article) -> SVG ou '' (aucune illustration connue : le pictogramme du rayon s'affiche).
(function () {
  'use strict';
  var T = {
    table: '<rect class="f" x="18" y="26" width="84" height="7" rx="1.5"/><path d="M25 33v33M95 33v33M33 33l-6 20M87 33l6 20"/>',
    chaise: '<path class="f" d="M46 44c-3-14 1-27 14-27s17 13 14 27z"/><rect class="f" x="42" y="42" width="36" height="6" rx="3"/><path d="M48 48l-4 20M72 48l4 20M55 48l-2 17M65 48l2 17"/>',
    mange: '<ellipse class="f" cx="60" cy="18" rx="26" ry="5"/><path d="M60 23v40"/><ellipse cx="60" cy="66" rx="16" ry="3"/>',
    tabouret: '<ellipse class="f" cx="60" cy="20" rx="15" ry="4"/><path d="M50 23l-6 45M70 23l6 45M48 49h24"/>',
    comptoir: '<rect class="f" x="30" y="26" width="60" height="42" rx="2"/><rect x="25" y="19" width="70" height="7" rx="1.5"/><path d="M38 38h44"/>',
    table_ronde: '<ellipse class="f" cx="60" cy="24" rx="22" ry="4.5"/><path d="M50 28l-6 38M70 28l6 38M60 28v38"/>',
    chaise_bistrot: '<rect class="f" x="46" y="12" width="28" height="24" rx="3"/><path d="M46 20h28M46 27h28"/><rect class="f" x="44" y="40" width="32" height="5" rx="1.5"/><path d="M48 36v4M72 36v4M47 45l25 23M73 45L48 68"/>',
    etagere: '<rect class="f" x="36" y="10" width="48" height="58" rx="1.5"/><path d="M36 25h48M36 40h48M36 55h48"/><rect x="42" y="17" width="9" height="8"/><rect x="56" y="31" width="14" height="9"/><rect x="44" y="47" width="7" height="8"/><rect x="66" y="47" width="10" height="8"/>',
    cloison: '<rect class="f" x="20" y="14" width="26" height="54"/><rect class="f" x="47" y="14" width="26" height="54"/><rect class="f" x="74" y="14" width="26" height="54"/>',
    poteau: '<rect class="f" x="22" y="10" width="76" height="9"/><rect class="f" x="56" y="19" width="8" height="49"/>',
    paravent: '<path class="f" d="M24 66V20l24-6v48z"/><path class="f" d="M48 14l24 6v46l-24-4z"/><path class="f" d="M72 20l24-6v48l-24 4z"/>',
    enseigne: '<rect class="f" x="14" y="16" width="92" height="20" rx="2"/><path d="M30 26h18M54 26h12M72 26h18M22 36v32M98 36v32"/>',
    reserve: '<rect class="f" x="26" y="16" width="64" height="52"/><rect x="62" y="34" width="18" height="34"/><circle class="p" cx="76" cy="52" r="1.8"/><circle cx="42" cy="46" r="4.5"/><path d="M46.5 46H58M54 46v4"/>',
    moquette: '<path class="f" d="M30 30h58v28H30z"/><ellipse class="f" cx="88" cy="44" rx="8" ry="14"/><ellipse cx="88" cy="44" rx="3.5" ry="6.5"/><path d="M30 58l-10 10h58l10-10"/>',
    rampe: '<rect class="f" x="16" y="24" width="88" height="9" rx="2"/><path d="M28 40l-3 8M44 40l-1 8M60 40v8M76 40l1 8M92 40l3 8"/>',
    spot: '<path d="M28 14h64"/><path d="M60 14v6"/><rect class="f" x="51" y="20" width="18" height="22" rx="4" transform="rotate(-20 60 31)"/><path class="g" d="M54 44L36 70h40L69 42z"/>',
    bloc: '<rect class="f" x="32" y="10" width="56" height="48" rx="3"/><circle cx="47" cy="26" r="6"/><circle cx="73" cy="26" r="6"/><circle cx="47" cy="44" r="6"/><circle cx="73" cy="44" r="6"/><path d="M45 26h.1M49 26h.1M71 26h.1M75 26h.1M45 44h.1M49 44h.1M71 44h.1M75 44h.1"/>',
    coffret: '<rect class="f" x="40" y="8" width="40" height="50" rx="3"/><path class="p" d="M63 15l-10 18h8l-4 16 13-21h-8z"/>',
    prise: '<rect class="f" x="45" y="22" width="30" height="26" rx="5"/><path d="M53 22v-9M67 22v-9M60 48c0 14 20 10 20 22"/>',
    evier: '<path class="f" d="M26 42h68l-6 22H32z"/><path d="M22 42h76M60 42V22h14v7"/><path class="g" d="M74 33c-2 3-2 5 0 6 2-1 2-3 0-6z"/>',
    evier_chaud: '<path class="f" d="M14 44h60l-6 20H20z"/><path d="M10 44h68M44 44V26h12v6"/><rect class="f" x="86" y="10" width="20" height="36" rx="8"/><path d="M96 46v8H70"/>',
    bac: '<path class="f" d="M34 34h52l-6 30H40z"/><path d="M30 34h60"/>',
    bac_chaud: '<path class="f" d="M34 38h52l-6 28H40z"/><path d="M30 38h60M50 30c-4-4 4-8 0-13M60 30c-4-4 4-8 0-13M70 30c-4-4 4-8 0-13"/>',
    plonge: '<path d="M18 30h84M22 30v38M98 30v38"/><path class="f" d="M24 30h33l-3 20H27zM63 30h33l-3 20H66z"/><path d="M60 30V14h12v6"/>',
    vitrine: '<rect class="f" x="18" y="44" width="84" height="24" rx="2"/><path class="g" d="M18 44c0-20 18-26 84-26v26z"/><circle cx="38" cy="38" r="4"/><circle cx="52" cy="39" r="3.5"/><rect x="64" y="34" width="10" height="7" rx="2"/><path d="M90 52v10M85 57h10M86.5 53.5l7 7M93.5 53.5l-7 7"/>',
    armoire: '<rect class="f" x="38" y="6" width="44" height="64" rx="3"/><rect class="g" x="43" y="11" width="34" height="52" rx="1.5"/><path d="M43 26h34M43 41h34M72 30v14"/>',
    banque: '<rect class="f" x="16" y="28" width="88" height="40" rx="3"/><path d="M45 34v28M75 34v28M38 44v8M68 44v8M98 44v8"/><path d="M12 28h96"/>',
    chambre: '<rect class="f" x="32" y="8" width="56" height="62" rx="2"/><rect x="76" y="34" width="5" height="14" rx="1.5"/><path d="M56 26v24M44 38h24M47.5 29.5l17 17M64.5 29.5l-17 17"/>',
    gaz: '<rect class="g" x="36" y="14" width="48" height="54" rx="1.5"/><path d="M44 14v54M76 14v54"/><rect class="f" x="50" y="28" width="20" height="36" rx="8"/><rect x="56" y="21" width="8" height="7" rx="1"/>',
    gardien: '<circle class="f" cx="52" cy="24" r="8"/><path class="f" d="M36 66c0-18 32-18 32 0z"/><path d="M44 18h16"/><rect x="72" y="42" width="12" height="7" rx="1.5"/><path class="g" d="M84 42l16-6v20l-16-7z"/><path class="f" d="M98 8a9 9 0 1 0 7 15 7 7 0 1 1-7-15z"/>',
    chariot: '<path d="M36 8v54M36 58H16M36 50H16"/><rect class="f" x="44" y="34" width="40" height="22" rx="2"/><path d="M52 34V16h24v18"/><circle class="f" cx="54" cy="62" r="6"/><circle class="f" cx="76" cy="62" r="6"/>',
    nacelle: '<rect class="f" x="32" y="12" width="56" height="12" rx="1.5"/><path d="M38 12V6M82 12V6M38 6h44"/><path d="M42 54l36-14M78 54L42 40M42 40l36-14M78 40L42 26"/><rect class="f" x="30" y="54" width="60" height="8" rx="2"/><circle cx="40" cy="66" r="4"/><circle cx="80" cy="66" r="4"/>',
    nettoyage: '<path class="f" d="M28 44h30l-4 24H32z"/><path d="M30 44c2-10 24-10 26 0M86 8l-10 50"/><path class="f" d="M64 58h24l2 10H62z"/>',
    personne: '<circle class="f" cx="60" cy="24" r="9"/><path class="f" d="M42 68c0-20 36-20 36 0z"/>',
    hall: '<path class="f" d="M12 68V30l48-18 48 18v38z"/><path d="M12 30h96M48 68V48h24v20M24 40h12M84 40h12M24 50h12M84 50h12"/>',
    montage: '<path class="g" d="M12 68V30l48-18 48 18v38z"/><path d="M30 68V40h22v28M30 50h22M30 59h22M41 40v28"/><path d="M70 68l12-30 12 30M74 58h16"/>',
    wifi: '<path d="M30 36a42 42 0 0 1 60 0M39 45a29 29 0 0 1 42 0M48 54a16 16 0 0 1 24 0"/><circle class="p" cx="60" cy="63" r="4"/>',
    scene: '<rect class="f" x="14" y="40" width="92" height="12" rx="1"/><path d="M18 52v16M102 52v16M60 52v16M14 40l10-10h72l10 10"/><path d="M40 22v8M80 22v8M36 22h8M76 22h8"/>',
    praticable: '<path class="f" d="M22 44l20-12h56L78 44z"/><path class="f" d="M22 44h56v20H22z"/><path d="M78 44l20-12v20L78 64M30 64v4M70 64v4M92 56v4"/>',
    gradin: '<path class="f" d="M14 68h92V56H86V44H66V32H46V20H34v48"/><path d="M14 68V56h20M34 44h12M46 32h20M34 56h52"/>',
    poubelle: '<path class="f" d="M38 26h44l-5 42H43z"/><rect x="34" y="18" width="52" height="8" rx="2"/><path d="M52 36v24M60 36v24M68 36v24M54 18v-4h12v4"/><circle cx="46" cy="70" r="2.5"/><circle cx="74" cy="70" r="2.5"/>',
    benne: '<path class="f" d="M16 30h88l-10 32H26z"/><path d="M16 30l6-8h76l6 8M30 40h60M34 50h52"/><circle cx="34" cy="66" r="3"/><circle cx="86" cy="66" r="3"/>',
    canape: '<path class="f" d="M24 36h72v16H24z"/><path class="f" d="M14 40h12v22H14zM94 40h12v22H94z"/><path class="f" d="M26 52h68v10H26z"/><path d="M18 62v6M102 62v6M60 36v16"/>',
    bar: '<rect class="g" x="18" y="30" width="84" height="36" rx="2"/><rect class="f" x="14" y="22" width="92" height="8" rx="1.5"/><path d="M26 42h68M26 54h68" stroke-dasharray="3 4"/>',
    proscenium: '<rect class="f" x="30" y="30" width="60" height="12" rx="1"/><path class="f" d="M20 42h80l-6 14H26z"/><path d="M26 56v12M94 56v12M30 30V14M90 30V14M26 14h68"/>'
  };
  var CODES = {
    mob_table: 'table', mob_chaise: 'chaise', mob_mange_debout: 'mange', mob_tabouret: 'tabouret', mob_comptoir: 'comptoir',
    mob_table_fermob: 'table_ronde', mob_chaise_fermob: 'chaise_bistrot', mob_autre: 'etagere',
    struct_cloison: 'cloison', struct_poteau: 'poteau', struct_paravent_2: 'paravent', struct_paravent_25: 'paravent', struct_paravent_3: 'paravent',
    struct_paravent_4: 'paravent', struct_enseigne: 'enseigne', struct_reserve: 'reserve',
    sol_moquette: 'moquette', lum_rampe_led: 'rampe', lum_spot: 'spot',
    elec_bloc_4kva: 'bloc', elec_4kw: 'coffret', elec_8kw: 'coffret', elec_12kw: 'coffret', elec_15kw: 'coffret', elec_20kw: 'coffret', elec_foodtruck: 'prise',
    eau_evier_froid: 'evier', eau_evier_chaud: 'evier_chaud', eau_bac_froid: 'bac', eau_bac_chaud: 'bac_chaud', eau_plonge: 'plonge',
    froid_vitrine: 'vitrine', froid_armoire: 'armoire', froid_banque: 'banque', froid_partage: 'chambre',
    cuis_coffrage_gaz: 'gaz', serv_gardien: 'gardien', serv_chariot: 'chariot', serv_nacelle: 'nacelle', serv_nettoyage: 'nettoyage',
    esp_hall_a: 'hall', esp_hall_b: 'hall', esp_montage: 'montage', esp_wifi: 'wifi',
    scene_samia: 'scene', scene_carree: 'scene', scene_prat_samia: 'praticable', scene_prat_staco: 'praticable', scene_bloc_32a: 'coffret', scene_63a: 'coffret',
    scene_gradin_696: 'gradin', scene_gradin_1500: 'gradin', scene_regie_gradin: 'gradin', scene_proscenium: 'proscenium',
    pers_referent: 'personne', pers_permanence: 'personne', pers_majo_dimanche: 'personne', pers_remise_etat: 'nettoyage',
    pers_charge_secu: 'gardien', pers_ssiap: 'gardien', pers_vigipirate: 'gardien', serv_ordures: 'poubelle', serv_benne: 'benne',
    manu_nacelle_deportee: 'nacelle', manu_nacelle_chariot: 'nacelle', mob_canape: 'canape', mob_bar_lumineux: 'bar', mob_terrasse: 'table_ronde'
  };
  // Une option ajoutée par le site : on devine d'après son nom
  var MOTS = [[/hall|salle/, 'hall'], [/wifi|internet/, 'wifi'], [/gradin|tribune/, 'gradin'], [/praticable|pratos/, 'praticable'], [/proscénium|proscenium/, 'proscenium'],
    [/scène|scene|estrade/, 'scene'], [/benne/, 'benne'], [/poubelle|container|ordure|déchet|dechet/, 'poubelle'], [/canapé|canape/, 'canape'], [/bar/, 'bar'], [/chariot|élévateur|elevateur|transpalette/, 'chariot'], [/nacelle/, 'nacelle'], [/nettoy|ménage|menage/, 'nettoyage'],
    [/gardien|sécurité|securite|agent|ssiap|vigile/, 'gardien'], [/mange.?debout/, 'mange'], [/tabouret/, 'tabouret'], [/chaise|fauteuil/, 'chaise'],
    [/table/, 'table'], [/comptoir|banque d'accueil/, 'comptoir'], [/étagère|etagere|présentoir|presentoir/, 'etagere'], [/paravent/, 'paravent'],
    [/cloison/, 'cloison'], [/enseigne|bandeau/, 'enseigne'], [/réserve|reserve/, 'reserve'], [/moquette|sol/, 'moquette'], [/led|rampe/, 'rampe'],
    [/spot|éclairage|eclairage|lumière|lumiere/, 'spot'], [/vitrine/, 'vitrine'], [/armoire|frigo|réfrigér|refriger/, 'armoire'], [/chambre froide|congél|congel/, 'chambre'],
    [/évier|evier/, 'evier'], [/plonge/, 'plonge'], [/bac/, 'bac'], [/gaz/, 'gaz'], [/kw|kva|électri|electri|prise|branchement/, 'coffret'],
    [/personnel|hôte|hote|serveur/, 'personne']];
  var TEINTE = { electricite: '#E3B500', eau: '#2E8BC0', froid: '#5AB4D6', structure: '#8A8F98', sol_lumiere: '#E0A82E', mobilier: '#B08968',
    cuisson: '#E8590C', manutention: '#163657', personnel: '#163657', services: '#163657',
    espaces: '#5C7A3A', scene: '#7B4FA0' };
  function etiquette(a) {
    var m = /(\d+(?:[.,]\d+)?)\s*(kw|kva)\b/i.exec(a.libelle || '');
    if (m && a.categorie === 'electricite') return m[1].replace('.', ',') + ' ' + (m[2].toLowerCase() === 'kva' ? 'kVA' : 'kW');
    var p = /paravent\s+(\d+(?:[.,]\d+)?)\s*m/i.exec(a.libelle || '');
    return p ? p[1].replace('.', ',') + ' m' : '';
  }
  window.FLORE_AX_ILLU = function (a) {
    var cle = CODES[a.code];
    if (!cle) { var n = String(a.libelle || '').toLowerCase(); for (var i = 0; i < MOTS.length; i++) if (MOTS[i][0].test(n)) { cle = MOTS[i][1]; break; } }
    if (!cle || !T[cle]) return '';
    var e = etiquette(a);
    return '<svg class="ax-illu" viewBox="0 0 120 80" style="--ax-acc:' + (TEINTE[a.categorie] || '#163657') + '" aria-hidden="true">' + T[cle] +
      (e ? '<text x="112" y="76" text-anchor="end">' + e + '</text>' : '') + '</svg>';
  };
})();
