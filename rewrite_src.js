import fs from 'fs';
const files = [
    'packages/verifier/src/pcg/kinematics.ts',
    'packages/verifier/src/pcg/solver.ts',
    'packages/verifier/src/pcg/generator.ts',
    'packages/verifier/src/playtester.ts',
    'packages/verifier/src/boss_verifier.ts'
];

for (const f of files) {
    let content = fs.readFileSync(f, 'utf8');
    content = content.replace(/from "\.\.\/(types|engine|props\/plugin|boss\/types|boss\/registry|content\/registry)\.js"/g, 'from "@hamsy/engine"');
    content = content.replace(/from "\.\.\/\.\.\/(types|engine|props\/plugin|boss\/types|boss\/registry|content\/registry)\.js"/g, 'from "@hamsy/engine"');
    content = content.replace(/from "\.\.\/(levels\/act1|props\/dynamic_kinetics\.plugin|props\/fuel_nut|props\/mechanisms|props\/wheel_lock|props\/bird_rope)\.js"/g, 'from "@hamsy/content"');
    content = content.replace(/from "\.\.\/\.\.\/(levels\/act1|props\/dynamic_kinetics\.plugin|props\/fuel_nut|props\/mechanisms|props\/wheel_lock|props\/bird_rope)\.js"/g, 'from "@hamsy/content"');
    fs.writeFileSync(f, content, 'utf8');
}
console.log('Successfully rewrote src imports with rewrite_src.js.');
