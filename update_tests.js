import fs from 'fs';
const testFiles = [
    'packages/verifier/tests/act1.test.ts',
    'packages/verifier/tests/boss_act1.test.ts',
    'packages/verifier/tests/boss_engine.test.ts',
    'packages/verifier/tests/content_registry.test.ts',
    'packages/verifier/tests/dynamic_kinetics.test.ts',
    'packages/verifier/tests/pcg_solver.test.ts',
    'packages/verifier/tests/playtester.test.ts',
    'packages/verifier/tests/plugin_seams.test.ts'
];

for (const f of testFiles) {
    let content = fs.readFileSync(f, 'utf8');
    content = content.replace(/from "\.\.\/src\/props\/(bird_rope|fuel_nut|mechanisms|wheel_lock)\.js"/g, 'from "@hamsy/content"');
    content = content.replace(/from "\.\.\/src\/level_validator\.js"/g, 'from "../src/index.js"');
    content = content.replace(/from "\.\.\/src\/(playtester|boss_verifier)\.js"/g, 'from "../src/index.js"');
    content = content.replace(/from "\.\.\/src\/pcg\/(kinematics|solver|generator)\.js"/g, 'from "../src/index.js"');
    fs.writeFileSync(f, content, 'utf8');
}
console.log('Successfully updated test file imports.');
