import re

def fix_axios_calls(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        lines = f.readlines()
    
    result = []
    i = 0
    while i < len(lines):
        line = lines[i]
        
        # Check if this line is a token declaration
        if "const token = localStorage.getItem('token')" in line:
            # Look ahead to find the axios call
            j = i + 1
            while j < len(lines) and j < i + 5:  # Look up to 5 lines ahead
                if 'axios.' in lines[j]:
                    # Found axios call, now check for headers in following lines
                    k = j + 1
                    has_headers = False
                    while k < len(lines) and k < j + 3:
                        if 'headers: { Authorization:' in lines[k]:
                            has_headers = True
                            # Skip the token line
                            # Keep lines from i+1 to j (inclusive)
                            for idx in range(i + 1, j + 1):
                                result.append(lines[idx])
                            # Skip headers line and closing brace if needed
                            while k < len(lines):
                                if '})' in lines[k] or '}\)' in lines[k]:
                                    # Check if we need to add closing parent/brace
                                    if 'responseType:' not in lines[k-1]:
                                        result.append('      })\n')
                                    else:
                                        result.append(lines[k].replace('headers: { Authorization: `Bearer ${token}` },', ''))
                                    i = k + 1
                                    break
                                elif 'headers: { Authorization:' not in lines[k]:
                                    result.append(lines[k])
                                k += 1
                            break
                        k += 1
                    if not has_headers:
                        # No headers found, just skip token line
                        result.append(line)
                        i += 1
                    break
                j += 1
            else:
                # No axios call found nearby, keep the line
                result.append(line)
                i += 1
        else:
            result.append(line)
            i += 1
    
    with open(filepath, 'w', encoding='utf-8') as f:
        f.writelines(result)
    
    print(f"✅ Fixed: {filepath}")

# Fix both files
fix_axios_calls('frontend/src/components/admin/EmergencyActionsPanel.tsx')

print("\n✨ All files processed!")
