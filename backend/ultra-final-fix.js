// Ultra-final comprehensive fix
const fs = require('fs');
const path = require('path');

const base = 'C:\\Users\\devul\\Desktop\\Projects\\Major project\\Organ\\backend\\src';

// Fix all controller "not all code paths return" errors
const controllers = [
  path.join(base, 'controllers', 'donor-hospital.controller.ts'),
  path.join(base, 'controllers', 'inter-hospital-zkp.controller.ts'),
  path.join(base, 'controllers', 'recipient-hospital.controller.ts'),
  path.join(base, 'controllers', 'zkp-patient-doctor.controller.ts')
];

controllers.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  
  // Add return before res.json/status that's not already there
  content = content.replace(/^(\s+)(res\.json\([^;]+\);)(\s+}\s+catch)/gm, '$1return $2$3');
  content = content.replace(/^(\s+)(res\.status\([^)]+\)\.json\([^;]+\);)(\s+}\s+catch)/gm, '$1return $2$3');
  
  // Fix proof.sharedWith undefined errors
  content = content.replace(/proof\.sharedWith\.some\(/g, '(proof.sharedWith || []).some(');
  content = content.replace(/proof\.sharedWith\.findIndex\(/g, '(proof.sharedWith || []).findIndex(');
  content = content.replace(/proof\.sharedWith\.push\(/g, '(proof.sharedWith = proof.sharedWith || []).push(');
  content = content.replace(/proof\.sharedWith\.map\(/g, '(proof.sharedWith || []).map(');
  content = content.replace(/proof\.sharedWith = proof\.sharedWith\.map/g, 'proof.sharedWith = (proof.sharedWith || []).map');
  
  // Remove invalid properties
  content = content.replace(/accessLevel: accessLevel \|\| 'READ',\s*/g, '// accessLevel removed\n');
  
  // Fix result type - should be boolean
  content = content.replace(/result: verificationResult\.valid \? 'VALID' : 'INVALID'/g, 'result: verificationResult.valid');
  
  fs.writeFileSync(file, content, 'utf8');
  console.log(`✓ Fixed ${path.basename(file)}`);
});

// Fix route files
const routes = [
  path.join(base, 'routes', 'admin', 'hospitals.ts'),
  path.join(base, 'routes', 'admin', 'reports.ts'),
  path.join(base, 'routes', 'doctor.ts')
];

routes.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  
  // Add return statements
  content = content.replace(/^(\s+)(res\.json\([^;]+\);)(\s+}\s+catch)/gm, '$1return $2$3');
  content = content.replace(/^(\s+)(res\.status\([^)]+\)\.json\([^;]+\);)(\s+}\s+catch)/gm, '$1return $2$3');
  content = content.replace(/^(\s+)(res\.json\([^;]+\);)(\s+}\);)/gm, '$1return $2$3');
  
  fs.writeFileSync(file, content, 'utf8');
  console.log(`✓ Fixed ${path.basename(file)}`);
});

// Fix doctor.ts void return issues - remove return keyword from handlers
const doctorFile = path.join(base, 'routes', 'doctor.ts');
let doctorContent = fs.readFileSync(doctorFile, 'utf8');
// Simply change handlers to not have explicit return type annotation
doctorContent = doctorContent.replace(/async \(req: Request, res: Response\): void => \{/g, 'async (req: Request, res: Response) => {');
fs.writeFileSync(doctorFile, doctorContent, 'utf8');
console.log('✓ Fixed doctor.ts');

// Fix zkpHospitalRoutes - remove unknown properties
const zkpFile = path.join(base, 'routes', 'zkpHospitalRoutes.ts');
let zkpContent = fs.readFileSync(zkpFile, 'utf8');
zkpContent = zkpContent.replace(/estimatedTime: '[^']+',?\s*/g, '// estimatedTime removed\n');
fs.writeFileSync(zkpFile, zkpContent, 'utf8');
console.log('✓ Fixed zkpHospitalRoutes.ts');

// Fix zkpUtilsEnhanced - proper type casting
const zkpUtilsFile = path.join(base, 'utils', 'zkpUtilsEnhanced.ts');
let zkpUtilsContent = fs.readFileSync(zkpUtilsFile, 'utf8');
zkpUtilsContent = zkpUtilsContent.replace(
  /verifySchnorrResponse\(C, s, \(proof\.challenge as string\) \|\| ""\)/g,
  'verifySchnorrResponse(C, s, String(proof.challenge || ""))'
);
fs.writeFileSync(zkpUtilsFile, zkpUtilsContent, 'utf8');
console.log('✓ Fixed zkpUtilsEnhanced.ts');

console.log('\n✅ Ultra-final fixes applied successfully!');
console.log('📝 Run: npm run build');
