// Fix axios imports and remove manual token headers
const fs = require('fs');
const path = require('path');

const files = [
  'ReportsAnalytics.tsx',
  'EmergencyActionsPanel.tsx'
];

const componentsDir = path.join(__dirname, 'frontend/src/components/admin');

files.forEach(file => {
  const filePath = path.join(componentsDir, file);
  
  if (!fs.existsSync(filePath)) {
    console.log(`❌ File not found: ${file}`);
    return;
  }
  
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Replace axios import
  content = content.replace(
    /import axios from 'axios'/g,
    "import axios from '@/lib/axios'"
  );
  
  // Remove token lines followed by axios calls with headers (more flexible patterns)
  // Pattern 1: const token... const response = await axios...
  content = content.replace(
    /(\s+)const token = localStorage\.getItem\('token'\)\n\1const response = await axios\.(get|post|put|delete)\(([^)]+)\),?\s*\{\n\1  headers: \{ Authorization: `Bearer \$\{token\}` \}(,?)\n/g,
    '$1const response = await axios.$2($3, {\n'
  );
  
  // Pattern 2: const token... await axios...  
  content = content.replace(
    /(\s+)const token = localStorage\.getItem\('token'\)\n\1(toast\.[^\n]+\n\1)?await axios\.(get|post|put|delete)\(([^)]+)\),?\s*\{\n\1  headers: \{ Authorization: `Bearer \$\{token\}` \}\n\1\}\)/g,
    '$1$2await axios.$3($4)'
  );
  
  // Pattern 3: Simple token + headers only
  content = content.replace(
    /(\s+)const token = localStorage\.getItem\('token'\)\n\1const response = await axios\.(get|post|put|delete)\(([^)]+)\),?\s*\{\n\1  headers: \{ Authorization: `Bearer \$\{token\}` \}\n\1\}\)/g,
    '$1const response = await axios.$2($3)'
  );
  
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`✅ Fixed: ${file}`);
});

console.log('\n✨ All files processed!');
