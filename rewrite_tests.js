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
    
    // Add import "@hamsy/content"; if not already present
    if (!content.includes('@hamsy/content')) {
        content = 'import "@hamsy/content";\n' + content;
    } else {
        // ensure side-effect import or ensure content symbols are imported properly
    }

    // Replace engine imports from ../src/ or ../../src/ or similar
    // Actually let's look at how test files import engine/content/src
    content = content.replace(/from \"\.\.\/src\/types\.js\"/g, 'from \"@hamsy/engine\"');
    content = content.replace(/from \"\.\.\/src\/engine\.js\"/g, 'from \"@hamsy/engine\"');
    content = content.replace(/from \"\.\.\/src\/boss\/types\.js\"/g, 'from \"@hamsy/engine\"');
    content = content.replace(/from \"\.\.\/src\/boss\/registry\.js\"/g, 'from \"@hamsy/engine\"');
    content = content.replace(/from \"\.\.\/src\/content\/registry\.js\"/g, 'from \"@hamsy/content\"');
    content = content.replace(/from \"\.\.\/src\/levels\/act1\.js\"/g, 'from \"@hamsy/content\"');
    content = content.replace(/from \"\.\.\/src\/props\/plugin\.js\"/g, 'from \"@hamsy/engine\"');
    content = content.replace(/from \"\.\.\/src\/props\/dynamic_kinetics\.plugin\.js\"/g, 'from \"@hamsy/content\"');

    // Also check any general ../src/... imports
    // Verifier src imports should be relative ../src/pcg/solver.js -> ./solver.js or ../src/playtester.js -> ../src/playtester.js (or ../src/...)
    // Wait, let's check what test files import from src.
    fs.writeFileSync(f, content, 'utf8');
}
console.log('Initial test rewrite pass done.');
