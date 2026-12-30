import { registerMechanicPlugin, type MechanicPlugin } from "@hamsy/engine";
import { BOTANICAL_CONSERVATORY_PLUGIN_ID } from "./botanical_conservatory/types.js";
import { stepBotanicalConservatory } from "./botanical_conservatory/simulation.js";
import {
  buildBotanicalSolverEdges,
  renderBotanicalConservatory,
  validateBotanicalConservatory,
} from "./botanical_conservatory/render_and_solver.js";
import {
  getBotanicalSignalIds,
  getInitialBotanicalSignalIds,
} from "./botanical_conservatory/solver.js";

export * from "./botanical_conservatory/types.js";
export {
  ensureBotanicalRuntime,
  getRawBotanicalProps,
  isBotanicalPadActive,
  isBotanicalSignalActive,
  isBotanicalSignalId,
  computePadActive,
  collectLevelOpticalSolids,
} from "./botanical_conservatory/runtime.js";
export { traceSunBeams, getBotanicalTargetSignalIds } from "./botanical_conservatory/optics.js";
export {
  stepBotanicalConservatory,
  renderBotanicalConservatory,
  validateBotanicalConservatory,
  buildBotanicalSolverEdges,
  getBotanicalSignalIds,
  getInitialBotanicalSignalIds,
};

export const BOTANICAL_CONSERVATORY_PLUGIN: MechanicPlugin = {
  id: BOTANICAL_CONSERVATORY_PLUGIN_ID,
  step: stepBotanicalConservatory,
  render: renderBotanicalConservatory,
  validate: validateBotanicalConservatory,
  buildSolverEdges: buildBotanicalSolverEdges,
  getSignalIds: getBotanicalSignalIds,
  getInitialSignalIds: getInitialBotanicalSignalIds,
};

export function registerBotanicalConservatoryPlugin(): void {
  registerMechanicPlugin(BOTANICAL_CONSERVATORY_PLUGIN);
}

registerBotanicalConservatoryPlugin();
