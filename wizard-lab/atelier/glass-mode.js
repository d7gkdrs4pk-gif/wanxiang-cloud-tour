// First-chapter playtest. Each module is loaded only from the G.1 entrance.
import {createGlassBattle} from './glass-battle.js?v=g1';
import {createGlassUI} from './glass-ui.js?v=g1';
import {createGlassRuleArt} from './glass-rule-art.js?v=g1';
import {loadGlassGardenArt} from './garden-glass-art.js?v=g1';

const el = id => document.getElementById(id);

export function loadout(s) {
  const rule = s.gardenTrial.ruleName;
  return s.spell.chainLabel + (rule ? ' · '+rule : '');
}

export function result(s) {
  const {ruleName, counters} = s.gardenTrial;
  el('result-kicker').textContent = '第一关 · 万色温室';
  el('result-route').textContent = '收杖时装备　'+loadout(s);
  el('result-experiment').hidden = !ruleName;
  if (ruleName) el('result-experiment').textContent = ruleName+'在本局触发 '+counters.procs+' 次';
  for (const id of ['chapter-reward','result-study','result-unlock','equipment-result','awakening-result','result-notes','next-chapter','circuit-result']) {
    el(id).hidden = true;
  }
  el('restart').textContent = '重玩温室';
  el('change-starter').textContent = '返回温室入口';
}

export async function createGlassMode() {
  document.title = '怪诞小法师 · 万色温室 G.1';
  return {
    makeBattle:createGlassBattle, createArt:createGlassRuleArt,
    gardenArt:await loadGlassGardenArt(), ui:createGlassUI(), loadout, result
  };
}
