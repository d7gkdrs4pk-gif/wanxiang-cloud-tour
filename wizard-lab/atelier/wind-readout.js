import { frostNames, frostOrder, frostRules } from './ice-lightning.js?v=w11';
import { windFormFor, windProfile } from './wind-forms.js?v=w071';
import { describeTrialSpell } from './trial-readout.js?v=w09';

const forms = {
  'sword-wheel': {
    name: '旋霜剑轮', element: 'ice', unit: '每次剑刃接触',
    description: '冰剑绕着你转，跟随你的脚步。沿怪群外侧走，让剑尖擦过敌人并将它们冻住。',
  },
  'frost-front': {
    name: '横霜风刃', element: 'ice', unit: '每个扫中的目标',
    description: '一道宽阔的冰刃横着向前扫，碰到的敌人会被冻结。适合拦住并排逼近的怪。',
  },
  'fire-vortex': {
    name: '烈焰龙卷', element: 'fire', unit: '每次龙卷接触',
    description: '火焰被卷成高高的龙卷，一路追着敌人烧，碰到怪群时会爆燃。',
  },
  'ember-stream': {
    name: '燎原火线', element: 'fire', unit: '每次火线灼伤',
    description: '火舌贴地向前窜，在身后拖出一道能灼伤敌人的火线。把追兵引成一列更容易烧中。',
  },
  'gale-lance': {
    name: '贯风雷枪', element: 'lightning', unit: '每个贯穿目标',
    description: '一道雷枪沿直线贯穿前方敌人。把怪引到同一条线上，一枪可以打穿多只。',
  },
  'storm-cloud': {
    name: '定点雷云', element: 'lightning', unit: '每段雷击',
    description: '雷云停在目标上方，间歇劈中云下的敌人，电弧还能跳向邻近目标。绕着云引怪更有效。',
  },
};

export function windSpellName(spell) {
  const form = forms[windFormFor(spell.nodes)];
  const name = form?.name ?? frostNames[frostOrder(spell.nodes)];
  if (!name) return spell.name;
  return spell.counts.mirror ? '分身复咒·' + name : name;
}

export function describeWindSpell(run, spell) {
  const profile = windProfile(spell.nodes, run.progress.ranks, run.rules.carriers);
  if (!profile) {
    const preview = describeTrialSpell(run, spell);
    const order = frostOrder(spell.nodes);
    if (!order) return preview;
    const { trialPower, echoCount } = run.castModifiers(spell);
    let detail;
    if (order === 'ice>lightning') {
      preview.description = '冰剑命中留下冰壳，把后一批追兵引近就会放电。每隔 ' + frostRules.shellRecharge + ' 秒可再埋一枚。';
      detail = '放电每只 ' + Number((frostRules.burstDamage * trialPower).toFixed(3)) +
        ' 伤害，最多 ' + frostRules.maxBurstTargets + ' 只';
    } else {
      preview.description = run.forkProfile?.(spell)
        ? '两侧有敌人时，分岔杖头打出两路短雷。每路末端结成冰堤，拦住追兵。'
        : '雷电跳过相邻敌人，在最后击中的位置结成冰堤。让追兵沿同一条路撞上去。';
      detail = '冰堤拦截普通怪 ' + frostRules.lockTime + ' 秒';
    }
    if (echoCount) preview.description += echoCount === 1 ? '一位分身随后复放。' : '两位分身依次复放。';
    preview.numbers += ' · ' + detail;
    return preview;
  }
  const form = forms[profile.form];
  const { trialPower, echoCount, echoShare } = run.castModifiers(spell);
  let description = form.description;
  if (spell.counts.ice && form.element !== 'ice') description += '命中附带冻结。';
  if (spell.counts.fire && form.element !== 'fire') description += '命中可引发爆燃。';
  if (spell.counts.lightning && form.element !== 'lightning') description += '命中可向邻敌引出雷弧。';
  const numbers = [
    form.unit + ' ' + Number((profile.baseDamage * trialPower).toFixed(3)) + ' 伤害',
    '施法间隔 ' + Number(run.castInterval(spell.nodes).toFixed(2)) + ' 秒',
  ];
  if (profile.form === 'gale-lance') numbers.push('最多贯穿 ' + profile.maxContacts + ' 个目标');
  if (profile.form === 'storm-cloud') numbers.push('每 ' + profile.cadence + ' 秒放电');
  if (echoCount) {
    description += echoCount === 1 ? '一位分身随后复放。' : '左右两位分身依次复放。';
    if (echoCount === 2 && spell.counts.mirror === 1) description += '再装一枚镜像，每位分身的伤害翻倍。';
    numbers.push('每位分身继承 ' + Math.round(echoShare * 100) + '%');
  }
  return { description, numbers: numbers.join(' · ') };
}

export function windUpgradeText(choice, spell) {
  if (choice.kind !== 'learn') return choice.description;
  const carrier = spell.echo?.baseCarrier || spell.carrier;
  if ((choice.spellId === 'ice' && carrier === 'lightning') || (choice.spellId === 'lightning' && carrier === 'ice'))
    return '冰剑接雷电可以埋下冰壳，等追兵走近再放电。雷电接冰剑可以在雷链末端结冰拦怪。';
  if (choice.spellId !== 'wind') return choice.description;
  if (carrier === 'fire') return '火球接风，烈焰龙卷会追敌。风接火球，一道火线贴地向前冲。';
  if (carrier === 'lightning') return '雷电接风会打出贯穿雷枪。风接雷电会在目标上方留下雷云。';
  return '冰剑接风，剑轮会跟着你移动。风接冰剑，一排冰刃向前横扫。';
}
