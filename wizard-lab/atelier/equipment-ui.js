const tipCopy = {
  plain: '雷电沿一条长链连续跳跃，适合聚在一起的怪群。',
  fork: '雷链可分两路，每路少跳一次，单段威力 85%。'
};

export function createEquipmentUI({onTipChange, onDeploy}) {
  const panel = document.getElementById('equipment-loadout');
  const hint = document.getElementById('equipment-unlock');
  const effect = document.getElementById('tip-effect');
  const practiceLink = document.getElementById('equipment-entry');
  const nextChapter = document.getElementById('next-chapter');
  const sheet = panel.closest('.trial-sheet');
  const buttons = Array.from(panel.querySelectorAll('[data-gear-tip]'));
  const deploy = document.getElementById('deploy-lure');
  const count = document.getElementById('lure-status');
  let selected, lastView;

  function select(tip) {
    if (tip === selected) return;
    selected = tip;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.gearTip === tip));
    }
    effect.textContent = tipCopy[tip];
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      if (panel.hidden || button.dataset.gearTip === selected) return;
      select(button.dataset.gearTip);
      onTipChange(selected);
    });
  }
  deploy.addEventListener('click', () => {
    if (!deploy.disabled && !deploy.hidden) onDeploy();
  });

  return {
    entry({visible, tip, practice, locked = false, afterVictory = false}) {
      const anchor = afterVictory ? nextChapter : hint;
      if (panel.nextElementSibling !== anchor) anchor.before(panel);
      panel.hidden = !visible;
      sheet.classList.toggle('equipped-entry', Boolean(visible && !afterVictory));
      hint.hidden = !locked;
      practiceLink.hidden = Boolean(practice);
      document.body.classList.toggle('gear-practice', Boolean(practice));
      select(tip === 'fork' ? 'fork' : 'plain');
    },

    battle({enabled, canAct, charges, active}) {
      const status = !enabled ? 'off' : active ? 'active' : charges > 0 ? 'ready' : 'spent';
      const disabled = !(status === 'ready' && canAct);
      const view = status + ':' + charges;
      if (view === lastView && deploy.disabled === disabled) return;
      deploy.hidden = status === 'off';
      deploy.disabled = disabled;
      deploy.dataset.state = status;
      if (status === 'ready') {
        count.textContent = '放置 ×' + charges;
        deploy.setAttribute('aria-label', '放下发条诱饵，剩余 ' + charges + ' 枚');
      } else {
        const label = status === 'active' ? (charges > 0 ? '引怪中 · 余' + charges : '引怪中') : '本局已用';
        count.textContent = label;
        deploy.setAttribute('aria-label', '发条诱饵，' + label);
      }
      lastView = view;
    }
  };
}
