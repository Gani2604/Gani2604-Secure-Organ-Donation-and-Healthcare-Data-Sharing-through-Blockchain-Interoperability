import re

# Read file
with open('frontend/src/components/admin/ReportsAnalytics.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Pattern 1: Remove token + axios with headers only
pattern1 = r"      const token = localStorage\.getItem\('token'\)\n      const response = await axios\.(get|post|put|delete)\(([^,\n]+),\s*\{\n        headers: \{ Authorization: `Bearer \$\{token\}` \}\n      \}\)"
replacement1 = r"      const response = await axios.\1(\2)"
content = re.sub(pattern1, replacement1, content)

# Pattern 2: Remove token + axios with headers and other params
pattern2 = r"      const token = localStorage\.getItem\('token'\)\n      (const response = )?await axios\.(get|post|put|delete)\(([^,\n]+),([^{]+)\{\n        headers: \{ Authorization: `Bearer \$\{token\}` \}(,?)?\n"
replacement2 = r"      \1await axios.\2(\3,\4{\n"
content = re.sub(pattern2, replacement2, content)

# Write back
with open('frontend/src/components/admin/ReportsAnalytics.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("✅ Fixed ReportsAnalytics.tsx")

# Do the same for EmergencyActionsPanel
with open('frontend/src/components/admin/EmergencyActionsPanel.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

content = re.sub(pattern1, replacement1, content)
content = re.sub(pattern2, replacement2, content)

with open('frontend/src/components/admin/EmergencyActionsPanel.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("✅ Fixed EmergencyActionsPanel.tsx")
print("\n✨ All files processed!")
