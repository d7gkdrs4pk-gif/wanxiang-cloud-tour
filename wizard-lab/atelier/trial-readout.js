// The power and cadence are shared with real trial casts. The per-contact
// units below correspond to W.05.7 projectiles, lightning jumps and areas.
export function describeTrialSpell(run, spell) {
  const carrier = spell.echo?.baseCarrier || spell.carrier;
  const counts = spell.counts;
  const { trialPower, echoCount, echoShare } = run.castModifiers(spell);
  const rule = run.rules.carriers[carrier];
  let damage = rule.damage;
  let unit, motion;
  if (counts.wind) {
    if (carrier !== 'wind') damage = Math.max(.65, rule.damage * .6);
    if (carrier === 'ice') {
      motion = '冰剑环绕身边，扫过靠近的敌人';
      unit = '每次剑轮命中';
    } else {
      motion = counts.fire ? '烈焰龙卷追向敌群' : '旋风追向敌群';
      unit = '每次风场命中';
    }
  } else if (carrier === 'lightning') {
    motion = '雷弧在相邻敌人之间跳跃';
    unit = '每段雷击';
  } else {
    damage += .15 * (counts.ice - Number(carrier === 'ice'));
    if (carrier === 'ice') {
      motion = '两柄冰剑飞向敌人';
      unit = '每柄冰剑';
    } else if (carrier === 'fire') {
      motion = '火球飞向目标';
      unit = '火球直击';
    } else {
      motion = '聚焦魔弹飞向目标';
      unit = '魔弹直击';
    }
  }

  const fork = run.forkProfile?.(spell);
  if (fork) {
    damage *= fork.damageScale;
    motion = '分岔杖头朝分开的敌群放出两路雷，每路最多命中 '+fork.maxTargetsPerBranch+' 个目标';
  }
  const effects = [];
  if (counts.ice) effects.push('冻结目标');
  if (counts.fire) effects.push('引发爆燃');
  if (counts.lightning && (carrier !== 'lightning' || counts.wind)) effects.push('向附近敌人放出雷弧');
  let description = motion + (effects.length ? '，命中时可' + effects.join('、') : '') + '。';
  const numbers = [
    unit + ' ' + Number((damage * trialPower).toFixed(3)) + ' 伤害',
    '施法间隔 ' + Number(run.castInterval(spell.nodes).toFixed(2)) + ' 秒',
  ];
  if (echoCount) {
    description += echoCount === 1 ? '一位分身稍后复放。' : '左右两位分身依次复放。';
    if (echoCount === 2 && counts.mirror === 1) description += '再接一枚镜像，每位的复放伤害翻倍。';
    numbers.push('每位分身继承 ' + Math.round(echoShare * 100) + '%');
  }
  return { description, numbers: numbers.join(' · ') };
}
