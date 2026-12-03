// The field coffer and level upgrades share one pause layer and one input route.
const iconMarkup = {
  'escape-bell':'<path d="M15 8c-1-6 5-7 7-4l-1 5" fill="none" stroke="#735040" stroke-width="2"/><path d="M6 29c6-5 2-15 9-19l2-3 4 1 1 2c7 4 4 14 9 17l-1 3-22 2Z" fill="#e8ae4e" stroke="#724749" stroke-width="1.6"/><path d="M11 23c2-6 0-11 6-12l2 2c-2 1-4 4-4 9Z" fill="#ffe5a1"/><path d="m7 29 23-3 1.5 3.5L9 33Z" fill="#99625a"/><path d="M15 32a4 4 0 0 0 8-1" fill="#5a9f98" stroke="#315e63"/><path d="m4 13-2 3m26-9 3 2" stroke="#96774c" stroke-width="1.5" stroke-linecap="round"/>',
  'fuse-shoes':'<path d="m14 6 11-2 2 5-3 7 4 4 4 1c2 2 1 6-2 7l-22 5-4-3 1-4 8-4 4-6Z" fill="#607285" stroke="#3e405e" stroke-width="1.6"/><path d="m16 9 10-2-1 5-9 2Zm5 7 4-1-5 8-2-1 1-3-4 1Z" fill="#9cf4d7"/><path d="m6 27 7-4 4 .5-5 4Zm1 3 23-6 1 3-23 6Z" fill="#efca87"/><path d="m4 15 6-4-2 5 4-1-8 8 3-7Z" fill="#40afaf"/>',
};

function textNode(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

export function renderFieldRelicChoices(run) {
  const choices = run.progress.choices;
  if (choices[0]?.kind !== 'fieldRelic') return false;
  const get = id => document.getElementById(id);
  get('upgrade-panel').classList.add('relic-choice');
  get('upgrade-level').textContent = run.fieldRelic.cofferName + ' · 战斗已暂停';
  get('upgrade-title').textContent = '带走哪一件遗物？';
  get('learning-hint').textContent = '两件只能选一件，本局生效。';
  get('learning-hint').hidden = false;
  get('study-spells').hidden = true;
  const options = choices.map(pick => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'upgrade-option';
    button.dataset.upgrade = pick.id;
    button.dataset.kind = pick.kind;
    const icon = document.createElement('span');
    icon.className = 'option-icon';
    icon.style.setProperty('--tint', pick.id === 'escape-bell' ? '#f8e7c9' : '#d4eee7');
    const glyph = document.createElementNS('http://www.w3.org/2000/svg','svg');
    glyph.setAttribute('viewBox','0 0 36 36');
    glyph.setAttribute('aria-hidden','true');
    glyph.innerHTML = iconMarkup[pick.id];
    icon.append(glyph);
    const copy = document.createElement('span');
    copy.append(textNode('small','option-type',pick.tag),textNode('strong','option-title',pick.title),textNode('span','option-desc',pick.description));
    button.append(icon,copy,textNode('span','option-arrow','›'));
    return button;
  });
  get('upgrade-list').replaceChildren(...options);
  return true;
}
