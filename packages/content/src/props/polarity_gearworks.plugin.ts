import { registerMechanicPlugin, type MechanicPlugin } from "@hamsy/engine";
import { POLARITY_GEARWORKS_PLUGIN_ID } from "./polarity_gearworks/types.js";
import {
  ensurePolarityRuntime,
  getPolaritySolids,
  getPolarityStaticSolids,
  stepPolarityGearworks,
} from "./polarity_gearworks/simulation.js";
import {
  buildPolaritySolverEdges,
  getPolarityMechanismKeys,
  renderPolarityGearworks,
  validatePolarityGearworks,
} from "./polarity_gearworks/render_and_solver.js";

export * from "./polarity_gearworks/types.js";
export {
  ensurePolarityRuntime,
  getPolaritySolids,
  getPolarityStaticSolids,
  stepPolarityGearworks,
  renderPolarityGearworks,
  validatePolarityGearworks,
  buildPolaritySolverEdges,
  getPolarityMechanismKeys,
};

export const POLARITY_GEARWORKS_PLUGIN: MechanicPlugin = {
  id: POLARITY_GEARWORKS_PLUGIN_ID,
  step: stepPolarityGearworks,
  getSolids: getPolaritySolids,
  getStaticSolids: getPolarityStaticSolids,
  getMechanismKeys: getPolarityMechanismKeys,
  render: renderPolarityGearworks,
  validate: validatePolarityGearworks,
  buildSolverEdges: buildPolaritySolverEdges,
};

export function registerPolarityGearworksPlugin(): void {
  registerMechanicPlugin(POLARITY_GEARWORKS_PLUGIN);
}

registerPolarityGearworksPlugin();
