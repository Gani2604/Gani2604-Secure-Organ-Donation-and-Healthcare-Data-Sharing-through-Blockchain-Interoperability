import re

with open('frontend/src/components/admin/AdminComponents.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

result = []
i = 0

while i < len(lines):
    line = lines[i]
    
    # Check if this line declares a token
    if "const token = localStorage.getItem('token')" in line:
        # Skip this line
        # Look ahead for axios call and remove headers
        j = i + 1
        while j < len(lines) and j < i + 20:  # Look up to 20 lines ahead
            if 'axios.' in lines[j] and ('get(' in lines[j] or 'post(' in lines[j] or 'put(' in lines[j] or 'delete(' in lines[j]):
                # Found axios call, copy lines from i+1 to j (inclusive)
                for k in range(i + 1, j + 1):
                    result.append(lines[k])
                
                # Now skip headers lines
                k = j + 1
                while k < len(lines):
                    current_line = lines[k]
                    if 'headers: { Authorization:' in current_line:
                        # Skip headers line and look for closing
                        k += 1
                        continue
                    elif current_line.strip().startswith('}') and k > j + 1:
                        # This might be closing the headers object
                        # Check if next line continues
                        if k + 1 < len(lines) and ('params' in lines[k] or 'responseType' in lines[k]):
                            # Keep the brace, skip headers
                            k += 1
                            continue
                        else:
                            result.append(current_line)
                            i = k + 1
                            break
                    else:
                        result.append(current_line)
                        i = k + 1
                        break
                break
            j += 1
        else:
            # No axios found, keep token line (might be used elsewhere)
            result.append(line)
            i += 1
    else:
        result.append(line)
        i += 1

with open('frontend/src/components/admin/AdminComponents.tsx', 'w', encoding='utf-8') as f:
    f.writelines(result)

# Count remaining
with open('frontend/src/components/admin/AdminComponents.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
    remaining = content.count("const token = localStorage.getItem('token')")
    
print(f"✅ Fixed AdminComponents.tsx")
print(f"ℹ️  Remaining token instances: {remaining}")
