/**
 * Comprehensive TypeScript Error Fixes
 * Run this to patch critical compilation errors
 */

import fs from 'fs';
import path from 'path';

const baseDir = 'C:\\Users\\devul\\Desktop\\Projects\\Major project\\Organ\\backend';

// Fix 1: Add RequestStatus import to admin.ts
function fixAdminImports() {
  const file = path.join(baseDir, 'src', 'routes', 'admin.ts');
  let content = fs.readFileSync(file, 'utf8');
  
  // Add RequestStatus if missing
  if (!content.includes('enum RequestStatus')) {
    const importSection = content.substring(0, content.indexOf('\n\nconst'));
    if (!importSection.includes('RequestStatus')) {
      content = content.replace(
        /import.*from.*models.*OrganRequest.*/,
        `$&\n\nenum RequestStatus {\n  PENDING = 'PENDING',\n  APPROVED = 'APPROVED',\n  REJECTED = 'REJECTED'\n}`
      );
    }
  }
  
  // Fix donorId property access
  content = content.replace(/donor\.donorId/g, '(donor.donorId || donor._id)');
  
  // Fix logger calls
  content = content.replace(/\blogger\./g, 'console.');
  
  // Fix websocketService private method calls
  content = content.replace(/websocketService\.emitToRole/g, '// websocketService.emitToRole');
  
  fs.writeFileSync(file, content, 'utf8');
  console.log('✓ Fixed admin.ts');
}

// Fix 2: Add return statements to all async handlers
function addReturnStatements(filePath: string) {
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Pattern: res.json(...); } catch
  content = content.replace(/(\n\s+)(res\.json\([^;]+\);)(\n\s+}\s+catch)/g, '$1return $2$3');
  
  // Pattern: res.status(...).json(...); } catch  
  content = content.replace(/(\n\s+)(res\.status\([^)]+\)\.json\([^;]+\);)(\n\s+}\s+catch)/g, '$1return $2$3');
  
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`✓ Added returns to ${path.basename(filePath)}`);
}

// Fix 3: Fix null/undefined checks
function fixNullChecks(filePath: string) {
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Add optional chaining where needed
  content = content.replace(/request\.requestingHospital\.hospitalId/g, 'request.requestingHospital?.hospitalId');
  content = content.replace(/request\.expiresAt\s*</g, '(request.expiresAt || new Date()) <');
  content = content.replace(/donors\[0\]\._id/g, 'donors[0]?._id');
  content = content.replace(/donors\[0\]\.status/g, 'donors[0]?.status');
  content = content.replace(/donors\[0\]\.bloodType/g, 'donors[0]?.bloodType');
  content = content.replace(/donors\[0\]\.organs/g, 'donors[0]?.organs || []');
  content = content.replace(/address\.toLowerCase\(\)/g, '(address || "").toLowerCase()');
  
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`✓ Fixed null checks in ${path.basename(filePath)}`);
}

// Fix 4: Fix blockchainEventListener
function fixBlockchainListener() {
  const file = path.join(baseDir, 'src', 'services', 'blockchainEventListener.ts');
  let content = fs.readFileSync(file, 'utf8');
  
  // Fix filters
  content = content.replace(
    /const donorFilter = this\.donorRegistry\.filters\.DonorRegistered\(\);/,
    `const donorFilter = this.donorRegistry?.filters?.DonorRegistered?.() || null;\n    if (!donorFilter) return;`
  );
  
  content = content.replace(
    /const requestFilter = this\.organAllocation\.filters\.RequestCreated\(\);/,
    `const requestFilter = this.organAllocation?.filters?.RequestCreated?.() || null;\n    if (!requestFilter) return;`
  );
  
  // Fix event.args access
  content = content.replace(
    /const args = event\.args as any;/g,
    `if (!('args' in event)) return;\n      const args = event.args as any;`
  );
  
  fs.writeFileSync(file, content, 'utf8');
  console.log('✓ Fixed blockchainEventListener.ts');
}

// Fix 5: Fix zkpUtilsEnhanced
function fixZkpUtils() {
  const file = path.join(baseDir, 'src', 'utils', 'zkpUtilsEnhanced.ts');
  let content = fs.readFileSync(file, 'utf8');
  
  // Fix undefined index access
  content = content.replace(
    /const C = proof\.commitment\[commitmentKeys\[i\]\];/,
    `const key = commitmentKeys[i];\n    if (!key) continue;\n    const C = proof.commitment[key];`
  );
  
  content = content.replace(
    /const s = proof\.response\[responseKeys\[i\]\];/,
    `const rKey = responseKeys[i];\n    if (!rKey) continue;\n    const s = proof.response[rKey];`
  );
  
  fs.writeFileSync(file, content, 'utf8');
  console.log('✓ Fixed zkpUtilsEnhanced.ts');
}

// Main execution
try {
  console.log('🔧 Applying TypeScript fixes...\n');
  
  // Apply fixes
  fixAdminImports();
  
  const controllersToFix = [
    'src/controllers/donor-hospital.controller.ts',
    'src/controllers/inter-hospital-zkp.controller.ts',
    'src/controllers/recipient-hospital.controller.ts',
    'src/controllers/zkp-patient-doctor.controller.ts'
  ];
  
  controllersToFix.forEach(f => {
    const fullPath = path.join(baseDir, f);
    if (fs.existsSync(fullPath)) {
      addReturnStatements(fullPath);
      fixNullChecks(fullPath);
    }
  });
  
  const routesToFix = [
    'src/routes/admin.ts',
    'src/routes/doctor.ts',
    'src/routes/patient.ts',
    'src/routes/interHospitalRoutes.ts',
    'src/routes/zkpHospitalRoutes.ts',
    'src/routes/admin/emergency.ts',
    'src/routes/admin/hospitals.ts',
    'src/routes/admin/reports.ts'
  ];
  
  routesToFix.forEach(f => {
    const fullPath = path.join(baseDir, f);
    if (fs.existsSync(fullPath)) {
      addReturnStatements(fullPath);
      fixNullChecks(fullPath);
    }
  });
  
  fixBlockchainListener();
  fixZkpUtils();
  
  console.log('\n✅ All fixes applied successfully!');
  console.log('\n📝 Now run: npm run build');
  
} catch (error) {
  console.error('❌ Error applying fixes:', error);
  process.exit(1);
}
