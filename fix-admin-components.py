import re

with open('frontend/src/components/admin/AdminComponents.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace full URLs with relative paths
content = content.replace('http://localhost:5000/api/', '/api/')

# Pattern 1: token + axios with headers and params
pattern1 = r"(\s+)const token = localStorage\.getItem\('token'\)\n([\s\S]{0,500}?)const response = await axios\.(get|post|put|delete)\(([^)]+)\),\s*\{\n\1  headers: \{ Authorization: `Bearer \$\{token\}` \}(,\s*\n\1  params)"
replacement1 = r"\1\2const response = await axios.\3(\4), {\n\1  params"
content = re.sub(pattern1, replacement1, content)

# Pattern 2: token + axios with just headers
pattern2 = r"(\s+)const token = localStorage\.getItem\('token'\)\n([\s\S]{0,500}?)(const response = )?await axios\.(get|post|put|delete)\(([^)]+)\),\s*\{\n\1  headers: \{ Authorization: `Bearer \$\{token\}` \}\n\1\}"
replacement2 = r"\1\2\3await axios.\4(\5)"
content = re.sub(pattern2, replacement2, content)

# Pattern 3: token + axios with headers and body
pattern3 = r"(\s+)const token = localStorage\.getItem\('token'\)\n([\s\S]{0,500}?)(const response = )?await axios\.(post|put)\(([^)]+)\),\s*([^,]+),\s*\{\n\1  headers: \{ Authorization: `Bearer \$\{token\}` \}\n\1\}"
replacement3 = r"\1\2\3await axios.\4(\5), \6"
content = re.sub(pattern3, replacement3, content)

with open('frontend/src/components/admin/AdminComponents.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("✅ Fixed AdminComponents.tsx")

# Count remaining instances
remaining = content.count("const token = localStorage.getItem('token')")
print(f"ℹ️  Remaining token instances: {remaining}")
