import {createGrimoireBattle} from './grimoire-battle.js?v=g21';
import {createGrimoireJournal} from './grimoire-journal.js?v=g2';
import {createGrimoireUI} from './grimoire-ui.js?v=g21';
import {createGrimoireArt} from './grimoire-art.js?v=g2';
import {createGlassRuleArt} from './glass-rule-art.js?v=g1';
import {loadGlassGardenArt} from './garden-glass-art.js?v=g1';
import {loadout, result as showGardenResult} from './glass-mode.js?v=g2';
import {GLASS_RULE_CARDS} from './glass-rules.js?v=g1';
import {SPELLS} from './spells.js?v=w057a';

function createArt(options) {
  const hits = createGlassRuleArt(options);
  const pages = createGrimoireArt(options);
  return {
    update(s,events) { hits.update(s,events); pages.update(s); },
    reset() { hits.reset(); pages.reset(); },
    dispose() { hits.dispose(); pages.dispose(); },
    snapshot() { return {...hits.snapshot(), bookPages:pages.snapshot()}; }
  };
}

function pickupNotice(events,s) {
  // A pickup can coincide with an elite's defeat. Announce the page the player
  // actually owns before pointing them to the next one on the ground.
  const found = events.find(e=>e.type==='bookRuleCollected');
  const spell = events.find(e=>e.type==='bookSpellCollected');
  if(found) {
    const title = GLASS_RULE_CARDS[found.ruleId].title;
    return '技法「'+title+'」已入书'+(s.grimoire.equippedRule===found.ruleId?'，已装上法杖。':'，可打开魔法书换用。');
  }
  if(spell) return SPELLS[spell.spellId].name+'已收入魔法书，可装进法杖。';
  if(events.some(e=>e.type==='bookRuleDropped')) return '精英掉落技法书页，走近拾取。';
  return '';
}

export async function createGrimoireMode({refinedIce=false}={}) {
  const edition=refinedIce?'G.2.1':'G.2';
  const swordArt=refinedIce?await import('./ice-sword-art.js?v=g21'):null;
  const journal = createGrimoireJournal();
  let recordedCount = 0;
  document.title='怪诞小法师 · 万色温室 · 魔法书 '+edition;

  function makeBattle(options) {
    const saved = journal.view();
    const run = createGrimoireBattle({...options,refinedIce,knownSpells:saved.spells,knownRules:saved.rules});
    recordedCount = run.ownedSpells.length+run.bookRules.length;
    return run;
  }
  function recordPages(run) {
    // Only grants grow these lists. Switching loadouts never writes the book.
    const total = run.ownedSpells.length+run.bookRules.length;
    if(total===recordedCount)return;
    journal.discover({spells:run.ownedSpells,rules:run.bookRules});
    recordedCount=total;
  }
  function result(s) {
    showGardenResult(s);
    const saved = journal.view(), stats = document.getElementById('result-experiment');
    stats.hidden = false;
    stats.textContent = '魔法书收录 '+saved.spells.length+' 种法术、'+saved.rules.length+' 种技法 · 本局技法共触发 '+s.gardenTrial.counters.procs+' 次';
    if(!saved.persistent) stats.textContent+='（当前浏览器仅在此页保留）';
  }
  function openingHint(run) {
    return run.ownedSpells.length<3?'附近的书匣藏着元素页，沿路靠近即可翻开。':'魔法书中已收藏的法术和技法，现在就能装配。';
  }
  return {makeBattle,createArt,createIceSwordArt:swordArt?.createIceSwordArt,recordPages,loadout,result,openingHint,pickupNotice,
    ui:createGrimoireUI({edition,getCollection:()=>journal.view()}),gardenArt:await loadGlassGardenArt()};
}
