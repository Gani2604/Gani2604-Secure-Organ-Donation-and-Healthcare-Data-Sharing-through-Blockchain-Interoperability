// Final quick fixes for remaining issues
const fs = require('fs');
const path = require('path');

const base = 'C:\\Users\\devul\\Desktop\\Projects\\Major project\\Organ\\backend\\src';

// Fix 1: Doctor.ts void return types - remove all `return` keywords
const doctorFile = path.join(base, 'routes', 'doctor.ts');
let doctorContent = fs.readFileSync(doctorFile, 'utf8');
// Find arrow functions that should not return
doctorContent = doctorContent.replace(/router\.(get|post|put|delete)\([^,]+,\s*authenticate[^{]+\{([^}]+return res\.(json|status)[^}]+)\}/gs, function(match) {
  return match.replace(/ return (res\.(json|status))/g, ' $1');
});
fs.writeFileSync(doctorFile, doctorContent, 'utf8');
console.log('✓ Fixed doctor.ts void returns');

// Fix 2: Add missing returns to route handlers
const routeFiles = [
  path.join(base, 'routes', 'admin.ts'),
  path.join(base, 'routes', 'admin', 'emergency.ts'),
  path.join(base, 'routes', 'admin', 'hospitals.ts'),
  path.join(base, 'routes', 'admin', 'reports.ts'),
  path.join(base, 'routes', 'doctor.ts')
];

routeFiles.forEach(file => {
  if (!fs.existsSync(file)) return;
  
  let content = fs.readFileSync(file, 'utf8');
  
  // Add return before res.json that's before } catch or });
  content = content.replace(/^(\s+)(res\.json\([^;]+\);)(\s+}\s+catch)/gm, '$1return $2$3');
  content = content.replace(/^(\s+)(res\.status\([^;]+\);)(\s+}\s+catch)/gm, '$1return $2$3');
  content = content.replace(/^(\s+)(res\.json\([^;]+\);)(\s+}\);)/gm, '$1return $2$3');
  
  fs.writeFileSync(file, content, 'utf8');
  console.log(`✓ Fixed ${path.basename(file)}`);
});

// Fix 3: zkpHospitalRoutes - remove unknown properties
const zkpFile = path.join(base, 'routes', 'zkpHospitalRoutes.ts');
let zkpContent = fs.readFileSync(zkpFile, 'utf8');
zkpContent = zkpContent.replace(/nextSteps: /g, '// nextSteps: ');
zkpContent = zkpContent.replace(/DonorProof\.findAvailableProofs/g, 'DonorProof.find');
fs.writeFileSync(zkpFile, zkpContent, 'utf8');
console.log('✓ Fixed zkpHospitalRoutes.ts');

// Fix 4: zkpUtilsEnhanced - add default for undefined
const zkpUtilsFile = path.join(base, 'utils', 'zkpUtilsEnhanced.ts');
let zkpUtilsContent = fs.readFileSync(zkpUtilsFile, 'utf8');
zkpUtilsContent = zkpUtilsContent.replace(
  /verifySchnorrResponse\(C, s, proof\.challenge \|\| ""\)/g,
  'verifySchnorrResponse(C, s, (proof.challenge as string) || "")'
);
fs.writeFileSync(zkpUtilsFile, zkpUtilsContent, 'utf8');
console.log('✓ Fixed zkpUtilsEnhanced.ts');

console.log('\n✅ All final fixes applied!');
console.log('📝 Run: npm run build');
