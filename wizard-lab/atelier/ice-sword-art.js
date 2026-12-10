import {createIceSwordFlight} from './ice-sword-flight.js?v=g21';
import {createIceSwordImpact} from './ice-sword-impact.js?v=g21';

export function createIceSwordArt(options) {
  const flight=createIceSwordFlight(options);
  const impact=createIceSwordImpact(options);
  return {
    impactLoaded:impact.loaded,
    update(snapshot,events,staffTip,getMirrorStaffTip) {
      flight.update(snapshot,events,staffTip,getMirrorStaffTip);
      impact.update(snapshot,events);
    },
    reset() { flight.reset(); impact.reset(); },
    dispose() { flight.dispose(); impact.dispose(); },
    snapshot() { return {flight:flight.snapshot(),impact:impact.snapshot()}; }
  };
}
