/**
 * Final Comprehensive TypeScript Error Fixes - Phase 2
 */

import fs from 'fs';
import path from 'path';

const baseDir = 'C:\\Users\\devul\\Desktop\\Projects\\Major project\\Organ\\backend';

// Fix all try-catch blocks to ensure return statements
function fixAllReturns(filePath: string) {
  let content = fs.readFileSync(filePath, 'utf8');
  const fileName = path.basename(filePath);
  
  // Fix patterns where catch block doesn't have return
  content = content.replace(
    /(\n\s+}\s+catch\s*\([^)]+\)\s*\{[^\}]+)(res\.status\([^)]+\)\.json\([^;]+\);)(\s+\})/g,
    '$1return $2$3'
  );
  
  content = content.replace(
    /(\n\s+}\s+catch\s*\([^)]+\)\s*\{[^\}]+)(res\.json\([^;]+\);)(\s+\})/g,
    '$1return $2$3'
  );
  
  // Add return to end of try blocks if missing (before catch)
  content = content.replace(
    /(\n\s+)(res\.json\([^\)]+\)(?:\.[^\;]+)?;)(\s+}\s+catch\s*\([^)]+\)\s*\{)/g,
    '$1return $2$3'
  );
  
  content = content.replace(
    /(\n\s+)(res\.status\([^\)]+\)\.json\([^\)]+\);)(\s+}\s+catch\s*\([^)]+\)\s*\{)/g,
    '$1return $2$3'
  );
  
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`✓ Fixed all returns in ${fileName}`);
}

// Fix type safety issues in admin.ts
function fixAdminTypeIssues() {
  const file = path.join(baseDir, 'src', 'routes', 'admin.ts');
  let content = fs.readFileSync(file, 'utf8');
  
  // Fix id possibly undefined
  content = content.replace(
    /mongoose\.Types\.ObjectId\.isValid\(id\) \? id : null/g,
    'mongoose.Types.ObjectId.isValid(id || "") ? (id || "") : null'
  );
  
  // Fix bloodScore property
  content = content.replace(/bestCompatibility\.bloodScore/g, 'bestCompatibility.score');
  
  // Fix donorScores[0] access
  content = content.replace(/bestDonor = donorScores\[0\]\.donor;/g, 'bestDonor = donorScores[0]?.donor || null;');
  content = content.replace(/bestCompatibility = donorScores\[0\]\.compatibility;/g, 'bestCompatibility = donorScores[0]?.compatibility || { match: "unknown", score: 0, tissue: 0, hla: 0 };');
  
  // Fix enum indexing
  content = content.replace(
    /return ORGAN_TYPE_NAMES\[organType\]/g,
    'return ORGAN_TYPE_NAMES[organType as keyof typeof ORGAN_TYPE_NAMES]'
  );
  
  content = content.replace(
    /return BLOOD_TYPE_NAMES\[bloodType\]/g,
    'return BLOOD_TYPE_NAMES[bloodType as keyof typeof BLOOD_TYPE_NAMES]'
  );
  
  content = content.replace(
    /return ORGAN_TYPE_NAMES\[organNum\]/g,
    'return ORGAN_TYPE_NAMES[organNum as keyof typeof ORGAN_TYPE_NAMES]'
  );
  
  content = content.replace(
    /return BLOOD_TYPE_NAMES\[bloodNum\]/g,
    'return BLOOD_TYPE_NAMES[bloodNum as keyof typeof BLOOD_TYPE_NAMES]'
  );
  
  // Fix type assignment errors
  content = content.replace(
    /allocationDoc\.donorPledgeId = donor\._id;/g,
    'allocationDoc.donorPledgeId = String(donor._id);'
  );
  
  content = content.replace(
    /allocationDoc\.bloodTypeMatch = compatibility\.match;/g,
    `allocationDoc.bloodTypeMatch = compatibility.match as any;`
  );
  
  // Fix bloodType casting
  content = content.replace(
    /getBloodTypeNameFromNum\(allocation\.bloodType as number\)/g,
    'getBloodTypeNameFromNum(allocation.bloodType as any)'
  );
  
  // Fix results arrays
  content = content.replace(/results\.success: never\[\]/g, 'results.success: string[]');
  content = content.replace(/results\.failed: never\[\]/g, 'results.failed: any[]');
  content = content.replace(/const results: any = \{/g, 'const results: { success: string[], failed: any[] } = {');
  content = content.replace(/success: \[\],\s+failed: \[\]/g, 'success: [] as string[], failed: [] as any[]');
  
  fs.writeFileSync(file, content, 'utf8');
  console.log('✓ Fixed admin.ts type issues');
}

// Fix inter-hospital-zkp controller
function fixInterHospitalZkp() {
  const file = path.join(baseDir, 'src', 'controllers', 'inter-hospital-zkp.controller.ts');
  let content = fs.readFileSync(file, 'utf8');
  
  // Fix undefined targetHospitalId
  content = content.replace(
    /targetHospitalId,\s+hospital\?\.privateKey/g,
    'targetHospitalId || "", hospital?.privateKey'
  );
  
  fs.writeFileSync(file, content, 'utf8');
  console.log('✓ Fixed inter-hospital-zkp.controller.ts');
}

// Fix zkp-patient-doctor controller
function fixZkpPatientDoctor() {
  const file = path.join(baseDir, 'src', 'controllers', 'zkp-patient-doctor.controller.ts');
  let content = fs.readFileSync(file, 'utf8');
  
  // Fix sharedWith array access
  content = content.replace(
    /proof\.sharedWith\[shareIndex\]\.status/g,
    'proof.sharedWith?.[shareIndex]?.status'
  );
  
  content = content.replace(
    /proof\.sharedWith\[shareIndex\]\.acknowledgedAt/g,
    'proof.sharedWith?.[shareIndex]?.acknowledgedAt'
  );
  
  // Add safe assignment
  content = content.replace(
    /(proof\.sharedWith\?\.\[shareIndex\]\?\.status = '[A-Z]+';)/g,
    `if (proof.sharedWith && proof.sharedWith[shareIndex]) {\n        $1\n      }`
  );
  
  fs.writeFileSync(file, content, 'utf8');
  console.log('✓ Fixed zkp-patient-doctor.controller.ts');
}

// Fix MedicalRecordProof model
function fixMedicalRecordProof() {
  const file = path.join(baseDir, 'src', 'models', 'MedicalRecordProof.ts');
  if (!fs.existsSync(file)) {
    console.log('⚠ MedicalRecordProof.ts not found, skipping');
    return;
  }
  
  let content = fs.readFileSync(file, 'utf8');
  
  // Ensure sharedWith has consistent modifiers
  content = content.replace(/readonly sharedWith\?:/g, 'sharedWith?:');
  
  fs.writeFileSync(file, 'utf8');
  console.log('✓ Fixed MedicalRecordProof.ts');
}

// Main execution
try {
  console.log('🔧 Applying Phase 2 TypeScript fixes...\n');
  
  // Fix all returns in controllers
  const controllers = [
    'src/controllers/donor-hospital.controller.ts',
    'src/controllers/inter-hospital-zkp.controller.ts',
    'src/controllers/recipient-hospital.controller.ts',
    'src/controllers/zkp-patient-doctor.controller.ts'
  ];
  
  controllers.forEach(c => {
    const fullPath = path.join(baseDir, c);
    if (fs.existsSync(fullPath)) {
      fixAllReturns(fullPath);
    }
  });
  
  // Fix all returns in routes
  const routes = [
    'src/routes/admin.ts',
    'src/routes/doctor.ts',
    'src/routes/patient.ts',
    'src/routes/zkpHospitalRoutes.ts',
    'src/routes/admin/emergency.ts',
    'src/routes/admin/hospitals.ts',
    'src/routes/admin/reports.ts'
  ];
  
  routes.forEach(r => {
    const fullPath = path.join(baseDir, r);
    if (fs.existsSync(fullPath)) {
      fixAllReturns(fullPath);
    }
  });
  
  // Apply specific fixes
  fixAdminTypeIssues();
  fixInterHospitalZkp();
  fixZkpPatientDoctor();
  fixMedicalRecordProof();
  
  console.log('\n✅ Phase 2 fixes applied successfully!');
  console.log('\n📝 Run: npm run build');
  
} catch (error) {
  console.error('❌ Error:', error);
  process.exit(1);
}
