import re

files = [
    'frontend/src/components/admin/EmergencyActionsPanel.tsx',
    'frontend/src/components/admin/HospitalInteroperability.tsx',
    'frontend/src/components/admin/ReportsAnalytics.tsx',
    'frontend/src/components/admin/AdminComponents.tsx'
]

for filepath in files:
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        
        # Remove all manual headers
        content = re.sub(r',\s*\{\s*headers:\s*\{\s*Authorization:\s*`Bearer \$\{token\}`\s*\}\s*\}', '', content)
        content = re.sub(r'\{\s*headers:\s*\{\s*Authorization:\s*`Bearer \$\{token\}`\s*\}\s*\},?\s*', '', content)
        
        # Remove any stray token variable references
        content = re.sub(r'\$\{token\}', '', content)
        
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        
        print(f"✅ Fixed: {filepath}")
    except Exception as e:
        print(f"❌ Error in {filepath}: {e}")

print("\n✨ All files processed!")
